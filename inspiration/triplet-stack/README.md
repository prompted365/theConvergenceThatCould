# TripleT Stack — Execute in Full

This repo contains:
1. **Anchor program** with on-chain limits + secure claims (`anchor/`)
2. **Indexer** that listens to program events, persists to Postgres, and publishes to Redis Streams (`services/triplet-indexer`)
3. **Worker** that automates attestor claims on finalization (`services/triplet-worker`)
4. **Docker Compose** for Postgres/Redis and Node services

> You still run the Solana validator + Anchor deploy locally (or point to your cluster). The Compose services connect to your RPC.

## Prereqs
- Solana CLI & Anchor CLI
- Docker & Docker Compose
- Node 20.x

## 0) Build & deploy program (localnet)
```bash
cd anchor
anchor build
anchor localnet # in a separate terminal, or `solana-test-validator`
# new terminal:
anchor deploy
```

Derive **ENGINE_PDA** you created via `initialize_engine` (seed = ["engine", admin_pubkey]).

## 1) Configure environment
Create a `.env` at the repo root with (example):
```
RPC_URL=http://127.0.0.1:8899
WS_URL=ws://127.0.0.1:8900
PROGRAM_ID=TRiPLet111111111111111111111111111111111111

ENGINE_ADMIN_PUBKEY=<your-admin-pubkey>
ENGINE_PDA=<derived-engine-pda>
ATTESTOR_KEYPAIR=[<64-byte-secret-array>]  # only if you want auto-claim for that attestor
```

## 2) Bring up infra
```bash
docker compose up -d postgres redis
docker compose up indexer worker
```

- **Indexer** migrates DB, subscribes to logs, publishes to `triplet:events` stream.
- **Worker** consumes from stream and auto-calls `claimAttestor` when:
  - `AttestationFinalized.status == FinalizedValid`
  - `attestation.attestor == ATTESTOR_KEYPAIR.publicKey`

## 3) On-chain limits (configured at init)
- `per_source_window_slots`: number of slots in a window.
- `per_source_max_attestations`: max attestations per `Source` in that window.
- `min_attestor_stake`, `min_challenge_deposit`
- `verify_weight_threshold`, `fee_bps`, `paused`

## 4) Operational limits (off-chain)
- Worker throttles by process-level (set `CONCURRENCY`, `MAX_TX_PER_MINUTE` in worker code if you extend).
- Redis Streams guarantees at-least-once; idempotent writes via unique DB constraint `(signature, idx, event_type)`.

## 5) Extending
- Add Kafka instead of Redis by replacing publisher/consumer.
- Add dashboard: tail Postgres `events` and join with on-chain lookups.
- To auto-claim for challengers, each challenger runs a worker with their key.

## Security
- Payout receivers are **signers** (no arbitrary receiver accounts).
- Admin fee must equal `engine.admin`.
- Rate-limit enforced on-chain.

## Dev tips
- Ensure your RPC supports WebSocket logs for `onLogs`.
- If IDL not found at `anchor/target/idl/...`, the services use a bundled IDL that matches this source.