# NER Engine

A deterministic Named Entity Recognition (NER) engine with **no ML dependencies**. Extracts and classifies entities from documents using regex patterns and heuristic rules.

## Features

- **Zero ML Dependencies**: Pure Python implementation using regex and heuristics
- **Multi-Type Entity Recognition**: Extracts URLs, emails, handles, people, organizations, places, and concepts
- **Entity Graph**: Tracks entity relationships across documents with deduplication
- **CSV Export**: Generates three CSV files for analysis and integration
- **CLI Interface**: Simple command-line tool for batch processing
- **High Performance**: Efficiently processes thousands of documents

## Installation

### From Source

```bash
# Clone the repository
git clone https://github.com/example/ner-engine.git
cd ner-engine

# Install in development mode
pip install -e .

# Or install with dev dependencies
pip install -e ".[dev]"
```

### Using pip

```bash
pip install ner-engine
```

## Quick Start

### Command Line Usage

```bash
# Process a CSV file of documents
ner-engine input.csv output_dir/

# The tool will create three CSV files in output_dir/:
# - ner_entities_summary.csv     (unique entities with counts)
# - doc_entity_edges.csv          (document-entity relationships)
# - top_entity_instances.csv      (entity mentions with snippets)
```

### Input CSV Format

Your input CSV must have these columns:

| Column | Required | Description |
|--------|----------|-------------|
| `uuid` | Yes | Unique document identifier |
| `content` | Yes | Document text content |
| `created_at` | No | Document timestamp (for reference) |
| `friendlyName` | No | Human-readable document name |

Example:

```csv
uuid,content,created_at,friendlyName
doc-001,"John Smith works at Microsoft Corp. Contact: john@ms.com",2024-01-15,Daily Brief
doc-002,"Visit https://example.com for details.",2024-01-16,Newsletter
```

### Python API Usage

```python
from ner_engine import extract_entities, classify_name_cand, EntityGraph
from ner_engine.export import export_entity_summary

# Extract entities from text
text = "John Smith works at Microsoft Corp in Seattle. Email: john@ms.com"
entities = extract_entities(text)

# Classify NAME_CAND entities
for entity in entities:
    if entity["entity_type"] == "NAME_CAND":
        entity_type = classify_name_cand(entity["value"])
        print(f"{entity['value']} -> {entity_type}")

# Build entity graph across multiple documents
graph = EntityGraph()

documents = [
    {"uuid": "doc-001", "content": "John Smith met with Sarah Johnson."},
    {"uuid": "doc-002", "content": "Sarah Johnson works at Microsoft."}
]

for doc in documents:
    entities = extract_entities(doc["content"])
    for entity in entities:
        entity_type = (
            classify_name_cand(entity["value"])
            if entity["entity_type"] == "NAME_CAND"
            else entity["entity_type"]
        )
        graph.add_entity_mention(
            doc_uuid=doc["uuid"],
            entity_value=entity["value"],
            entity_type=entity_type,
            snippet=entity["snippet"]
        )

# Export to CSV
export_entity_summary(graph, "entities.csv")
```

## Entity Types

The NER engine recognizes these entity types:

| Type | Description | Examples |
|------|-------------|----------|
| **URL** | Web addresses | `https://example.com`, `http://test.org` |
| **EMAIL** | Email addresses | `john@example.com`, `info@test.org` |
| **HANDLE** | Social media handles | `@username`, `@company` |
| **PERSON** | Individual names | `John Smith`, `Mary Johnson` |
| **ORG** | Organizations | `Microsoft Corp`, `FBI`, `NASA` |
| **PLACE** | Geographic locations | `California`, `Seattle`, `Lafayette` |
| **CONCEPT** | Abstract concepts | `Intelligence Report`, `Climate Summit` |
| **NAME** | Unclassified names | Generic capitalized sequences |

## Output Files

### 1. `ner_entities_summary.csv`

Unique entities with aggregated statistics, sorted by mention count (descending).

