# MCP Server Crate

The mcp_server crate implements the Model Context Protocol (MCP) server for Homeskillet, enabling seamless integration with IDEs and development tools. It provides both stdio and HTTP transports for maximum compatibility.

## Overview

MCP (Model Context Protocol) is a standard protocol for AI-powered development tools. This server exposes Homeskillet's capabilities through MCP, allowing:
- IDE integration for intelligent code assistance
- Tool discovery and invocation
- Resource management and access
- Prompt template handling
- Streaming responses

## Architecture

```
┌─────────────────────────────────────────────┐
│             MCP Protocol Layer              │
│  • JSON-RPC 2.0 message handling            │
│  • Request/response correlation             │
│  • Error standardization                    │
├─────────────────────────────────────────────┤
│            Transport Layer                  │
│  ┌─────────────┐  ┌──────────────────────┐ │
│  │   Stdio     │  │      HTTP/SSE        │ │
│  │ • Stdin/out │  │ • REST endpoints     │ │
│  │ • Line-based│  │ • Server-sent events │ │
│  └─────────────┘  └──────────────────────┘ │
├─────────────────────────────────────────────┤
│            Handler Layer                    │
│  • Tool execution                           │
│  • Resource retrieval                       │
│  • Prompt management                        │
│  • Sampling operations                      │
└─────────────────────────────────────────────┘
```

## MCP Capabilities

### Tools
Exposed tools for IDE integration:

1. **covenant_create** - Create work covenants
2. **strike_execute** - Run strike operations  
3. **fusion_analyze** - Analyze code fragments
4. **mlx_classify** - Classify text complexity
5. **mlx_generate** - Generate text with models

### Resources
Available resources:

