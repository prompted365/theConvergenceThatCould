# Examples Directory

This directory contains example code and usage patterns for the Qwen3 RAG Orchestrator.

## Available Examples

### test-semantic-search.ts
Demonstrates how to use the semantic search functionality directly.

**Features Demonstrated:**
- Connecting to Qdrant
- Generating embeddings with Qwen3
- Performing semantic searches
- Handling results and metadata
- Error handling patterns

**Usage:**
```bash
tsx examples/test-semantic-search.ts "your search query"
```

## Example Categories

### Basic Usage
Simple examples showing core functionality:
- Semantic search queries
- Note creation
- Vault indexing
- Configuration setup

### Advanced Patterns
Complex usage scenarios:
- Batch operations
- Custom metadata filtering
- Performance optimization
- Error recovery strategies

### Integration Examples
How to integrate with other systems:
- Claude Desktop configuration
- Obsidian plugin integration
- CI/CD pipelines
- Monitoring setup

## Running Examples

### Prerequisites
1. Ensure all services are running:
   ```bash
   docker-compose up -d
   ```

2. Pull required models:
   ```bash
   ollama pull qwen3:30b-a3b
   ollama pull qwen3-embedding:8b
   ```

3. Set up environment:
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

### Running Individual Examples
```bash
# Run with tsx for TypeScript support
tsx examples/example-name.ts

# Or compile and run
npm run build
node dist/examples/example-name.js
```

## Writing New Examples

### Structure Template
```typescript
/**
 * Example: [Name]
 * 
 * Demonstrates: [What this example shows]
 * 
 * Prerequisites:
 * - [Required setup]
 * 
 * Usage:
 *   tsx examples/[name].ts [options]
 */

import { config } from '../src/config';
import pino from 'pino';

const logger = pino({
  name: 'example-name',
  level: 'info',
  transport: {
    target: 'pino-pretty',
  },
});

async function main() {
  try {
    logger.info('Starting example...');
    
    // Example code here
    
    logger.info('Example completed successfully');
  } catch (error) {
    logger.error({ error }, 'Example failed');
    process.exit(1);
  }
}

// Run the example
main();
```

### Best Practices
1. **Clear Documentation**: Explain what the example demonstrates
2. **Minimal Dependencies**: Use only necessary imports
3. **Error Handling**: Show proper error handling
4. **Realistic Scenarios**: Use real-world use cases
5. **Progressive Complexity**: Start simple, build up

## Example Output

Each example should produce clear, understandable output:
```
[2024-01-15 10:30:45] INFO (example-name): Starting example...
[2024-01-15 10:30:45] INFO (example-name): Connecting to services...
[2024-01-15 10:30:46] INFO (example-name): Performing semantic search for: "machine learning"
[2024-01-15 10:30:47] INFO (example-name): Found 5 results:
  1. "Introduction to Machine Learning" (score: 0.92)
  2. "Neural Networks Explained" (score: 0.87)
  ...
[2024-01-15 10:30:47] INFO (example-name): Example completed successfully
```

## Common Patterns

### Error Handling
```typescript
try {
  const result = await semanticSearch(query);
} catch (error) {
  if (error.code === 'QDRANT_UNAVAILABLE') {
    logger.error('Qdrant service is not available');
  } else {
    logger.error({ error }, 'Unexpected error');
  }
}
```

### Configuration Override
```typescript
const customConfig = {
  ...config,
  qdrant: {
    ...config.qdrant,
    collectionName: 'test-collection',
  },
};
```

### Performance Monitoring
```typescript
const start = Date.now();
const results = await semanticSearch(query);
const duration = Date.now() - start;
logger.info({ duration }, 'Search completed');
```

## Testing Examples

Examples can be used as integration tests:
```bash
# Run all examples as tests
npm run test:examples

# Run specific example test
npm run test:examples -- test-semantic-search
```

## Contributing Examples

When contributing new examples:
1. Follow the template structure
2. Include clear documentation
3. Test with fresh environment
4. Add to this README
5. Ensure idempotency (can run multiple times)