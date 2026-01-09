# QQ-Map (Pivot) — Perception Motif Engine (Rust)

This is a complete Rust codebase implementing the pivot from oncology motifs to **perception-protein space**:

- **Perception Motif Registry**: OR6A2/TAS2R38/OR7D4/TRPV1/FOXP2 analogs
- **NFS (Narrative Folding Signature)**: `spread_speed`, `consensus_elasticity`, `stability_half_life`
- **Actors**: amplifier_hunter, consensus_breaker, tolerance_escalator, cadence_mimic
- **UCoin**: policy (rate nudges) + mint gate (causality + fidelity)
- **Engine**: ingestion → NFS → actors → rate/mint loop

## Build & Run

```bash
cd qqmap_pivot
cargo run --bin qqmap_demo
```

## Test

```bash
cargo test
```

## Structure

- `src/perception.rs` — motif registry & mutations
- `src/nfs.rs`        — Narrative Folding Signature
- `src/telemetry.rs`  — lexical + market telemetry
- `src/actors.rs`     — strategy actors → trade signals
- `src/ucoin.rs`      — buffer + policy + minting
- `src/engine.rs`     — orchestration
- `src/main.rs`       — demo runner
- `src/lib.rs`        — module exports
- `tests/engine_tests.rs` — unit tests
