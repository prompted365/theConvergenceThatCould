# NER Batch Processing Pipeline

**Pipeline ID**: `ner-batch-processing`
**Version**: 1.0.0
**Author**: Prompted LLC

## Overview

This pipeline demonstrates operationTorque's registry-based tool composition by processing batches of documents through the NER engine for entity extraction and relationship mapping.

## Purpose

- Extract named entities from document collections
- Build document-entity relationship graphs
- Identify top entities with contextual evidence
- Generate intelligence fusion-ready outputs

## Architecture

```
Input CSV
    ↓
[validate-input] ← Check CSV format
    ↓
[extract-entities] ← Run NER engine (CLI)
    ↓
[summarize-results] ← Generate summary stats
    ↓
Output: 3 CSV files + summary
```

## Usage

### Via Pipeline Executor (TypeScript)

```typescript
import { PipelineExecutor } from '../src/registry';

const executor = new PipelineExecutor();

await executor.run('ner-batch-processing', {
  input_csv: 'data/meetings.csv',
  output_dir: 'output/ner/',
  top_n: 25,
  focus_classes: 'PERSON,ORG,HANDLE'
});
```

### Via CLI (Future)

```bash
node src/registry/cli.js run ner-batch-processing \
  --input-csv data/meetings.csv \
  --output-dir output/ner/ \
  --top-n 25 \
  --focus-classes PERSON,ORG,HANDLE
```

### Direct (Manual)

```bash
cd tools/python/ner-engine
python -m ner_engine.cli ../../../data/meetings.csv ../../../output/ner/ --top-n 25 --verbose
```

## Input Format

CSV file with required columns:
- `uuid` - Unique document identifier
- `content` - Document text content

Optional columns:
- `created_at` - Timestamp (ISO 8601)
- `friendlyName` - Human-readable document name
- `metadata` - Additional JSON metadata

**Example**:
```csv
uuid,content,created_at,friendlyName
mtg-001,"Meeting with John Smith and Sarah Johnson from Acme Corp...","2026-01-08T10:00:00Z","Q1 Planning Meeting"
mtg-002,"Discussion about Project Torque with @johndoe...","2026-01-08T14:00:00Z","Engineering Sync"
```

## Output Files

1. **ner_entities_summary.csv** - Aggregated entity counts
   - Columns: `entity_id`, `class`, `value`, `mentions`, `doc_count`

2. **ner_doc_entity_edges.csv** - Document-entity relationships
   - Columns: `uuid`, `entity_id`, `class`, `value`

3. **ner_top_person_instances.csv** - Evidence with context snippets
   - Columns: `entity_id`, `entity`, `class`, `uuid`, `created_at`, `friendlyName`, `snippet`

## Entity Classes

- **URL** - Web URLs (deterministic)
- **EMAIL** - Email addresses (deterministic)
- **HANDLE** - Social media handles @username (deterministic)
- **PERSON** - Personal names (classified)
- **ORG** - Organization names (classified)
- **PLACE** - Geographic locations (classified)
- **CONCEPT** - Concepts and categories (classified)
- **NAME** - Unclassified titlecase sequences (fallback)

## Performance

- **Throughput**: 100 documents in < 1 second
- **Scaling**: O(n) linear with document count
- **Memory**: < 1GB for 10,000 documents

## Registry Integration

This pipeline demonstrates:

1. **Tool Discovery** - NER engine discovered via `registry/registry.json`
2. **Multi-Interface** - Uses both CLI and Python interfaces
3. **Stage Composition** - Validates → Extracts → Summarizes
4. **Error Handling** - Automatic retry with linear backoff
5. **Monitoring** - Tracks duration, entity counts, processing rate

## Next Steps

### Extend to Intelligence Fusion

Modify this pipeline to feed into fusion-core:

```json
{
  "id": "enrich-signals",
  "tool": "fusion-core",
  "action": "enrich",
  "inputs": ["extract-entities.entities_summary", "extract-entities.doc_entity_edges"]
}
```

### Connect to MeetGeek

Add stage to fetch meeting transcripts:

```json
{
  "id": "fetch-meetings",
  "tool": "meetgeek-mcp-torque",
  "action": "list_meetings",
  "config": {
    "dateFrom": "{{pipeline.params.startDate}}",
    "dateTo": "{{pipeline.params.endDate}}"
  }
}
```

## Development

Built with **Boris Concurrent Development** methodology using operationTorque registry architecture.

See [REGISTRY_ARCHITECTURE.md](../../REGISTRY_ARCHITECTURE.md) for pattern details.
