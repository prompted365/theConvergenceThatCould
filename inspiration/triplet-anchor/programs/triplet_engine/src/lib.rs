use anchor_lang::prelude::*;
use anchor_lang::solana_program::clock::Clock;

declare_id!("TRiPLet111111111111111111111111111111111111");

// ----------------------
// Constants
// ----------------------
const MAX_URI_LEN: usize = 200;
const MAX_DID_LEN: usize = 128;
const MAX_META_LEN: usize = 200;

// ----------------------
// Program
// ----------------------
#[program]
pub mod triplet_engine {
    use super::*;

    /// Initialize global engine configuration.
    pub fn initialize_engine(
        ctx: Context<InitializeEngine>,
        params: EngineParams,
    ) -> Result<()> {
        let engine = &mut ctx.accounts.engine;
        engine.admin = ctx.accounts.admin.key();
        engine.min_attestor_stake = params.min_attestor_stake;
        engine.min_challenge_deposit = params.min_challenge_deposit;
        engine.challenge_window_slots = params.challenge_window_slots;
        engine.verify_weight_threshold = params.verify_weight_threshold;
        engine.fee_bps = params.fee_bps;
        engine.bump = *ctx.bumps.get("engine").unwrap();
        Ok(())
    }

    /// Register a source/attestor identity.
    pub fn register_source(
        ctx: Context<RegisterSource>,
        did: String,
        meta_uri: String,
    ) -> Result<()> {
        require!(did.len() <= MAX_DID_LEN, TripleTErrors::StringTooLong);
        require!(meta_uri.len() <= MAX_META_LEN, TripleTErrors::StringTooLong);

        let src = &mut ctx.accounts.source;
        src.engine = ctx.accounts.engine.key();
        src.authority = ctx.accounts.authority.key();
        src.did = did;
        src.meta_uri = meta_uri;
        src.reputation = 0;
        src.slash_count = 0;
        src.bump = *ctx.bumps.get("source").unwrap();
        Ok(())
    }

    /// Submit an attestation. Lamports are staked in the attestation PDA as escrow.
    pub fn submit_attestation(
        ctx: Context<SubmitAttestation>,
        schema_id: u16,
        claim_hash: [u8; 32],
        uri: String,
        stake_lamports: u64,
    ) -> Result<()> {
        require!(uri.len() <= MAX_URI_LEN, TripleTErrors::StringTooLong);
        require!(stake_lamports >= ctx.accounts.engine.min_attestor_stake, TripleTErrors::StakeTooLow);

        // Transfer lamports from authority to the attestation PDA as stake.
        if stake_lamports > 0 {
            let ix = anchor_lang::solana_program::system_instruction::transfer(
                &ctx.accounts.authority.key(),
                &ctx.accounts.attestation.key(),
                stake_lamports,
            );
            anchor_lang::solana_program::program::invoke(
                &ix,
                &[
                    ctx.accounts.authority.to_account_info(),
                    ctx.accounts.attestation.to_account_info(),
                    ctx.accounts.system_program.to_account_info(),
                ],
            )?;
        }

        let clock = Clock::get()?;
        let engine = &ctx.accounts.engine;
        let att = &mut ctx.accounts.attestation;
        att.engine = engine.key();
        att.source = ctx.accounts.source.key();
        att.attestor = ctx.accounts.authority.key();
        att.schema_id = schema_id;
        att.claim_hash = claim_hash;
        att.uri = uri;
        att.created_slot = clock.slot;
        att.finalization_slot = clock.slot.saturating_add(engine.challenge_window_slots);
        att.status = AttestationStatus::Pending;
        att.stake_lamports = stake_lamports;
        att.total_challenger_deposit = 0;
        att.verified_weight = 0;
        att.disputed_weight = 0;
        att.attestor_claimed = false;
        att.bump = *ctx.bumps.get("attestation").unwrap();

        emit!(AttestationSubmitted {
            attestation: att.key(),
            source: att.source,
            attestor: att.attestor,
            schema_id,
            claim_hash,
            stake_lamports,
            created_slot: att.created_slot,
            finalization_slot: att.finalization_slot,
        });
        Ok(())
    }

