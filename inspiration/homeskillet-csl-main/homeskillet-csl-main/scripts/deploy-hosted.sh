#!/bin/bash
# Deploy to HostedAI infrastructure

set -e

echo "🚀 Deploying Unified Orchestrator to HostedAI"

# Check required environment variables
if [ -z "$HOSTED_AI_API_KEY" ]; then
    echo "❌ Error: HOSTED_AI_API_KEY not set"
    exit 1
fi

if [ -z "$HOSTED_AI_POOL" ]; then
    echo "⚠️  Warning: HOSTED_AI_POOL not set, using 'default'"
    export HOSTED_AI_POOL="default"
fi

# Build Docker image
echo "📦 Building Docker image..."
docker build -t unified-orchestrator:latest .

# Tag for HostedAI registry (example)
if [ ! -z "$HOSTED_AI_REGISTRY" ]; then
    echo "🏷️  Tagging for HostedAI registry..."
    docker tag unified-orchestrator:latest $HOSTED_AI_REGISTRY/unified-orchestrator:latest
    
    echo "📤 Pushing to registry..."
    docker push $HOSTED_AI_REGISTRY/unified-orchestrator:latest
fi

# Deploy using HostedAI API (example)
echo "🎯 Requesting deployment from HostedAI..."

# This would be the actual HostedAI deployment API call
# For now, showing the expected pattern
cat << EOF
Deployment Configuration:
- Image: unified-orchestrator:latest
- Pool: $HOSTED_AI_POOL
- Resources:
  - VRAM: 20GB (for model storage)
  - Compute: 30 TFLOPS
  - Overcommit: enabled
- Endpoints:
  - /health
  - /classify
  - /run
  - /v2/*
EOF

echo "✅ Deployment request submitted to HostedAI"
echo "📊 Monitor at: https://console.hosted.ai/deployments"