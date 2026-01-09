# Pipeline Development Guide

**operationTorque Pipeline Orchestration**

Version: 1.0.0
Organization: Prompted LLC

---

## Overview

Pipelines compose registered tools into workflows. They enable:

- **Multi-tool workflows** - Chain tools together
- **Data transformation** - Pass outputs to inputs
- **Error handling** - Retry, skip, or abort on failures
- **Monitoring** - Track metrics and performance
- **Scheduling** - Run on cron schedules

---

## Quick Start

### 1. Create Pipeline Directory

```bash
mkdir -p pipelines/my-pipeline
```

### 2. Write pipeline.json

```json
{
  "$schema": "../../registry/schemas/pipeline.schema.json",
  "id": "my-pipeline",
  "version": "1.0.0",
  "name": "My Data Processing Pipeline",
  "description": "Fetch, transform, and analyze data",

  "parameters": {
    "input_file": {
      "type": "string",
      "required": true,
      "description": "Path to input data file"
    }
  },

  "stages": [
    {
      "id": "validate",
      "tool": "csv-validator",
      "interface": "cli",
      "command": "python -m csv_validator {{pipeline.params.input_file}}"
    },
    {
      "id": "transform",
      "tool": "csv-transformer",
      "interface": "cli",
      "inputs": ["validate.output"],
      "command": "python -m csv_transformer {{stage.input.csv}} {{stage.output.csv}}"
    },
    {
      "id": "analyze",
      "tool": "ner-engine",
      "interface": "cli",
      "inputs": ["transform.csv"],
      "command": "python -m ner_engine.cli {{stage.input.csv}} {{stage.output.dir}}"
    }
  ]
}
```

### 3. Execute Pipeline

```typescript
import { PipelineExecutor } from '../src/registry';

const executor = new PipelineExecutor();

const result = await executor.run('my-pipeline', {
  input_file: 'data/input.csv'
});

console.log(result);
```

---

## Pipeline Manifest

### Required Fields

```json
{
  "id": "unique-pipeline-id",
  "version": "1.0.0",
  "name": "Human Readable Name",
  "stages": [
    {
      "id": "stage-1",
      "tool": "registered-tool-id"
    }
  ]
}
```

### Optional Fields

- `description` - What the pipeline does
- `author` - Pipeline creator
- `parameters` - Runtime parameters
- `inputs` - Input source configuration
- `error_handling` - Error strategy
- `monitoring` - Metrics and logging
- `scheduling` - Cron-based execution
- `tags` - Discovery tags
- `metadata` - Additional info

---

## Stages

### Basic Stage

```json
{
  "id": "fetch-data",
  "tool": "data-fetcher",
  "interface": "cli",
  "command": "python -m data_fetcher fetch"
}
```

### Stage with Config

```json
{
  "id": "fetch-data",
  "tool": "data-fetcher",
  "config": {
    "source": "api",
    "format": "json",
    "limit": 1000
  }
}
```

### Stage with Inputs

```json
{
  "id": "transform",
  "tool": "csv-transformer",
  "inputs": ["fetch-data.output"],
  "command": "python -m csv_transformer {{stage.input.output}}"
}
```

### Stage with Outputs

```json
{
  "id": "analyze",
  "tool": "ner-engine",
  "outputs": {
    "entities": "ner_entities_summary.csv",
    "edges": "ner_doc_entity_edges.csv"
  }
}
```

### Conditional Stage

```json
{
  "id": "alert",
  "tool": "notifier",
  "condition": "{{stage.analyze.entity_count}} > 100",
  "command": "python -m notifier send"
}
```

### Parallel Stages

```json
{
  "stages": [
    {
      "id": "analyze-ner",
      "tool": "ner-engine",
      "parallel": true
    },
    {
      "id": "analyze-sentiment",
      "tool": "sentiment-analyzer",
      "parallel": true
    }
  ]
}
```

---

## Parameters

### Define Parameters

```json
{
  "parameters": {
    "input_csv": {
      "type": "string",
      "required": true,
      "description": "Path to input CSV file"
    },
    "top_n": {
      "type": "number",
      "default": 25,
      "description": "Number of top entities"
    },
    "verbose": {
      "type": "boolean",
      "default": false,
      "description": "Enable verbose logging"
    }
  }
}
```

### Use in Stages

```json
{
  "command": "python -m ner_engine.cli {{pipeline.params.input_csv}} output/ --top-n {{pipeline.params.top_n}}"
}
```

### Pass at Runtime

```typescript
await executor.run('my-pipeline', {
  input_csv: 'data/meetings.csv',
  top_n: 50,
  verbose: true
});
```

---

## Data Flow

### Stage Output References

Format: `stage-id.output-name`

```json
{
  "stages": [
    {
      "id": "fetch",
      "outputs": {
        "data": "fetched.csv"
      }
    },
    {
      "id": "transform",
      "inputs": ["fetch.data"],
      "command": "transform {{stage.input.data}}"
    }
  ]
}
```

### Multiple Inputs

