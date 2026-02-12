# operationTorque

**Signal Processing Infrastructure for Defending Meaning**

operationTorque is a production-grade intelligence and GPU orchestration platform combining real-time signal processing, autonomous auditing, and cost-optimized image enhancement infrastructure.

## What It Does

### 🎯 Core Mission
Defend meaning by measuring signals against fixed reference points (your 4-year mission), not arbitrary numbers.

### 🧠 Intelligence Layer
- **Audit-First Architecture**: Supervised learning with human-in-the-loop correction
- **Theory of Mind**: Actor behavior modeling and reliability tracking
- **Real-Time Webhooks**: Event-driven signal ingestion (MeetGeek, future: Slack, GitHub, etc.)
- **Confidence Gates**: 90% auto-process, 10% human audit for high-value signals

### 🖼️ GPU-Powered Image Enhancement
- **$0.00/month**: Free Real-ESRGAN 4x upscaling via Hugging Face Spaces
- **Smart Fallback**: Cloudflare AI Gateway ($0.45/mo) → Hosted.AI ($54/mo)
- **4x Resolution**: 512×512px → 2048×2048px solar imagery
- **Backend-Agnostic**: REST API works with Python, Node.js, PHP, any HTTP client

### 📊 Cost Comparison (45k images/month)
| Provider | Monthly Cost | Quality | Status |
|----------|--------------|---------|--------|
| **Hugging Face** | **$0.00** | Real-ESRGAN (excellent) | ✅ Live |
| **Cloudflare** | **$0.45** | Stable Diffusion (good) | ✅ Live |
| AWS Lambda + GPU | $301.50 | Custom | ✅ Live |
| Google Cloud Run | $243.00 | Custom | ✅ Live |

**→** [Full Cost Analysis](docs/GPU_COST_COMPARISON.md)

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     operationTorque                              │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │ Fusion Core  │  │  GPUaaS      │  │  Webhooks    │          │
│  │              │  │              │  │              │          │
│  │ • Dedupe     │  │ • Hosted.AI  │  │ • MeetGeek   │          │
│  │ • Evaluate   │  │ • HuggingFace│  │ • GitHub     │          │
│  │ • Enrich     │  │ • Cloudflare │  │ • Slack      │          │
│  │ • Route      │  │              │  │              │          │
│  └──────────────┘  └──────────────┘  └──────────────┘          │
│                                                                   │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │ Audit System │  │  MeetGeek    │  │  Sunlink     │          │
│  │              │  │     MCP      │  │   Adapter    │          │
│  │ • Learning   │  │              │  │              │          │
│  │ • Meta-Learn │  │ • Meetings   │  │ • Image      │          │
│  │ • Confidence │  │ • Transcripts│  │   Enhancement│          │
│  │              │  │ • Summaries  │  │ • Cost Track │          │
│  └──────────────┘  └──────────────┘  └──────────────┘          │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
```

### Component Overview

| Component | Purpose | Status |
|-----------|---------|--------|
| **Narrative Fusion Core** | Semantically-grounded media fusion & audio generation | ✅ Production |
| **Intelligence Pipeline** | Web crawling, vector search, and market intelligence (Crawlset) | ✅ Production |
| **GPUaaS** | Multi-provider GPU orchestration | ✅ Production |
| **Audit System** | Supervised learning loop & meta-learning | ✅ Production |
| **MeetGeek MCP** | Meeting intelligence tools | ✅ Production |
| **Sunlink Adapter** | Solar image enhancement API | ✅ Production |
| **Homeskillet Boris** | High-performance WASM orchestration engine | ✅ Production |

---

## Quick Start

### 1. Clone & Install

```bash
git clone https://github.com/prompted365/operationTorque.git
cd operationTorque
npm install
npm run build
```

### 2. Configure Environment

```bash
cp .env.example .env
# Edit .env with your credentials
```

**Minimal Configuration:**
```bash
# GPU Provider (free tier)
GPU_PROVIDER=huggingface
HUGGINGFACE_API_TOKEN=hf_xxxxx

# MeetGeek MCP
MEETGEEK_API_KEY=your_meetgeek_api_key
MEETGEEK_BASE_URL=https://api.meetgeek.ai

