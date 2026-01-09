#!/bin/bash
# Setup isolated venv for NER Engine

set -e

TOOL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VENV_DIR="$TOOL_DIR/.venv"

echo "🔧 Setting up NER Engine virtual environment..."

# Remove existing venv if present
if [[ -d "$VENV_DIR" ]]; then
    echo "  Removing existing venv..."
    rm -rf "$VENV_DIR"
fi

# Create venv
echo "  Creating venv..."
python3 -m venv "$VENV_DIR"

# Activate venv
source "$VENV_DIR/bin/activate"

# Upgrade pip
echo "  Upgrading pip..."
pip install --upgrade pip -q

# Install dependencies
if [[ -f "$TOOL_DIR/requirements.txt" ]]; then
    echo "  Installing dependencies..."
    pip install -r "$TOOL_DIR/requirements.txt" -q
fi

# Install tool in editable mode
if [[ -f "$TOOL_DIR/setup.py" ]]; then
    echo "  Installing ner_engine package..."
    pip install -e "$TOOL_DIR" -q
fi

echo "✅ Virtual environment ready at: $VENV_DIR"
echo ""
echo "Activate with:"
echo "  source $VENV_DIR/bin/activate"
echo ""
echo "Run NER engine:"
echo "  $VENV_DIR/bin/python -m ner_engine.cli <input.csv> <output_dir>"
