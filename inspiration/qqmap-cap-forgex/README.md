# ubiq-qqmap (v0.2, Rust foreman)

Qwen foreman (Axum) + minted 128-agent swarm scaffolding with trust scoring, UCoin mint policy, SuperMe profile, and WASM worker stub.
This is a workspace intended to compile with stable Rust (1.78+).

## Quickstart

```bash
# 0) Prereqs
# - Rust toolchain (stable), wasm-pack for WASM, Node (optional for wasm serve)
# - Linux/macOS recommended

# 1) Build workspace
cargo build --workspace

# 2) Run foreman (Axum API on :8080)
cargo run -p orchestrator-qwen

# In another shell: try endpoints
curl -sX POST localhost:8080/foreman/rate | jq
curl -sX POST localhost:8080/foreman/coordinate -H 'Content-Type: application/json' -d '{"pattern_id":"btc_momentum_v3"}' | jq
curl -sX POST localhost:8080/foreman/mint | jq
curl -s localhost:8080/metrics

# 3) Build WASM worker (optional demo stub)
cd packages/swarm-gemma-worker && wasm-pack build --target web --release
```

## Structure
- `packages/orchestrator-qwen`: Axum foreman service with endpoints, trust integration, mint policy calls, ubiqlabel anchors.
- `packages/trust-layer-rs`: Trust scoring crate (scientific + emotional + unified T).
- `packages/ucoin-mint-policy`: Policy math for minting and reserves.
- `packages/superme`: SuperMe investor schema/types + simple JSON helpers.
- `packages/swarm-gemma-worker`: WASM stub that would run per-agent specializations (not a workspace member; build with wasm-pack).
- `protocol/`: JSON/YAML/proto schemas for interop.
- `deploy/`: k8s manifests & Dockerfiles.
- `scripts/`: helper scripts.