# Webhook (optional)
MEETGEEK_WEBHOOK_SECRET=your_webhook_secret
WEBHOOK_PORT=3000
```

### 3. Run Services

**Sunlink GPU Adapter** (port 3001):
```bash
./scripts/start-sunlink-adapter.sh
```

**Webhook Server** (port 3000):
```bash
npm run webhook:start
```

**MeetGeek MCP** (for Claude Desktop):
```json
// ~/Library/Application Support/Claude/claude_desktop_config.json
{
  "mcpServers": {
    "meetgeek": {
      "command": "node",
      "args": ["/absolute/path/to/operationTorque/dist/index.js"],
      "env": {
        "MEETGEEK_API_KEY": "your_key",
        "MEETGEEK_BASE_URL": "https://api.meetgeek.ai"
      }
    }
  }
}
```

---

## GPU-Powered Image Enhancement

### Use Case: Solar Assessment Image Upscaling

Enhance solar assessment imagery from 512×512px to 2048×2048px using Real-ESRGAN 4x.

**Cost**: $0.00/month (Hugging Face Spaces free tier)

### Quick Example

```typescript
import { SunlinkGpuClient } from './src/sunlink-adapter/client.js';

const client = new SunlinkGpuClient({
  baseUrl: 'http://localhost:3001'
});

// Enhance single image
const result = await client.enhanceImage({
  assessmentId: 'solar-001',
  imageUrl: 's3://bucket/image.png',
  imageType: 'rgb',
  scaleFactor: 4
});

console.log(result.enhancedUrl);  // s3://bucket/image_4x.png
console.log(result.costUsd);       // 0.00 (free)
```

### Provider Priority

```
1. Hosted.AI (H100 custom GPU)
   ├─ Cost: $54/month @ 45k images
   ├─ Speed: 1-2s per image
   └─ Status: 🔄 APIs pending

2. Hugging Face Spaces (Real-ESRGAN 4x) ⭐ DEFAULT
   ├─ Cost: $0.00/month (free tier)
   ├─ Speed: 3-5s per image
   └─ Status: ✅ Live

3. Cloudflare AI Gateway (Stable Diffusion)
   ├─ Cost: $0.45/month @ 45k images
   ├─ Speed: 2-4s per image
   └─ Status: ✅ Live (fallback)
```

### API Endpoints

**Sunlink Adapter API** (http://localhost:3001)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/enhance/image` | POST | Enhance single image |
| `/enhance/assessment` | POST | Enhance all assessment images |
| `/jobs/:jobId` | GET | Get job status |
| `/assessments/:id/costs` | GET | Get GPU costs for assessment |
| `/usage/monthly` | GET | Monthly usage summary |
| `/provider` | GET | Current provider info |
| `/health` | GET | Health check |

**Full Documentation**: [Sunlink Adapter README](src/sunlink-adapter/README.md)

---

## Sunlink Integration (ghl-oauth2)

### Drop-in SDK for ghl-oauth2-redis-postgres

Pre-configured service that auto-updates Supabase and GHL custom fields.

**Installation** (5 minutes):
```bash
# In ghl-oauth2-redis-postgres repo
mkdir -p src/services/gpu

cp operationTorque/src/sunlink-adapter/integrations/ghl-oauth2/sunlink-gpu-service.ts \
   src/services/gpu/
```

**Usage** (4 lines):
```typescript
import { getSunlinkGpuService } from './services/gpu/sunlink-gpu-service';

// In webhook handler after creating assessment
const gpuService = getSunlinkGpuService({ supabase, ghlApi });
const result = await gpuService.enhanceAssessment(assessment);

// Automatically:
// ✅ Calls GPU API
// ✅ Updates Supabase: rgb_url_4k, gpu_cost_usd, enhanced_at
// ✅ Updates GHL: gpu_enhanced, gpu_cost
// ✅ Returns enhanced URLs or originals on error
```

**Full Guide**: [ghl-oauth2 Integration Guide](src/sunlink-adapter/integrations/ghl-oauth2/INTEGRATION_GUIDE.md)

---

## Webhook System (Audit-First Intelligence)

### Real-Time Signal Processing

**Architecture**:
```
MeetGeek → Webhook → Fusion Core → Evaluate → Audit Queue
                                         ↓
                                    90% auto-process
                                    10% human audit
                                         ↓
                                   Claude reviews
                                         ↓
                                  System learns patterns
```

### Start Webhook Server

```bash
npm run webhook:start
# Runs on http://localhost:3000
```

### Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/webhook/meetgeek` | POST | MeetGeek webhook receiver |
| `/health` | GET | Health check |
| `/metrics` | GET | Webhook metrics |

### MCP Tools for Auditing

Available in Claude Desktop:

| Tool | Description |
|------|-------------|
| `getPendingAudits` | View signals requiring human review |
| `getAuditPrompt` | Get structured audit with side-by-side comparison |
| `submitAudit` | Submit corrections and accuracy scores |
| `getAuditStats` | View learning accuracy by category |
| `getMetaLearningReport` | Weekly error analysis and proposed adjustments |
| `approveAdjustments` | Apply system improvements |

**Full Documentation**: [Webhook System README](src/webhook/README.md)

---

## MeetGeek MCP Integration

🚀 **The First and Only MCP Server for MeetGeek Meeting Intelligence**

### Features

* **List Meetings**: Retrieve all meetings with pagination
* **Meeting Details**: Fetch comprehensive metadata
* **Transcripts**: Full transcriptions with speaker ID and timestamps
* **Highlights**: AI-generated key moments
* **Summaries**: AI-powered summaries and action items
* **Team Meetings**: Filter by team
* **Upload Recordings**: Import via download URL

### Setup for Claude Desktop

Update `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "meetgeek": {
      "command": "node",
      "args": ["/absolute/path/to/operationTorque/dist/index.js"],
      "env": {
        "MEETGEEK_API_KEY": "your_meetgeek_api_key",
        "MEETGEEK_BASE_URL": "https://api.meetgeek.ai"
      }
    }
  }
}
```

**Get API Key**: MeetGeek → Integrations → Public API Integration → Generate Key

### MCP Tools

| Tool | Description | Parameters |
|------|-------------|------------|
| `meetings` | List meetings | `cursor`, `limit` |
| `meetingDetails` | Get meeting metadata | `meetingId` |
| `transcript` | Get transcript | `meetingId`, `cursor`, `limit` |
| `highlights` | Get highlights | `meetingId` |
| `summary` | Get summary | `meetingId` |
| `teamMeetings` | List team meetings | `teamId`, `cursor`, `limit` |
| `uploadRecording` | Upload recording | `download_url`, `language_code`, `template_name` |

### Example Queries

Ask Claude:
* "Show me my recent meetings from MeetGeek"
* "Get the transcript for meeting ID abc123"
* "What were the key highlights from yesterday's team meeting?"
* "Summarize the main action items from our project meeting"

