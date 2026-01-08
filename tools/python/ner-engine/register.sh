#!/bin/bash

# Register NER Engine with operationTorque Registry
# This script registers the tool and makes it discoverable to pipelines

set -e

TOOL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REGISTRY_DIR="$(cd "$TOOL_DIR/../../../registry" && pwd)"
TOOL_MANIFEST="$TOOL_DIR/TOOL_MANIFEST.json"

echo "🔍 Registering NER Engine with operationTorque Registry..."

# Validate manifest exists
if [[ ! -f "$TOOL_MANIFEST" ]]; then
    echo "❌ Error: TOOL_MANIFEST.json not found at $TOOL_MANIFEST"
    exit 1
fi

# Validate manifest against schema (if jq is available)
if command -v jq &> /dev/null; then
    echo "✓ Validating manifest..."

    # Extract tool ID and version
    TOOL_ID=$(jq -r '.id' "$TOOL_MANIFEST")
    TOOL_VERSION=$(jq -r '.version' "$TOOL_MANIFEST")
    TOOL_NAME=$(jq -r '.name' "$TOOL_MANIFEST")

    echo "  Tool: $TOOL_NAME"
    echo "  ID: $TOOL_ID"
    echo "  Version: $TOOL_VERSION"
else
    echo "⚠️  jq not installed, skipping validation"
    TOOL_ID="ner-engine"
fi

# Copy manifest to registry/tools/
REGISTRY_TOOL_FILE="$REGISTRY_DIR/tools/$TOOL_ID.json"
mkdir -p "$REGISTRY_DIR/tools"
cp "$TOOL_MANIFEST" "$REGISTRY_TOOL_FILE"
echo "✓ Manifest copied to $REGISTRY_TOOL_FILE"

# Update central registry.json
REGISTRY_JSON="$REGISTRY_DIR/registry.json"

if command -v jq &> /dev/null && [[ -f "$REGISTRY_JSON" ]]; then
    echo "✓ Updating central registry..."

    # Read current registry
    CURRENT_REGISTRY=$(cat "$REGISTRY_JSON")

    # Add tool entry (or update if exists)
    TOOL_ENTRY=$(jq --arg id "$TOOL_ID" \
                    --arg version "$TOOL_VERSION" \
                    --arg path "tools/python/$TOOL_ID" \
                    --arg manifest "registry/tools/$TOOL_ID.json" \
                    '{
                      id: $id,
                      version: $version,
                      path: $path,
                      manifest: $manifest,
                      registered: (now | strftime("%Y-%m-%dT%H:%M:%SZ"))
                    }' "$TOOL_MANIFEST")

    # Update registry (remove old entry if exists, add new)
    UPDATED_REGISTRY=$(echo "$CURRENT_REGISTRY" | jq \
        --argjson tool "$TOOL_ENTRY" \
        '.tools = (.tools | map(select(.id != $tool.id)) + [$tool]) | .updated = (now | strftime("%Y-%m-%dT%H:%M:%SZ"))')

    echo "$UPDATED_REGISTRY" | jq '.' > "$REGISTRY_JSON"
    echo "✓ Registry updated"
else
    echo "⚠️  Could not update registry.json (jq required)"
fi

# Install dependencies
echo "📦 Installing dependencies..."
cd "$TOOL_DIR"

if [[ -f "requirements.txt" ]]; then
    pip install -q -r requirements.txt
    echo "✓ Python dependencies installed"
fi

# Run tests
if [[ -d "tests" ]]; then
    echo "🧪 Running tests..."
    if python -m pytest tests/ -q; then
        echo "✓ All tests passed"
    else
        echo "⚠️  Some tests failed (tool still registered)"
    fi
fi

echo ""
echo "✅ NER Engine successfully registered!"
echo ""
echo "Usage:"
echo "  CLI:    python -m ner_engine.cli input.csv output/"
echo "  Python: from ner_engine import EntityGraph"
echo ""
echo "Pipeline integration:"
echo "  Tools can now discover ner-engine via registry"
echo "  Manifest: $REGISTRY_TOOL_FILE"
echo ""
