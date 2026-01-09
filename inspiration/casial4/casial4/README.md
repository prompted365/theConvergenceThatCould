# Qwen3 RAG Orchestrator - MCP Server

A Model Context Protocol (MCP) server implementation for Qwen3 RAG Orchestrator. This server enables Claude to delegate complex tasks to Q (Qwen3-30B-A3B) for intelligent processing, with full async support and Redis-based context mesh.

## 🎯 Overview

The Qwen3 RAG Orchestrator bridges the gap between Claude's conversational AI capabilities and your personal knowledge base. It enables:

- **Semantic Search**: Find relevant content using natural language queries
- **Q Orchestration**: Delegate complex tasks to Qwen3-30B with thinking mode
- **Async Execution**: Non-blocking task delegation with Redis tracking
- **Note Creation**: Generate and organize notes with AI assistance
- **Obsidian Integration**: Seamless connection with your Obsidian vault
- **Cost-Efficient**: Optimized for <$0.001 per retrieval operation
- **High Performance**: Sub-second response times with concurrent request support

## Architecture

- **Claude (via API)**: Primary UX, MCP Client
- **Qwen3-30B-A3B**: MCP Server, RAG orchestrator (30B total params, 3B activated per call)
- **Qwen3-Embedding**: Semantic retrieval engine (8B params, configurable dimensions)
- **Qdrant**: Vector storage for embeddings
- **Redis**: Secure context mesh for bidirectional context exchange
- **YaRN**: Extended context support (32K native → 256K+)

## Prerequisites

- Node.js 18+
- Docker & Docker Compose
- Ollama with Qwen3 models installed
- Claude API key (for sampling fallback)

## Quick Start

1. **Clone and install dependencies**:
```bash
npm install
```

2. **Set up environment**:
```bash
cp .env.example .env
# Edit .env with your configuration
```

3. **Quick setup with make** (recommended):
```bash
make setup  # Installs deps, starts Docker, pulls models
make dev    # Run development server
```

Or manually:

3. **Start infrastructure**:
```bash
docker-compose up -d
```

4. **Pull Qwen3 models**:
```bash
ollama pull qwen3:30b-a3b
ollama pull qwen3-embedding:8b
```

5. **Index your vault** (optional):
```bash
npm run index:vault ~/Documents/vault  # Index documents for semantic search
```

6. **Run the server**:
```bash
npm run dev  # Development with hot reload
# or
npm start    # Production
# or
./scripts/launch-server.sh  # Full launch with checks
```

## Testing

```bash
# Run all tests
npm test

# Watch mode
npm run test:watch

# Coverage report
npm run test:coverage
```

## Claude Desktop Configuration

To use this server with Claude Desktop, add the following to your Claude Desktop config file:

**macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`
**Windows**: `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "qwen3-rag": {
      "command": "node",
      "args": ["/path/to/casial4/dist/server.js"],
      "env": {
        "NODE_ENV": "production"
      }
    }
  }
}
```

## MCP Tools

### semantic_search

Performs semantic search using Qwen3-Embedding and Qdrant.

**Input**:
- `query` (string, required): Search query
- `limit` (integer, default: 10): Maximum results
- `dimensions` (enum: 512/1024/2048/4096, default: 4096): Embedding dimensions
- `filters` (object, optional): Metadata filters

### q_orchestrator

Delegate complex tasks to Q (Qwen3-30B) for intelligent processing.

**Commands**:
- `search`: Semantic search with optional query refinement
- `ask`: Questions with automatic context retrieval
- `analyze`: Multi-document analysis (summary, relationships, concepts)
- `converse`: Multi-turn conversations with integrated retrieval

**Input**:
- `command` (string, required): Command type
- `params` (object, required): Command-specific parameters
- `async` (boolean, default: true): Execute asynchronously

### create_note

Create notes in your Obsidian vault with AI assistance.

**Input**:
- `title` (string, required): Note title
- `content` (string, required): Note content
- `folder` (string, optional): Target folder
- `tags` (array, optional): Tags to add
- `daily` (boolean, optional): Append to daily note

## Configuration

Key configuration options in `.env`:

- **Qdrant**: Vector database URL and collection settings
- **Redis**: Context mesh with encryption
- **Ollama**: Local LLM hosting
- **YaRN**: Context extension settings (8x factor = 256K context)
- **Performance**: Concurrency limits, timeouts, batch sizes
- **Cost Tracking**: Target <$0.001 per retrieval
- **Obsidian**: Vault name and path for generating direct links to documents

## Architecture Details

### Phase 1: Basic MCP Server ✅
- MCP 2025-06-18 specification compliance
- Semantic search tool implementation
- Qdrant integration
- Cost tracking infrastructure

### Phase 2: Bidirectional Communication (Coming Soon)
- Sampling client for Claude interaction
- Fallback strategies
- Human-in-the-loop checkpoints

### Phase 3: Context Mesh (Planned)
- Encrypted Redis-based context sharing
- Secure bidirectional context exchange
- TTL-based context management

## Performance

- **Target Latency**: P50 <300ms, P99 <1s
- **Concurrency**: 50+ concurrent requests
- **Cost**: <$0.001 per retrieval
- **Context**: 32K native, 256K+ with YaRN

## Development

### Project Structure
```
├── src/
│   ├── server.ts           # Main MCP server
│   ├── config/            # Configuration management
│   └── tools/             # MCP tool implementations
├── tests/                 # Test files (TDD approach)
├── docker-compose.yml     # Infrastructure setup
└── package.json          # Dependencies
```

### TDD Workflow
1. Write failing test (RED)
2. Implement minimal code (GREEN)
3. Refactor and optimize (REFACTOR)

## 📚 Documentation

Comprehensive documentation is available in the following directories:

- [`/docs`](/docs) - Architecture documentation and implementation details
- [`/src/README.md`](/src/README.md) - Source code structure and development guidelines
- [`/tests/README.md`](/tests/README.md) - Testing strategy and coverage goals
- [`/scripts/README.md`](/scripts/README.md) - Utility scripts documentation
- [`/examples/README.md`](/examples/README.md) - Usage examples and patterns
- [`/reference_docs/README.md`](/reference_docs/README.md) - Reference implementations and concepts

## 🎨 Obsidian Integration

### Visual Enhancements

We provide custom CSS snippets to enhance your Obsidian experience with MCP:

1. **[Semantic Search Results](/obsidian-styles/mcp-semantic-results.css)** - Beautiful search result display
2. **[AI-Generated Content](/obsidian-styles/mcp-ai-generated.css)** - Visual indicators for AI content
3. **[Knowledge Graph](/obsidian-styles/mcp-knowledge-graph.css)** - Enhanced graph visualization
4. **[Dark Mode Enhanced](/obsidian-styles/mcp-dark-mode-enhanced.css)** - Optimized dark theme
5. **[Tags & Metadata](/obsidian-styles/mcp-tags-metadata.css)** - Beautiful metadata display

To install: Copy CSS files to `.obsidian/snippets/` in your vault and enable in Settings → Appearance.

## 🚀 Features

### Semantic Search
- **Vector Embeddings**: Uses Qwen3-Embedding model for high-quality embeddings
- **Configurable Dimensions**: 512, 1024, 2048, or 4096 dimensions
- **Metadata Filtering**: Filter results by tags, dates, or custom properties
- **Relevance Scoring**: Accurate scoring with configurable thresholds
- **Obsidian URIs**: Direct links to open results in Obsidian

### Note Creation
- **AI-Powered**: Generate notes with context from semantic search
- **Frontmatter Support**: Automatic metadata and tag management
- **Daily Note Integration**: Optional append to daily notes
- **Cross-Platform**: Works on macOS, Windows, and Linux

### Performance & Monitoring
- **Cost Tracking**: Real-time cost calculation per operation
- **Performance Metrics**: Latency tracking and optimization alerts
- **Batch Processing**: Efficient handling of multiple requests
- **Error Recovery**: Graceful error handling with retry logic

## 🛠️ Advanced Configuration

### Environment Variables

Create a `.env` file with advanced options:

```bash
# Performance Tuning
PERFORMANCE_MAX_CONCURRENT=100
PERFORMANCE_REQUEST_TIMEOUT_MS=5000
PERFORMANCE_BATCH_SIZE=20

# Cost Optimization
COST_TRACKING_ENABLED=true
COST_TARGET_PER_RETRIEVAL=0.0008
COST_ENABLE_OPTIMIZATION=true

# Embedding Configuration
EMBEDDING_DIMENSIONS=2048
EMBEDDING_MODEL=qwen3-embedding:8b

# Cache Settings
REDIS_CACHE_TTL=3600
REDIS_CACHE_MAX_SIZE=1000
```

### Docker Deployment

For production deployment:

```yaml
version: '3.8'
services:
  mcp-server:
    build: .
    environment:
      - NODE_ENV=production
    volumes:
      - ./config:/app/config
    ports:
      - "3000:3000"
    depends_on:
      - qdrant
      - redis
```

## 🧪 Development

### Code Quality

We maintain high code quality standards:

- **TypeScript**: Full type safety with strict mode
- **Testing**: >90% code coverage requirement
- **Linting**: ESLint with recommended rules
- **Formatting**: Prettier for consistent style

### Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Write tests first (TDD approach)
4. Implement your feature
5. Ensure all tests pass (`npm test`)
6. Submit a pull request

### Development Workflow

```bash
# Install dependencies
npm install

# Run in development mode
npm run dev

# Run tests in watch mode
npm run test:watch

# Build for production
npm run build

# Run linting
npm run lint

# Format code
npm run format
```

## 📈 Roadmap

### Phase 1: Core MCP Implementation ✅
- Basic semantic search
- Qdrant integration
- Cost tracking

### Phase 2: Enhanced Features (In Progress)
- Bidirectional Claude communication
- Advanced filtering options
- Performance optimizations

### Phase 3: Advanced Capabilities (Planned)
- Multi-model support
- Real-time indexing
- Collaborative features
- Plugin system

## 🤝 Community

- **Issues**: Report bugs or request features on GitHub
- **Discussions**: Join our community discussions
- **Wiki**: Contribute to our knowledge base

## 📄 License

MIT - See [LICENSE](LICENSE) file for details

## 🙏 Acknowledgments

- Claude and Anthropic for the MCP specification
- Qwen team for the excellent embedding models
- Qdrant for the powerful vector database
- Obsidian community for inspiration