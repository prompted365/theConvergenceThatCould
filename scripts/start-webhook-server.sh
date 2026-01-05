#!/bin/bash

# operationTorque Webhook Server Startup Script

set -e

SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
PROJECT_DIR="$( cd "$SCRIPT_DIR/.." && pwd )"

cd "$PROJECT_DIR"

echo "=== operationTorque Webhook Server ==="
echo

# Check if .env exists
if [ ! -f .env ]; then
    echo "⚠️  .env file not found!"
    echo "Creating from .env.example..."
    cp .env.example .env
    echo "Please edit .env with your actual credentials"
    exit 1
fi

# Check if built
if [ ! -d dist ]; then
    echo "Building TypeScript..."
    npm run build
fi

# Create log directories
mkdir -p webhook-logs
mkdir -p audit-logs/pending
mkdir -p audit-logs/completed
mkdir -p audit-logs/meta-learning
mkdir -p monitoring-logs

# Start server
echo "Starting webhook server..."
echo "Logs: webhook-logs/"
echo "Metrics: http://localhost:3000/metrics"
echo "Health: http://localhost:3000/health"
echo

node dist/webhook/index.js
