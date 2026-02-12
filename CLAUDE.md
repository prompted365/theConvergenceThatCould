# CLAUDE.md - Root Development Guide

**Welcome to operationTorque.** This guide covers the mechanics of working in the root directory.

## Repository Structure
*   `src/`: Main TypeScript/Node.js source (Fusion Core, Sunlink).
*   `crates/`: Rust source (Homeskillet WASM engine).
*   `intelligence-pipeline/`: Python/FastAPI web intelligence system (Crawlset).
*   `autonomous-agent/`: Python/Bash autonomous loops.
*   `cron/`: Scheduled tasks and integrations.
*   `docs/`: Canonical documentation and Whitepaper.

## Development Standards

### TypeScript (Node.js)
*   **Runtime**: Node 20+
*   **Style**: Strict typing, Functional where possible.
*   **Format**: Prettier + ESLint.
*   **Test**: Vitest / Jest.

### Rust (WASM)
*   **Toolchain**: nightly (required for some WASM features).
*   **Build**: `wasm-pack build --target nodejs`.
*   **Style**: `cargo fmt` + `clippy`.

### Python (Scripts/Agents)
*   **Style**: Black formatter, MyPy for types.
*   **Venv**: Maintain per-subdirectory venvs if needed.

## Key Commands
*   `npm run build`: Build the main TypeScript system.
*   `npm test`: Run unified test suite.
*   `cargo test`: Run Rust unit tests.
*   `./quickstart.sh`: Bootstrap the local environment.

## Documentation Reference
*   **Architecture**: `docs/WHITEPAPER.md` (The Source of Truth).
*   **Governance**: `CANON_INDEX.md`.
*   **Workflows**: `.agent/workflows/`.

**Note**: When traversing submodules (e.g., `intelligence-pipeline`), check their local `CLAUDE.md` for specific instructions.
