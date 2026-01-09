# Source Code Directory

This directory contains the core implementation of the Qwen3 RAG Orchestrator MCP server.

## Directory Structure

```
src/
├── config/          # Configuration management
├── scripts/         # Utility scripts for indexing and testing
├── tools/           # MCP tool implementations
├── utils/           # Utility modules
└── server.ts        # Main MCP server implementation
```

## Core Components

### server.ts
The main MCP server implementation that:
- Implements the MCP 2025-06-18 protocol specification
- Handles tool registration and execution
- Manages connections to Qdrant and other services
- Provides semantic search capabilities through registered tools

### config/
Configuration management module that:
- Loads and validates environment variables
- Provides typed configuration access
- Manages service connections (Qdrant, Redis, Ollama)
- Handles performance and cost tracking settings

### tools/
MCP tool implementations:

#### semantic-search.ts
- Implements semantic search using Qwen3-Embedding
- Integrates with Qdrant vector database
- Provides cost tracking and performance metrics
- Generates Obsidian URIs for search results

#### create-note.ts
- Creates new notes in Obsidian vault
- Supports frontmatter metadata (tags, sources)
- Optional daily note integration
- Cross-platform URI execution

### utils/
Utility modules:

#### metrics.ts
- Performance tracking and monitoring
- Cost calculation and optimization alerts
- Request latency and throughput metrics

#### obsidian-uri.ts
- Obsidian URI builder for various operations
- Supports open, create, search, and daily note actions
- Path normalization and encoding

### scripts/
Utility scripts:

#### index-vault.ts
- Indexes Obsidian vault documents into Qdrant
- Processes markdown files with metadata extraction
- Chunk-based document processing for better retrieval

#### test-mcp-server.ts
- Testing utility for MCP server validation
- Protocol compliance checking
- Tool execution testing

## Development Guidelines

### Adding New Tools
1. Create a new file in `tools/` directory
2. Implement the tool class with:
   - Input schema validation (using Zod)
   - Tool definition method
   - Execute method with proper error handling
3. Register the tool in `server.ts`

### Configuration
All configuration is managed through environment variables. See `/config/index.ts` for available options.

### Testing
- Unit tests should be placed in `/tests/` directory
- Use Jest for testing framework
- Maintain >90% code coverage

## Key Features

### Semantic Search Integration
- Uses Qwen3-Embedding model for vector generation
- Qdrant for efficient vector storage and retrieval
- Configurable embedding dimensions (512, 1024, 2048, 4096)
- Metadata filtering support

### Obsidian Integration
- Direct URI generation for seamless note opening
- Support for heading and block references
- Note creation with metadata
- Daily note integration

### Performance & Cost Tracking
- Real-time performance metrics
- Cost calculation per operation
- Optimization alerts when costs exceed targets
- Latency tracking (P50, P99)

## Architecture Decisions

### Why TypeScript?
- Strong typing for MCP protocol compliance
- Better IDE support and developer experience
- Easier refactoring and maintenance

### Why Qdrant?
- High-performance vector search
- Rich filtering capabilities
- Scalable architecture
- Good TypeScript/JavaScript SDK

### Why Ollama?
- Local model hosting for privacy
- Support for Qwen3 models
- Simple API interface
- Cost-effective for embeddings