    /// Submit a verification for an attestation; can be supportive (verdict=true) or a challenge (false).
    /// If a challenge, a deposit is required (min_challenge_deposit).
    pub fn verify_attestation(
        ctx: Context<VerifyAttestation>,
        verdict: bool,
        weight: u32,
        notes_hash: [u8; 32],
        deposit_lamports: u64,
    ) -> Result<()> {
        let engine = &ctx.accounts.engine;
        let att = &mut ctx.accounts.attestation;
        require!(att.status == AttestationStatus::Pending, TripleTErrors::AlreadyFinalized);

        // Challenge requires a minimum deposit to avoid spam.
        if !verdict {
            require!(
                deposit_lamports >= engine.min_challenge_deposit,
                TripleTErrors::DepositTooLow
            );
        }

        // Transfer deposit (if any) into attestation escrow.
        if deposit_lamports > 0 {
            let ix = anchor_lang::solana_program::system_instruction::transfer(
                &ctx.accounts.verifier.key(),
                &ctx.accounts.attestation.key(),
                deposit_lamports,
            );
            anchor_lang::solana_program::program::invoke(
                &ix,
                &[
                    ctx.accounts.verifier.to_account_info(),
                    ctx.accounts.attestation.to_account_info(),
                    ctx.accounts.system_program.to_account_info(),
                ],
            )?;
        }

        // Write verification account
        let v = &mut ctx.accounts.verification;
        v.attestation = att.key();
        v.verifier = ctx.accounts.verifier.key();
        v.verdict = if verdict { Verdict::Support } else { Verdict::Challenge };
        v.weight = weight;
        v.notes_hash = notes_hash;
        v.deposit_lamports = deposit_lamports;
        v.created_slot = Clock::get()?.slot;
        v.claimed = false;
        v.bump = *ctx.bumps.get("verification").unwrap();

        // Update aggregates
        if verdict {
            att.verified_weight = att.verified_weight.saturating_add(weight);
        } else {
            att.disputed_weight = att.disputed_weight.saturating_add(weight);
            att.total_challenger_deposit = att.total_challenger_deposit.saturating_add(deposit_lamports);
        }

        emit!(AttestationVerified {
            attestation: att.key(),
            verifier: v.verifier,
            verdict: v.verdict as u8,
            weight,
            deposit_lamports,
        });
        Ok(())
    }

    /// Finalize an attestation after the challenge window. No funds move here; settlement is done via claim_* calls.
    pub fn finalize_attestation(ctx: Context<FinalizeAttestation>) -> Result<()> {
        let clock = Clock::get()?;
        let att = &mut ctx.accounts.attestation;
        require!(att.status == AttestationStatus::Pending, TripleTErrors::AlreadyFinalized);
        require!(clock.slot >= att.finalization_slot, TripleTErrors::BeforeDeadline);

        // Decision rule: must meet verify threshold and have >= disputed weight.
        let engine = &ctx.accounts.engine;
        let valid = att.verified_weight >= engine.verify_weight_threshold
            && att.verified_weight >= att.disputed_weight;

        att.status = if valid {
            AttestationStatus::FinalizedValid
        } else {
            AttestationStatus::FinalizedSlashed
        };

        emit!(AttestationFinalized {
            attestation: att.key(),
            status: att.status as u8,
            verified_weight: att.verified_weight,
            disputed_weight: att.disputed_weight,
        });
        Ok(())
    }

    /// Claim rewards/returns after finalization.
    /// - If Valid: the attestor can claim: stake + 100% of challenger deposits.
    /// - If Slashed: each challenger can claim: their deposit + pro‑rata share of the attestor stake.
    pub fn claim_attestor(ctx: Context<ClaimAttestor>) -> Result<()> {
        let att = &mut ctx.accounts.attestation;
        require!(att.status != AttestationStatus::Pending, TripleTErrors::NotFinalized);
        require!(!att.attestor_claimed, TripleTErrors::AlreadyClaimed);

        match att.status {
            AttestationStatus::FinalizedValid => {
                // Attestor receives: own stake + total challenger deposits
                let amount = att.stake_lamports
                    .saturating_add(att.total_challenger_deposit);

                // fees
                let engine = &ctx.accounts.engine;
                let fee = amount.saturating_mul(engine.fee_bps as u64) / 10_000;
                let payout = amount.saturating_sub(fee);

                // Transfer payout to attestor
                transfer_from_pda(&ctx.accounts.attestation, &ctx.accounts.attestor_receiver, payout, &ctx.accounts.system_program, &[
                    b"attest",
                    ctx.accounts.source.key().as_ref(),
                    &att.claim_hash,
                    &[att.bump],
                ])?;

                // Transfer fee to admin
                transfer_from_pda(&ctx.accounts.attestation, &ctx.accounts.admin_fee_receiver, fee, &ctx.accounts.system_program, &[
                    b"attest",
                    ctx.accounts.source.key().as_ref(),
                    &att.claim_hash,
                    &[att.bump],
                ])?;

                att.stake_lamports = 0;
                att.total_challenger_deposit = 0;
                att.attestor_claimed = true;
            },
            AttestationStatus::FinalizedSlashed => {
                // No payout to attestor
                att.attestor_claimed = true;
            },
            _ => {}
        }

        Ok(())
    }

