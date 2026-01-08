# Test Suite Documentation

This directory contains the comprehensive test suite for the NER Engine.

## Test Files

- **`test_classification.py`**: Classification heuristics and rules
- **`test_integration.py`**: End-to-end integration tests covering the full pipeline

## Running Tests

### All Tests in This Directory

```bash
pytest tests/
```

### Specific Test File

```bash
pytest tests/test_integration.py
pytest tests/test_classification.py
```

### With Coverage

```bash
pytest tests/ --cov=ner_engine --cov-report=term
```

## Integration Test Categories

The integration test suite (`test_integration.py`) is organized into 8 categories:

### A. Full Pipeline Tests (`TestFullPipeline`)
- End-to-end workflow testing
- Verifies extraction → classification → graph → export

### B. Multi-Document Workflow (`TestMultiDocumentTracking`)
- Entity deduplication across documents
- Mention and document counting accuracy

### C. CSV Export Integrity (`TestCSVExportIntegrity`)
- Validates all 3 CSV outputs
- Checks entity_id consistency
- Verifies sorting and data types

### D. CLI End-to-End (`TestCLIEndToEnd`)
- Tests CLI with realistic datasets
- Validates output file creation

### E. Edge Cases (`TestEdgeCases`)
- Empty documents
- Special characters (unicode, emojis)
- Very long values
- Duplicate mentions

### F. Entity Type Coverage (`TestEntityTypeCoverage`)
- URL extraction
- Email extraction
- Handle extraction
- PERSON/ORG/PLACE/CONCEPT classification

### G. Performance Tests (`TestPerformance`)
- 100 document processing
- Memory efficiency
- Performance benchmarks

### H. Regression Tests (`TestRegressionAgainstSpec`)
- Original specification compliance
- CSV format validation

## Test Data

Integration tests use `INTEGRATION_TEST_DOCS` - a realistic dataset with:
- 10 documents
- Multiple entity types
- Cross-document entity references
- Varied content styles

## Adding New Tests

1. Choose appropriate test file or category
2. Follow existing test structure
3. Use descriptive test names
4. Add docstrings explaining what is tested
5. Use `tmp_path` fixture for file operations

Example:

```python
def test_new_feature(tmp_path):
    """Test description of what this validates."""
    # Arrange
    test_data = create_test_data()

    # Act
    result = function_under_test(test_data)

    # Assert
    assert result == expected_value
```

## Coverage Requirements

Target: **> 80% overall code coverage**

Check coverage:

```bash
pytest tests/ --cov=ner_engine --cov-report=term-missing
```

## See Also

- **[../TESTING.md](../TESTING.md)**: Comprehensive testing documentation
- **[../NER_README.md](../NER_README.md)**: Project documentation
