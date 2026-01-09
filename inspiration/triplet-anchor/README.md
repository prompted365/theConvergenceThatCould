# TripleT (Trust‑thru‑Transparency) Engine — Solana (Anchor/Rust)

A minimal, production‑style Solana program that anchors an **attestation + verification + challenge** flow for transparency,
with staking, slashing, and claimable payouts. It is purpose‑built to backstop *trust via verifiable transparency* rather than
black‑box signals.

## Key Ideas
- **Attestors** stake lamports and submit a claim hash + URI (e.g., Arweave/IPFS).
- **Verifiers** either *support* or *challenge* within a challenge window. Challenges require a deposit.
- After the window, the attestation is **finalized**:
  - If valid (enough support weight >= threshold and >= disputes), the attestor claims: *stake + challenger deposits* (minus fee).
  - If slashed, **challengers** claim: *their deposit + pro‑rata share of the attestor stake* (minus fee on earnings).
- Rich **events** are emitted for off‑chain indexers and dashboards.

## Build & Test
```bash
anchor --version           # Requires Anchor CLI
solana --version           # Solana CLI

cd triplet_anchor
anchor build
anchor test
```

## Accounts
- `Engine` — global parameters (admin, fee_bps, challenge window, minimums).
- `Source` — attestor identity (authority + DID + metadata URI).
- `Attestation` — escrow account with claim, stake, and aggregate weights.
- `Verification` — one per (attestation, verifier), with verdict and deposit.


## Instruction Flow (happy path)
1. `initialize_engine` — set min stake, min challenge deposit, challenge window, fee_bps, support weight threshold.
2. `register_source` — create a source (attestor identity).
3. `submit_attestation(schema_id, claim_hash, uri, stake_lamports)` — post claim and escrow stake to the PDA.
4. `verify_attestation(verdict, weight, notes_hash, deposit_lamports)` — support (no deposit) or challenge (deposit required).
5. `finalize_attestation` — after `challenge_window_slots` elapse, mark Valid or Slashed.
6. `claim_attestor` / `claim_challenger` — settle payouts.

## Notes
- This is an MVP with clear, auditable rules. Extend with token rewards, ZK proof verification, oracles, etc.
- All values are lamports; fees go to the `engine.admin` address.
- URIs should point to signed provenance bundles (e.g., content hash, signatures, timestamps).
- **Security:** review PDA seeds, rent‑exemption, re‑entrancy via CPI, overflow checks, and access control before mainnet.