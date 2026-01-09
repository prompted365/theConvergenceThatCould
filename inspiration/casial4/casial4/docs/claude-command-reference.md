# Claude Command Reference

## Overview

This document describes the command set available for Claude to interact with Q (Qwen3-30B-A3B) through the MCP server. All commands support both synchronous and asynchronous execution, with results stored in Redis for retrieval.

## Architecture

```
┌─────────────┐     MCP      ┌──────────────┐     ┌─────────────┐
│   Claude    │────────────▶ │ Q Orchestrator│────▶│   Qwen3     │
│  (Client)   │              │    (Tool)     │     │  30B-A3B    │
└─────────────┘              └──────────────┘     └─────────────┘
                                     │                     │
                                     ▼                     ▼
                              ┌─────────────┐      ┌─────────────┐
                              │    Redis    │      │   Qdrant    │
                              │ Context Mesh│      │   Vectors   │
                              └─────────────┘      └─────────────┘
```

## MCP Tool: q_orchestrator

### Tool Definition
```json
{
  "name": "q_orchestrator",
  "description": "Delegate complex tasks to Q (Qwen3-30B) for intelligent processing",
  "inputSchema": {
    "type": "object",
    "properties": {
      "command": {
        "type": "string",
        "enum": ["search", "ask", "analyze", "converse"]
      },
      "params": {
        "type": "object",
        "description": "Parameters for the command"
      },
      "async": {
        "type": "boolean",
        "description": "Execute asynchronously (returns task ID)",
        "default": true
      }
    },
    "required": ["command", "params"]
  }
}
```

## Commands

### 1. Search Knowledge

Perform semantic search with optional query refinement using Q's thinking mode.

**Command**: `search`

**Parameters**:
- `query` (string, required): Search query
- `limit` (number, optional): Number of results (default: 5)
- `filters` (object, optional): Additional filters
- `useThinking` (boolean, optional): Use Q to refine query (default: false)

**Example**:
```json
{
  "command": "search",
  "params": {
    "query": "MCP RAG architecture",
    "limit": 3,
    "useThinking": true
  },
  "async": false
}
```

**Response**:
```json
{
  "originalQuery": "MCP RAG architecture",
  "refinedQuery": "Model Context Protocol RAG orchestration system design",
  "results": [
    {
      "filePath": "Architecture/autonomous-document-processing.md",
      "score": 0.85,
      "content": "...",
      "obsidianUri": "obsidian://open?vault=casial4&file=..."
    }
  ],
  "metadata": {
    "totalHits": 3,
    "latency": 245
  }
}
```

### 2. Ask Q

Ask Q a question with optional context retrieval.

**Command**: `ask`

**Parameters**:
- `question` (string, required): The question to ask
- `context` (string, optional): Additional context
- `retrievalFirst` (boolean, optional): Search for context first (default: true)

**Example**:
```json
{
  "command": "ask",
  "params": {
    "question": "How does the autonomous document processor work?",
    "retrievalFirst": true
  },
  "async": true
}
```

**Async Response**:
```json
{
  "taskId": "q_task_1234567890_abc123xyz",
  "status": "processing",
  "message": "Task delegated to Q. Check status with taskId: q_task_1234567890_abc123xyz"
}
```

**Final Result** (retrieved via taskId):
```json
{
  "question": "How does the autonomous document processor work?",
  "answer": "The autonomous document processor uses Qwen3-30B-A3B to intelligently split documents...",
  "contextUsed": "Retrieved Documents:\n[Architecture/autonomous-document-processing.md]: ...",
  "timestamp": "2025-09-26T02:45:00.000Z"
}
```

### 3. Analyze Documents

Analyze multiple documents for summaries, relationships, concepts, or timelines.

**Command**: `analyze`

**Parameters**:
- `documents` (string[], required): Array of document paths
- `analysis` (string, required): Type of analysis - "summary", "relationships", "concepts", or "timeline"

**Example**:
```json
{
  "command": "analyze",
  "params": {
    "documents": [
      "/path/to/doc1.md",
      "/path/to/doc2.md"
    ],
    "analysis": "relationships"
  },
  "async": false
}
```

**Response**:
```json
{
  "analysis": "relationships",
  "documents": ["doc1.md", "doc2.md"],
  "result": "These documents are closely related. Doc1 describes the architecture that Doc2 implements...",
  "timestamp": "2025-09-26T02:45:00.000Z"
}
```

### 4. Converse with Q

Have a conversation with Q with integrated retrieval.

**Command**: `converse`

