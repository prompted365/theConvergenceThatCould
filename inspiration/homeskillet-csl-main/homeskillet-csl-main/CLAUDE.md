# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a unified AI orchestration system combining MLX model routing with Harpoon's multi-agent coordination. It implements a multi-tier MoE-aware LLM pipeline with covenant-based distributed development automation.

## Development Commands

```bash
# Initialize environment (install dependencies)
make init

# Build all targets
make build

# Run the HTTP service
make run
# or: cargo run -p service

# Run tests
make test
# Run a single test: cargo test -p <crate_name> <test_name>

# Format code
make fmt

# Build specific targets
make build-rs      # Rust components only
make build-py      # Python wheel (development)
make build-wasm    # WASM module
make wheel         # Production Python wheel

# Clean build artifacts
make clean
```

## Architecture

### Crate Structure
- **orchestrator**: Core routing logic and `InferenceEngine` trait
- **engine_pymlx**: MLX backend implementation using PyO3
- **service**: Unified Axum HTTP service with v1 and v2 endpoints
- **wasm_classifier**: Browser-deployable classification module
- **pyffi**: Python bindings exposing `init()`, `classify()`, `run()`
- **harpoon-core**: High-performance fragment processing engine (Rust)
- **harpoon_bridge**: Integration layer between MLX and Harpoon systems

### Two-Tier Pipeline
1. **Router** (Gemma-3-270M): Fast classification/extraction/summarization
2. **Reasoner** (Qwen3-30B-A3B): Complex reasoning tasks

The orchestrator routes requests based on complexity assessment, optimizing for cost/performance.

### Key Abstractions
- `InferenceEngine` trait in `orchestrator/src/lib.rs` - defines the interface for ML backends
- `Orchestrator` struct - manages routing between light and heavy models
- `ClassifyRequest`/`RunRequest` - API request types with built-in validation

### Configuration
Runtime configuration is loaded from `~/.orchestrator/config.yaml`:
- Model paths and parameters
- HostedAI integration settings
- Token/context limits
- Temperature and sampling parameters

## Testing Approach

Tests use workspace features and mock implementations. When testing:
- Use `cargo test --workspace` for all tests
- Individual crate tests: `cargo test -p orchestrator`
- Integration tests are in each crate's `tests/` directory

## Important Notes

- **Dual deployment**: Native (local MLX) or HostedAI (GPUaaS) modes
- **Covenant system**: Define reality→target state transformations for distributed development
- **Strike operations**: Automated PR creation across multiple repositories
- **Security**: Automatically redacts emails, phones, and API keys from outputs
- **Python integration**: Requires MLX and mlx-lm packages for native mode
- **WASM module**: Can be hosted with wasmtime or deployed to edge environments

## New v2 API Endpoints

- `POST /v2/process` - Unified processing with deployment choice
- `POST /v2/covenant` - Create work covenants
- `POST /v2/strike` - Execute repository strikes
- `GET /health` - Service health and capabilities