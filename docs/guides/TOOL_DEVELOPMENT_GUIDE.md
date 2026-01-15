# Tool Development Guide

**operationTorque Registry Pattern**

Version: 1.0.0
Organization: Prompted LLC

---

## Overview

This guide explains how to build tools for operationTorque using the **registry-first development pattern**. Tools are:

- **Self-contained** - Independent packages with their own dependencies
- **Self-describing** - Include manifest for automatic discovery
- **Language-agnostic** - Python, TypeScript, Rust, Go, MCP servers all supported
- **Pipeline-ready** - Composable via standard interfaces

---

## Quick Start

### 1. Choose Your Language

```bash
# Python tool
mkdir -p tools/python/my-tool

# TypeScript tool
mkdir -p tools/typescript/my-tool

# MCP server
mkdir -p tools/mcp/my-mcp-server
```

### 2. Create Tool Structure

**Python Example**:
```
tools/python/my-tool/
├── my_tool/              # Source code
│   ├── __init__.py
│   ├── core.py           # Main logic
│   └── cli.py            # CLI interface
├── tests/                # Test suite
│   └── test_core.py
├── TOOL_MANIFEST.json    # Self-description (required)
├── requirements.txt      # Dependencies
├── setup.py              # Package config
├── register.sh           # Registration script
└── README.md             # Documentation
```

**TypeScript Example**:
```
tools/typescript/my-tool/
├── src/
│   ├── index.ts          # Main exports
│   └── core.ts           # Core logic
├── tests/
│   └── core.test.ts
├── TOOL_MANIFEST.json    # Self-description (required)
├── package.json          # Dependencies
├── tsconfig.json
├── register.sh           # Registration script
└── README.md
```

### 3. Write TOOL_MANIFEST.json

This is the **most important file** - it makes your tool discoverable.

```json
{
  "$schema": "../../../registry/schemas/tool-manifest.schema.json",
  "id": "my-tool",
  "version": "1.0.0",
  "name": "My Awesome Tool",
  "description": "What this tool does and why it exists",
  "author": "Your Name",
  "license": "MIT",

  "runtime": {
    "language": "python",
    "minVersion": "3.8",
    "interpreter": "python3"
  },

  "capabilities": [
    "data-transformation",
    "text-processing",
    "export"
  ],

  "interfaces": {
    "cli": {
      "command": "python -m my_tool.cli",
      "args": ["<input>", "<output>"],
      "flags": {
        "--format": {
          "type": "string",
          "default": "json",
          "description": "Output format"
        }
      }
    },
    "python": {
      "module": "my_tool",
      "exports": [
        "process",
        "transform",
        "export_results"
      ]
    }
  },

  "inputs": {
    "type": "csv",
    "required_columns": ["id", "data"],
    "description": "Input data format"
  },

  "outputs": [
    {
      "type": "json",
      "name": "results.json",
      "schema": {
        "id": "string",
        "result": "object"
      }
    }
  ],

  "dependencies": {
    "python": ["pandas>=1.3.0"],
    "system": [],
    "tools": []
  },

  "tags": ["data", "transformation", "ml"],

  "metadata": {
    "repository": "https://github.com/prompted365/operationTorque",
    "documentation": "./README.md",
    "tests": "./tests/"
  }
}
```

### 4. Create Registration Script

