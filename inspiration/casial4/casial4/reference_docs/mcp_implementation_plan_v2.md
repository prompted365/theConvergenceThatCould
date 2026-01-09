# MCP Implementation Plan: Qwen3 RAG Orchestrator for Claude
## Version 2.0 - Updated for MCP Spec 2025-06-18

## Architecture Overview

### Core Design Principle
- **Claude (via API)**: Primary UX, MCP Client, user-facing interface
- **Qwen3-30B-A3B**: MCP Server, RAG orchestrator, subagent to Claude
- **Qwen3-Embedding**: Semantic retrieval engine (8B params, flexible dimensions)
- **Shared Context Mesh**: Secured bidirectional context exchange

### Model Specifications (Corrected)
- **Qwen3-30B-A3B**: Exactly 30B total params, 3B activated per call
- **Qwen3-Embedding**: 8B params, configurable 32-4096 dimensions
- **Context**: 32K native, extendable to 256K+ with YaRN (implemented from start)

## Deep Dive: MCP Sampling

### What is Sampling?
Sampling is MCP's mechanism for servers to request LLM completions from clients. It inverts the typical flow: instead of clients always initiating requests, servers can ask for AI assistance when needed.

### The Sampling Flow (Critical Details)

#### 1. Server Initiates Request
```python
# Qwen3 server needs strategic guidance from Claude
async def request_claude_guidance(self, context, decision_point):
    """
    Server-initiated sampling request to Claude client.
    This is where Qwen3 asks Claude for help.
    """
    sampling_request = {
        "jsonrpc": "2.0",
        "id": generate_request_id(),
        "method": "sampling/createMessage",
        "params": {
            "messages": [
                {
                    "role": "user",
                    "content": {
                        "type": "text",
                        "text": f"""Retrieved documents: {context}
                        
                        Decision needed: {decision_point}
                        
                        Please provide strategic guidance on:
                        1. Which documents are most relevant?
                        2. What additional context might be needed?
                        3. How should I consolidate this information?"""
                    }
                }
            ],
            "systemPrompt": "You are guiding a RAG system to optimize retrieval",
            "modelPreferences": {
                "hints": ["claude-3-opus", "claude-3.5-sonnet"],
                "costPriority": 0.3,
                "speedPriority": 0.7,
                "intelligencePriority": 0.9
            },
            "includeContext": "thisServer",  # Include server's context
            "maxTokens": 500,
            "temperature": 0.3  # Low for consistency
        }
    }
    return await self.send_to_client(sampling_request)
```

#### 2. Human-in-the-Loop Checkpoints

**Checkpoint 1: Before LLM**
```python
# Client (Claude) shows user the request
UI Display:
┌─────────────────────────────────────┐
│ Qwen3 RAG Server Request:           │
│                                     │
│ "Claude, I need help deciding       │
│  which documents to prioritize..."  │
│                                     │
│ [Edit] [Approve] [Reject]           │
└─────────────────────────────────────┘
```

**Checkpoint 2: After LLM Response**
```python
# Client shows Claude's response before sending back
UI Display:
┌─────────────────────────────────────┐
│ Claude's Response:                  │
│                                     │
│ "Focus on documents 2 and 5,        │
│  they contain the key concepts..."  │
│                                     │
│ [Edit] [Send to Server] [Reject]    │
└─────────────────────────────────────┘
```

#### 3. Server Processes Response
```python
async def handle_sampling_response(self, response):
    """
    Process Claude's strategic guidance.
    """
    if response.get("error"):
        # Handle rejection or error
        return self.fallback_strategy()
    
    # Extract guidance
    guidance = response["result"]["content"]["text"]
    
    # Parse strategic decisions
    decisions = self.parse_guidance(guidance)
    
    # Apply to retrieval strategy
    refined_results = await self.refine_retrieval(decisions)
    
    return refined_results
```

### Sampling Patterns for RAG

#### Pattern 1: Quality Check
```python
async def quality_check_retrieval(self, query, initial_results):
    """
    Ask Claude to verify retrieval quality.
    """
    sampling_params = {
        "messages": [{
            "role": "user",
            "content": f"Query: {query}\nResults: {initial_results}\n\nAre these results sufficient?"
        }],
        "systemPrompt": "Evaluate RAG retrieval quality",
        "includeContext": "thisServer"
    }
    
    response = await self.sample_claude(sampling_params)
    
    if "insufficient" in response.lower():
        # Expand search
        return await self.expand_retrieval(query)
    return initial_results
```