**Quick Start Guide**: [MeetGeek Support](https://support.meetgeek.ai/en/articles/11939580-mcp-server)

---

## Configuration Reference

### Environment Variables

```bash
# ===== GPU Provider =====
GPU_PROVIDER=huggingface  # or: hostedai, cloudflare
GPU_ENABLE_FALLBACK=true

# Hugging Face Spaces (free Real-ESRGAN)
HUGGINGFACE_API_TOKEN=hf_xxxxx
HUGGINGFACE_DEFAULT_SPACE=philz1337x/clarity-upscaler

# Hosted.AI (when APIs live)
HOSTED_AI_ADMIN_URL=https://admin-sandbox2.hostedai.dev/api
HOSTED_AI_ADMIN_TOKEN=your_token
HOSTED_AI_USER_URL=https://user-sandbox2.hostedai.dev/api
HOSTED_AI_USER_TOKEN=your_token
HOSTED_AI_TEAM_ID=team-sunlink

# Cloudflare AI Gateway (fallback)
CLOUDFLARE_ACCOUNT_ID=your_account_id
CLOUDFLARE_GATEWAY_SLUG=operationtorque
CLOUDFLARE_API_TOKEN=your_token

# ===== Sunlink Adapter =====
SUNLINK_CUSTOMER_ID=team-sunlink
SUNLINK_ADAPTER_PORT=3001
SUNLINK_GPU_API_URL=http://localhost:3001

# ===== MeetGeek MCP =====
MEETGEEK_API_KEY=your_meetgeek_api_key
MEETGEEK_BASE_URL=https://api.meetgeek.ai

# ===== Webhook System =====
MEETGEEK_WEBHOOK_SECRET=your_webhook_secret
WEBHOOK_PORT=3000

# ===== Environment =====
NODE_ENV=production
```

---

## Deployment

### Development

```bash
npm run build
./scripts/start-sunlink-adapter.sh &
npm run webhook:start &
```

### Production (Docker)

```dockerfile
FROM node:20-alpine

WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN npm install -g pnpm && pnpm install

COPY . .
RUN pnpm run build

EXPOSE 3000 3001
CMD ["node", "dist/src/sunlink-adapter/api-server.js"]
```

```bash
docker build -t operationtorque .
docker run -p 3001:3001 --env-file .env operationtorque
```

### Production (PM2)

```bash
pm2 start dist/src/sunlink-adapter/api-server.js --name sunlink-adapter
pm2 start dist/src/webhook/webhook-server.js --name webhook-server
pm2 save
```

---

## Monitoring & Observability

### Health Checks

```bash
# Sunlink Adapter
curl http://localhost:3001/health

# Webhook Server
curl http://localhost:3000/health
```

### Metrics

```bash
# GPU usage this month
curl http://localhost:3001/usage/monthly

# Webhook metrics
curl http://localhost:3000/metrics

# Audit accuracy
# (via MCP) getAuditStats()
```

### Cost Tracking

**Database Query** (PostgreSQL/Supabase):
```sql
-- Monthly GPU cost
SELECT SUM(gpu_cost_usd) as total_cost
FROM assessments
WHERE enhanced_at >= DATE_TRUNC('month', CURRENT_DATE);

-- Daily breakdown
SELECT
  date,
  provider,
  cost_usd,
  gpu_hours,
  assessments_processed
FROM gpu_usage
WHERE date >= CURRENT_DATE - INTERVAL '30 days'
ORDER BY date DESC;
```

---

## Development

### Prerequisites

* Node.js 18+
* npm or pnpm
* MeetGeek account (for MCP)
* Hugging Face account (for free GPU)

### Local Setup

```bash
git clone https://github.com/prompted365/operationTorque.git
cd operationTorque
npm install
npm run build
```

### Testing

```bash
# Unit tests
npm test

# Integration test (Sunlink Adapter)
./scripts/start-sunlink-adapter.sh &
curl -X POST http://localhost:3001/enhance/image \
  -H "Content-Type: application/json" \
  -d '{"assessmentId":"test-001","imageUrl":"s3://test.png","imageType":"rgb","scaleFactor":4}'

# Integration test (Webhook)
npm run webhook:start &
curl -X POST http://localhost:3000/webhook/meetgeek \
  -H "Content-Type: application/json" \
  -H "X-MeetGeek-Signature: $SIGNATURE" \
  -d '{"event":"meeting.completed","data":{...}}'
```

---

## Submodules & Components

### 🧠 [Narrative Fusion Core](src/narrative-fusion-core/README.md)
The central nervous system of operationTorque. It combines **AudioX**'s narrative-aware media processing with **Fusion Core**'s signal correlation engine.
- **Key Features**: Zone-aware correlation, Ethical constraints (Motivation Layer), AudioX integration.
- **Tech**: TypeScript, Rust/WASM, Kafka.

### 🕸️ [Intelligence Pipeline (Crawlset)](intelligence-pipeline/README.md)
A production-grade web intelligence pipeline for gathering and analyzing external signals.
- **Key Features**: High-performance crawling, RuVector integration, Market monitoring.
- **Tech**: Python, Docker, Celery, RuVector.

### 🦀 [Homeskillet Boris](crates/homeskillet_boris/README.md)
The high-performance orchestration engine powered by Rust and WASM.
- **Key Features**: Parallel execution (Strike pattern), 3-4.5x speedup, Type-safe mission execution.
- **Tech**: Rust, WebAssembly.

# Project Structure

```
operationTorque/
├── crates/                    # Rust/WASM packages
│   └── homeskillet_boris/            # Boris WASM package
│       ├── Cargo.toml                # Rust package config
│       ├── build-wasm.sh             # WASM build script
│       ├── src/                      # Rust source code
│       ├── pkg/                      # Built WASM package
│       │   ├── package.json          # NPM package metadata
│       │   ├── homeskillet_boris.js
│       │   ├── homeskillet_boris.d.ts
│       │   └── homeskillet_boris_bg.wasm
│       ├── smoke-test.mjs            # ESM runtime tests
│       ├── smoke-test.ts             # TypeScript type tests
│       └── SMOKE_TEST.md             # Test documentation
├── src/
│   ├── registry/              # Boris pipeline orchestration
│   │   ├── BorisPipelineExecutor.ts  # Boris integration
│   │   ├── ToolRegistry.ts           # Tool registration
│   │   └── PipelineExecutor.ts       # Pipeline execution
│   ├── torque-ui/             # Raycast-style CLI
│   │   ├── CommandPalette.ts         # Command system
│   │   ├── cli.ts                    # Terminal interface
│   │   └── scheduler-cli.ts          # Scheduler viewport
│   ├── sunlink-adapter/       # Solar image enhancement API
│   │   ├── api-server.ts             # REST API (port 3001)
│   │   ├── client.ts                 # TypeScript client
│   │   ├── client.py                 # Python client
│   │   ├── integrations/ghl-oauth2/  # ghl-oauth2 SDK
│   │   ├── examples/                 # Integration examples
│   │   └── migrations/               # Database migrations
│   ├── webhook/               # Real-time event ingestion
│   │   ├── webhook-server.ts         # Express server (port 3000)
│   │   ├── audit-system.ts           # Supervised learning
│   │   ├── meta-learning.ts          # Pattern optimization
│   │   ├── confidence-gates.ts       # Confidence thresholds
│   │   └── monitoring.ts             # Metrics & alerts
│   ├── tools/                 # MCP tools
│   │   └── meeting-tools.ts          # MeetGeek MCP tools
│   └── index.ts               # MCP server entry
├── cron/                      # Scheduled jobs
│   ├── eesystem-weekly.sh            # Weekly NER extraction
│   └── install-cron.sh               # Cron installation
├── tools/                     # External tools
│   ├── python/ner-engine/            # Named Entity Recognition
│   ├── boris-analyzer/               # Boris analysis tools
│   ├── boris-builder/                # Boris build tools
│   └── boris-monitor/                # Boris monitoring
├── docs/                      # Documentation
│   ├── DOCS_INDEX.md                 # Complete doc index
│   ├── GPU_COST_COMPARISON.md        # Cost analysis
│   ├── GPU_PROVIDER_GUIDE.md         # Provider toggle guide
│   └── reference-docs/               # API references
├── scripts/                   # Deployment scripts
│   ├── start-sunlink-adapter.sh
│   └── start-webhook-server.sh
├── autonomous-agent/          # Self-optimizing agents
│   └── instructions/                 # Agent instructions
├── contexts/                  # Persistent context storage
│   ├── ventures/
│   ├── stakeholders/
│   └── projects/
├── pipelines/                 # Processing pipelines
│   └── ner-batch-processing/
└── .env.example

**Note**: `src/fusion-core/` has been consolidated and exists in backup directories. Active signal processing is now handled through the registry and webhook systems.
```

---

## Additional Components

### 🎨 Torque UI (Command Palette)

**Raycast-style CLI interface** for context-aware operations.

```bash
npx ts-node src/torque-ui/cli.ts
# or alias: alias torque='npx ts-node /path/to/operationTorque/src/torque-ui/cli.ts'
```

**Key Features**:
- `Cmd+K` - Quick search across everything
- `Cmd+/` - Switch context (venture/project)
- `Cmd+T` - Capture thought/decision/blocker
- `Cmd+Shift+C` - Correlate in current context

**→** [Torque System Guide](TORQUE_SYSTEM.md)

### 🤖 Boris Orchestration

**HomeSkilletBoris** for parallel pipeline execution:
- **3-4.5x speedup** through parallel execution
- Constructor, Infrastructure, Governor, Hybrid modes
- Semantic coherence maintained

**→** [Boris Architecture](HOMESKILLET_BORIS_V1_ARCHITECTURE.md)

### 🦀 Boris WASM Package

**Production-ready Rust/WASM package** for high-performance orchestration:

```typescript
import * as BorisModule from 'homeskillet_boris';

// Initialize WASM
await BorisModule.default();

// Execute mission
const engine = new BorisModule.BorisEngine();
const result = engine.execute_mission(JSON.stringify({
  mission_id: 'mission-001',
  mission_type: 'covenant',
  payload: { intent: 'anchor' }
}));
```

**Features**:
- ✅ Covenant/Fusion/Strike patterns
- ✅ BoundaryGuard (ethical constraints)
- ✅ CadenceRhythm (precise timing)
- ✅ QQ-map (spatial navigation)
- ✅ 5-10x speedup over JavaScript
- ✅ Full TypeScript type definitions

**Build & Test**:
```bash
cd crates/homeskillet_boris
./build-wasm.sh
node smoke-test.mjs  # ESM validation
npx tsx smoke-test.ts  # Type safety validation
```

**→** [Boris WASM Package Docs](docs/architecture/HOMESKILLET_BORIS_WASM_PACKAGE.md)

### 📅 EESystem Scheduler

**Weekly cron job** for podcast entity extraction:
- Runs Tuesdays 11am EDT
- NER engine for entity extraction
- Auto-submission to Airtable

```bash
./cron/install-cron.sh  # Install weekly job
```

**→** [EESystem Cron Setup](EESYSTEM_CRON_SETUP.md) | [Scheduler Viewport](SCHEDULER_VIEWPORT.md)

### 🔍 NER Engine

**Named Entity Recognition** for transcript analysis:
- Python-based spaCy pipeline
- Custom entity extraction
- Batch processing support

```bash
cd tools/python/ner-engine
python main.py --input transcript.txt
```

**→** [NER Documentation](tools/python/ner-engine/README.md)

---

## Documentation

**Complete Index**: [Documentation Index](docs/DOCS_INDEX.md)

### Quick Links

| Document | Description |
|----------|-------------|
| [Torque System](TORQUE_SYSTEM.md) | CLI and context-aware operations |
| [Architecture Diagram](ARCHITECTURE_DIAGRAM.md) | Complete system architecture |
| [GPU Cost Comparison](docs/GPU_COST_COMPARISON.md) | HuggingFace vs AWS/Google/Cloudflare |
| [GPU Provider Guide](docs/GPU_PROVIDER_GUIDE.md) | Toggle between providers |
| [Sunlink Adapter](src/sunlink-adapter/README.md) | Backend-agnostic GPU API |
| [ghl-oauth2 Integration](src/sunlink-adapter/integrations/ghl-oauth2/INTEGRATION_GUIDE.md) | Drop-in SDK |
| [Sunlink Deployment](SUNLINK_DEPLOYMENT_GUIDE.md) | End-to-end deployment |
| [Registry Architecture](REGISTRY_ARCHITECTURE.md) | Tool registry & pipeline system |
| [Boris Integration](BORIS_IMPLEMENTATION_COMPLETE.md) | Parallel orchestration |
| [Boris WASM Package](docs/architecture/HOMESKILLET_BORIS_WASM_PACKAGE.md) | Rust/WASM package documentation |
| [Deduplication System](DEDUPLICATION_SYSTEM.md) | Signal deduplication |
| [Correlation Engine](CORRELATION_ENGINE_SUMMARY.md) | Cross-venture correlation |
| [Timeline Implementation](UNIFIED_TIMELINE_IMPLEMENTATION.md) | Unified timeline view |
| [Production Deployment](PRODUCTION_DEPLOYMENT.md) | Production setup |

---

## Troubleshooting

### Sunlink Adapter

**Issue**: Enhancement fails
```bash
# Check provider health
curl http://localhost:3001/provider

# Check logs
tail -f logs/sunlink-adapter.log | grep "\[GPU\]"
```

**Issue**: High costs
```bash
# Analyze usage
curl http://localhost:3001/usage/monthly

# If avgCostPerAssessment > $0.005:
# 1. Switch to Hugging Face (free): GPU_PROVIDER=huggingface
# 2. Reduce scale factor: 4x → 2x
# 3. Enhance only RGB (skip flux/dsm)
```

### Webhook System

**Issue**: Webhook not receiving events
```bash
# Check webhook health
curl http://localhost:3000/health

# Verify signature validation
# (check MEETGEEK_WEBHOOK_SECRET matches MeetGeek config)

# Check logs
tail -f logs/webhook.log
```

### MeetGeek MCP

**Issue**: MCP not connecting
1. Verify absolute path in `claude_desktop_config.json`
2. Check API key: `MEETGEEK_API_KEY`
3. Restart Claude Desktop
4. Check Claude logs: `~/Library/Logs/Claude/mcp*.log`

---

## Support & Contributing

**Issues**: [GitHub Issues](https://github.com/prompted365/operationTorque/issues)

**Repository**: https://github.com/prompted365/operationTorque

**MeetGeek Support**: [MCP Quick Start](https://support.meetgeek.ai/en/articles/11939580-mcp-server)

---

## License

This project is provided as-is for integration with MeetGeek's API through the Model Context Protocol and for GPU-accelerated image enhancement infrastructure.

---

**Crush it.**