```bash
#!/bin/bash
# register.sh

set -e

TOOL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REGISTRY_DIR="$(cd "$TOOL_DIR/../../../registry" && pwd)"
TOOL_MANIFEST="$TOOL_DIR/TOOL_MANIFEST.json"

echo "🔍 Registering tool with operationTorque Registry..."

# Extract tool ID
TOOL_ID=$(jq -r '.id' "$TOOL_MANIFEST")
TOOL_VERSION=$(jq -r '.version' "$TOOL_MANIFEST")
TOOL_NAME=$(jq -r '.name' "$TOOL_MANIFEST")

echo "  Tool: $TOOL_NAME"
echo "  ID: $TOOL_ID"
echo "  Version: $TOOL_VERSION"

# Copy manifest to registry/tools/
REGISTRY_TOOL_FILE="$REGISTRY_DIR/tools/$TOOL_ID.json"
mkdir -p "$REGISTRY_DIR/tools"
cp "$TOOL_MANIFEST" "$REGISTRY_TOOL_FILE"
echo "✓ Manifest copied to $REGISTRY_TOOL_FILE"

# Update central registry.json
REGISTRY_JSON="$REGISTRY_DIR/registry.json"

CURRENT_REGISTRY=$(cat "$REGISTRY_JSON")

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

UPDATED_REGISTRY=$(echo "$CURRENT_REGISTRY" | jq \
    --argjson tool "$TOOL_ENTRY" \
    '.tools = (.tools | map(select(.id != $tool.id)) + [$tool]) | .updated = (now | strftime("%Y-%m-%dT%H:%M:%SZ"))')

echo "$UPDATED_REGISTRY" | jq '.' > "$REGISTRY_JSON"
echo "✓ Registry updated"

# Install dependencies (Python)
if [[ -f "$TOOL_DIR/requirements.txt" ]]; then
    echo "📦 Installing dependencies..."
    pip install -q -r "$TOOL_DIR/requirements.txt" || echo "⚠️  Dependency install failed (use venv)"
fi

# Run tests
if [[ -d "$TOOL_DIR/tests" ]]; then
    echo "🧪 Running tests..."
    python -m pytest "$TOOL_DIR/tests/" -q || echo "⚠️  Some tests failed"
fi

echo "✅ $TOOL_NAME successfully registered!"
```

Make it executable:
```bash
chmod +x register.sh
```

### 5. Register Your Tool

```bash
cd tools/python/my-tool
./register.sh
```

---

## Design Principles

### 1. Single Responsibility

Each tool should do **one thing well**:

- ✅ `ner-engine` - Extract entities from text
- ✅ `csv-transformer` - Convert CSV formats
- ❌ `super-tool` - Do everything

### 2. Standard Interfaces

Support at least one interface:

- **CLI** - Best for cross-language, subprocess execution
- **Library** - Best for in-process, type-safe integration
- **API** - Best for remote, stateless services
- **MCP** - Best for AI agent tooling

### 3. Clear Inputs/Outputs

Document exactly what goes in and what comes out:

```json
"inputs": {
  "type": "csv",
  "required_columns": ["uuid", "content"],
  "description": "Document data"
},
"outputs": [
  {
    "type": "csv",
    "name": "results.csv",
    "schema": {
      "uuid": "string",
      "result": "object"
    }
  }
]
```

### 4. Semantic Capabilities

Use **semantic tags** for discovery:

```json
"capabilities": [
  "entity-extraction",     // What it does
  "text-classification",   // What it does
  "csv-export"             // What it produces
]
```

Pipelines can then find tools by capability:
```typescript
const nerTools = await registry.findByCapability('entity-extraction');
```

---

## Interface Guidelines

### CLI Interface

**Best for**: Cross-language compatibility, subprocess execution

```json
"cli": {
  "command": "python -m my_tool.cli",
  "args": ["<input>", "<output>"],
  "flags": {
    "--format": "string",
    "--verbose": "boolean"
  }
}
```

**Implementation**:
```python
# my_tool/cli.py
import sys
import argparse

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('input', help='Input file')
    parser.add_argument('output', help='Output directory')
    parser.add_argument('--format', default='json')
    parser.add_argument('--verbose', action='store_true')

    args = parser.parse_args()

    # Process
    result = process(args.input, args.output, args.format)

    # Output (JSON for parsing by pipelines)
    print(json.dumps(result))

if __name__ == '__main__':
    main()
```

### Python Library Interface

**Best for**: In-process, type-safe integration

```json
"python": {
  "module": "my_tool",
  "exports": [
    "process",
    "transform",
    "export_results"
  ]
}
```

