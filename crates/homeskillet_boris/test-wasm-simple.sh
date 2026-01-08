#!/bin/bash

# Simple test build for WASM
set -e

echo "Testing simple WASM build..."
export PATH="$HOME/.cargo/bin:$PATH"

cd /Users/breydentaylor/operationTorque/crates/homeskillet_boris

# Build with WASM target
cargo build --target wasm32-unknown-unknown --features wasm --release

echo "✅ WASM build successful!"
echo "Output: target/wasm32-unknown-unknown/release/homeskillet_boris.wasm"