#### Pattern 2: Disambiguation
```python
async def disambiguate_query(self, ambiguous_query):
    """
    Ask Claude to clarify ambiguous user intent.
    """
    sampling_params = {
        "messages": [{
            "role": "user",
            "content": f"User query: '{ambiguous_query}'\n\nWhat are the possible interpretations?"
        }],
        "systemPrompt": "Help disambiguate user queries for better retrieval"
    }
    
    interpretations = await self.sample_claude(sampling_params)
    return self.multi_path_retrieval(interpretations)
```

#### Pattern 3: Consolidation Strategy
```python
async def get_consolidation_strategy(self, documents, token_limit):
    """
    Ask Claude how to best consolidate multiple documents.
    """
    doc_summaries = [self.summarize(doc) for doc in documents[:5]]
    
    sampling_params = {
        "messages": [{
            "role": "user",
            "content": f"Documents: {doc_summaries}\nToken limit: {token_limit}\n\nHow should I consolidate these?"
        }],
        "systemPrompt": "Optimize document consolidation for context window"
    }
    
    strategy = await self.sample_claude(sampling_params)
    return self.apply_consolidation_strategy(strategy, documents)
```

### Sampling Configuration & Limits

#### Request Structure (2025-06-18 Spec)
```python
class SamplingRequest:
    """
    MCP 2025-06-18 sampling request structure.
    """
    messages: List[Message]  # Required
    systemPrompt: Optional[str]  # May be modified by client
    modelPreferences: Optional[ModelPreferences]  # Hints only
    includeContext: Optional[str] = "none"  # none|thisServer|allServers
    temperature: Optional[float] = 0.7
    maxTokens: Optional[int] = 1000
    stopSequences: Optional[List[str]] = None
    
    # New in 2025 spec
    structuredOutput: Optional[Dict] = None  # JSON schema for response
    authorizationMetadata: Optional[Dict] = None  # OAuth/security context
```

#### Model Preferences (Advisory Only)
```python
class ModelPreferences:
    """
    Client makes final decision, these are hints.
    """
    hints: Union[str, List[str]]  # Model suggestions
    costPriority: float = 0.5  # 0-1, higher = cheaper
    speedPriority: float = 0.5  # 0-1, higher = faster
    intelligencePriority: float = 0.5  # 0-1, higher = smarter
```

### Common Sampling Pitfalls & Solutions

#### Pitfall 1: Assuming Immediate Response
```python
# WRONG - Assumes synchronous
response = self.sample_claude(params)  # Will timeout

# CORRECT - Handle async with timeout
try:
    response = await asyncio.wait_for(
        self.sample_claude(params),
        timeout=30.0  # Reasonable timeout
    )
except asyncio.TimeoutError:
    response = self.use_local_fallback()
```

#### Pitfall 2: Ignoring Human Rejection
```python
# WRONG - No error handling
guidance = response["result"]["content"]["text"]

# CORRECT - Handle rejection gracefully
if response.get("error"):
    if response["error"]["code"] == "USER_REJECTED":
        # User rejected the sampling request
        return self.proceed_without_guidance()
    elif response["error"]["code"] == "TIMEOUT":
        # Request timed out
        return self.use_cached_strategy()
```

#### Pitfall 3: Over-Relying on Sampling
```python
# WRONG - Sample for every decision
for doc in documents:
    should_include = await self.sample_claude(f"Include {doc}?")

# CORRECT - Batch decisions, sample sparingly
if len(documents) > 10 and self.complexity_score > 0.7:
    # Only sample for complex cases
    strategy = await self.sample_claude_batch_decision(documents)
else:
    # Use local heuristics
    strategy = self.local_ranking_algorithm(documents)
```

#### Pitfall 4: Not Respecting Client Authority
```python
# WRONG - Demanding specific model
params = {
    "model": "claude-3-opus",  # Don't specify directly
    "mustUseModel": True  # Not a valid parameter
}

# CORRECT - Provide preferences
params = {
    "modelPreferences": {
        "hints": ["claude-3-opus", "claude-3.5-sonnet"],
        "intelligencePriority": 0.9  # Suggest smart model
    }
}
```

### Security Considerations for Sampling

#### 1. Context Isolation
```python
class SecureSamplingServer:
    def prepare_sampling_context(self, sensitive_data):
        """
        Sanitize context before sampling.
        """
        # Remove PII
        sanitized = self.remove_pii(sensitive_data)
        
        # Limit context exposure
        if self.security_level == "high":
            return {"includeContext": "none"}
        else:
            return {"includeContext": "thisServer"}
```

#### 2. Rate Limiting
```python
class SamplingRateLimiter:
    def __init__(self):
        self.sampling_budget = 100  # Per hour
        self.samples_used = 0
        self.reset_time = time.time() + 3600
    
    async def can_sample(self):
        if time.time() > self.reset_time:
            self.samples_used = 0
            self.reset_time = time.time() + 3600
        
        if self.samples_used >= self.sampling_budget:
            return False
        
        self.samples_used += 1
        return True
```

