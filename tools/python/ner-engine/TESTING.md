# Testing Documentation

Comprehensive testing guide for the NER Engine project.

## Overview

The NER Engine has a multi-layered test suite ensuring correctness, reliability, and performance:

- **Unit Tests**: Test individual components in isolation
- **Integration Tests**: Test complete workflows end-to-end
- **Performance Tests**: Verify efficiency with large datasets
- **Regression Tests**: Ensure spec compliance and prevent regressions

## Test Coverage

Target: **> 80% code coverage**

Current coverage includes:
- Extraction patterns (regex)
- Classification heuristics
- Entity graph operations
- CSV export formatting
- CLI argument parsing
- Edge case handling

## Running Tests

### Quick Start

```bash
# Run all tests
pytest

# Run with coverage report
pytest --cov=ner_engine --cov-report=term

# Run with detailed output
pytest -v

# Run specific test file
pytest tests/test_integration.py
```

### Test Organization

```
tests/
├── test_classification.py  # Classification heuristics
├── test_integration.py     # End-to-end integration tests
└── README.md              # Test documentation

# Additional test files in root (from individual tasks)
├── test_extraction.py      # Entity extraction tests
├── test_graph.py          # Entity graph tests
├── test_export.py         # CSV export tests
└── test_cli.py            # CLI interface tests
```

### Running Specific Test Categories

```bash
# Integration tests only
pytest tests/test_integration.py

# Full pipeline tests
pytest tests/test_integration.py::TestFullPipeline

# Multi-document tests
pytest tests/test_integration.py::TestMultiDocumentTracking

# CSV export integrity
pytest tests/test_integration.py::TestCSVExportIntegrity

# Edge cases
pytest tests/test_integration.py::TestEdgeCases

# Performance tests
pytest tests/test_integration.py::TestPerformance

# Regression tests
pytest tests/test_integration.py::TestRegressionAgainstSpec
```

## Test Categories

### 1. Full Pipeline Tests

**Purpose**: Verify complete workflow from raw text to CSV export

**Key Tests**:
- `test_full_pipeline_end_to_end`: Complete extraction → classification → graph → export
- `test_pipeline_preserves_all_entity_types`: Verify all entity types (URL, EMAIL, etc.) preserved

**Run**: `pytest tests/test_integration.py::TestFullPipeline`

### 2. Multi-Document Workflow Tests

**Purpose**: Verify entity deduplication and tracking across documents

**Key Tests**:
- `test_entity_deduplication_across_docs`: Same entity gets single ID across docs
- `test_multi_document_mention_counting`: Accurate mention counts
- `test_cross_document_entity_relationships`: Entities appearing together

**Run**: `pytest tests/test_integration.py::TestMultiDocumentTracking`

### 3. CSV Export Integrity Tests

**Purpose**: Verify CSV files are valid and consistent

**Key Tests**:
- `test_entity_id_consistency_across_csvs`: IDs consistent across all CSVs
- `test_csv_column_structure`: Correct column names and order
- `test_csv_sorting`: Entities sorted by mention count DESC
- `test_snippets_contain_entity_values`: Snippets contain actual entities

**Run**: `pytest tests/test_integration.py::TestCSVExportIntegrity`

### 4. CLI End-to-End Tests

**Purpose**: Test CLI with realistic datasets

**Key Tests**:
- `test_cli_with_realistic_data`: CLI processes CSV and creates outputs

**Run**: `pytest tests/test_integration.py::TestCLIEndToEnd`

### 5. Edge Cases Tests

**Purpose**: Test error handling and special cases

**Key Tests**:
- `test_empty_document_content`: Handle empty content
- `test_document_with_only_whitespace`: Handle whitespace-only docs
- `test_special_characters_in_entities`: Handle unicode, emojis
- `test_very_long_entity_value`: Handle long entity values
- `test_duplicate_mentions_same_doc`: Handle duplicate mentions

**Run**: `pytest tests/test_integration.py::TestEdgeCases`

### 6. Entity Type Coverage Tests

**Purpose**: Verify all entity types extracted correctly

**Key Tests**:
- `test_url_extraction`: URL pattern matching
- `test_email_extraction`: Email pattern matching
- `test_handle_extraction`: Social media handle matching
- `test_person_classification`: PERSON heuristics
- `test_org_classification`: ORG heuristics
- `test_place_classification`: PLACE dictionary matching
- `test_concept_classification`: CONCEPT keyword matching

**Run**: `pytest tests/test_integration.py::TestEntityTypeCoverage`

### 7. Performance Tests

**Purpose**: Verify efficiency with large datasets

**Key Tests**:
- `test_performance_100_docs`: Process 100 docs < 10 seconds
- `test_memory_efficiency_large_dataset`: Memory usage reasonable

**Run**: `pytest tests/test_integration.py::TestPerformance`

### 8. Regression Tests

**Purpose**: Ensure spec compliance and prevent regressions

**Key Tests**:
- `test_original_spec_example`: Output matches original spec
- `test_csv_format_compliance`: CSV files properly formatted

**Run**: `pytest tests/test_integration.py::TestRegressionAgainstSpec`

## Coverage Reports

### Generate HTML Coverage Report

