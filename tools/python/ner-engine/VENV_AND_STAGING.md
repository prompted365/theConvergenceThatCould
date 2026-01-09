# Virtual Environment & Staging Workflow

**NER Engine - Isolated Execution with Auditability**

---

## Overview

Each operationTorque tool has:
- **Isolated venv** - No dependency conflicts between tools
- **Staging areas** - Preserves input/output for audit trails
- **File metadata tagging** - macOS extended attributes for tracking

---

## Quick Start

### 1. Setup Virtual Environment (Once)

```bash
cd tools/python/ner-engine
./setup-venv.sh
```

This creates `.venv/` with all dependencies isolated.

### 2. Run with Staging

```bash
./run-isolated.sh <input.csv> <output_dir> [--top-n N] [--focus-classes CLASSES] [--verbose]
```

**Example**:
```bash
./run-isolated.sh \
  ~/data/meetings.csv \
  ~/output/ner/ \
  --top-n 50 \
  --verbose
```

---

## What Happens Behind the Scenes

### Step 1: Input Staging

Input file is **copied** to `.staging/input/<run-id>/`:
- Original file is preserved
- Staged copy is tagged with metadata
- Source file tagged with processing timestamp

### Step 2: Processing

NER engine runs on **staged input**:
- Uses isolated venv (`.venv/`)
- Outputs to `.staging/output/<run-id>/`
- No interference with other tool executions

### Step 3: Output & Tagging

Results copied to final destination:
- All output files tagged with:
  - `com.prompted.ner.source = "output"`
  - `com.prompted.ner.input = <original_file_path>`
  - `com.prompted.ner.run_id = <uuid>`
  - `com.prompted.ner.timestamp = <YYYYMMDD-HHMMSS>`
  - `com.prompted.ner.staging = <staging_path>`

### Step 4: Audit Log

All runs logged to `.staging/audit.log`:
```
Run ID: 26ad1089
Timestamp: 20260108-022733
Input: /path/to/input.csv
Output: /path/to/output/
```

---

## File Metadata Tagging

### View File Tags

```bash
xattr -l output/ner_entities_summary.csv
```

Output:
```
com.prompted.ner.input: /path/to/original/input.csv
com.prompted.ner.run_id: 26ad1089
com.prompted.ner.source: output
com.prompted.ner.staging: /path/to/.staging/output/26ad1089
com.prompted.ner.timestamp: 20260108-022733
```

### Query Files by Metadata

Find all outputs from a specific run:
```bash
mdfind 'com_prompted_ner_run_id == "26ad1089"'
```

Find all files processed from a specific input:
```bash
mdfind 'com_prompted_ner_input == "/path/to/input.csv"'
```

Find all NER outputs:
```bash
mdfind 'com_prompted_ner_source == "output"'
```

### Use as Triggers

macOS Spotlight can watch for these attributes:
- **Automation**: Trigger next pipeline stage when `com.prompted.ner.source == "output"`
- **Monitoring**: Alert when files with specific tags appear
- **Filtering**: Find all files from last 24 hours by timestamp

---

## Directory Structure

```
tools/python/ner-engine/
├── .venv/                  # Isolated virtual environment
│   ├── bin/
│   ├── lib/
│   └── ...
├── .staging/               # Staging and audit
│   ├── input/
│   │   └── <run-id>/      # Staged input copies
│   ├── output/
│   │   └── <run-id>/      # Staged outputs
│   └── audit.log          # All runs logged
├── ner_engine/             # Source code
├── tests/                  # Test suite
├── setup-venv.sh           # Venv setup
├── run-isolated.sh         # Isolated runner
├── requirements.txt
└── TOOL_MANIFEST.json
```

---

## Benefits

### 1. **Isolation**

Each tool has its own venv:
```
tools/python/ner-engine/.venv/      # pandas 1.3.0
tools/python/csv-transformer/.venv/ # pandas 2.0.0
```

No conflicts!

### 2. **Auditability**

