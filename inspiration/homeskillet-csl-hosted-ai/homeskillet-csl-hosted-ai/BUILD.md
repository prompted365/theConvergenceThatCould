# Build and Development Guide

## \ud83c\udf89 Successfully Resolved Build Issues

After resolving PyO3 linking conflicts, the build process is now reliable and straightforward. This guide covers all build modes and development workflows.

## Quick Start

```bash
# Clone and immediately run (no setup required)
git clone https://github.com/prompted365/homeskillet-oa4-rs.git
cd homeskillet-oa4-rs
make run

# That's it! Service runs on http://localhost:8080
```

## Build Modes Overview

| Mode | Command | Python Required | Use Case |
|------|---------|----------------|----------|
| **Lightweight** | `make run` | ❌ No | Production deployment |
| **Full Development** | `make init && make build` | ✅ Yes | Full feature development |
| **Python Extension** | `make build-py` | ✅ Yes | Python integration |
| **WASM** | `make build-wasm` | ❌ No | Browser/edge deployment |

## Prerequisites

### Required (All Modes)
- **Rust 1.70+**: `curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh`

### Optional (Full Development Mode)
- **Python 3.8+**: For PyMLX and Python extension features
- **Apple Silicon**: For MLX inference (Apple Silicon optimized)

## Makefile Targets

### \ud83c\udfc3 Quick Development
```bash
make run         # Build and run service (lightweight mode)
make test        # Run all tests
make fmt         # Format code
make clean       # Clean all artifacts
```

### \ud83d\udd27 Full Development Setup
```bash
make init        # Install Python deps, wasm-pack, maturin
make build       # Build everything (Rust + Python + WASM)
make build-rs    # Build only Rust components
make build-py    # Build Python extension (maturin develop)
make build-wasm  # Build WASM classifier
make wheel       # Build Python wheel for distribution
```

## Detailed Build Instructions

### 1. Lightweight Mode (Production Ready)

**\u2705 This mode now works perfectly without any Python dependencies!**

```bash
# Option A: Quick run
make run

# Option B: Manual build and run
cargo build --release -p service
./target/release/service

# Option C: Individual components
cargo build -p service           # HTTP API server
cargo build -p orchestrator      # Core orchestration (no PyMLX)
cargo build -p harpoon-core       # Fusion engine (no Python features)
cargo build -p harpoon_bridge     # Multi-agent coordination
cargo build -p mcp_server         # MCP server
cargo build -p wasm_classifier    # WASM classifier
```

**What you get:**
- \u2705 HTTP API service on port 8080
- \u2705 Health checks and monitoring
- \u2705 HostedAI cloud GPU integration
- \u2705 Mock inference engines for testing
- \u2705 WASM classifier support
- \u2705 **No Python linking issues**

### 2. Full Development Mode

**For complete feature development including PyMLX inference:**

```bash
# Step 1: Set up development environment
make init

# This installs:
# - Python virtual environment (.venv)
# - MLX and MLX-LM (Apple Silicon)
# - Maturin (Python extension builder)
# - wasm-pack (WASM compiler)

# Step 2: Build everything
make build

# This builds:
# - All Rust components
# - Python extension module (editable install)
# - WASM classifier
```

**Detailed init process:**
```bash
# Manual equivalent of 'make init'
python3 -m venv .venv
source .venv/bin/activate
pip install -U pip
pip install mlx mlx-lm          # Apple Silicon only
pip install maturin==1.*       # Python extension builder
cargo install wasm-pack        # WASM toolchain
```

### 3. Python Extension Development

**For Python integration and Jupyter notebook usage:**

```bash
# Build and install Python extension
make build-py

# Or manually:
cd crates/pyffi
maturin develop

# Use in Python:
python3 -c "import homeskillet_oa4_rs; print('Success!')"
```

**Creating distributable wheel:**
```bash
make wheel

# Output: crates/pyffi/target/wheels/*.whl
pip install crates/pyffi/target/wheels/homeskillet_oa4_rs-*.whl
```

### 4. WASM Development

**For browser/edge deployment:**

```bash
# Build WASM classifier
make build-wasm

# Or manually:
cd crates/wasm_classifier
wasm-pack build --release --target web

# Output: crates/wasm_classifier/pkg/
# Use in web apps, Node.js, etc.
```

## Feature Flags and Configuration

### Cargo Features

```toml
# In Cargo.toml files
[features]
default = []                                    # Lightweight by default
pymlx = ["orchestrator/pymlx", "engine_pymlx"]  # Enable PyMLX inference
python = ["pyo3/extension-module"]              # Python extension mode
wasm = ["wasm-bindgen"]                         # WASM support
```

### Environment Variables

```bash
# Service Configuration
export SERVICE_HOST=0.0.0.0
export SERVICE_PORT=8080

# HostedAI Integration (optional)
export HOSTED_AI_BASE_URL=https://api.hosted.ai
export HOSTED_AI_API_KEY=your-api-key
export HOSTED_AI_POOL_ID=gpu-pool-1
export HOSTED_AI_OVERCOMMIT=true

# Development/Debugging
export RUST_LOG=debug
export RUST_BACKTRACE=1
```

## Workspace Structure