```json
{
  "id": "merge",
  "inputs": ["fetch-a.data", "fetch-b.data"],
  "command": "merge {{stage.input.data}} {{stage.input.data}}"
}
```

### Template Variables

Available variables:

- `{{pipeline.params.*}}` - Pipeline parameters
- `{{stage.input.*}}` - Stage inputs
- `{{stage.output.*}}` - Stage outputs
- `{{stage.config.*}}` - Stage config values

**Example**:
```json
{
  "command": "process {{pipeline.params.file}} --output {{stage.output.dir}} --format {{stage.config.format}}"
}
```

---

## Error Handling

### Abort Strategy (Default)

Stop pipeline on first error:

```json
{
  "error_handling": {
    "strategy": "abort"
  }
}
```

### Continue Strategy

Log error but continue:

```json
{
  "error_handling": {
    "strategy": "continue"
  }
}
```

### Retry Strategy

Retry failed stages:

```json
{
  "error_handling": {
    "strategy": "retry",
    "retry": {
      "max_attempts": 3,
      "backoff": "exponential",
      "initial_delay_ms": 1000
    }
  }
}
```

**Backoff types**:
- `linear` - 1s, 2s, 3s, 4s...
- `exponential` - 1s, 2s, 4s, 8s...

### Error Handlers

Run specific tools on error:

```json
{
  "error_handling": {
    "on_error": {
      "stage-failed": {
        "tool": "notifier",
        "action": "send_alert"
      }
    }
  }
}
```

---

## Monitoring

### Log Levels

```json
{
  "monitoring": {
    "log_level": "info"
  }
}
```

Options: `debug`, `info`, `warn`, `error`

### Metrics

Track specific metrics:

```json
{
  "monitoring": {
    "metrics": [
      "duration",
      "entity_count",
      "error_rate",
      "throughput"
    ]
  }
}
```

### Alerts

Define alert conditions:

```json
{
  "monitoring": {
    "alerts": [
      {
        "condition": "duration > 300000",
        "channel": "slack",
        "severity": "warning"
      },
      {
        "condition": "error_rate > 0.1",
        "channel": "email",
        "severity": "critical"
      }
    ]
  }
}
```

---

## Scheduling

### Cron Scheduling

```json
{
  "scheduling": {
    "cron": "0 0 * * *",
    "timezone": "America/New_York",
    "enabled": true
  }
}
```

**Common patterns**:
- `0 0 * * *` - Daily at midnight
- `0 */6 * * *` - Every 6 hours
- `0 0 * * 1` - Every Monday at midnight
- `*/15 * * * *` - Every 15 minutes

---

## Interface Selection

### CLI Interface

Best for cross-language compatibility:

```json
{
  "interface": "cli",
  "command": "python -m tool.cli {{stage.input.file}}"
}
```

### Python Interface

Best for in-process, type-safe:

```json
{
  "interface": "python",
  "action": "process",
  "config": {
    "input": "{{stage.input.file}}"
  }
}
```

### TypeScript Interface

Native TypeScript integration:

```json
{
  "interface": "typescript",
  "action": "process",
  "config": {
    "input": "{{stage.input.file}}"
  }
}
```

### API Interface

Remote HTTP services:

```json
{
  "interface": "api",
  "action": "POST /process",
  "config": {
    "body": "{{stage.input.data}}"
  }
}
```

### Auto-Select

Let executor choose best interface:

```json
{
  "tool": "ner-engine"
}
```

Preference order: CLI → TypeScript → Python → API

---

## Examples

### Example 1: Data Processing Pipeline

```json
{
  "id": "data-pipeline",
  "version": "1.0.0",
  "name": "Data Processing Pipeline",

  "parameters": {
    "input_file": {"type": "string", "required": true},
    "output_dir": {"type": "string", "required": true}
  },

  "stages": [
    {
      "id": "validate",
      "tool": "csv-validator",
      "command": "validate {{pipeline.params.input_file}}"
    },
    {
      "id": "clean",
      "tool": "data-cleaner",
      "inputs": ["validate.output"],
      "command": "clean {{stage.input.output}} {{stage.output.csv}}"
    },
    {
      "id": "analyze",
      "tool": "analyzer",
      "inputs": ["clean.csv"],
      "command": "analyze {{stage.input.csv}} {{pipeline.params.output_dir}}"
    }
  ]
}
```

### Example 2: Multi-Source Intelligence Fusion

```json
{
  "id": "intelligence-fusion",
  "version": "1.0.0",
  "name": "Multi-Source Intelligence Fusion",

  "stages": [
    {
      "id": "fetch-meetings",
      "tool": "meetgeek-mcp-torque",
      "action": "list_meetings",
      "config": {
        "dateFrom": "{{pipeline.params.start_date}}",
        "dateTo": "{{pipeline.params.end_date}}"
      }
    },
    {
      "id": "extract-entities",
      "tool": "ner-engine",
      "inputs": ["fetch-meetings.transcripts"],
      "command": "python -m ner_engine.cli {{stage.input.transcripts}} {{stage.output.dir}}"
    },
    {
      "id": "enrich-signals",
      "tool": "fusion-core",
      "action": "enrich",
      "inputs": ["extract-entities.entities", "extract-entities.edges"]
    }
  ],

  "error_handling": {
    "strategy": "retry",
    "retry": {"max_attempts": 3}
  },

  "monitoring": {
    "log_level": "info",
    "metrics": ["duration", "entity_count"]
  }
}
```