Full provenance chain:
```
Original CSV (tagged: processed_at)
    ↓
Staged Copy (tagged: original, run_id)
    ↓
Processing (.venv isolated)
    ↓
Staged Output (tagged: input, run_id, timestamp)
    ↓
Final Output (tagged: staging, run_id, input)
```

### 3. **Reproducibility**

Every run preserved:
- `.staging/input/<run-id>/` - What went in
- `.staging/output/<run-id>/` - What came out
- `.staging/audit.log` - When and how

### 4. **Discovery**

Find related files instantly:
```bash
# All outputs from a specific input
mdfind 'com_prompted_ner_input == "/path/to/meeting-transcripts.csv"'

# All runs from today
mdfind 'com_prompted_ner_timestamp >= "20260108*"'

# All staged outputs
mdfind 'com_prompted_ner_staging == *'
```

---

## Advanced Usage

### Clean Old Staging

```bash
# Remove staging older than 30 days
find .staging/ -type d -mtime +30 -exec rm -rf {} +
```

### Archive Successful Runs

```bash
# Move staging to archive
mkdir -p archives/2026-01/
mv .staging/input/26ad1089 archives/2026-01/
mv .staging/output/26ad1089 archives/2026-01/
```

### Custom Tags

Add your own metadata:
```bash
xattr -w com.prompted.project "Intelligence-Arm" output/ner_entities_summary.csv
xattr -w com.prompted.classification "Confidential" output/ner_entities_summary.csv
```

---

## Integration with Pipelines

### PipelineExecutor Support

The `PipelineExecutor` will use `run-isolated.sh` automatically:

```typescript
const executor = new PipelineExecutor();

await executor.run('ner-batch-processing', {
  input_csv: 'data/meetings.csv',
  output_dir: 'output/ner/'
});
```

Behind the scenes:
1. Executor detects tool has `run-isolated.sh`
2. Uses isolated runner instead of direct CLI
3. All staging and tagging happens automatically
4. Full audit trail created

---

## Test Run Results

**Input**: `December28-January7-IntelligenceArm-SIIOS+Prototypes.csv`
- Size: 759 KB
- Documents: 45

**Processing**:
- Run ID: `26ad1089`
- Duration: ~2 seconds
- Unique entities: 5,630
- Total mentions: 10,871
- Relationships: 10,871 doc↔entity edges

**Top Entities**:
1. Opportunity Score (CONCEPT) - 84 mentions, 10 docs
2. Ben Greenfield (PERSON) - 80 mentions, 17 docs
3. Sandra Rose Michael (PERSON) - 73 mentions, 30 docs
4. Leela Quantum Tech (PERSON) - 72 mentions, 23 docs
5. Discovery Score (CONCEPT) - 69 mentions, 10 docs

**Output Files**:
- `ner_entities_summary.csv` - 206 KB, 5,630 entities
- `ner_doc_entity_edges.csv` - 724 KB, 10,871 edges
- `ner_top_person_instances.csv` - 160 KB, evidence snippets

All files tagged with:
- `com.prompted.ner.run_id = 26ad1089`
- `com.prompted.ner.timestamp = 20260108-022733`
- Original input path preserved

---

## Pattern for Other Tools

This pattern applies to **all operationTorque tools**:

1. **setup-venv.sh** - Create isolated environment
2. **run-isolated.sh** - Execute with staging
3. **.staging/** - Preserve inputs/outputs
4. **xattr tagging** - Add metadata for discovery

Copy these scripts to any new tool:
```bash
cp tools/python/ner-engine/setup-venv.sh tools/python/my-tool/
cp tools/python/ner-engine/run-isolated.sh tools/python/my-tool/
# Customize tool name in scripts
```

---

## Summary

✅ Isolated venv per tool → No dependency conflicts
✅ Staging areas → Full audit trail
✅ macOS extended attributes → Rich metadata
✅ Spotlight integration → Powerful file discovery
✅ Pipeline-ready → Automatic integration

Every tool execution is:
- **Isolated** - Own venv
- **Tracked** - Full provenance
- **Auditable** - Preserved staging
- **Discoverable** - Metadata tags

---

**Author**: Prompted LLC
**Date**: January 2026
**Tool**: NER Engine v1.0.0
