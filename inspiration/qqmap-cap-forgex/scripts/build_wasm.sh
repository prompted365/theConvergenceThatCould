#!/usr/bin/env bash
set -euo pipefail
cd packages/swarm-gemma-worker
if ! command -v wasm-pack >/dev/null 2>&1; then
  echo "Install wasm-pack: https://rustwasm.github.io/wasm-pack/installer/"
  exit 1
fi
wasm-pack build --target web --release
echo "✅ WASM build complete."