## Updated Implementation Architecture

### Phase 1: Basic MCP Server (Weeks 1-2)

#### 1.1 Server Setup with 2025 Spec
```python
class Qwen3MCPServer:
    """
    MCP Server using 2025-06-18 specification.
    """
    def __init__(self):
        self.spec_version = "2025-06-18"
        self.capabilities = {
            "tools": True,
            "resources": True,
            "prompts": True,
            "sampling": False,  # Server can't receive sampling
            "structuredOutput": True,  # New in 2025
            "authorization": True  # OAuth support
        }
        
        # YaRN configuration for extended context
        self.yarn_config = {
            "enabled": True,
            "factor": 8.0,  # 32K -> 256K
            "original_max_position_embeddings": 32768
        }
```

#### 1.2 Tool Definitions (Updated Schema)
```python
tools = {
    "semantic_search": {
        "description": "Semantic search with Qwen3-Embedding",
        "inputSchema": {
            "type": "object",
            "properties": {
                "query": {"type": "string"},
                "limit": {"type": "integer", "default": 10},
                "dimensions": {"type": "integer", "enum": [512, 1024, 2048, 4096]},
                "filters": {"type": "object"}
            },
            "required": ["query"]
        },
        "outputSchema": {  # New in 2025
            "type": "object",
            "properties": {
                "results": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "id": {"type": "string"},
                            "score": {"type": "number"},
                            "content": {"type": "string"}
                        }
                    }
                }
            }
        }
    }
}
```

### Phase 2: Bidirectional with Sampling (Weeks 3-4)

#### 2.1 Sampling Client Implementation
```python
class Qwen3SamplingClient:
    """
    Qwen3 as MCP client that can sample from Claude.
    """
    async def connect_to_claude(self):
        """
        Connect to Claude API (not Desktop initially).
        """
        self.claude_client = anthropic.Anthropic(
            api_key=os.environ["ANTHROPIC_API_KEY"]
        )
        
        # Fallback for when Desktop supports sampling
        self.desktop_client = None  # Future
    
    async def sample_with_fallback(self, params):
        """
        Try sampling, fallback to local if unavailable.
        """
        try:
            # Try MCP sampling first
            response = await self.mcp_sample(params)
            return response
        except SamplingNotSupported:
            # Fallback to direct API
            response = await self.claude_api_complete(params)
            return response
        except Exception as e:
            # Final fallback to Qwen3 thinking mode
            return await self.local_reasoning(params)
```

### Phase 3: Context Mesh (Weeks 5-6)

#### 3.1 Secure Redis Context Mesh
```python
class SecureContextMesh:
    """
    Encrypted shared context between Claude and Qwen3.
    """
    def __init__(self):
        self.redis_client = redis.Redis(
            host='localhost',
            port=6379,
            password=os.environ["REDIS_PASSWORD"],
            ssl=True,
            ssl_certfile='./certs/client-cert.pem',
            ssl_keyfile='./certs/client-key.pem',
            ssl_ca_certs='./certs/ca-cert.pem'
        )
        
        # Encryption for sensitive data
        self.fernet = Fernet(os.environ["CONTEXT_ENCRYPTION_KEY"])
    
    async def write_context(self, key: str, value: dict, ttl: int = 3600):
        """
        Write encrypted context with TTL.
        """
        encrypted = self.fernet.encrypt(json.dumps(value).encode())
        await self.redis_client.setex(key, ttl, encrypted)
    
    async def read_context(self, key: str) -> dict:
        """
        Read and decrypt context.
        """
        encrypted = await self.redis_client.get(key)
        if encrypted:
            decrypted = self.fernet.decrypt(encrypted)
            return json.loads(decrypted)
        return None
```

## Cost Modeling & Optimization

### GPU Usage Tracking
```python
class CostTracker:
    """
    Track actual costs vs target (<$0.001/retrieval).
    """
    def __init__(self):
        self.gpu_cost_per_token = 0.000001  # $1 per million tokens
        self.embedding_cost_per_call = 0.00001
        self.redis_cost_per_gb = 0.05  # Monthly
    
    def calculate_retrieval_cost(self, tokens_processed, embeddings_generated):
        """
        Calculate per-retrieval cost.
        """
        llm_cost = tokens_processed * self.gpu_cost_per_token
        embedding_cost = embeddings_generated * self.embedding_cost_per_call
        storage_cost = 0.000001  # Amortized Redis cost
        
        total = llm_cost + embedding_cost + storage_cost
        
        if total > 0.001:
            self.optimize_pipeline()  # Trigger optimization
        
        return total
```

