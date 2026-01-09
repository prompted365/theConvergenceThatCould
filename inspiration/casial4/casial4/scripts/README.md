# Scripts Directory

This directory contains utility scripts for managing and operating the Qwen3 RAG Orchestrator.

## Scripts Overview

### index_vault.ts
Indexes an Obsidian vault into the Qdrant vector database for semantic search.

**Usage:**
```bash
npm run index:vault ~/Documents/YourVault
```

**Features:**
- Recursive directory traversal
- Markdown file processing
- Metadata extraction (frontmatter, headings, blocks)
- Chunk-based document processing
- Progress tracking and error handling
- Batch embedding generation for efficiency

**Options:**
- Path to vault (required)
- Chunk size (default: 1000 tokens)
- Batch size (default: 10 documents)
- Embedding dimensions (default: 2048)

### launch-server.sh
Production-ready launch script with health checks and dependency verification.

**Features:**
- Docker service health checks (Qdrant, Redis)
- Ollama model availability verification
- Environment validation
- Graceful startup with retries
- Logging configuration
- Process management

**Usage:**
```bash
./scripts/launch-server.sh
```

## Utility Scripts (Planned)

### backup-vectors.sh
Backs up Qdrant collections for disaster recovery.

### migrate-schema.ts
Handles vector collection schema migrations.

### performance-benchmark.ts
Runs performance benchmarks on the semantic search pipeline.

### clean-cache.sh
Cleans up temporary files and caches.

## Writing New Scripts

### Guidelines
1. **Purpose**: Each script should have a single, clear purpose
2. **Documentation**: Include usage instructions in comments
3. **Error Handling**: Robust error handling with clear messages
4. **Logging**: Use structured logging (pino)
5. **Configuration**: Read from environment or config files

### Script Template
```typescript
#!/usr/bin/env tsx

/**
 * Script Name
 * 
 * Description of what this script does
 * 
 * Usage:
 *   npm run script:name [options]
 * 
 * Options:
 *   --option1  Description
 *   --option2  Description
 */

import { config } from '../src/config';
import pino from 'pino';

const logger = pino({
  name: 'script-name',
  level: config.logLevel,
});

async function main() {
  try {
    logger.info('Starting script...');
    
    // Script logic here
    
    logger.info('Script completed successfully');
    process.exit(0);
  } catch (error) {
    logger.error({ error }, 'Script failed');
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main();
}
```

### Bash Script Template
```bash
#!/bin/bash
set -euo pipefail

# Script Name
# Description of what this script does
#
# Usage:
#   ./script-name.sh [options]

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

# Load environment
if [ -f "$PROJECT_ROOT/.env" ]; then
    source "$PROJECT_ROOT/.env"
fi

# Functions
log() {
    echo "[$(date +'%Y-%m-%d %H:%M:%S')] $*"
}

error() {
    log "ERROR: $*" >&2
}

# Main logic
main() {
    log "Starting script..."
    
    # Script logic here
    
    log "Script completed successfully"
}

# Run main
main "$@"
```

## CI/CD Integration

Scripts can be integrated into CI/CD pipelines:
- Pre-deployment validation
- Post-deployment health checks
- Automated indexing
- Performance regression testing

## Security Considerations

- Never hardcode credentials
- Use environment variables for sensitive data
- Implement proper access controls
- Log security-relevant events
- Validate all inputs

## Maintenance

Regular maintenance tasks:
- Update dependencies in scripts
- Review and optimize performance
- Add new validation checks
- Update documentation
- Remove deprecated scripts