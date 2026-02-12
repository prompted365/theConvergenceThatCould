# Web Intelligence Integration Guide

This guide covers the integration of **crawlset** into operationTorque as a web intelligence extraction platform. crawlset provides self-hosted web crawling, webset collections, distributed processing, and vector search -- all accessible through operationTorque's unified API surface.

## What crawlset Provides

| Capability | Description |
|---|---|
| **Web Extraction** | Playwright-based browser automation for crawling any URL |
| **Webset Collections** | Organized collections of web content by topic or entity |
| **Hybrid Search** | Combined vector similarity (RuVector HNSW + GNN) and keyword matching (BM25) |
| **Monitors** | Scheduled cron jobs that detect new or changed web content |
| **Enrichments** | LLM-powered metadata enrichment (company, person, content analysis) |
| **Task Queue** | Celery workers with three priority tiers (realtime, batch, background) |

## Architecture

```
operationTorque (port 3000)
  |
  |-- POST /webhook/web-signals   <-- crawlset sends events here
  |-- GET  /api/web-intelligence/* --> proxied to crawlset backend
  |
  +-- docker-compose.web-intelligence.yml
        |
        +-- crawlset-backend   (port 8001)  FastAPI application
        +-- crawlset-redis     (port 6380)  Message broker
        +-- crawlset-ruvector  (port 6334)  Rust vector database
        +-- crawlset-worker-*               Celery workers (3 queues)
        +-- crawlset-beat                   Periodic scheduler
        +-- crawlset-flower    (port 5556)  Celery monitoring UI
```

## Setup

### 1. Initialize the Submodule

```bash
cd operationTorque
git submodule update --init --recursive
```

### 2. Configure Environment Variables

Create or update your `.env` file in the project root:

```bash
# Required: shared secret for webhook signature verification
CRAWLSET_WEBHOOK_SECRET=your-secret-here-generate-with-openssl-rand-hex-32

# Optional: override crawlset API base URL (default: http://localhost:8001/api)
CRAWLSET_API_URL=http://localhost:8001/api
```

Create the crawlset-specific env file:

```bash
cp vendor/crawlset/.env.example vendor/crawlset/.env
# Edit vendor/crawlset/.env and add your LLM API keys
```

### 3. Start the Docker Services

```bash
# Start the web intelligence stack
docker-compose -f docker-compose.web-intelligence.yml up -d

# Check that all services are healthy
docker-compose -f docker-compose.web-intelligence.yml ps

# View logs
docker-compose -f docker-compose.web-intelligence.yml logs -f crawlset-backend
```

### 4. Verify Health

```bash
# crawlset backend health
curl http://localhost:8001/health

# RuVector health
curl http://localhost:6334/health

# Web signals webhook health
curl http://localhost:3000/webhook/web-signals/health

# Web intelligence proxy health
curl http://localhost:3000/api/web-intelligence/health
```

## Environment Variables Reference

| Variable | Required | Default | Description |
|---|---|---|---|
| `CRAWLSET_WEBHOOK_SECRET` | Yes (prod) | `""` | HMAC-SHA256 secret for webhook signature validation |
| `CRAWLSET_API_URL` | No | `http://localhost:8001/api` | Base URL of the crawlset backend |
| `WEBHOOK_PORT` | No | `3000` | Port for the operationTorque webhook server |

### crawlset-specific variables (in `vendor/crawlset/.env`)

| Variable | Required | Description |
|---|---|---|
| `LLM_API_KEY` | Yes | API key for LLM provider (Requesty/OpenAI/Anthropic) |
| `LLM_PROVIDER` | No | LLM provider name |
| `PROXY_URL` | No | Proxy for outbound requests |

## API Endpoints

All web intelligence endpoints are served under `/api/web-intelligence/` on the operationTorque server (default port 3000).

### Extraction

```bash
# Extract content from a URL
POST /api/web-intelligence/extract
Content-Type: application/json

{
  "url": "https://example.com/article",
  "options": {
    "include_images": true,
    "extract_links": true
  }
}
```

### Websets

```bash
# Create a webset
POST /api/web-intelligence/websets
Content-Type: application/json

{
  "name": "Competitor Analysis Q1",
  "description": "Tracking competitor product launches",
  "urls": ["https://competitor.com/blog"],
  "max_items": 100
}

# Get a webset
GET /api/web-intelligence/websets/:id

# Search within a webset
GET /api/web-intelligence/websets/:id/search?query=product+launch&top_k=10
```

### Monitors

```bash
# Create a monitor
POST /api/web-intelligence/monitors
Content-Type: application/json

{
  "name": "Daily competitor check",
  "webset_id": "ws_abc123",
  "schedule": "0 9 * * *",
  "behavior": "search",
  "query": "new product announcement"
}
```