    /// Challenger (a verifier with Verdict::Challenge) claims after slashing.
    /// Payout = deposit + pro‑rata share of attestor stake.
    pub fn claim_challenger(ctx: Context<ClaimChallenger>) -> Result<()> {
        let att = &mut ctx.accounts.attestation;
        let v = &mut ctx.accounts.verification;
        require!(att.status == AttestationStatus::FinalizedSlashed, TripleTErrors::WrongFinalState);
        require!(v.verdict == Verdict::Challenge, TripleTErrors::NotAChallenger);
        require!(!v.claimed, TripleTErrors::AlreadyClaimed);
        require!(v.attestation == att.key(), TripleTErrors::MismatchedAccounts);

        // Pro‑rata share
        let disputed_total = att.disputed_weight.max(1); // avoid div by zero
        let share_of_stake = (att.stake_lamports as u128)
            .saturating_mul(v.weight as u128)
            / (disputed_total as u128);
        let mut payout: u128 = v.deposit_lamports as u128 + share_of_stake;

        // Fee on earnings (exclude returning deposit)
        let engine = &ctx.accounts.engine;
        let earnings = share_of_stake;
        let fee = (earnings * engine.fee_bps as u128) / 10_000u128;
        payout = payout.saturating_sub(fee);

        // Transfer payout
        transfer_from_pda(&ctx.accounts.attestation, &ctx.accounts.challenger_receiver, payout as u64, &ctx.accounts.system_program, &[
            b"attest",
            ctx.accounts.source.key().as_ref(),
            &att.claim_hash,
            &[att.bump],
        ])?;
        // Transfer fee to admin
        transfer_from_pda(&ctx.accounts.attestation, &ctx.accounts.admin_fee_receiver, fee as u64, &ctx.accounts.system_program, &[
            b"attest",
            ctx.accounts.source.key().as_ref(),
            &att.claim_hash,
            &[att.bump],
        ])?;

        // Mark claimed
        v.claimed = true;
        Ok(())
    }
}

// ----------------------
// Helpers
// ----------------------

fn transfer_from_pda(
    pda_from: &Account<Attestation>,
    to: &AccountInfo,
    amount: u64,
    system_program: &Program<System>,
    seeds: &[&[u8]],
) -> Result<()> {
    if amount == 0 { return Ok(()); }
    let ix = anchor_lang::solana_program::system_instruction::transfer(
        &pda_from.key(),
        to.key,
        amount,
    );
    anchor_lang::solana_program::program::invoke_signed(
        &ix,
        &[
            pda_from.to_account_info(),
            to.clone(),
            system_program.to_account_info(),
        ],
        &[seeds],
    )?;
    Ok(())
}

// ----------------------
// Accounts & Data
// ----------------------

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq)]
pub enum AttestationStatus {
    Pending = 0,
    FinalizedValid = 1,
    FinalizedSlashed = 2,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq)]
pub enum Verdict {
    Support = 0,
    Challenge = 1,
}

#[account]
pub struct Engine {
    pub admin: Pubkey,
    pub min_attestor_stake: u64,
    pub min_challenge_deposit: u64,
    pub challenge_window_slots: u64,
    pub verify_weight_threshold: u32,
    pub fee_bps: u16,
    pub bump: u8,
}

