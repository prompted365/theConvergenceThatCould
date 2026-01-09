# operationTorque Registry Architecture

**Version**: 1.0.0
**Purpose**: Unified tool discovery, integration, and pipeline orchestration

---

## Design Philosophy

operationTorque is a **tool-first, dogfooding pipeline** for Ubiquity OS features. The registry system enables:

1. **Modular tool development** - Build tools independently, slot them in after dev wraps
2. **Language-agnostic** - TypeScript, Python, Rust, Go - all coexist
3. **Pipeline discovery** - Tools register capabilities, pipelines discover and compose them
4. **Metadata-driven** - Tools self-describe via manifest files
5. **Semantic versioning** - Tools evolve independently without breaking pipelines

---

## Directory Structure

```
operationTorque/
├── registry/                           # Central registry and metadata
│   ├── registry.json                   # Master tool registry
│   ├── schemas/                        # JSON schemas for validation
│   │   ├── tool-manifest.schema.json   # Tool manifest format
│   │   └── pipeline.schema.json        # Pipeline definition format
│   └── tools/                          # Individual tool metadata
│       ├── ner-engine.json             # NER engine manifest
│       ├── meetgeek-mcp.json           # MeetGeek MCP manifest
│       └── ...
│
├── tools/                              # All tools, organized by language
│   ├── python/                         # Python-based tools
│   │   ├── ner-engine/                 # Named entity recognition
│   │   │   ├── ner_engine/             # Source code
│   │   │   ├── tests/                  # Test suite
│   │   │   ├── setup.py                # Package config
│   │   │   ├── requirements.txt        # Dependencies
│   │   │   └── TOOL_MANIFEST.json      # Self-description
│   │   └── ...
│   │
│   ├── typescript/                     # TypeScript tools
│   │   └── ...
│   │
│   ├── rust/                           # Rust tools (future)
│   │   └── ...
│   │
│   └── mcp/                            # MCP servers
│       ├── meetgeek-mcp-torque/        # Meeting intelligence
│       │   └── TOOL_MANIFEST.json
│       └── ...
│
├── pipelines/                          # Pipeline definitions
│   ├── intelligence-fusion/            # Multi-source intelligence
│   │   ├── pipeline.json               # Pipeline manifest
│   │   └── config.json                 # Runtime config
│   ├── ner-batch-processing/           # Batch NER workflow
│   └── ...
│
├── src/                                # Core infrastructure (TypeScript)
│   ├── fusion-core/                    # Signal processing
│   ├── sunlink-adapter/                # GPU orchestration
│   ├── services/                       # Core services
│   ├── webhook/                        # Event ingestion
│   └── registry/                       # Registry client library
│       ├── ToolRegistry.ts             # Registry interface
│       ├── PipelineExecutor.ts         # Pipeline runner
│       └── ToolLoader.ts               # Dynamic tool loading
│
├── autonomous-agent/                   # Autonomous orchestration
│   └── ...
│
└── docs/
    ├── TOOL_DEVELOPMENT_GUIDE.md       # How to build tools
    ├── PIPELINE_GUIDE.md               # How to create pipelines
    └── REGISTRY_API.md                 # Registry API reference
```

---

## Tool Manifest Format

Every tool includes a `TOOL_MANIFEST.json`:

```json
{
  "$schema": "../../../registry/schemas/tool-manifest.schema.json",
  "id": "ner-engine",
  "version": "1.0.0",
  "name": "NER Engine",
  "description": "Deterministic named entity recognition with no ML dependencies",
  "author": "Prompted LLC",
  "license": "MIT",

  "runtime": {
    "language": "python",
    "minVersion": "3.8",
    "interpreter": "python3"
  },

  "capabilities": [
    "entity-extraction",
    "text-classification",
    "relationship-mapping"
  ],

  "interfaces": {
    "cli": {
      "command": "python -m ner_engine.cli",
      "args": ["<input_csv>", "<output_dir>"],
      "flags": {
        "--top-n": "number",
        "--focus-classes": "string[]",
        "--verbose": "boolean"
      }
    },
    "python": {
      "module": "ner_engine",
      "exports": [
        "EntityGraph",
        "extract_entities",
        "classify_name_cand",
        "export_entity_summary"
      ]
    },
    "api": null
  },

  "inputs": {
    "type": "csv",
    "required_columns": ["uuid", "content"],
    "optional_columns": ["created_at", "friendlyName"]
  },

  "outputs": [
    {
      "type": "csv",
      "name": "ner_entities_summary.csv",
      "schema": {
        "entity_id": "int",
        "class": "string",
        "value": "string",
        "mentions": "int",
        "doc_count": "int"
      }
    },
    {
      "type": "csv",
      "name": "ner_doc_entity_edges.csv",
      "schema": {
        "uuid": "string",
        "entity_id": "int",
        "class": "string",
        "value": "string"
      }
    }
  ],

  "dependencies": {
    "python": ["pandas>=1.3.0"],
    "system": []
  },

  "performance": {
    "benchmark": "100 docs in < 1s",
    "scaling": "O(n) linear",
    "memory": "< 1GB for 10k docs"
  },

  "tags": ["nlp", "entity-extraction", "deterministic", "no-ml"],

  "metadata": {
    "repository": "https://github.com/prompted365/operationTorque",
    "documentation": "./README.md",
    "tests": "./tests/",
    "builtWith": "Boris Concurrent Development"
  }
}
```

