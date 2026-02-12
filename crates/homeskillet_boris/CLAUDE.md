# CLAUDE.md - Homeskillet Development

**Location**: `crates/homeskillet_boris`
**Stack**: Rust (Nightly), WebAssembly, wasm-bindgen

## Structure
*   `src/lib.rs`: WASM entry point.
*   `src/engine/`: Core orchestration logic (Homeskillet).
*   `src/simulator/`: Harmony simulation logic.
*   `tests/`: Rust integration tests.

## Development Patterns
*   **Error Handling**: Use `Result<T, JsValue>` for functions exposed to JS.
*   **Serialization**: Use `serde` and `serde-wasm-bindgen` for data exchange.
*   **State**: Use `RefCell` or `Mutex` strictly for interior mutability if needed (avoid if possible).

## Commands
*   `wasm-pack build --target nodejs`: Build for Node.js runtime.
*   `cargo test`: Run Rust unit tests.
*   `cargo clippy`: Lint code.

## Integration
*   Imported in Node.js via: `import * as boris from 'homeskillet_boris';`
*   Requires `experimental-wasm-modules` flag in Node depending on version.