### Search

```bash
# Global hybrid search across all websets
POST /api/web-intelligence/search
Content-Type: application/json

{
  "query": "AI governance frameworks",
  "top_k": 20,
  "filters": {
    "source": "government"
  }
}
```

### Health

```bash
# Proxy layer + crawlset health
GET /api/web-intelligence/health
```

## Webhook Event Types

When crawlset detects activity, it sends webhook events to operationTorque's `/webhook/web-signals` endpoint. Each event is validated via HMAC-SHA256 signature and converted to a fusion-core signal.

| Event Type | Priority | Description |
|---|---|---|
| `item.discovered` | **high** | New web content found by a webset or monitor |
| `item.changed` | medium | Previously tracked content has been modified |
| `webset.completed` | low | A webset collection run has finished |
| `monitor.triggered` | **high** | A scheduled monitor detected matching content |

### Signal Flow

```
crawlset backend
  |
  | POST /webhook/web-signals
  | Header: x-crawlset-signature (HMAC-SHA256)
  v
operationTorque webhook handler
  |
  | 1. Validate HMAC signature
  | 2. Parse event type
  | 3. Calculate priority
  | 4. Acknowledge (200 OK)
  | 5. Convert to FusionSignal
  v
fusion-core pipeline
  |
  | processSignal(source, sourceId, [], data, metadata)
  v
Signal evaluation, audit, and routing
```

## Example Workflows

### Workflow 1: One-off URL Extraction

```bash
# Extract a specific URL
curl -X POST http://localhost:3000/api/web-intelligence/extract \
  -H "Content-Type: application/json" \
  -d '{"url": "https://example.com/important-article"}'

# Response includes a job_id for async tracking
# {"job_id": "job_abc123", "status": "pending", "url": "..."}
```

### Workflow 2: Build a Webset and Monitor It

```bash
# 1. Create a webset
curl -X POST http://localhost:3000/api/web-intelligence/websets \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Governance Updates",
    "description": "Track government AI policy changes",
    "urls": ["https://gov.example.com/ai-policy"],
    "max_items": 500
  }'

# 2. Create a monitor to check daily
curl -X POST http://localhost:3000/api/web-intelligence/monitors \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Daily AI policy check",
    "webset_id": "<webset_id_from_step_1>",
    "schedule": "0 8 * * *",
    "behavior": "hybrid",
    "query": "artificial intelligence regulation"
  }'

# 3. When monitor fires, an item.discovered or monitor.triggered event
#    is sent to /webhook/web-signals and processed by fusion-core.
```

### Workflow 3: Programmatic Access via WebSource

```typescript
import { WebSource } from "./src/fusion-core/sources/web-source.js";

const web = new WebSource({ baseUrl: "http://localhost:8001/api" });

// Create a webset
const webset = await web.createWebset({
  name: "Research Collection",
  description: "Academic papers on distributed systems",
});

// Search across content
const results = await web.hybridSearch({
  query: "consensus algorithms",
  webset_id: webset.id,
  top_k: 10,
});

// List monitors
const monitors = await web.listMonitors();
```

## Celery Monitoring

The Flower monitoring UI is available at `http://localhost:5556` when the Docker stack is running. Use it to:

- View active, reserved, and completed tasks
- Monitor worker health and resource usage
- Inspect task arguments and results
- Track task failure rates

## Troubleshooting

### Services fail to start

```bash
# Check individual service logs
docker-compose -f docker-compose.web-intelligence.yml logs crawlset-backend
docker-compose -f docker-compose.web-intelligence.yml logs crawlset-ruvector

# Rebuild after code changes
docker-compose -f docker-compose.web-intelligence.yml build --no-cache
docker-compose -f docker-compose.web-intelligence.yml up -d
```

### Webhook events not arriving

1. Verify `CRAWLSET_WEBHOOK_SECRET` matches in both operationTorque `.env` and the crawlset backend.
2. Confirm the webhook URL is reachable from Docker: `http://host.docker.internal:3000/webhook/web-signals`.
3. On Linux hosts, `host.docker.internal` may not resolve. Use the host's actual IP or add `extra_hosts` to the Docker Compose file.

### Search returns empty results

1. Ensure RuVector is healthy: `curl http://localhost:6334/health`.
2. Verify content has been extracted and indexed (check webset item count).
3. Check Celery worker logs for extraction errors.

## Stopping the Stack

```bash
docker-compose -f docker-compose.web-intelligence.yml down

# To also remove volumes (destroys data):
docker-compose -f docker-compose.web-intelligence.yml down -v
```
