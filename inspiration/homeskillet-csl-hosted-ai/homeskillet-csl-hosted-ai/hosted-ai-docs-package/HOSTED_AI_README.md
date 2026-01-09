# Harpoon Platform - HostedAI Integration Guide

**Document Owner:** Prompted LLC  
**Contact:** integrations@promptedllc.com  
**Purpose:** How we envision Harpoon connecting to HostedAI's software-defined GPU platform within the current proof-of-concept scope

---

## Executive Summary

Harpoon is an AI orchestration platform that combines model routing with multi-agent coordination capabilities. This document describes how our platform can integrate with HostedAI's software-defined GPU model by consuming vGPU resources for compute-intensive workloads.

### Key Integration Points

1. **Resource-based allocation** via vGPU pools (TFLOPS + VRAM)
2. **Multi-tenant isolation** with secure workload execution
3. **Adaptive scheduling** with overcommit support
4. **Intelligent Memory Management (IMM)** transparency
5. **Comprehensive metrics** for usage tracking and billing

---

## Implementation Status Update

**As of October 2025: Integration-Ready Architecture**

### 📍 Implementation Location
- **Core Implementation**: `crates/orchestrator/src/hosted_ai.rs`
- **Metrics Collection**: `crates/orchestrator/src/metrics.rs`
- **Configuration**: `crates/orchestrator/src/config.rs`
- **HTTP Server**: `crates/orchestrator/src/server.rs`
- **Tests**: `crates/orchestrator/tests/hosted_ai_integration.rs`

### ✅ Completed Implementation
- **HTTP Client**: Retry logic and exponential backoff are implemented and validated
- **Authentication**: Bearer token management with secure header handling is implemented
- **Error Handling**: Circuit breaker pattern implemented, graceful degradation to mocks
- **Monitoring**: Metrics exported via Prometheus for operational visibility
  - GPU allocation metrics (counters, histograms, gauges)
  - Inference request tracking with latency histograms
  - Cost estimation and tracking
  - API request duration monitoring
