#!/bin/bash
# Run comprehensive test suite for unified orchestrator

set -e

echo "🧪 Running Unified Orchestrator Test Suite"
echo "========================================="

# Set test environment
export RUST_LOG=info,harpoon_bridge=debug,mcp_server=debug
export MCP_CONFIG=tests/test_config.yaml

# Unit tests
echo ""
echo "📦 Running unit tests..."
cargo test --workspace --lib -- --nocapture

# Integration tests
echo ""
echo "🔗 Running integration tests..."
cargo test --test covenant_cocreation_test -- --nocapture

# E2E tests
echo ""
echo "🌐 Running end-to-end tests..."
cargo test --test full_system_test -- --nocapture

# Smoke tests
echo ""
echo "💨 Running smoke tests..."
cargo test smoke_test -- --nocapture

# MCP CLI test
echo ""
echo "📡 Testing MCP CLI..."
cargo build --bin mcp-cli --release
echo '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocol_version":"2025-03-26","capabilities":["tools"],"client_info":{"name":"test","version":"1.0"}}}' | timeout 2 ./target/release/mcp-cli --verbose || true

echo ""
echo "✅ All tests completed!"