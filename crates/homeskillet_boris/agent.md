# agent.md - Homeskillet (Boris) Context

**Mission**: The Hands of operationTorque. High-performance WASM orchestration engine for executing Covenants.

## Core Directives
1.  **Performance Priority**: Code must be optimized for speed and memory efficiency. No unnecessary allocations.
2.  **Safety First**: Rust typing guarantees valid state transitions. `unwrap()` only when mathematically proven safe.
3.  **Strike Pattern**: Use parallel execution lanes (Zone-Based distribution) for maximum throughput.

## Boundaries
*   **Host**: Node.js via `wasm-bindgen`.
*   **Guest**: WebAssembly (WASM).
*   **Constraint**: No direct I/O (File/Network) from WASM unless bridged via Host Functions.

## Architecture
*   **Homeskillet**: The Orchestrator (Logic/Planning).
*   **Harmony**: The Simulator (Creativity/Prediction).
*   **Dual-Agent Pattern**: Homeskillet plans, Harmony simulates.
