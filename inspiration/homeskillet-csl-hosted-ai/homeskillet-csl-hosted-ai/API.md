# API Documentation

## Overview

The Ubiquity Harpoon HTTP API provides a unified interface for AI orchestration, text classification, model inference, and multi-agent coordination. All endpoints return JSON responses and support CORS for web integration.

**Base URL**: `http://localhost:8080` (configurable via `SERVICE_PORT` environment variable)

## Authentication

Currently, the API is open (no authentication required). Authentication can be configured via environment variables:

```bash
# Optional API key authentication (planned)
MCP_API_KEY=your-api-key

# GitHub OAuth (for advanced features)  
GITHUB_CLIENT_ID=your-client-id
GITHUB_CLIENT_SECRET=your-secret
```

## Health and Status Endpoints

### GET /health

Check service health and capabilities.

**Request:**
```http
GET /health HTTP/1.1
Host: localhost:8080
```

**Response:**
```json
{
  "status": "healthy",
  "deployment_modes": ["native", "hosted_ai"],
  "version": "0.1.0"
}
```

**Response Codes:**
- `200 OK`: Service is healthy and operational
- `500 Internal Server Error`: Service has internal issues

**Use Cases:**
- Load balancer health checks
- Monitoring system integration
- Capability discovery

## Legacy Compatibility Endpoints

These endpoints maintain compatibility with existing integrations while utilizing the new unified architecture.

### POST /classify

Classify text complexity and route to appropriate model.

**Request:**
```http
POST /classify HTTP/1.1
Host: localhost:8080
Content-Type: application/json

{
  "text": "Write a hello world program in Python"
}
```

**Response:**
```json
{
  "category": "simple",
  "complexity": "0.15",
  "latency_ms": 42
}
```

**Fields:**
- `text` (string, required): Text to classify
- `category` (string): Either "simple" or "complex"
- `complexity` (string): Confidence score (0.0-1.0)
- `latency_ms` (integer): Processing time in milliseconds

**Response Codes:**
- `200 OK`: Classification successful
- `400 Bad Request`: Invalid input format
- `500 Internal Server Error`: Classification failed

**Current Behavior:**
- Uses mock classification engine (returns random scores)
- Will use actual MLX models when PyMLX features are enabled
- Routes through UnifiedOrchestrator for consistent processing

### POST /run

Generate text response using auto-routed model selection.

**Request:**
```http
POST /run HTTP/1.1
Host: localhost:8080
Content-Type: application/json

{
  "text": "Explain quantum computing in simple terms"
}
```

**Response:**
```json
{
  "output": "No inference engine linked (feature `pymlx` disabled)."
}
```

**Fields:**
- `text` (string, required): Input prompt for generation
- `output` (string): Generated text response

**Response Codes:**
- `200 OK`: Generation successful  
- `400 Bad Request`: Invalid input format
- `500 Internal Server Error`: Generation failed

**Current Behavior:**
- Returns mock response when PyMLX features disabled
- Will use MLX models for actual inference when enabled
- Supports temperature and token limits (internally configured)

## Unified v2 API Endpoints

Advanced endpoints for comprehensive AI orchestration workflows.

### POST /v2/process

Process text through the complete orchestration pipeline with optional fragment context.

**Request:**
```http
POST /v2/process HTTP/1.1
Host: localhost:8080
Content-Type: application/json

{
  "text": "Implement a binary search algorithm",
  "deployment": "Native",
  "fragment_context": {
    "path": "src/search.rs",
    "idx": 0,
    "lines": "1-20"
  }
}
```

**Response:**
```json
{
  "classification": {
    "is_complex": true,
    "confidence": 0.87
  },
  "inference_result": {
    "text": "Generated implementation...",
    "token_count": 156,
    "latency_ms": 234
  },
  "fragment_analysis": {
    "hygiene_score": 0.92,
    "suggestions": ["Add error handling", "Include documentation"]
  }
}
```

**Request Fields:**
- `text` (string, required): Input text to process
- `deployment` (string, optional): "Native" or "HostedAI" (defaults to Native)
- `fragment_context` (object, optional): Code fragment context
  - `path` (string): File path
  - `idx` (integer): Fragment index
  - `lines` (string): Line range (e.g., "1-20")

**Response Fields:**
- `classification`: Classification results
- `inference_result`: Generated text (if applicable)
- `fragment_analysis`: Code quality analysis (if fragment provided)

### POST /v2/covenant

Create a work covenant defining transformation goals.

**Request:**
```http
POST /v2/covenant HTTP/1.1
Host: localhost:8080
Content-Type: application/json

{
  "title": "Refactor Authentication System",
  "description": "Modernize auth to use JWT tokens",
  "reality_state": {
    "description": "Current session-based authentication",
    "key_aspects": ["cookie-based", "server-side sessions", "stateful"]
  },
  "target_state": {
    "description": "JWT-based stateless authentication", 
    "success_criteria": [
      "Token refresh mechanism",
      "Secure storage",
      "Stateless operation"
    ]
  }
}
```