- **Configuration**: Flexible YAML/TOML/env configuration system
- **HTTP Server**: Production Axum server with /health, /metrics, /v1/* endpoints
- **Testing**: 10+ integration test scenarios covering all edge cases
- **Deployment**: Docker and Kubernetes manifests ready

### Pending items awaiting API credentials
- WebSocket support for real-time updates
- Token usage tracking from API responses
- Live health check verification against real endpoints

### 📍 Implementation Location
- **Core Implementation**: `crates/orchestrator/src/hosted_ai.rs`
- **Metrics Collection**: `crates/orchestrator/src/metrics.rs`
- **Configuration**: `crates/orchestrator/src/config.rs`
- **HTTP Server**: `crates/orchestrator/src/server.rs`
- **Tests**: `crates/orchestrator/tests/hosted_ai_integration.rs`

---

## 1. Platform Architecture

### 1.1 System Overview

Harpoon operates as a unified orchestration layer that intelligently routes requests between different AI models and coordinates multi-agent workflows:

```mermaid
%%{init: {
  "theme": "dark",
  "themeVariables": {
    "primaryColor": "#1e2a32",
    "primaryTextColor": "#e6edf3",
    "primaryBorderColor": "#3a4a55",
    "secondaryColor": "#0b2230",
    "tertiaryColor": "#0f2a3a",
    "fontSize": "13px"
  }
}}%%
flowchart TB

%% =========================
%% LAYERS / SUBGRAPHS
%% =========================
subgraph CLIENT["Client Layer"]
  A1["Client Apps"]
  A2["Integrations"]
end

subgraph ORCH["Harpoon Orchestration Layer"]
  direction TB
  OX["Ingress API"]
  OR["Router Engine"]
  OA["Agent Coordinator"]
  OF["Fragmentation & Fusion"]
  OQ["QoS & SLA Policy"]
  OC["Circuit Breaker"]
  OM["Metrics Exporter"]
  OL["Structured Logger"]
end

subgraph CFG["Control & Secrets"]
  direction TB
  CE["Config Store"]
  CS["Secret Store"]
end

subgraph LOCAL["Local Compute (CPU-first)"]
  direction TB
  L1["MLX Runtime"]
  L2["Ollama Runtime"]
end

subgraph HOSTED["Hosted·ai Compute Layer"]
  direction TB

  subgraph HAPI["Hosted·ai API Surface"]
    HAU["Auth Gateway"]
    HAL["Allocator API"]
    HIN["Inference API"]
    HUS["Usage & Metrics API"]
  end

  subgraph HPOOL["GPU Pools"]
    direction LR
    HP1["Pool Public"]
    HP2["Pool Private"]
    HP3["Pool Preemptible"]
  end
end

subgraph OBS["Observability"]
  direction LR
  PM["Prometheus"]
  GF["Grafana"]
  OT["OpenTelemetry Collector"]
end

%% =========================
%% PRIMARY FLOWS
%% =========================
A1 -->|requests| OX
A2 -->|events| OX

OX --> OR
OR --> OA
OA --> OF
OF --> OQ

%% Routing decisions
OQ -->|simple route| LOCAL
OQ -->|heavy route| HOSTED

%% Local execution
LOCAL -->|execute| OM
LOCAL -->|logs| OL

%% Hosted·ai execution (primary inference via endpoints)
OR -.->|prepare request| HAU
HAU --> HIN
HIN --> HUS

%% Pools involvement (conceptual scheduling)
HIN -. schedules .-> HPOOL

%% =========================
%% OPTIONAL ALLOCATOR LANE (PHASE 2)
%% =========================
%% Dotted optional path
OR -. optional: allocate/release .-> HAL
HAL -. allocation id .-> HIN
HIN -. release on completion .-> HAL

%% =========================
%% CONTROL & SECRETS
%% =========================
CE --> OR
CE --> OA
CE --> OQ
CS --> OR
CS --> OA
CS --> OX

%% =========================
%% OBSERVABILITY WIRING
%% =========================
OM --> PM
PM --> GF
OL --> OT

%% Hosted·ai metrics for reconciliation
HUS --> PM

%% =========================
%% LINK STYLES
%% =========================
linkStyle 12,13,14 stroke:#6aa0c7,stroke-width:1.5px,stroke-dasharray:4 4
linkStyle 5,6,7 stroke:#88c0d0,stroke-width:1.5px
linkStyle 9,10,11 stroke:#88c0d0,stroke-width:1.5px

%% =========================
%% CLASSES
%% =========================
classDef layer fill:#12212c,stroke:#3a4a55,color:#e6edf3,stroke-width:1px;
classDef compute fill:#0b2230,stroke:#3a4a55,color:#e6edf3,stroke-width:1px;
classDef api fill:#152733,stroke:#3a4a55,color:#e6edf3,stroke-width:1px;
classDef obs fill:#101820,stroke:#3a4a55,color:#e6edf3,stroke-width:1px;

class CLIENT,ORCH,CFG,LOCAL,HOSTED,OBS layer
class HAPI api
class HPOOL,LOCAL compute
class PM,GF,OT obs
```

### 1.2 Model Specifications

#### Gemma-270M (Router/Classifier)
- **Role**: Fast classification, extraction, summarization
- **Resource Requirements**: 
  - VRAM: ~2GB
  - TFLOPS: ~5 (inference)
- **Typical Latency**: <100ms
- **Context Window**: 4096 tokens

#### Qwen-30B (Reasoning Engine)
- **Role**: Complex reasoning, code generation, analysis
- **Resource Requirements**:
  - VRAM: ~20GB (4-bit quantized)
  - TFLOPS: ~30 (inference)
- **Typical Latency**: 500-2000ms
- **Context Window**: 8192 tokens
- **MoE Architecture**: Optimized for batch size=1

### 1.3 Request Flow

1. **Classification Phase** (Gemma-270M)
   - Analyze request complexity
   - Determine routing path
   - Extract key parameters

2. **Execution Phase** (Model-specific)
   - Simple tasks → Continue with Gemma
   - Complex tasks → Route to Qwen-30B
   - Multi-step tasks → Engage agent coordinator

3. **Post-processing**
   - Response formatting
   - Metric collection
   - Resource cleanup

---

## 2. HostedAI Integration Design

### 2.1 Resource Allocation Model

Our platform can request HostedAI vGPU resources using standardized units:

```json
{
  "allocation_request": {
    "pool_id": "production-pool",
    "resources": {
      "tflops": 30,
      "vram_mb": 20480
    },
    "job_metadata": {
      "model": "qwen-30b",
      "workload_type": "inference",
      "expected_duration_ms": 2000
    },
    "policies": {
      "overcommit": true,
      "preemptible": true,
      "priority": "normal"
    }
  }
}
```

### 2.2 Workload Scheduling

Our platform is designed to work with HostedAI's adaptive scheduling features:

- **Overcommit Support**: Can operate with partial resources during contention
- **Preemption Handling**: Implements state checkpointing for graceful suspension/resume
- **Priority Classes**: Differentiates between interactive and batch workloads
- **Pool Selection**: Supports failover between public/private pools

### 2.3 Memory Management Integration

The platform is designed to work with HostedAI's IMM:

- **Spill-tolerant**: Performance degrades gracefully with RAM spillover
- **Memory Profiling**: Tracks working set sizes for optimal allocation
- **Context Management**: Implements adaptive context windows based on available VRAM
- **KV Cache Optimization**: Manages memory usage for long conversations

---

## 3. API Integration Specifications

### 3.1 Resource Lifecycle Management

#### Allocate vGPU Resources
```http
POST /v1/pools/{pool_id}/allocations
Authorization: Bearer {api_key}

{
  "tflops": 30,
  "vram_mb": 20480,
  "job_id": "job-123",
  "metadata": {
    "model": "qwen-30b",
    "workload_type": "inference"
  },
  "overcommit": true
}

Response:
{
  "allocation_id": "alloc-abc123",
  "status": "active",
  "resources": {
    "tflops": 30,
    "vram_mb": 20480
  },
  "expires_at": "2025-01-01T12:00:00Z",
  "pool_info": {
    "pool_id": "production-pool",
    "availability": "high"
  }
}
```

#### Execute Workload
```http
POST /v1/allocations/{allocation_id}/execute
Authorization: Bearer {api_key}

{
  "workload": {
    "type": "llm_inference",
    "model_id": "qwen-30b",
    "input": {
      "prompt": "...",
      "parameters": {
        "max_tokens": 512,
        "temperature": 0.7
      }
    }
  }
}
```

#### Release Resources
```http
POST /v1/allocations/{allocation_id}/release
Authorization: Bearer {api_key}

{
  "metrics": {
    "tokens_generated": 450,
    "execution_time_ms": 1823,
    "peak_vram_mb": 18432
  }
}
```

### 3.2 Monitoring and Metrics

#### Submit Usage Metrics
```http
POST /v1/metrics
Authorization: Bearer {api_key}

{
  "job_id": "job-123",
  "allocation_id": "alloc-abc123",
  "metrics": {
    "model": "qwen-30b",
    "tokens_processed": 1200,
    "tokens_generated": 450,
    "execution_time_ms": 1823,
    "tflops_seconds": 54.69,
    "vram_mb_seconds": 36864
  }
}
```

---

## 4. Deployment Configuration

### 4.1 Environment Variables

```bash
# HostedAI Configuration
HOSTED_AI_URL=https://api.hosted.ai
HOSTED_AI_API_KEY=your-api-key
HOSTED_AI_POOL_ID=production-pool
HOSTED_AI_OVERCOMMIT=true

# Model Configuration
MODEL_GEMMA_REPO=google/gemma-270m
MODEL_QWEN_REPO=Qwen/Qwen-30B
MODEL_ROUTING_THRESHOLD=0.7

# Service Configuration
SERVICE_PORT=8080
LOG_LEVEL=info
METRICS_ENABLED=true
```

### 4.2 Configuration File

```yaml
# config.yaml
deployment:
  mode: "hosted_ai"
  
hosted_ai:
  base_url: "https://api.hosted.ai"
  api_key: "${HOSTED_AI_API_KEY}"
  pool_id: "production-pool"
  
  resource_profiles:
    gemma:
      tflops: 5
      vram_mb: 2048
      overcommit: true
      
    qwen:
      tflops: 30
      vram_mb: 20480
      overcommit: true
      preemptible: true
      
  retry_policy:
    max_attempts: 3
    backoff_ms: [1000, 2000, 4000]
    
  metrics:
    enabled: true
    batch_size: 100
    flush_interval_s: 60
```

---

## 5. Operational Considerations

### 5.1 Failure Handling

1. **Allocation Failures**
   - Exponential backoff with jitter
   - Fallback to alternative pools
   - Graceful degradation to smaller models

2. **Preemption Events**
   - Checkpoint current state
   - Release resources cleanly
   - Resubmit with higher priority if needed

3. **Network Failures**
   - Local request queuing
   - Automatic retry with idempotency
   - Circuit breaker pattern

### 5.2 Performance Optimization

1. **Resource Right-sizing**
   - Profile actual usage patterns
   - Adjust allocation requests dynamically
   - Utilize overcommit during low-contention periods

2. **Latency Optimization**
   - Keep Gemma allocations warm
   - Pre-allocate for predictable workloads
   - Use region-local pools when available

3. **Cost Optimization**
   - Release resources immediately after use
   - Batch similar requests when possible
   - Leverage spot/preemptible allocations

### 5.3 Security Requirements

1. **Multi-tenant Isolation**
   - No data leakage between allocations
   - Process-level isolation enforcement
   - Encrypted data in transit

2. **Access Control**
   - API key rotation support
   - Workspace-based access control
   - Audit logging for compliance

---

## 6. Integration Validation Plan

### 6.1 Functional Testing

- [ ] Basic allocation/release cycle
- [ ] Model inference execution
- [ ] Preemption handling
- [ ] Pool failover scenarios
- [ ] Metric submission

### 6.2 Performance Testing

- [ ] Latency benchmarks (p50, p95, p99)
- [ ] Throughput under various loads
- [ ] Resource utilization efficiency
- [ ] IMM spillover impact

### 6.3 Security Testing

- [ ] Isolation verification
- [ ] API authentication flows
- [ ] Data encryption validation
- [ ] Access control matrix

---

## 7. Required Information for Integration

To complete our integration and replace the mock implementations, we need the following specific information:

### 7.1 API Endpoints (CRITICAL)

1. **Base URL and Authentication**
   ```
   HOSTED_AI_BASE_URL: _____________________ (e.g., https://api.hosted-ai.com)
   Authentication: [ ] API Key [ ] OAuth [ ] mTLS
   Rate Limits: _____ requests/second
   ```

2. **GPU Allocation Endpoint**
   ```
   POST /v1/allocations (or actual path: _____________)
   Request Body:
   {
     "pool_id": "string",
     "resources": {
       "tflops": number,
       "vram_mb": number
     },
     "priority": "normal|high|spot",
     "overcommit": boolean
   }
   
   Response:
   {
     "allocation_id": "string",
     "assigned_gpu": "string", 
     "status": "active|pending|error",
     // What other fields? _______________
   }
   ```

3. **Inference Endpoint**
   ```
   POST /v1/allocations/{allocation_id}/inference (or actual path: _____________)
   Request Body:
   {
     "model": "string",
     "prompt": "string",
     "parameters": {
       "max_tokens": number,
       "temperature": number,
       // What other parameters? _______________
     }
   }
   
   Response:
   {
     "text": "string",
     "tokens_used": number,
     "latency_ms": number,
     // What other fields? _______________
   }
   ```

4. **Release Endpoint**
   ```
   DELETE /v1/allocations/{allocation_id} (or actual path: _____________)
   Response: ???
   ```

### 7.2 Resource Specifications

1. **TFLOPS Calculation**
   - How do you calculate TFLOPS requirements?
   - Minimum/maximum values allowed: _____
   - Granularity/step size: _____

2. **VRAM Allocation**
   - Minimum allocation size: _____ MB
   - Maximum allocation size: _____ MB
   - Allocation increments: _____ MB

3. **Pool Configuration**
   - Available pool IDs: _____________________
   - Pool capabilities/restrictions: _____________________

### 7.3 Error Handling

Please provide the complete error response format:
```json
{
  "error": {
    "code": "string or number?",
    "message": "string",
    "details": {},
    // Other fields? _______________
  }
}
```

Error codes we should handle:
- Rate limiting: Code _____, Action _____
- No capacity: Code _____, Action _____
- Preemption: Code _____, Action _____
- Invalid request: Code _____, Action _____
- Authentication failure: Code _____, Action _____

### 7.4 WebSocket Support (if available)

Do you support WebSocket connections for:
- [ ] Real-time allocation status updates
- [ ] Streaming inference responses
- [ ] Metric reporting

If yes, WebSocket endpoint: _____________________

### 7.5 Testing Environment

1. **Staging Access**
   ```
   STAGING_BASE_URL: _____________________
   STAGING_API_KEY: _____________________
   TEST_POOL_ID: _____________________
   ```

2. **Test Limitations**
   - Rate limits in staging: _____
   - Available resources: _____
   - Data retention: _____

### 7.6 SDK/Client Libraries

Do you provide:
- [ ] OpenAPI/Swagger spec (URL: _______________)
- [ ] Rust SDK
- [ ] gRPC definitions
- [ ] Postman collection

### 7.7 Monitoring & Metrics

1. **Metrics Endpoint**
   ```
   GET /v1/metrics (or actual path: _____________)
   Response format: ???
   ```

2. **Required Metrics Submission**
   Do we need to report:
   - [ ] Custom metrics (format: _______________)
   - [ ] Usage telemetry (endpoint: _______________)

### 7.8 Billing Integration

1. **Usage Tracking**
   - How are TFLOPS-seconds calculated?
   - How are VRAM-MB-seconds calculated?
   - Billing granularity: _____

2. **Cost Monitoring**
   - API to check current usage: _____________________
   - API to check remaining quota: _____________________

---

## 8. Appendices

### A. Resource Requirement Matrix

| Model | Task Type | TFLOPS | VRAM (MB) | Latency Target |
|-------|-----------|--------|-----------|----------------|
| Gemma-270M | Classification | 5 | 2,048 | <100ms |
| Gemma-270M | Extraction | 5 | 2,048 | <200ms |
| Qwen-30B | Reasoning | 30 | 20,480 | <2000ms |
| Qwen-30B | Code Generation | 30 | 20,480 | <3000ms |

### B. Error Code Mapping

| HostedAI Code | Homeskillet Action |
|---------------|-------------------|
| 429 (Rate Limited) | Exponential backoff |
| 503 (No Capacity) | Try alternate pool |
| 410 (Preempted) | Checkpoint and retry |
| 402 (Quota Exceeded) | Notify ops team |

### C. Metric Definitions

- **tflops_seconds**: Cumulative TFLOPS consumed
- **vram_mb_seconds**: Cumulative VRAM allocation
- **tokens_per_second**: Inference throughput
- **queue_depth**: Pending request count

---

**Next Steps:**

1. Provide us with API access credentials and documentation
2. Confirm resource unit definitions and pricing
3. Schedule technical integration kickoff
4. Begin staging environment testing

Contact: integrations@prompted365.com