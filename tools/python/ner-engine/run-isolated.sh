#!/bin/bash
# Run NER engine in isolated venv with staging and file tagging

set -e

TOOL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VENV_DIR="$TOOL_DIR/.venv"
STAGING_DIR="$TOOL_DIR/.staging"
TIMESTAMP=$(date +%Y%m%d-%H%M%S)
RUN_ID=$(uuidgen | tr '[:upper:]' '[:lower:]' | cut -d'-' -f1)

# Check venv exists
if [[ ! -d "$VENV_DIR" ]]; then
    echo "❌ Virtual environment not found. Run ./setup-venv.sh first"
    exit 1
fi

# Parse arguments
INPUT_FILE="$1"
OUTPUT_DIR="$2"
shift 2
EXTRA_ARGS="$@"

if [[ -z "$INPUT_FILE" ]] || [[ -z "$OUTPUT_DIR" ]]; then
    echo "Usage: $0 <input_csv> <output_dir> [--top-n N] [--focus-classes CLASSES] [--verbose]"
    exit 1
fi

echo "═══════════════════════════════════════════════════════════"
echo "  NER Engine - Isolated Execution with Staging"
echo "═══════════════════════════════════════════════════════════"
echo "Run ID: $RUN_ID"
echo "Timestamp: $TIMESTAMP"
echo ""

# Create staging directories
STAGING_INPUT="$STAGING_DIR/input/$RUN_ID"
STAGING_OUTPUT="$STAGING_DIR/output/$RUN_ID"

mkdir -p "$STAGING_INPUT"
mkdir -p "$STAGING_OUTPUT"

echo "📋 Staging:"
echo "  Input:  $STAGING_INPUT"
echo "  Output: $STAGING_OUTPUT"
echo ""

# Copy input to staging
INPUT_BASENAME=$(basename "$INPUT_FILE")
STAGED_INPUT="$STAGING_INPUT/$INPUT_BASENAME"

echo "📥 Copying input to staging..."
cp "$INPUT_FILE" "$STAGED_INPUT"

# Tag source file with metadata (macOS extended attributes)
if command -v xattr &> /dev/null; then
    echo "🏷️  Tagging source file..."
    xattr -w com.prompted.ner.source "original" "$INPUT_FILE" 2>/dev/null || true
    xattr -w com.prompted.ner.processed_at "$TIMESTAMP" "$INPUT_FILE" 2>/dev/null || true
    xattr -w com.prompted.ner.run_id "$RUN_ID" "$INPUT_FILE" 2>/dev/null || true
fi

# Tag staged input copy
if command -v xattr &> /dev/null; then
    xattr -w com.prompted.ner.source "copy" "$STAGED_INPUT" 2>/dev/null || true
    xattr -w com.prompted.ner.original "$INPUT_FILE" "$STAGED_INPUT" 2>/dev/null || true
    xattr -w com.prompted.ner.run_id "$RUN_ID" "$STAGED_INPUT" 2>/dev/null || true
    xattr -w com.prompted.ner.timestamp "$TIMESTAMP" "$STAGED_INPUT" 2>/dev/null || true
fi

echo "✓ Input staged and tagged"
echo ""

# Run NER engine
echo "🔍 Running NER engine..."
echo "  Command: python -m ner_engine.cli $STAGED_INPUT $STAGING_OUTPUT $EXTRA_ARGS"
echo ""

source "$VENV_DIR/bin/activate"

python -m ner_engine.cli "$STAGED_INPUT" "$STAGING_OUTPUT" $EXTRA_ARGS

# Tag all output files
if command -v xattr &> /dev/null; then
    echo ""
    echo "🏷️  Tagging output files..."

    for output_file in "$STAGING_OUTPUT"/*.csv; do
        if [[ -f "$output_file" ]]; then
            xattr -w com.prompted.ner.source "output" "$output_file" 2>/dev/null || true
            xattr -w com.prompted.ner.input "$INPUT_FILE" "$output_file" 2>/dev/null || true
            xattr -w com.prompted.ner.run_id "$RUN_ID" "$output_file" 2>/dev/null || true
            xattr -w com.prompted.ner.timestamp "$TIMESTAMP" "$output_file" 2>/dev/null || true
        fi
    done

    echo "✓ Output files tagged"
fi

# Copy outputs to final destination
echo ""
echo "📤 Copying outputs to: $OUTPUT_DIR"
mkdir -p "$OUTPUT_DIR"
cp -r "$STAGING_OUTPUT"/* "$OUTPUT_DIR/"

# Tag final output files
if command -v xattr &> /dev/null; then
    for output_file in "$OUTPUT_DIR"/*.csv; do
        if [[ -f "$output_file" ]]; then
            xattr -w com.prompted.ner.source "output" "$output_file" 2>/dev/null || true
            xattr -w com.prompted.ner.input "$INPUT_FILE" "$output_file" 2>/dev/null || true
            xattr -w com.prompted.ner.run_id "$RUN_ID" "$output_file" 2>/dev/null || true
            xattr -w com.prompted.ner.timestamp "$TIMESTAMP" "$output_file" 2>/dev/null || true
            xattr -w com.prompted.ner.staging "$STAGING_OUTPUT" "$output_file" 2>/dev/null || true
        fi
    done
fi

echo "✓ Outputs copied and tagged"
echo ""

# Create audit log
AUDIT_LOG="$STAGING_DIR/audit.log"
cat >> "$AUDIT_LOG" <<EOF
═══════════════════════════════════════════════════════════
Run ID: $RUN_ID
Timestamp: $TIMESTAMP
Input: $INPUT_FILE
Staged Input: $STAGED_INPUT
Output: $OUTPUT_DIR
Staging Output: $STAGING_OUTPUT
Args: $EXTRA_ARGS
═══════════════════════════════════════════════════════════

EOF

echo "📊 Summary:"
echo "  Run ID: $RUN_ID"
echo "  Input: $INPUT_FILE"
echo "  Output: $OUTPUT_DIR"
echo ""
echo "  Staging preserved at: $STAGING_DIR"
echo "  Audit log: $AUDIT_LOG"
echo ""

# List output files with tags
echo "📄 Output files:"
for output_file in "$OUTPUT_DIR"/*.csv; do
    if [[ -f "$output_file" ]]; then
        echo "  $(basename "$output_file")"
        if command -v xattr &> /dev/null; then
            xattr -l "$output_file" 2>/dev/null | grep "com.prompted.ner" | sed 's/^/    /' || true
        fi
    fi
done

echo ""
echo "✅ Processing complete!"
echo ""
echo "Query files by metadata:"
echo "  mdfind 'com_prompted_ner_run_id == \"$RUN_ID\"'"
echo "  xattr -l <file>"