**Implementation**:
```python
# my_tool/__init__.py
from .core import process, transform
from .export import export_results

__all__ = ['process', 'transform', 'export_results']
```

### TypeScript Library Interface

**Best for**: Native TypeScript integration

```json
"typescript": {
  "module": "my-tool",
  "exports": [
    "process",
    "transform"
  ]
}
```

**Implementation**:
```typescript
// src/index.ts
export { process } from './core';
export { transform } from './transform';
```

### API Interface

**Best for**: Remote services, HTTP-based tools

```json
"api": {
  "baseUrl": "http://localhost:3000",
  "endpoints": [
    {
      "path": "/process",
      "method": "POST",
      "input": "json",
      "output": "json"
    }
  ]
}
```

---

## Testing Requirements

### Minimum Test Coverage

- ✅ Unit tests for core logic
- ✅ Integration tests for interfaces
- ✅ Input validation tests
- ✅ Error handling tests

**Example** (Python with pytest):
```python
# tests/test_core.py
import pytest
from my_tool import process

def test_process_valid_input():
    result = process('input.csv', 'output/')
    assert result['success'] == True

def test_process_invalid_input():
    with pytest.raises(ValueError):
        process('invalid.csv', 'output/')
```

### Test During Registration

Your `register.sh` should run tests:
```bash
if [[ -d "tests" ]]; then
    echo "🧪 Running tests..."
    python -m pytest tests/ -q || {
        echo "❌ Tests failed, registration aborted"
        exit 1
    }
fi
```

---

## Dependencies

### Python Tools

Use `requirements.txt`:
```
pandas>=1.3.0
numpy>=1.21.0
```

Document in manifest:
```json
"dependencies": {
  "python": ["pandas>=1.3.0", "numpy>=1.21.0"],
  "system": [],
  "tools": []
}
```

### TypeScript Tools

Use `package.json`:
```json
{
  "dependencies": {
    "lodash": "^4.17.21"
  }
}
```

Document in manifest:
```json
"dependencies": {
  "npm": ["lodash@^4.17.21"],
  "tools": []
}
```

### Tool Dependencies

If your tool depends on **another tool**, declare it:
```json
"dependencies": {
  "tools": ["csv-transformer", "ner-engine"]
}
```

The registry will ensure dependencies are available.

---

## Performance Benchmarks

Document performance characteristics:

```json
"performance": {
  "benchmark": "1000 documents in < 5s",
  "scaling": "O(n) linear with input size",
  "memory": "< 500MB for 10k documents"
}
```

This helps pipeline authors understand resource requirements.

---

## Versioning

Follow **Semantic Versioning**:

- `1.0.0` → `1.0.1` - Bug fixes (backward compatible)
- `1.0.0` → `1.1.0` - New features (backward compatible)
- `1.0.0` → `2.0.0` - Breaking changes

Update manifest:
```json
"version": "1.1.0"
```

Re-register:
```bash
./register.sh
```

Pipelines can pin versions:
```json
{
  "tool": "my-tool@1.0.0"
}
```

---

## Example: Building a CSV Transformer

Let's build a complete tool from scratch.

### 1. Create Structure

```bash
mkdir -p tools/python/csv-transformer/csv_transformer
mkdir -p tools/python/csv-transformer/tests
```

### 2. Write Core Logic

```python
# csv_transformer/core.py
import pandas as pd

def transform(input_path, output_path, mapping):
    """
    Transform CSV columns according to mapping.

    Args:
        input_path: Path to input CSV
        output_path: Path to output CSV
        mapping: Dict mapping old column names to new names

    Returns:
        Dict with success status and stats
    """
    df = pd.read_csv(input_path)

    # Apply mapping
    df = df.rename(columns=mapping)

    # Save
    df.to_csv(output_path, index=False)

    return {
        'success': True,
        'rows': len(df),
        'columns': list(df.columns)
    }
```

### 3. Write CLI Interface