```
homeskillet-oa4-rs/
├── Cargo.toml           # Workspace root
├── Makefile             # Build automation
├── .venv/               # Python virtual environment (after make init)
│
├── crates/
│   ├── service/         # 🌐 HTTP API (Python-free)
│   ├── orchestrator/    # 🧠 Core orchestration
│   ├── harpoon-core/    # ⚡ Fusion engine (dual-mode)
│   ├── harpoon_bridge/  # 🌉 Multi-agent coordination (Python-free)
│   ├── engine_pymlx/    # 🐍 MLX inference (Python-only)
│   ├── pyffi/           # 🔗 Python bindings (Python-only)
│   ├── mcp_server/      # 📡 MCP server
│   ├── wasm_classifier/ # 🕸️ WASM classifier
│   └── resources/       # 📦 MCP resources
│
├── target/              # Rust build artifacts
├── docs/                # Documentation
└── k8s/                 # Kubernetes manifests
```

## Testing Strategy

### Unit Tests
```bash
# All tests
make test
# or
cargo test --workspace

# Specific crate tests
cargo test -p service
cargo test -p orchestrator  
cargo test -p harpoon-core --features python
```

### Integration Tests
```bash
# Run integration tests with logging
cargo test --test "*" -- --nocapture

# Test with different feature combinations
cargo test -p orchestrator --no-default-features
cargo test -p orchestrator --features pymlx
```

### Python Tests
```bash
# After building Python extension
make build-py

# Run Python tests
python3 -m pytest crates/pyffi/tests/
```

### WASM Tests
```bash
# Test WASM in headless browser
wasm-pack test crates/wasm_classifier --headless --firefox
```

## Troubleshooting Build Issues

### Common Problems and Solutions

#### 1. PyO3 Linking Conflicts (RESOLVED \u2705)
**Problem**: Multiple PyO3 modes causing linker errors
**Solution**: Architecture now separates concerns cleanly

```bash
# This now works without issues:
cargo build -p service
```

#### 2. Missing Python Dependencies
**Problem**: PyMLX features failing
**Solution**: 
```bash
# Install Python dependencies
make init

# Or manually:
pip install mlx mlx-lm  # Apple Silicon only
```

#### 3. WASM Build Failures
**Problem**: wasm-pack not found
**Solution**:
```bash
# Install wasm-pack
cargo install wasm-pack

# Or use make init
make init
```

#### 4. Rust Version Issues
**Problem**: Old Rust version
**Solution**:
```bash
# Update Rust
rustup update

# Verify version (need 1.70+)
rustc --version
```

### Debugging Build Issues

```bash
# Clean everything and start fresh
make clean
cargo clean

# Verbose build output
cargo build -p service -v

# Check dependencies
cargo tree -p service

# Test individual components
cargo check -p service
cargo check -p orchestrator --no-default-features
cargo check -p harpoon-core --no-default-features
```

## Development Workflow

### 1. Daily Development
```bash
# Start development session
make run          # Start service in background

# Make code changes...

# Test changes
make test

# Format code  
make fmt
```

### 2. Adding New Features
```bash
# Create feature branch
git checkout -b feature/new-feature

# Make changes to code
# Update tests
# Build and test
make build
make test

# Commit and push
git add .
git commit -m "Add new feature"
git push origin feature/new-feature
```

### 3. Python Integration Development
```bash
# Set up Python development
make init
make build-py

# Test Python integration
python3 -c "import homeskillet_oa4_rs; homeskillet_oa4_rs.init()"

# Develop with hot reload
# Changes to Rust code require: make build-py
```

### 4. WASM Development
```bash
# Build WASM
make build-wasm

# Test in browser
cd crates/wasm_classifier/pkg
python3 -m http.server 8000
# Open http://localhost:8000
```

## Performance Optimization

### Build Performance
```bash
# Parallel builds
export CARGO_BUILD_JOBS=8

# Use faster linker (macOS)
export RUSTFLAGS="-C link-arg=-fuse-ld=lld"

# Incremental compilation (development)
export CARGO_INCREMENTAL=1
```

### Runtime Performance
```bash
# Release builds
cargo build --release

# Profile-guided optimization
export RUSTFLAGS="-C profile-generate"
cargo build --release
# Run workload...
export RUSTFLAGS="-C profile-use"
cargo build --release
```

## Continuous Integration

### GitHub Actions Example
```yaml
name: Build and Test

on: [push, pull_request]

jobs:
  test-lightweight:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v3
    - uses: actions-rs/toolchain@v1
      with:
        toolchain: stable
    - name: Test lightweight mode
      run: |
        cargo build -p service
        cargo test --workspace
        
  test-full:
    runs-on: macos-latest  # For MLX support
    steps:
    - uses: actions/checkout@v3
    - uses: actions/setup-python@v4
      with:
        python-version: '3.9'
    - name: Full build test
      run: |
        make init
        make build
        make test
```

## Editor/IDE Setup

### VS Code
```json
// .vscode/settings.json
{
    "rust-analyzer.cargo.features": ["python"],
    "rust-analyzer.checkOnSave.command": "clippy",
    "python.defaultInterpreterPath": "./.venv/bin/python"
}
```

### Vim/Neovim
```lua
-- Using rust-tools.nvim
require('rust-tools').setup({
  tools = {
    cargo = {
      allFeatures = false,
      features = {"python"}
    }
  }
})
```

## Contributing Guidelines

### Before Submitting PRs

1. **Test all modes**:
   ```bash
   # Test lightweight mode
   cargo build -p service
   
   # Test full mode (if on Apple Silicon)
   make init && make build
   ```

2. **Format code**: `make fmt`

3. **Run tests**: `make test`

4. **Update documentation** if adding new features

5. **Verify no Python dependency leakage** in service layer

This comprehensive build system ensures reliable development and deployment across all supported modes while maintaining the clean architecture separation that resolved our PyO3 conflicts.