### Optimization Strategies
```python
class PipelineOptimizer:
    """
    Keep costs under target through dynamic optimization.
    """
    def optimize_pipeline(self):
        strategies = [
            self.reduce_embedding_dimensions,  # 4096 -> 2048
            self.enable_result_caching,
            self.batch_similar_queries,
            self.use_approximate_search,
            self.compress_context_mesh
        ]
        
        for strategy in strategies:
            if self.current_cost < self.target_cost:
                break
            strategy()
```

## Testing Strategy (Updated)

### MCP Inspector Validation
```bash
# Test with MCP Inspector first
mcp-inspector test \
  --server ./qwen3-rag-server \
  --spec-version 2025-06-18 \
  --test-sampling \
  --test-structured-output
```

### High Concurrency Testing
```python
async def test_concurrent_load():
    """
    Test with 50+ concurrent requests.
    """
    tasks = []
    for i in range(50):
        query = f"test_query_{i}"
        tasks.append(server.semantic_search(query))
    
    results = await asyncio.gather(*tasks)
    
    # Verify all succeeded
    assert all(r["status"] == "success" for r in results)
    
    # Check latency
    p50 = percentile([r["latency"] for r in results], 50)
    assert p50 < 300  # ms
```

## Security Checklist

- [ ] SSL/TLS for all transport layers
- [ ] Redis encryption at rest and in transit
- [ ] OAuth 2.0 for server authorization (new in 2025 spec)
- [ ] PII detection and removal before sampling
- [ ] Rate limiting on all endpoints
- [ ] Audit logging for compliance (GDPR, CCPA)
- [ ] Key rotation schedule (monthly)
- [ ] Penetration testing before production

## Updated URLs and Resources

### MCP 2025 Specification
- Current Spec (2025-06-18): https://spec.modelcontextprotocol.io/specification/2025-06-18/
- Migration Guide: https://modelcontextprotocol.io/docs/migration/2024-to-2025
- Structured Output Schemas: https://spec.modelcontextprotocol.io/specification/2025-06-18/structured-output/

### Qwen3 Resources (Verified)
- Qwen3-30B-A3B: https://huggingface.co/Qwen/Qwen3-30B-A3B
- Qwen3-Embedding: https://huggingface.co/Qwen/Qwen3-Embedding-8B
- Ollama Qwen3: https://ollama.com/library/qwen3:30b-a3b
- YaRN Implementation: https://github.com/jquesnelle/yarn

### Implementation Libraries
- FastMCP (Python, supports 2025 spec): https://github.com/jlowin/fastmcp
- MCP TypeScript SDK: https://github.com/modelcontextprotocol/typescript-sdk
- MCP Inspector: https://github.com/modelcontextprotocol/inspector

## Timeline (Revised)

### Week 1-2: Foundation
- Update to MCP 2025-06-18 spec
- Implement basic server with YaRN
- Validate with MCP Inspector
- Cost tracking infrastructure

### Week 3-4: Bidirectional
- Implement sampling client
- Test with Claude API
- Add fallback strategies
- Security hardening

### Week 5-6: Production Ready
- Context mesh with encryption
- High concurrency testing
- Performance optimization
- Documentation

### Week 7-8: Deployment
- Pilot with select users
- Monitor metrics
- Iterate based on feedback
- Scale gradually

## Success Criteria (Updated)

- **Retrieval Quality**: Precision >0.85, Recall >0.80
- **Latency**: P50 <300ms, P99 <1s (validated at 50+ QPS)
- **Cost**: <$0.001 per retrieval (tracked and optimized)
- **Security**: Pass penetration testing, GDPR compliant
- **Reliability**: 99.9% uptime, <0.1% error rate
- **Sampling Success**: >80% of sampling requests approved by users

## Final Notes on Sampling

Remember that sampling is about **collaboration**, not delegation. The server asks for help when it needs strategic guidance, but doesn't abdicate responsibility. The human-in-the-loop checkpoints ensure safety and quality, while the flexible model preferences respect client autonomy.

The power of sampling in our RAG architecture:
1. **Strategic Decisions**: Claude guides high-level retrieval strategy
2. **Quality Assurance**: Claude validates retrieval quality
3. **Disambiguation**: Claude helps interpret ambiguous queries
4. **Optimization**: Claude suggests consolidation strategies

But always with fallbacks—if sampling fails, Qwen3's thinking mode takes over. The system remains robust even without bidirectional communication, just less optimal.

The key is to use sampling sparingly and strategically, not as a crutch. It's the difference between a junior developer asking for help on every line of code versus asking for architectural guidance at critical decision points.