```python
# csv_transformer/cli.py
import sys
import json
import argparse
from .core import transform

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('input', help='Input CSV file')
    parser.add_argument('output', help='Output CSV file')
    parser.add_argument('--mapping', help='JSON mapping')

    args = parser.parse_args()

    mapping = json.loads(args.mapping)
    result = transform(args.input, args.output, mapping)

    print(json.dumps(result))

if __name__ == '__main__':
    main()
```

### 4. Write Tests

```python
# tests/test_core.py
import pytest
import pandas as pd
from csv_transformer import transform

def test_transform(tmp_path):
    # Create test CSV
    input_csv = tmp_path / 'input.csv'
    pd.DataFrame({'old_col': [1, 2, 3]}).to_csv(input_csv, index=False)

    # Transform
    output_csv = tmp_path / 'output.csv'
    result = transform(str(input_csv), str(output_csv), {'old_col': 'new_col'})

    # Verify
    assert result['success']
    assert result['rows'] == 3

    df = pd.read_csv(output_csv)
    assert 'new_col' in df.columns
```

### 5. Create Manifest

```json
{
  "$schema": "../../../registry/schemas/tool-manifest.schema.json",
  "id": "csv-transformer",
  "version": "1.0.0",
  "name": "CSV Transformer",
  "description": "Transform CSV columns with custom mappings",
  "author": "Prompted LLC",
  "license": "MIT",

  "runtime": {
    "language": "python",
    "minVersion": "3.8"
  },

  "capabilities": ["data-transformation", "csv-processing"],

  "interfaces": {
    "cli": {
      "command": "python -m csv_transformer.cli",
      "args": ["<input>", "<output>"],
      "flags": {
        "--mapping": "json"
      }
    }
  },

  "dependencies": {
    "python": ["pandas>=1.3.0"]
  },

  "tags": ["csv", "data", "transformation"]
}
```

### 6. Register

```bash
cd tools/python/csv-transformer
./register.sh
```

### 7. Use in Pipeline

```json
{
  "id": "normalize-data",
  "tool": "csv-transformer",
  "interface": "cli",
  "command": "python -m csv_transformer.cli {{stage.input.csv}} {{stage.output.csv}} --mapping '{\"old\": \"new\"}'",
  "inputs": ["fetch-data.output"],
  "outputs": {
    "csv": "normalized.csv"
  }
}
```

---

## Best Practices

### ✅ Do

- Write clear, focused tools
- Document inputs/outputs precisely
- Include comprehensive tests
- Use semantic versioning
- Add helpful error messages
- Support standard formats (CSV, JSON)
- Keep dependencies minimal

### ❌ Don't

- Build monolithic tools
- Hardcode paths or credentials
- Skip tests
- Break backward compatibility without major version bump
- Use proprietary formats
- Depend on unregistered tools

---

## Migration Pattern

### Moving Existing Code to Registry

1. **Identify the tool** - What does it do?
2. **Extract into tools/** - Move to proper directory
3. **Create manifest** - Describe capabilities
4. **Add interfaces** - CLI, library, or both
5. **Write tests** - Ensure it works standalone
6. **Register** - `./register.sh`
7. **Update consumers** - Use via registry

**Example**: Moving `src/fusion-core/ner.ts`

```bash
# Before
src/fusion-core/ner.ts  (hardcoded import)

# After
tools/typescript/ner-engine/  (registered tool)
```

---

## Summary

Building registry-first tools:

1. Create in `tools/<language>/<tool-name>/`
2. Write `TOOL_MANIFEST.json`
3. Implement at least one interface
4. Add comprehensive tests
5. Run `./register.sh`
6. Use in pipelines via registry

**Result**: Discoverable, composable, maintainable tools that slot seamlessly into operationTorque pipelines.

---

**Next Steps**:
- Read [REGISTRY_ARCHITECTURE.md](../REGISTRY_ARCHITECTURE.md)
- See [PIPELINE_GUIDE.md](./PIPELINE_GUIDE.md)
- Study reference implementation: `tools/python/ner-engine/`

---

**Author**: Prompted LLC
**Version**: 1.0.0
**Date**: January 2026