---

## Pipeline Manifest Format

Pipelines define workflows that compose tools:

```json
{
  "$schema": "../registry/schemas/pipeline.schema.json",
  "id": "intelligence-fusion-ner",
  "version": "1.0.0",
  "name": "Intelligence Fusion with NER",
  "description": "Process MeetGeek transcripts through NER engine for entity tracking",

  "inputs": {
    "source": "meetgeek-webhook",
    "format": "json"
  },

  "stages": [
    {
      "id": "fetch-transcripts",
      "tool": "meetgeek-mcp-torque",
      "action": "list_meetings",
      "config": {
        "dateFrom": "{{pipeline.params.startDate}}",
        "dateTo": "{{pipeline.params.endDate}}"
      }
    },
    {
      "id": "transform-to-csv",
      "tool": "fusion-core",
      "action": "transform",
      "inputs": ["fetch-transcripts.output"],
      "mapping": {
        "uuid": "meeting_id",
        "content": "transcript_text",
        "created_at": "started_at",
        "friendlyName": "title"
      }
    },
    {
      "id": "extract-entities",
      "tool": "ner-engine",
      "interface": "cli",
      "command": "python -m ner_engine.cli {{stage.input.csv}} {{stage.output.dir}}",
      "inputs": ["transform-to-csv.output"],
      "outputs": {
        "entities": "ner_entities_summary.csv",
        "edges": "ner_doc_entity_edges.csv"
      }
    },
    {
      "id": "enrich-signals",
      "tool": "fusion-core",
      "action": "enrich",
      "inputs": ["extract-entities.entities", "extract-entities.edges"]
    }
  ],

  "error_handling": {
    "strategy": "continue",
    "retry": {
      "max_attempts": 3,
      "backoff": "exponential"
    }
  },

  "monitoring": {
    "log_level": "info",
    "metrics": ["duration", "entity_count", "error_rate"]
  }
}
```

---

## Registry Operations

### 1. Tool Registration

```bash
# After building a tool
cd tools/python/ner-engine
./register.sh

# Or programmatically
node registry/cli.js register tools/python/ner-engine
```

### 2. Tool Discovery

```typescript
import { ToolRegistry } from './src/registry/ToolRegistry';

const registry = new ToolRegistry();

// Find tools by capability
const nerTools = await registry.findByCapability('entity-extraction');

// Get tool by ID
const nerEngine = await registry.getTool('ner-engine');

// Get tool interface
const cli = nerEngine.interfaces.cli;
```

### 3. Pipeline Execution

```typescript
import { PipelineExecutor } from './src/registry/PipelineExecutor';

const executor = new PipelineExecutor();

await executor.run('intelligence-fusion-ner', {
  startDate: '2024-01-01',
  endDate: '2024-01-31'
});
```

---

## Benefits of Registry Architecture

### 1. **Modularity**
- Build tools independently
- Test in isolation
- Deploy incrementally

### 2. **Discoverability**
- Tools self-describe capabilities
- Pipelines discover tools by capability
- No hardcoded dependencies

### 3. **Composability**
- Mix Python, TypeScript, Rust tools in one pipeline
- Standard interfaces (CLI, API, library)
- Data format negotiation

### 4. **Observability**
- Centralized logging via registry
- Performance metrics tracked
- Error reporting standardized

### 5. **Evolution**
- Semantic versioning
- Backward compatibility
- Graceful deprecation

---

## Future Enhancements

### Phase 2: Enhanced Registry
- **Version conflicts** - Dependency resolution
- **Tool marketplace** - Share tools across Prompted LLC projects
- **Hot reload** - Update tools without pipeline restart
- **Caching** - Memoize expensive tool operations

### Phase 3: Ubiquity Integration
- **Event sourcing** - Registry events feed Ubiquity OS
- **Provenance tracking** - Tool execution lineage
- **Collaborative filtering** - Recommend tools based on usage

---

## Migration Path

### Current → Registry

1. **meetgeek-mcp-torque** → `tools/mcp/meetgeek-mcp-torque/`
2. **autonomous-agent** → Keep in place, add registry integration
3. **src/tools/** → `tools/typescript/...` (future)
4. **NER engine** → `tools/python/ner-engine/` (now)

### Registry-First Development

Going forward, all new tools:
1. Start in `tools/<language>/<tool-name>/`
2. Include `TOOL_MANIFEST.json`
3. Register via `registry/cli.js register`
4. Accessible to all pipelines immediately

---

## Summary

The registry architecture transforms operationTorque from a **monolithic app** into a **tool ecosystem** where:

- Tools are **first-class citizens**
- Pipelines **compose tools dynamically**
- New capabilities **slot in seamlessly**
- Ubiquity OS **dogfoods everything**

**Result**: Increased bandwidth for Prompted LLC by systematizing chaos into discoverable, composable tools.

---

**Author**: Prompted LLC
**Built**: January 2026
**Dogfooding**: Ubiquity OS