```bash
pytest --cov=ner_engine --cov-report=html
open htmlcov/index.html  # macOS
xdg-open htmlcov/index.html  # Linux
```

### Generate Terminal Coverage Report

```bash
pytest --cov=ner_engine --cov-report=term-missing
```

This shows which lines are not covered.

### Coverage by Module

```bash
pytest --cov=ner_engine --cov-report=term
```

Expected output:

```
Name                          Stmts   Miss  Cover
-------------------------------------------------
ner_engine/__init__.py           10      0   100%
ner_engine/extraction.py         45      2    96%
ner_engine/classification.py     60      3    95%
ner_engine/graph.py              80      5    94%
ner_engine/export.py             70      4    94%
ner_engine/cli.py                50      8    84%
-------------------------------------------------
TOTAL                           315     22    93%
```

## Test Data

### Integration Test Dataset

The integration tests use a realistic dataset (`INTEGRATION_TEST_DOCS`) with:

- **10 documents** covering various scenarios
- **Multiple entity types**: URLs, emails, handles, people, orgs, places, concepts
- **Cross-document entities**: Same entities appear in multiple docs
- **Realistic content**: Mimics real-world document structure

### Adding Test Data

To add new test documents:

```python
# In tests/test_integration.py
INTEGRATION_TEST_DOCS.append({
    "uuid": "doc-011",
    "content": "Your test content here...",
    "created_at": "2024-01-25T10:00:00Z",
    "friendlyName": "Test Document"
})
```

## Performance Benchmarks

### Expected Performance

| Document Count | Expected Time | Notes |
|----------------|---------------|-------|
| 10 | < 0.1s | Typical small batch |
| 100 | < 1s | Medium batch |
| 1,000 | < 10s | Large batch |
| 10,000 | < 2 min | Very large batch |

### Running Performance Tests

```bash
# Run performance tests with timing
pytest tests/test_integration.py::TestPerformance -v

# Run with profiling
pytest tests/test_integration.py::TestPerformance --profile
```

## Continuous Integration

### GitHub Actions Example

```yaml
name: Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        python-version: [3.7, 3.8, 3.9, 3.10, 3.11]

    steps:
    - uses: actions/checkout@v2
    - name: Set up Python ${{ matrix.python-version }}
      uses: actions/setup-python@v2
      with:
        python-version: ${{ matrix.python-version }}
    - name: Install dependencies
      run: |
        pip install -e ".[dev]"
    - name: Run tests with coverage
      run: |
        pytest --cov=ner_engine --cov-report=xml
    - name: Upload coverage
      uses: codecov/codecov-action@v2
```

## Debugging Tests

### Run with Print Output

```bash
pytest -s tests/test_integration.py
```

### Run Single Test

```bash
pytest tests/test_integration.py::TestFullPipeline::test_full_pipeline_end_to_end -v
```

### Use pdb Debugger

```python
# In your test
def test_something():
    import pdb; pdb.set_trace()
    # ... test code
```

Run: `pytest --pdb`

### View Test Parameters

```bash
pytest --collect-only
```

## Adding New Tests

### Unit Test Template

```python
def test_new_feature():
    """Test description."""
    # Arrange
    input_data = "test input"

    # Act
    result = your_function(input_data)

    # Assert
    assert result == expected_output
```

### Integration Test Template

```python
def test_new_integration(tmp_path):
    """Test description."""
    # Setup
    graph = EntityGraph()

    # Process data
    for doc in test_docs:
        # ... processing logic
        pass

    # Export
    output_path = tmp_path / "output.csv"
    export_function(graph, str(output_path))

    # Verify
    assert output_path.exists()
    df = pd.read_csv(output_path)
    assert len(df) > 0
```

## Test Best Practices

1. **Use descriptive names**: Test names should clearly indicate what they test
2. **One assertion per test**: Keep tests focused
3. **Use fixtures**: Share setup code via pytest fixtures
4. **Test edge cases**: Empty inputs, very long inputs, special characters
5. **Use tmp_path**: For file operations, use pytest's tmp_path fixture
6. **Clean up**: Tests should not leave artifacts
7. **Independence**: Tests should not depend on each other

## Known Limitations

1. **Regex patterns**: May not catch all edge cases in entity extraction
2. **Classification heuristics**: Not 100% accurate, tuned for common cases
3. **Performance**: Very large documents (>1MB) may be slow
4. **Unicode**: Some edge cases with rare unicode characters

## Troubleshooting

### Tests Fail with Import Errors

```bash
# Install package in development mode
pip install -e .
```

### Coverage Too Low

```bash
# Find uncovered lines
pytest --cov=ner_engine --cov-report=term-missing

# Focus on critical modules first
pytest --cov=ner_engine.extraction --cov-report=term
```

### Tests Timeout

```bash
# Increase timeout
pytest --timeout=60
```

### Random Test Failures

- Check for test interdependencies
- Verify tmp_path is being used correctly
- Look for global state mutations

## Resources

- [pytest Documentation](https://docs.pytest.org/)
- [pytest-cov Documentation](https://pytest-cov.readthedocs.io/)
- [Coverage.py](https://coverage.readthedocs.io/)

## Questions?

For testing-related questions:
1. Check this documentation
2. Review existing tests in `tests/` directory
3. Open an issue on GitHub