### Example 3: Parallel Processing

```json
{
  "id": "parallel-analysis",
  "version": "1.0.0",
  "name": "Parallel Analysis Pipeline",

  "stages": [
    {
      "id": "fetch-data",
      "tool": "data-fetcher"
    },
    {
      "id": "analyze-ner",
      "tool": "ner-engine",
      "inputs": ["fetch-data.output"],
      "parallel": true
    },
    {
      "id": "analyze-sentiment",
      "tool": "sentiment-analyzer",
      "inputs": ["fetch-data.output"],
      "parallel": true
    },
    {
      "id": "merge-results",
      "tool": "result-merger",
      "inputs": ["analyze-ner.entities", "analyze-sentiment.scores"]
    }
  ]
}
```

---

## Testing Pipelines

### Dry Run

```typescript
const executor = new PipelineExecutor();

// Validate without executing
await executor.validate('my-pipeline');
```

### Test with Sample Data

```typescript
await executor.run('my-pipeline', {
  input_file: 'test-data/sample.csv',
  output_dir: 'test-output/'
});
```

### Monitor Execution

```typescript
const context = await executor.run('my-pipeline', params);

const summary = executor.getExecutionSummary(context);

console.log(`Stages: ${summary.stages.total}`);
console.log(`Success: ${summary.stages.succeeded}`);
console.log(`Failed: ${summary.stages.failed}`);
console.log(`Duration: ${summary.duration}ms`);
```

---

## Best Practices

### ✅ Do

- Keep stages focused and single-purpose
- Use descriptive stage IDs
- Document parameters clearly
- Handle errors appropriately
- Monitor critical metrics
- Test with realistic data
- Version pipelines semantically

### ❌ Don't

- Create monolithic pipelines
- Hardcode values (use parameters)
- Ignore error handling
- Skip validation stages
- Mix unrelated workflows
- Use undocumented tools

---

## Performance Optimization

### 1. Parallel Stages

Run independent stages in parallel:

```json
{
  "id": "analyze-a",
  "parallel": true
},
{
  "id": "analyze-b",
  "parallel": true
}
```

### 2. Minimize Data Transfer

Use file paths, not inline data:

```json
{
  "outputs": {
    "data": "results.csv"  // ✅ File path
  }
}
```

Not:
```json
{
  "outputs": {
    "data": "{{large_json_blob}}"  // ❌ Inline data
  }
}
```

### 3. Cache Intermediate Results

Store artifacts for reuse:

```typescript
context.artifacts.set('expensive-computation', result);
```

---

## Debugging

### Enable Debug Logging

```json
{
  "monitoring": {
    "log_level": "debug"
  }
}
```

### Inspect Stage Results

```typescript
const context = await executor.run('my-pipeline', params);

for (const [stageId, result] of context.stageResults) {
  console.log(`${stageId}:`, result);
}
```

### Check Artifacts

```typescript
const artifacts = Array.from(context.artifacts.entries());
console.log('Artifacts:', artifacts);
```

---

## Migration from Hardcoded Workflows

### Before (Hardcoded)

```typescript
// Hardcoded workflow
const meetings = await fetchMeetings();
const entities = await runNER(meetings);
const enriched = await enrichSignals(entities);
```

### After (Pipeline)

```json
{
  "stages": [
    {"id": "fetch", "tool": "meetgeek-mcp-torque"},
    {"id": "ner", "tool": "ner-engine", "inputs": ["fetch.output"]},
    {"id": "enrich", "tool": "fusion-core", "inputs": ["ner.entities"]}
  ]
}
```

```typescript
// Pipeline execution
await executor.run('intelligence-fusion');
```

**Benefits**:
- Declarative instead of imperative
- Reusable across projects
- Configurable without code changes
- Built-in error handling and monitoring

---

## Summary

Building pipelines:

1. Create `pipelines/<id>/pipeline.json`
2. Define stages with registered tools
3. Wire inputs/outputs between stages
4. Add error handling and monitoring
5. Test with sample data
6. Execute via `PipelineExecutor`

**Result**: Composable, maintainable workflows that leverage the full operationTorque registry.

---

**Next Steps**:
- Read [TOOL_DEVELOPMENT_GUIDE.md](./TOOL_DEVELOPMENT_GUIDE.md)
- See [REGISTRY_ARCHITECTURE.md](../REGISTRY_ARCHITECTURE.md)
- Study reference: `pipelines/ner-batch-processing/`

---

**Author**: Prompted LLC
**Version**: 1.0.0
**Date**: January 2026