**Parameters**:
- `messages` (array, required): Conversation history
  - `role`: "user", "assistant", or "system"
  - `content`: Message content
- `retrievalEnabled` (boolean, optional): Enable context retrieval (default: true)

**Example**:
```json
{
  "command": "converse",
  "params": {
    "messages": [
      {"role": "user", "content": "Hi Q! What's in the vault?"},
      {"role": "assistant", "content": "Hello! Let me help you explore the vault."},
      {"role": "user", "content": "Show me the architecture documents"}
    ],
    "retrievalEnabled": true
  },
  "async": false
}
```

## Task Management

### Async Execution

When `async: true`, commands return immediately with a task ID:

```json
{
  "taskId": "q_task_1234567890_abc123xyz",
  "status": "processing",
  "message": "Task delegated to Q..."
}
```

### Check Task Status

Retrieve task status from Redis using the task ID:

```typescript
const status = await qOrchestrator.getTaskStatus(taskId);
```

Response:
```json
{
  "id": "q_task_1234567890_abc123xyz",
  "command": "search",
  "params": {...},
  "status": "complete",
  "result": {...},
  "createdAt": "2025-09-26T02:45:00.000Z",
  "completedAt": "2025-09-26T02:45:02.000Z"
}
```

Status values:
- `processing`: Task is running
- `complete`: Task finished successfully
- `failed`: Task failed (check `error` field)

## Batch Operations

The `ClaudeCommandSet` class (separate from MCP) supports batch operations:

```typescript
// Parallel batch execution
const batchId = await claudeCommands.executeBatch([
  { type: 'search', params: { query: 'query1' } },
  { type: 'search', params: { query: 'query2' } },
  { type: 'ask', params: { question: 'question1' } }
], true); // true = parallel

// Sequential batch execution
const seqBatchId = await claudeCommands.executeBatch([
  { type: 'search', params: { query: 'query1' } },
  { type: 'analyze', params: { documents: [...], analysis: 'summary' } }
], false); // false = sequential
```

## Redis Context Mesh

All results are stored in Redis with TTL:

- Task results: 1 hour TTL
- Key format: `q_task_{timestamp}_{random}`
- Conversation context: Stored under `conversation:{taskId}`

## Performance Characteristics

### Latency
- Sync search: ~200-500ms (vector search only)
- Sync search with thinking: ~2-5s (includes Qwen3 inference)
- Ask with retrieval: ~3-8s
- Analyze: ~5-15s (depends on document size)
- Converse: ~2-6s

### Throughput
- Async tasks: No blocking, immediate task ID return
- Parallel batch: All tasks execute concurrently
- Sequential batch: One task at a time

## Error Handling

Errors are captured and stored in the task:

```json
{
  "id": "q_task_...",
  "status": "failed",
  "error": "Document not found",
  "completedAt": "2025-09-26T02:45:00.000Z"
}
```

Common errors:
- `Document not found`: File doesn't exist in Qdrant
- `Q is currently unavailable`: Ollama/Qwen3 not responding
- `Unknown command`: Invalid command type

## Best Practices

1. **Use async for long operations**: Analysis and complex searches
2. **Enable thinking mode sparingly**: Adds 2-3s latency
3. **Batch related operations**: Better throughput with parallel execution
4. **Monitor task status**: Check failed tasks for debugging
5. **Store conversation IDs**: For multi-turn interactions

## Example Workflow

```typescript
// 1. Search for context
const searchTask = await q_orchestrator({
  command: 'search',
  params: { query: 'MCP implementation', limit: 3 },
  async: true
});

// 2. Ask a question while search runs
const askResult = await q_orchestrator({
  command: 'ask',
  params: { 
    question: 'What is MCP?',
    retrievalFirst: false 
  },
  async: false
});

// 3. Get search results
const searchStatus = await getTaskStatus(searchTask.taskId);
if (searchStatus.status === 'complete') {
  const docs = searchStatus.result.results;
  
  // 4. Analyze the found documents
  const analysis = await q_orchestrator({
    command: 'analyze',
    params: {
      documents: docs.map(d => d.filePath),
      analysis: 'relationships'
    },
    async: false
  });
}
```

## Integration with Claude

Claude can use the `q_orchestrator` tool through MCP:

1. Tool is registered in the MCP server
2. Claude sees it in tool list
3. Claude can invoke with proper parameters
4. Results returned via MCP protocol
5. Async tasks tracked via Redis

This enables Claude to delegate complex reasoning and retrieval tasks to Q while maintaining conversation flow with the user.
