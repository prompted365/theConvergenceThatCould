# TripleT Anchor Program (with Limits & Secure Claims)

**New in this build**
- On-chain **per-source rate limit** (window in slots + max attestations).
- **Secure claim** flows: only the actual attestor/challenger signer can receive payouts.
- `update_engine` to modify params or pause.

## Quickstart
```bash
anchor build
anchor test
```

## Engine Params
- `min_attestor_stake`, `min_challenge_deposit`
- `challenge_window_slots`
- `verify_weight_threshold`
- `fee_bps`
- `per_source_window_slots`
- `per_source_max_attestations`
- `paused`