**Response:**
```json
{
  "covenant_id": "cov-abc123-def456"
}
```

**Request Fields:**
- `title` (string, required): Covenant title
- `description` (string, required): Detailed description
- `reality_state` (object, required): Current state definition
  - `description` (string): Current state description
  - `key_aspects` (array): List of current characteristics
- `target_state` (object, required): Desired end state
  - `description` (string): Target state description  
  - `success_criteria` (array): Success metrics

**Response Fields:**
- `covenant_id` (string): Unique covenant identifier for tracking

### POST /v2/strike

Execute coordinated changes across multiple repositories based on a covenant.

**Request:**
```http
POST /v2/strike HTTP/1.1
Host: localhost:8080
Content-Type: application/json

{
  "covenant_id": "cov-abc123-def456",
  "target_repos": [
    "org/auth-service",
    "org/frontend-app",
    "org/mobile-client"
  ]
}
```

**Response:**
```json
{
  "strike_id": "str-789xyz-012abc",
  "status": "initiated",
  "targets": [
    {
      "repo": "org/auth-service",
      "status": "pending",
      "estimated_changes": 12
    },
    {
      "repo": "org/frontend-app", 
      "status": "pending",
      "estimated_changes": 8
    },
    {
      "repo": "org/mobile-client",
      "status": "pending", 
      "estimated_changes": 5
    }
  ],
  "timeline": {
    "estimated_completion": "2024-01-15T14:30:00Z",
    "phases": ["analysis", "preparation", "execution", "verification"]
  }
}
```

**Request Fields:**
- `covenant_id` (string, required): Previously created covenant ID
- `target_repos` (array, required): List of repository identifiers

**Response Fields:**
- `strike_id` (string): Unique strike operation identifier
- `status` (string): Current operation status
- `targets` (array): Per-repository status and estimates
- `timeline` (object): Execution timeline information

## Error Handling

### Standard Error Response Format

All endpoints return errors in a consistent format:

```json
{
  "error": {
    "code": "CLASSIFICATION_FAILED",
    "message": "Unable to classify input text",
    "details": {
      "input_length": 0,
      "reason": "Empty input not allowed"
    }
  }
}
```

### HTTP Status Codes

- `200 OK`: Request successful
- `400 Bad Request`: Invalid input or parameters
- `401 Unauthorized`: Authentication required (when enabled)
- `403 Forbidden`: Insufficient permissions
- `404 Not Found`: Endpoint not found
- `429 Too Many Requests`: Rate limit exceeded (when enabled)
- `500 Internal Server Error`: Server-side error
- `503 Service Unavailable`: Service temporarily unavailable

### Common Error Scenarios

#### Invalid JSON
```json
{
  "error": {
    "code": "INVALID_JSON",
    "message": "Request body is not valid JSON",
    "details": {
      "parse_error": "Expected ',' at line 3, column 15"
    }
  }
}
```

#### Missing Required Fields
```json
{
  "error": {
    "code": "MISSING_FIELD", 
    "message": "Required field 'text' is missing",
    "details": {
      "required_fields": ["text"],
      "provided_fields": ["deployment"]
    }
  }
}
```

#### Service Not Available
```json
{
  "error": {
    "code": "SERVICE_UNAVAILABLE",
    "message": "No inference engine linked (feature `pymlx` disabled).",
    "details": {
      "available_modes": ["mock", "hosted_ai"],
      "requested_mode": "native"
    }
  }
}
```

## Configuration and Environment Variables

### Service Configuration

```bash
# Server binding
SERVICE_HOST=0.0.0.0                    # Default: 0.0.0.0
SERVICE_PORT=8080                       # Default: 8080

# Logging
RUST_LOG=info                           # Default: error
RUST_BACKTRACE=1                        # For debugging
```

### HostedAI Integration

```bash  
# HostedAI cloud GPU service
HOSTED_AI_BASE_URL=https://api.hosted.ai
HOSTED_AI_API_KEY=your-api-key
HOSTED_AI_POOL_ID=gpu-pool-1
HOSTED_AI_OVERCOMMIT=true               # Allow overcommit
```

### MCP (Model Context Protocol)

```bash
# WebSocket server for IDE integration
MCP_WS_HOST=127.0.0.1                   # Default: 127.0.0.1  
MCP_WS_PORT=3002                        # Default: 3002
MCP_API_KEY=optional-auth-key           # Optional authentication
```

### GitHub Integration

```bash
# OAuth for repository operations
GITHUB_CLIENT_ID=your-github-client-id
GITHUB_CLIENT_SECRET=your-github-secret
```

## Rate Limiting

Rate limiting is planned but not currently implemented. When enabled:

- Default: 100 requests/minute per IP
- Burst: 20 requests in 10 seconds
- Headers: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`

## CORS Policy

The API includes permissive CORS headers for development:

```http
Access-Control-Allow-Origin: *
Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS
Access-Control-Allow-Headers: Content-Type, Authorization
```

For production, configure appropriate CORS policies.

## SDK and Client Examples

### cURL Examples

```bash
# Health check
curl http://localhost:8080/health

# Text classification
curl -X POST http://localhost:8080/classify \
  -H "Content-Type: application/json" \
  -d '{"text": "Complex machine learning algorithm"}'

# Text generation
curl -X POST http://localhost:8080/run \
  -H "Content-Type: application/json" \
  -d '{"text": "Write a function to sort an array"}'

# Unified processing
curl -X POST http://localhost:8080/v2/process \
  -H "Content-Type: application/json" \
  -d '{
    "text": "Optimize database queries",
    "deployment": "HostedAI",
    "fragment_context": {
      "path": "src/db.rs",
      "idx": 5,
      "lines": "100-150"
    }
  }'
```

### JavaScript/TypeScript

```typescript
class UbiquityHarpoonClient {
  constructor(private baseUrl: string = 'http://localhost:8080') {}

  async health(): Promise<HealthResponse> {
    const response = await fetch(`${this.baseUrl}/health`);
    return response.json();
  }

  async classify(text: string): Promise<ClassificationResponse> {
    const response = await fetch(`${this.baseUrl}/classify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text })
    });
    return response.json();
  }

  async run(text: string): Promise<GenerationResponse> {
    const response = await fetch(`${this.baseUrl}/run`, {
      method: 'POST', 
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text })
    });
    return response.json();
  }

  async processUnified(request: UnifiedRequest): Promise<UnifiedResponse> {
    const response = await fetch(`${this.baseUrl}/v2/process`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request)
    });
    return response.json();
  }
}

// Usage
const client = new UbiquityHarpoonClient();
const health = await client.health();
console.log('Service status:', health.status);
```

### Python

```python
import requests
import json

class UbiquityHarpoonClient:
    def __init__(self, base_url="http://localhost:8080"):
        self.base_url = base_url
        
    def health(self):
        response = requests.get(f"{self.base_url}/health")
        return response.json()
        
    def classify(self, text):
        response = requests.post(
            f"{self.base_url}/classify",
            json={"text": text}
        )
        return response.json()
        
    def run(self, text):
        response = requests.post(
            f"{self.base_url}/run", 
            json={"text": text}
        )
        return response.json()
        
    def process_unified(self, text, deployment="Native", fragment_context=None):
        request = {
            "text": text,
            "deployment": deployment
        }
        if fragment_context:
            request["fragment_context"] = fragment_context
            
        response = requests.post(
            f"{self.base_url}/v2/process",
            json=request
        )
        return response.json()

# Usage
client = UbiquityHarpoonClient()
health = client.health()
print(f"Service status: {health['status']}")

classification = client.classify("Complex algorithm implementation")
print(f"Complexity: {classification['category']}")
```

### Rust

```rust
use reqwest::Client;
use serde::{Deserialize, Serialize};

#[derive(Serialize)]
struct ClassifyRequest {
    text: String,
}

#[derive(Deserialize)]
struct ClassifyResponse {
    category: String,
    complexity: String,
    latency_ms: u128,
}

pub struct UbiquityHarpoonClient {
    client: Client,
    base_url: String,
}

impl UbiquityHarpoonClient {
    pub fn new(base_url: &str) -> Self {
        Self {
            client: Client::new(),
            base_url: base_url.to_string(),
        }
    }

    pub async fn classify(&self, text: &str) -> Result<ClassifyResponse, reqwest::Error> {
        let request = ClassifyRequest {
            text: text.to_string(),
        };
        
        let response = self
            .client
            .post(&format!("{}/classify", self.base_url))
            .json(&request)
            .send()
            .await?;
            
        response.json().await
    }
}

// Usage
#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let client = UbiquityHarpoonClient::new("http://localhost:8080");
    let result = client.classify("Complex algorithm").await?;
    println!("Category: {}", result.category);
    Ok(())
}
```

## Performance and Monitoring

### Metrics

The service exposes internal metrics via structured logging:

```json
{
  "timestamp": "2024-01-15T10:30:45Z",
  "level": "INFO",
  "target": "service::handlers",
  "message": "Request processed",
  "fields": {
    "endpoint": "/classify",
    "latency_ms": 42,
    "status": 200,
    "input_length": 156
  }
}
```

### Health Check Details

The `/health` endpoint can be extended with query parameters (planned):

```http
GET /health?detailed=true

{
  "status": "healthy",
  "deployment_modes": ["native", "hosted_ai"],
  "version": "0.1.0",
  "uptime_seconds": 3661,
  "memory_usage": {
    "allocated": "45MB",
    "peak": "67MB"
  },
  "request_stats": {
    "total_requests": 1247,
    "requests_per_second": 2.3,
    "average_latency_ms": 45
  }
}
```

This API documentation provides complete coverage of the current HTTP interface while noting planned features and proper integration patterns.