| Column | Type | Description |
|--------|------|-------------|
| `entity_id` | string | Unique identifier (SHA-256 hash) |
| `entity_type` | string | Entity type (URL, PERSON, ORG, etc.) |
| `value` | string | Entity value (normalized) |
| `mention_count` | integer | Total mentions across all documents |
| `doc_count` | integer | Number of unique documents |

Example:

```csv
entity_id,entity_type,value,mention_count,doc_count
abc123...,PERSON,John Smith,5,3
def456...,ORG,Microsoft Corporation,4,2
```

### 2. `doc_entity_edges.csv`

Document-entity relationships (bipartite graph edges).

| Column | Type | Description |
|--------|------|-------------|
| `doc_uuid` | string | Document UUID |
| `entity_id` | string | Entity ID (links to summary) |

Example:

```csv
doc_uuid,entity_id
doc-001,abc123...
doc-001,def456...
doc-002,abc123...
```

### 3. `top_entity_instances.csv`

Individual entity mentions with context snippets (top N entities by mention count).

| Column | Type | Description |
|--------|------|-------------|
| `entity_id` | string | Entity ID (links to summary) |
| `snippet` | string | Context snippet containing entity |

Example:

```csv
entity_id,snippet
abc123...,"...John Smith met with Sarah Johnson..."
abc123...,"...John Smith works at Microsoft Corp..."
```

## Classification Rules

### PERSON Detection

- 2-3 words, all titlecase (e.g., "John Smith", "Mary T. Johnson")
- Excludes organization indicators

### ORG Detection

- Contains organization keywords: Corp, Inc, University, Agency, etc.
- All-uppercase acronyms (FBI, NASA, CIA)
- Check happens AFTER concept detection for specificity

### PLACE Detection

- Matches against extensible PLACE_HINTS dictionary
- Includes cities, states, countries

### CONCEPT Detection

- Ends with metadata keywords: Report, Brief, Summit, Model, etc.
- Check happens BEFORE org detection to avoid false positives

### Extensibility

You can customize classification by adding terms to hint dictionaries:

```python
from ner_engine import ORG_HINTS, PLACE_HINTS, META_END

# Add custom organization indicators
ORG_HINTS.add("Ministry")
ORG_HINTS.add("Bureau")

# Add custom place names
PLACE_HINTS.add("Tokyo")
PLACE_HINTS.add("London")

# Add custom concept indicators
META_END.add("Dashboard")
META_END.add("Analysis")
```

## Testing

Run the full test suite:

```bash
# Run all tests
pytest

# Run with coverage report
pytest --cov=ner_engine --cov-report=term

# Run only integration tests
pytest tests/test_integration.py

# Run specific test class
pytest tests/test_integration.py::TestFullPipeline

# Run with verbose output
pytest -v
```

See [TESTING.md](TESTING.md) for detailed testing documentation.

## Performance

Benchmarks on a modern laptop:

- **100 documents**: < 1 second
- **1,000 documents**: < 10 seconds
- **10,000 documents**: < 2 minutes

Memory usage scales linearly with unique entities (not document count).

## Architecture

```
ner_engine/
├── extraction.py      # Regex-based entity extraction
├── classification.py  # Heuristic-based classification
├── graph.py          # Entity graph and deduplication
├── export.py         # CSV export utilities
├── cli.py            # Command-line interface
└── __main__.py       # Entry point for -m execution
```

### Pipeline Flow

1. **Extract**: Regex patterns identify potential entities
2. **Classify**: Heuristics determine entity types
3. **Graph**: Entities deduplicated and tracked across documents
4. **Export**: Generate CSV files for analysis

## Contributing

Contributions welcome! Please:

1. Fork the repository
2. Create a feature branch
3. Add tests for new functionality
4. Ensure all tests pass
5. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Changelog

### Version 1.0.0 (2024-01-24)

- Initial release
- Core extraction engine
- Classification system
- Entity graph
- CSV export
- CLI interface
- Comprehensive test suite (>80% coverage)

## Support

For issues, questions, or contributions:

- GitHub Issues: https://github.com/example/ner-engine/issues
- Documentation: https://github.com/example/ner-engine/wiki

## Acknowledgments

Built with the Boris Concurrent Development methodology using deterministic, zero-hallucination development practices.