impl Engine {
    pub const SPACE: usize = 8 + 32 + 8 + 8 + 8 + 4 + 2 + 1;
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct EngineParams {
    pub min_attestor_stake: u64,
    pub min_challenge_deposit: u64,
    pub challenge_window_slots: u64,
    pub verify_weight_threshold: u32,
    pub fee_bps: u16,
}

#[account]
pub struct Source {
    pub engine: Pubkey,
    pub authority: Pubkey,
    pub did: String,         // <= 128
    pub meta_uri: String,    // <= 200
    pub reputation: u64,
    pub slash_count: u32,
    pub bump: u8,
}

impl Source {
    pub const SPACE: usize = 8 + 32 + 32 + (4 + MAX_DID_LEN) + (4 + MAX_META_LEN) + 8 + 4 + 1;
}

#[account]
pub struct Attestation {
    pub engine: Pubkey,
    pub source: Pubkey,
    pub attestor: Pubkey,
    pub schema_id: u16,
    pub claim_hash: [u8; 32],
    pub uri: String, // <= 200
    pub created_slot: u64,
    pub finalization_slot: u64,
    pub status: AttestationStatus,
    pub stake_lamports: u64,
    pub total_challenger_deposit: u64,
    pub verified_weight: u32,
    pub disputed_weight: u32,
    pub attestor_claimed: bool,
    pub bump: u8,
}

impl Attestation {
    pub const SPACE: usize = 8
      + 32 + 32 + 32
      + 2 + 32
      + (4 + MAX_URI_LEN)
      + 8 + 8
      + 1
      + 8 + 8
      + 4 + 4
      + 1 + 1;
}

#[account]
pub struct Verification {
    pub attestation: Pubkey,
    pub verifier: Pubkey,
    pub verdict: Verdict,
    pub weight: u32,
    pub notes_hash: [u8; 32],
    pub deposit_lamports: u64,
    pub created_slot: u64,
    pub claimed: bool,
    pub bump: u8,
}

impl Verification {
    pub const SPACE: usize = 8 + 32 + 32 + 1 + 4 + 32 + 8 + 8 + 1 + 1;
}

// ----------------------
// Accounts Contexts
// ----------------------

#[derive(Accounts)]
#[instruction(params: EngineParams)]
pub struct InitializeEngine<'info> {
    #[account(
        init,
        payer = payer,
        space = Engine::SPACE,
        seeds = [b"engine", admin.key().as_ref()],
        bump
    )]
    pub engine: Account<'info, Engine>,

    /// CHECK: Funds rent
    #[account(mut)]
    pub payer: Signer<'info>,

    /// Admin who can upgrade params via program upgrade; stored for fees.
    pub admin: Signer<'info>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct RegisterSource<'info> {
    #[account(mut, has_one = admin @ TripleTErrors::Unauthorized)]
    pub engine: Account<'info, Engine>,

    #[account(
        init,
        payer = authority,
        space = Source::SPACE,
        seeds = [b"source", authority.key().as_ref()],
        bump
    )]
    pub source: Account<'info, Source>,

    #[account(mut)]
    pub authority: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(schema_id: u16, claim_hash: [u8;32], uri: String)]
pub struct SubmitAttestation<'info> {
    pub engine: Account<'info, Engine>,

    #[account(
        mut,
        seeds = [b"source", authority.key().as_ref()],
        bump = source.bump,
        constraint = source.engine == engine.key() @ TripleTErrors::MismatchedAccounts
    )]
    pub source: Account<'info, Source>,

    /// PDA that will hold the escrowed stake.
    #[account(
        init,
        payer = authority,
        space = Attestation::SPACE,
        seeds = [b"attest", source.key().as_ref(), &claim_hash],
        bump
    )]
    pub attestation: Account<'info, Attestation>,

    #[account(mut)]
    pub authority: Signer<'info>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct VerifyAttestation<'info> {
    pub engine: Account<'info, Engine>,

    #[account(
        seeds = [b"source", attestation.attestor.as_ref()],
        bump = source.bump,
        constraint = source.engine == engine.key() @ TripleTErrors::MismatchedAccounts
    )]
    pub source: Account<'info, Source>,

    #[account(
        mut,
        seeds = [b"attest", source.key().as_ref(), &attestation.claim_hash],
        bump = attestation.bump,
        constraint = attestation.source == source.key() @ TripleTErrors::MismatchedAccounts
    )]
    pub attestation: Account<'info, Attestation>,

    #[account(
        init,
        payer = verifier,
        space = Verification::SPACE,
        seeds = [b"verify", attestation.key().as_ref(), verifier.key().as_ref()],
        bump
    )]
    pub verification: Account<'info, Verification>,

    #[account(mut)]
    pub verifier: Signer<'info>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct FinalizeAttestation<'info> {
    pub engine: Account<'info, Engine>,

    #[account(
        mut,
        seeds = [b"attest", source.key().as_ref(), &attestation.claim_hash],
        bump = attestation.bump,
    )]
    pub attestation: Account<'info, Attestation>,

    #[account(
        seeds = [b"source", attestation.attestor.as_ref()],
        bump = source.bump,
    )]
    pub source: Account<'info, Source>,
}

