#!/bin/bash
# Start Sunlink GPUaaS Adapter API Server

set -e

SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
PROJECT_DIR="$( cd "$SCRIPT_DIR/.." && pwd )"

cd "$PROJECT_DIR"

# Check if .env exists
if [ ! -f ".env" ]; then
    echo "❌ .env file not found"
    echo "   Copy .env.example and configure it first:"
    echo "   cp .env.example .env"
    exit 1
fi

# Load environment
set -a
source .env
set +a

# Check required variables
if [ -z "$CLOUDFLARE_ACCOUNT_ID" ] && [ -z "$HOSTED_AI_ADMIN_TOKEN" ]; then
    echo "⚠️  Warning: Neither Cloudflare nor Hosted.AI credentials found"
    echo "   GPU provider will not work until credentials are set"
fi

# Build if needed
if [ ! -d "dist" ]; then
    echo "Building TypeScript..."
    npm run build
fi

# Start Sunlink adapter
echo "Starting Sunlink GPUaaS Adapter..."
echo "Provider: ${GPU_PROVIDER:-cloudflare}"
echo "Port: ${SUNLINK_ADAPTER_PORT:-3001}"
echo ""

node dist/src/sunlink-adapter/api-server.js
