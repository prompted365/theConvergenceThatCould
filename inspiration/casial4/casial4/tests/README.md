# Tests Directory

This directory contains the test suite for the Qwen3 RAG Orchestrator MCP server.

## Test Structure

```
tests/
├── contract/           # MCP protocol contract tests
├── fixtures/           # Test data and fixtures
├── tools/              # Tool-specific tests
├── server.test.ts      # Main server tests
└── setup.ts           # Test environment setup
```

## Test Categories

### Contract Tests (`contract/`)
Tests that verify MCP protocol compliance:
- Protocol version compatibility
- Message format validation
- Tool registration and discovery
- Error handling according to spec

### Unit Tests (`tools/`)
Individual tool testing:
- Semantic search functionality
- Input validation
- Error scenarios
- Performance benchmarks

### Integration Tests
End-to-end testing:
- Full server initialization
- Tool execution flow
- Service integration (Qdrant, Ollama)
- Cost tracking validation

### Fixtures (`fixtures/`)
Reusable test data:
- Sample search queries
- Mock embeddings
- Expected responses
- Error scenarios

## Running Tests

```bash
# Run all tests
npm test

# Run in watch mode
npm run test:watch

# Run with coverage
npm run test:coverage

# Run specific test file
npm test -- tests/tools/semantic-search.test.ts

# Run tests matching pattern
npm test -- --testNamePattern="semantic search"
```

## Writing Tests

### Test Structure
```typescript
describe('Component Name', () => {
  beforeEach(() => {
    // Setup
  });

  afterEach(() => {
    // Cleanup
  });

  describe('Feature/Method', () => {
    it('should behavior description', async () => {
      // Arrange
      // Act
      // Assert
    });
  });
});
```

### Best Practices

1. **Isolation**: Each test should be independent
2. **Clarity**: Test names should clearly describe what is being tested
3. **Coverage**: Aim for >90% code coverage
4. **Performance**: Use appropriate timeouts for async operations
5. **Mocking**: Mock external services (Qdrant, Ollama) for unit tests

### Testing MCP Tools

When testing MCP tools:
1. Validate input schema enforcement
2. Test all error scenarios
3. Verify output format compliance
4. Check performance metrics collection
5. Validate cost tracking

### Environment Setup

The `setup.ts` file configures:
- Jest environment
- Global test utilities
- Mock services
- Test database connections

## Coverage Goals

- **Unit Tests**: 95%+ coverage
- **Integration Tests**: 85%+ coverage
- **E2E Tests**: Critical paths covered
- **Contract Tests**: 100% MCP spec compliance

## CI/CD Integration

Tests are run automatically:
- On every pull request
- Before deployments
- Nightly for extended test suites

## Performance Testing

Performance benchmarks are included for:
- Embedding generation time
- Vector search latency
- Tool execution overhead
- Memory usage patterns

## Mock Strategies

### Qdrant Mocking
- In-memory vector store for unit tests
- Dockerized Qdrant for integration tests

### Ollama Mocking
- Pre-computed embeddings for deterministic tests
- Mock server for error scenario testing

### Redis Mocking
- In-memory Redis for unit tests
- Redis container for integration tests

## Debugging Tests

```bash
# Run tests with verbose output
npm test -- --verbose

# Run with specific log level
LOG_LEVEL=debug npm test

# Run with debugger
node --inspect-brk ./node_modules/.bin/jest --runInBand
```

## Test Data Management

- Fixtures are version controlled
- Large test data is stored separately
- Sensitive data is never committed
- Mock data generators for dynamic tests