#[derive(Accounts)]
pub struct ClaimAttestor<'info> {
    pub engine: Account<'info, Engine>,

    #[account(
        mut,
        seeds = [b"attest", source.key().as_ref(), &attestation.claim_hash],
        bump = attestation.bump,
    )]
    pub attestation: Account<'info, Attestation>,

    #[account(
        seeds = [b"source", attestation.attestor.as_ref()],
        bump = source.bump,
    )]
    pub source: Account<'info, Source>,

    /// CHECK: receiver for attestor refund/reward
    #[account(mut)]
    pub attestor_receiver: AccountInfo<'info>,

    /// CHECK: fee receiver (engine admin)
    #[account(mut, address = engine.admin @ TripleTErrors::Unauthorized)]
    pub admin_fee_receiver: AccountInfo<'info>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct ClaimChallenger<'info> {
    pub engine: Account<'info, Engine>,

    #[account(
        mut,
        seeds = [b"attest", source.key().as_ref(), &attestation.claim_hash],
        bump = attestation.bump,
    )]
    pub attestation: Account<'info, Attestation>,

    #[account(
        seeds = [b"source", attestation.attestor.as_ref()],
        bump = source.bump,
    )]
    pub source: Account<'info, Source>,

    #[account(
        mut,
        seeds = [b"verify", attestation.key().as_ref(), verification.verifier.as_ref()],
        bump = verification.bump,
    )]
    pub verification: Account<'info, Verification>,

    /// CHECK: receiver for challenger
    #[account(mut)]
    pub challenger_receiver: AccountInfo<'info>,

    /// CHECK: fee receiver (engine admin)
    #[account(mut, address = engine.admin @ TripleTErrors::Unauthorized)]
    pub admin_fee_receiver: AccountInfo<'info>,

    pub system_program: Program<'info, System>,
}

// ----------------------
// Events
// ----------------------
#[event]
pub struct AttestationSubmitted {
    pub attestation: Pubkey,
    pub source: Pubkey,
    pub attestor: Pubkey,
    pub schema_id: u16,
    pub claim_hash: [u8; 32],
    pub stake_lamports: u64,
    pub created_slot: u64,
    pub finalization_slot: u64,
}

#[event]
pub struct AttestationVerified {
    pub attestation: Pubkey,
    pub verifier: Pubkey,
    pub verdict: u8,
    pub weight: u32,
    pub deposit_lamports: u64,
}

#[event]
pub struct AttestationFinalized {
    pub attestation: Pubkey,
    pub status: u8,
    pub verified_weight: u32,
    pub disputed_weight: u32,
}

// ----------------------
// Errors
// ----------------------
#[error_code]
pub enum TripleTErrors {
    #[msg("String too long for allocated space.")]
    StringTooLong,
    #[msg("Stake below engine minimum.")]
    StakeTooLow,
    #[msg("Challenge deposit below minimum.")]
    DepositTooLow,
    #[msg("Attestation already finalized.")]
    AlreadyFinalized,
    #[msg("Finalization attempted before deadline.")]
    BeforeDeadline,
    #[msg("Not finalized.")]
    NotFinalized,
    #[msg("Already claimed.")]
    AlreadyClaimed,
    #[msg("Unauthorized.")]
    Unauthorized,
    #[msg("Accounts do not match.")]
    MismatchedAccounts,
    #[msg("Wrong final state for this action.")]
    WrongFinalState,
    #[msg("Not a challenger verification.")]
    NotAChallenger,
}