1. **prompts/** - Prompt templates
   - `prompts/agent/*` - Agent prompts
   - `prompts/covenant/*` - Covenant templates
   - `prompts/strike/*` - Strike templates

2. **schemas/** - JSON schemas
   - `schemas/covenant` - Covenant structure
   - `schemas/strike` - Strike configuration
   - `schemas/fusion` - Fusion parameters

3. **tools/** - Tool definitions
   - `tools/github` - GitHub operations
   - `tools/mlx` - Model operations

### Prompts
Pre-defined prompt templates:

- `covenant-builder` - Interactive covenant creation
- `strike-planner` - Plan strike operations
- `code-reviewer` - Automated code review
- `refactor-assistant` - Refactoring suggestions

## Usage

### Stdio Transport (IDE Integration)

```bash
# Launch MCP server
cargo run -p mcp_server

# Or with the built binary
mcp-cli
```

Configuration for IDE (e.g., VSCode):
```json
{
  "mcp.servers": {
    "homeskillet": {
      "command": "mcp-cli",
      "args": [],
      "env": {
        "RUST_LOG": "info"
      }
    }
  }
}
```

### HTTP Transport

```bash
# Launch HTTP server
mcp-cli --http --port 3000

# With HostedAI
mcp-cli --http \
  --hosted-ai \
  --hosted-ai-url https://api.hosted.ai \
  --hosted-ai-key your-key
```

HTTP endpoints:
- `POST /mcp` - JSON-RPC endpoint
- `GET /mcp` - SSE stream for notifications
- `GET /health` - Health check

## Protocol Implementation

### Request Format

```json
{
  "jsonrpc": "2.0",
  "id": "1",
  "method": "tools/list",
  "params": {}
}
```

### Response Format

```json
{
  "jsonrpc": "2.0",
  "id": "1",
  "result": {
    "tools": [
      {
        "name": "covenant_create",
        "description": "Create a work covenant",
        "inputSchema": {
          "type": "object",
          "properties": {
            "title": {"type": "string"},
            "description": {"type": "string"}
          }
        }
      }
    ]
  }
}
```

### Error Format

```json
{
  "jsonrpc": "2.0",
  "id": "1",
  "error": {
    "code": -32602,
    "message": "Invalid params",
    "data": {
      "field": "title",
      "reason": "required"
    }
  }
}
```

## MCP Methods

### Core Methods

#### initialize
Initialize the connection:
```json
{
  "method": "initialize",
  "params": {
    "protocolVersion": "2024-11-05",
    "capabilities": {
      "tools": {},
      "resources": {"subscribe": true},
      "prompts": {}
    }
  }
}
```

#### tools/list
List available tools:
```json
{
  "method": "tools/list",
  "params": {}
}
```

#### tools/call
Execute a tool:
```json
{
  "method": "tools/call",
  "params": {
    "name": "mlx_classify",
    "arguments": {
      "text": "Explain quantum computing"
    }
  }
}
```

#### resources/list
List available resources:
```json
{
  "method": "resources/list",
  "params": {}
}
```

#### resources/read
Read a resource:
```json
{
  "method": "resources/read",
  "params": {
    "uri": "prompts/covenant/basic"
  }
}
```

#### prompts/list
List available prompts:
```json
{
  "method": "prompts/list",
  "params": {}
}
```

#### sampling/createMessage
Create a message using sampling:
```json
{
  "method": "sampling/createMessage",
  "params": {
    "messages": [
      {
        "role": "user",
        "content": "Help me create a covenant"
      }
    ],
    "modelPreferences": {
      "hints": [{"name": "qwen-30b"}]
    }
  }
}
```

## Command Line Interface

### Basic Options

```bash
mcp-cli [OPTIONS]

OPTIONS:
    -c, --config <FILE>           Config file path
    -v, --verbose                 Verbose output
    -q, --quiet                   Quiet mode
        --version                 Show version

TRANSPORT OPTIONS:
        --stdio                   Use stdio transport (default)
        --http                    Use HTTP transport
        --port <PORT>             HTTP port (default: 3000)

HOSTED AI OPTIONS:
        --hosted-ai               Enable HostedAI backend
        --hosted-ai-url <URL>     HostedAI API URL
        --hosted-ai-key <KEY>     API key
        --hosted-ai-pool <POOL>   GPU pool ID
```

### Examples

```bash
# Basic stdio mode
mcp-cli

# HTTP with custom port
mcp-cli --http --port 8888

# With configuration file
mcp-cli --config ~/.mcp/config.yaml

# Verbose logging
mcp-cli --verbose

# HostedAI production mode
mcp-cli --hosted-ai \
  --hosted-ai-url $HOSTED_AI_URL \
  --hosted-ai-key $HOSTED_AI_KEY
```

## Configuration

### Configuration File

```yaml
# ~/.mcp/config.yaml
server:
  name: "homeskillet-mcp"
  version: "0.1.0"

transport:
  type: "stdio"  # or "http"
  http:
    port: 3000
    host: "127.0.0.1"

logging:
  level: "info"
  format: "json"

features:
  tools: true
  resources: true
  prompts: true
  sampling: true

orchestrator:
  config_path: "~/.orchestrator/config.yaml"
```

### Environment Variables

```bash
# Logging
export RUST_LOG=mcp_server=debug

# Configuration
export MCP_CONFIG=~/.mcp/config.yaml

# HostedAI
export HOSTED_AI_URL=https://api.hosted.ai
export HOSTED_AI_API_KEY=your-key
```

## Integration Examples

### VSCode Extension

```typescript
// Extension code
import { McpClient } from '@modelcontextprotocol/sdk';

const client = new McpClient({
  command: 'mcp-cli',
  args: ['--stdio'],
});

// List tools
const tools = await client.listTools();

// Call a tool
const result = await client.callTool({
  name: 'mlx_classify',
  arguments: { text: 'Hello world' }
});
```

### Python Client

```python
import json
import subprocess

class McpClient:
    def __init__(self):
        self.proc = subprocess.Popen(
            ['mcp-cli', '--stdio'],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            text=True
        )
    
    def call(self, method, params=None):
        request = {
            "jsonrpc": "2.0",
            "id": "1",
            "method": method,
            "params": params or {}
        }
        
        self.proc.stdin.write(json.dumps(request) + '\n')
        self.proc.stdin.flush()
        
        response = self.proc.stdout.readline()
        return json.loads(response)

# Usage
client = McpClient()
tools = client.call("tools/list")
```

## Error Handling

### Standard Error Codes

| Code | Message | Description |
|------|---------|-------------|
| -32700 | Parse error | Invalid JSON |
| -32600 | Invalid request | Missing required fields |
| -32601 | Method not found | Unknown method |
| -32602 | Invalid params | Parameter validation failed |
| -32603 | Internal error | Server-side error |

### Custom Error Codes

| Code | Message | Description |
|------|---------|-------------|
| 1001 | Model not loaded | Model needs initialization |
| 1002 | Resource not found | Unknown resource URI |
| 1003 | Tool execution failed | Tool returned error |
| 1004 | Rate limited | Too many requests |

## Performance

### Stdio Transport
- Latency: <1ms overhead
- Throughput: Line-buffered
- Memory: Minimal overhead

### HTTP Transport  
- Latency: ~5ms overhead
- Throughput: Limited by network
- Memory: Connection pooling

### Optimization Tips
1. Use stdio for local integration
2. Enable HTTP keep-alive
3. Batch requests when possible
4. Cache resource reads

## Security

### Authentication
- Bearer tokens for HTTP
- Unix socket permissions for stdio
- API key validation

### Input Validation
- JSON schema validation
- Size limits enforced
- Injection prevention

### Audit Logging
All operations logged with:
- Timestamp
- Method called
- Parameters (sanitized)
- Result/error
- Client identifier

## Testing

### Unit Tests
```bash
cargo test -p mcp_server
```

### Integration Tests
```bash
# Test stdio transport
echo '{"jsonrpc":"2.0","id":"1","method":"tools/list"}' | mcp-cli

# Test HTTP transport
curl -X POST http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":"1","method":"tools/list"}'
```

### Protocol Compliance
```bash
# Run MCP compliance tests
npm install -g @modelcontextprotocol/testing
mcp-test mcp-cli
```

## Troubleshooting

### Common Issues

1. **Connection refused**
   - Check server is running
   - Verify port availability
   - Check firewall rules

2. **Parse errors**
   - Validate JSON format
   - Check character encoding
   - Enable verbose logging

3. **Method not found**
   - Check protocol version
   - Verify method name
   - Review capabilities

4. **Timeout errors**
   - Increase timeout settings
   - Check model loading
   - Monitor server resources

## Future Enhancements

Planned features:
1. **WebSocket transport** for bi-directional streaming
2. **Authentication plugins** for enterprise integration
3. **Custom tool registration** at runtime
4. **Resource caching** with invalidation
5. **Distributed mode** for scaling

## Contributing

When adding MCP features:
1. Follow JSON-RPC 2.0 specification
2. Add method to handler
3. Update capability advertisements
4. Add integration tests
5. Document in OpenRPC spec