# operationTorque: Complete System Atlas

**Version**: 1.1.0 | **Date**: February 2026
**Mission**: Signal Processing Infrastructure for Defending Meaning

---

## Executive Overview

operationTorque is a production-grade intelligence orchestration platform combining real-time signal processing, high-performance parallel orchestration, web intelligence pipeline, GPU-accelerated enhancement, autonomous auditing, and real-time event ingestion.

The system enforces Reality-First principles through rigorous governance (The Canon), creating autonomous agents that operate with explicit covenants, verifiable boundaries, and human-in-the-loop validation.

**Owner**: Prompted365
**Key Components**: 17 user-created systems + 3 vendor integrations (RuVector, Raycast patterns, Agent Zero)

---

## Component Inventory

### 1. Core Processing Layer

#### Narrative Fusion Core
- **Location**: `src/narrative-fusion-core/`
- **Language**: TypeScript + Rust/WASM
- **Ownership**: User-created ⭐
- **Status**: Production ✅

Central nervous system combining AudioX narrative-aware media processing with signal correlation. Processes 300-600 signals/sec with WASM acceleration (5x correlation, 2.5x zone fusion).

**Key Features**:
- Zone-Aware Correlation (OPENER/WASTELAND/MODERN_WORLD/RESOLUTION)
- Ethical Motivation Layer (blocks SOCIAL/PRESTIGE manipulation)
- AudioX Integration (declarative media grammar)
- Civilization Prior Index (300+ Aesop's Fables)
- Kafka Telemetry

#### Homeskillet Boris WASM Engine
- **Location**: `crates/homeskillet_boris/`
- **Language**: Rust (nightly)
- **Ownership**: User-created ⭐
- **Status**: Production ✅ (Published to crates.io)

High-performance orchestration engine with 3.6x speedup through Strike Pattern parallelization. Dual-agent (Homeskillet + Harmony) with BoundaryGuard ethical constraints.

**Performance**: 320-900 missions/sec, <10ms latency

---

### 2. Intelligence Layer

#### Crawlset (Intelligence Pipeline)
- **Location**: `intelligence-pipeline/`, `vendor/crawlset/`
- **Language**: Python 3.11+ (FastAPI)
- **Ownership**: User-created ⭐
- **Status**: Production ✅

Self-hosted web intelligence pipeline with Playwright automation, Celery distributed processing (3 priority levels), and RuVector integration.

**Tech Stack**: FastAPI, Playwright, Celery, Redis, SQLite/PostgreSQL

#### RuVector Database
- **Location**: `vendor/ruvector/`
- **Language**: Rust
- **Ownership**: Third-party (ruvnet/ruvector)
- **Status**: Production ✅

Rust-based vector database with HNSW indexing, GNN self-learning, and 61us p50 latency. 150x-12,500x faster pattern search than baseline.

**Performance**: 61us p50, 200MB per 1M vectors

#### Audit System & Epitaphs
- **Location**: `src/webhook/audit-system.ts`
- **Language**: TypeScript
- **Ownership**: User-created ⭐
- **Status**: Production ✅

Supervised learning loop with 90% auto-process, 10% human audit. Electronic Epitaphs prevent repeat mistakes. Meta-learning proposes Canon adjustments.

---

### 3. Adapter Layer

#### GPU Adapter
- **Location**: `src/gpu-adapter/`
- **Language**: TypeScript (server), Python (client)
- **Ownership**: User-created ⭐
- **Status**: Production ✅

Backend-agnostic GPU orchestration. $0.00/month via HuggingFace, with Cloudflare/Hosted.AI fallback. 4x upscaling (Real-ESRGAN).

**Cost**: $0.00/mo (HuggingFace) → $0.45/mo (Cloudflare) → $54/mo (Hosted.AI)

#### Overshoot Vision Adapter
- **Location**: `src/overshoot-adapter/`
- **Language**: TypeScript
- **Ownership**: User-created ⭐
- **Status**: Production ✅

Real-time VLM streaming with sentiment engine, emotional vector model (VAD), and AudioX bridge. Includes **RealtimeSentimentRail** debate overlay with ethical guardrails.

**Features**:
- SentimentEngine (VLM → zone/motivation mapping)
- EmotionalVector (geometric VAD with EMA smoothing)
- DebateOverlayController (split-screen analysis with symmetry enforcement)
- 3 overlay modes (HUD/Radar/Veil)
- 3 AudioX modes (Passive/Reactive/Modulate)

#### Webhook Server
- **Location**: `src/webhook/`
- **Language**: TypeScript
- **Ownership**: User-created ⭐
- **Status**: Production ✅

Real-time event ingestion from MeetGeek with HMAC signature validation. Routes to Fusion Core with audit-first architecture.

#### EEShow Podcast Adaptor
- **Location**: `adapters/eeshow-adaptor/`
- **Language**: Python
- **Ownership**: User-created ⭐
- **Status**: Production ✅

RSS-driven podcast pipeline for the Everything's Energy Show. Extracts episodes, runs NER, correlates with existing signals, and syncs to Airtable.

---

### 4. Automation Layer

#### Autonomous Agent
- **Location**: `autonomous-agent/`
- **Language**: Python + Bash
- **Ownership**: User-created ⭐
- **Status**: Active Development

Self-optimizing loop with state checkpointing and error recovery.

#### Cron Jobs
- **Location**: `cron/`
- **Language**: Bash, Python
- **Ownership**: User-created ⭐
- **Status**: Production ✅

Scheduled tasks including EESystem weekly podcast NER extraction to Airtable.

#### Agent Zero (Manor Superintendent — "Mogul")
- **Location**: `vendor/agent-zero/`
- **Language**: Python
- **Ownership**: Third-party (frdel/agent-zero) + Custom Profile ⭐
- **Status**: Production ✅
- **Port**: 50080 (Web UI)
- **Profile**: `agents/superintendent/`

Autonomous superintendent with sub-agent delegation, terminal access, and full workspace control. Custom prompt profile enforces Canon governance and Reality-First principles.

**Bicameral Memory Architecture:**
Mogul operates a dual memory system — FAISS (flat cosine similarity) for fast episodic recall and RuVector (HNSW + GNN self-learning) for deep topological context. The Quiver Drift Tracker measures Jaccard distance between the two result sets every iteration. When drift exceeds 0.60, RuVector's structurally unique findings are injected as a `[COLLECTIVE CENTER]` prompt, forcing mathematical re-centering before the next response.

**Native Tools:**
- `ruvector_query` — Direct HNSW+GNN search, insert, graph queries, collection management
- `crawlset_extract` — Web intelligence extraction via Crawlset pipeline (Playwright + Celery)
- `boris_strike` — Homeskillet Boris parallel orchestration + Harpoon compliance scans
- `eeshow_pipeline` — EEShow podcast RSS extraction, NER, and Airtable sync

**Lifecycle Extensions:**
- `_55_quiver_memory_sync` (monologue_end) — Dual-writes every new memory to both FAISS and RuVector
- `_55_quiver_drift_tracker` (message_loop_prompts_after) — Measures FAISS↔RuVector divergence, injects Collective Center on high drift

#### Harpoon (Compliance Strike Engine)
- **Location**: `crates/harpoon/`
- **Language**: Rust
- **Ownership**: User-created ⭐
- **Status**: Active Development

Domain-agnostic Aho-Corasick strike engine with compiled compliance scanning. Loads composable pattern modules from `compliance-modules/` at runtime — Mogul creates custom modules for any client or domain. Uses Boris Strike Patterns for parallel phase execution and EpitaphGuard for enforcement. Blocks toxic claims in microseconds before disk write.

#### Compliance Modules
- **Location**: `compliance-modules/`
- **Language**: JSON/YAML pattern definitions
- **Ownership**: User-created ⭐
- **Status**: Production ✅

Composable pattern modules loaded by Harpoon at runtime. Each module defines domain-specific compliance rules (e.g., health claims, financial disclaimers). Mogul creates and manages custom modules per client.

#### MeetGeek MCP Server
- **Location**: `src/index.ts`, `src/tools/meeting-tools.ts`
- **Language**: TypeScript
- **Ownership**: User-created ⭐
- **Status**: Production ✅ (World's First MeetGeek MCP)

Model Context Protocol server for meeting intelligence with 7 MCP tools.

---

### 5. User Interfaces

#### Torque UI (Command Palette)
- **Location**: `src/torque-ui/`
- **Language**: TypeScript
- **Ownership**: User-created ⭐ (Raycast-inspired)
- **Status**: Active Development

Raycast-style CLI with context-aware operations. `Cmd+K` search, `Cmd+/` context switch.

#### TUI (Terminal Dashboard)
- **Location**: `src/tui/`
- **Language**: TypeScript (blessed)
- **Ownership**: User-created ⭐
- **Status**: Production ✅

Real-time monitoring dashboard with blessed terminal UI.

#### Command Palette
- **Location**: `src/torque-ui/CommandPalette.ts`
- **Language**: TypeScript
- **Ownership**: User-created ⭐
- **Status**: Active Development

Context-aware command system with 100+ commands, including debate overlay shortcuts (`Cmd+Shift+D`, `Cmd+Shift+M`).

---

## System Architecture

```
┌────────────────────────────────────────────────────────────────────┐
│                      operationTorque Platform                       │
│                    (Defend Meaning, Measure Signals)                │
├────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │              SUPERINTENDENT LAYER (Agent Zero :50080)        │  │
│  │  Autonomous Manor Manager · Sub-agent Delegation · Canon    │  │
│  │  Harpoon (Rust) · Compiled Compliance · Oversight            │  │
│  └──────────────────────────────────────────────────────────────┘  │
│              │ delegates to ↓                                        │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │                  CORE PROCESSING LAYER                       │  │
│  ├──────────────────────────────────────────────────────────────┤  │
│  │                                                              │  │
│  │  ┌─────────────────────┐  ┌──────────────────────┐         │  │
│  │  │ Narrative Fusion    │  │ Homeskillet Boris    │         │  │
│  │  │ Core                │◄─┤ WASM Engine          │         │  │
│  │  │                     │  │ (Parallel Orchestr.) │         │  │
│  │  │ • Zone Correlation  │  │ • Strike Pattern     │         │  │
│  │  │ • AudioX Integration│  │ • 3-4.5x Speedup     │         │  │
│  │  │ • Kafka Telemetry   │  │ • Covenant/Fusion    │         │  │
│  │  │ • Civilization Prior│  │ • Ethical Constraints│         │  │
│  │  └─────────────────────┘  └──────────────────────┘         │  │
│  │           ▲                         ▲                       │  │
│  └───────────┼─────────────────────────┼───────────────────────┘  │
│              │                         │                          │
│  ┌───────────┴─────────────────────────┴───────────────────────┐  │
│  │                  INTELLIGENCE LAYER                          │  │
│  ├──────────────────────────────────────────────────────────────┤  │
│  │                                                              │  │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │  │
│  │  │ Crawlset     │  │ RuVector DB  │  │ Audit System │      │  │
│  │  │ Web Pipeline │──┤ (Rust/HNSW)  │  │ + Epitaphs   │      │  │
│  │  │              │  │              │  │              │      │  │
│  │  │ • Playwright │  │ • GNN Self-  │  │ • 90% Auto   │      │  │
│  │  │ • Celery     │  │   Learning   │  │ • 10% Human  │      │  │
│  │  │ • FastAPI    │  │ • Cypher     │  │ • Meta-Learn │      │  │
│  │  │ • Enrichment │  │ • 61us p50   │  │ • Confidence │      │  │
│  │  └──────────────┘  └──────────────┘  └──────────────┘      │  │
│  │                                                              │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                      │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │                    ADAPTER LAYER                             │  │
│  ├──────────────────────────────────────────────────────────────┤  │
│  │                                                              │  │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │  │
│  │  │ GPU Adapter  │  │ Overshoot    │  │ Webhook      │      │  │
│  │  │              │  │ Vision       │  │ Server       │      │  │
│  │  │              │  │ Adapter      │  │              │      │  │
│  │  │ • HuggingFace│  │ • Real-time  │  │ • MeetGeek   │      │  │
│  │  │ • Cloudflare │  │   VLM Stream │  │ • Real-time  │      │  │
│  │  │ • Real-ESRGAN│  │ • Sentiment  │  │   Events     │      │  │
│  │  │ • $0.00/mo   │  │ • AudioX Sync│  │ • Fusion Feed│      │  │
│  │  │              │  │ • Debate     │  │              │      │  │
│  │  └──────────────┘  └──────────────┘  └──────────────┘      │  │
│  │                                                              │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                      │
└────────────────────────────────────────────────────────────────────┘
```

---

## Data Flow

### Primary Signal Path

```
External Sources → Webhook Server (3000) → Narrative Fusion Core →
  Ingest → Classify → Extract → Correlate (WASM 5x) →
  Dedupe → Fuse (WASM 2.5x) → Motivate → Enrich → Route →
    Boris Strike (3.6x) → AudioX Generation → WAV Export
```

### Intelligence Pipeline

```
URLs → Crawlset (Playwright) → Parse → Extract → Enrich →
  RuVector Embeddings → HNSW + GNN Search → Results
```

### Bicameral Memory (Mogul)

```
New Memory → FAISS (local flat cosine) ─────────────────┐
           → RuVector (HNSW + GNN self-learning) ───────┤
                                                          ▼
Every iteration: Query BOTH systems with current context
           → FAISS results (top 8)
           → RuVector results (top 8)
           → Jaccard distance = 1 - |intersection|/|union|
           → If drift ≥ 0.60: Inject [COLLECTIVE CENTER]
             (RuVector-unique memories → prompt extras)
```

### GPU Enhancement

```
Assessment → GPU Adapter (3001) → Provider Selection →
  HuggingFace ($0.00) / Cloudflare ($0.45) / Hosted.AI ($54) →
    Real-ESRGAN 4x → Enhanced Image → S3 + Supabase + GHL
```

---

## Technology Stack

### Languages
- **TypeScript**: Fusion Core, Adapters, MCP, UI
- **Rust**: Boris, RuVector, Correlation, Zone Fusion
- **Python**: Crawlset, Autonomous Agent, Cron

### Databases
- **RuVector** (6333): Vector DB (HNSW + GNN)
- **SQLite/PostgreSQL**: Operational data
- **Redis** (6379): Task queue + cache
- **Kafka** (9092): Telemetry streaming

### External Services
- **HuggingFace**: GPU ($0.00/mo)
- **Cloudflare AI**: GPU fallback ($0.45/mo)
- **Hosted.AI**: GPU premium ($54/mo)
- **MeetGeek**: Meeting intelligence
- **Overshoot AI**: VLM streaming

---

## Performance

| Component           | Metric              | Value         |
|---------------------|---------------------|---------------|
| Fusion Core         | End-to-end          | 300-600/s     |
| Boris WASM          | Speedup             | 3.2x-4.5x     |
| Correlation WASM    | Speedup             | 5x            |
| Zone Fusion WASM    | Speedup             | 2.5x          |
| RuVector            | Search Latency      | 61us p50      |
| RuVector            | Search Speedup      | 150x-12,500x  |
| GPU Adapter HuggingFace | Latency         | 3-5s          |
| Crawlset            | Pages/sec           | 10-20         |
| Quiver Drift        | Measurement         | Per-iteration  |
| Quiver Drift        | Threshold           | 0.60 Jaccard   |

---

## Ownership Taxonomy

### User-Created (Prompted365) ⭐
1. Narrative Fusion Core
2. Homeskillet Boris WASM
3. GPU Adapter
4. Overshoot Adapter (includes Debate Overlay)
5. Webhook Server
6. MeetGeek MCP Server
7. Audit System
8. Torque UI
9. TUI
10. Command Palette
11. Autonomous Agent
12. Cron Jobs
13. **Crawlset** (Intelligence Pipeline)
14. **Harpoon** (Compliance Strike Engine)
15. **EEShow Podcast Adaptor**
16. **Compliance Modules**

### Third-Party
1. **RuVector** (ruvnet/ruvector) - Vector database
2. **Raycast** (inspiration for Torque UI)
3. **Agent Zero** (frdel/agent-zero) - Autonomous superintendent

### External Services
- HuggingFace, Cloudflare AI, Hosted.AI, MeetGeek, Overshoot AI

---

## Ports & Endpoints

| Service            | Port | Purpose                          |
|--------------------|------|----------------------------------|
| Webhook Server     | 3000 | Event ingestion                  |
| GPU Adapter        | 3001 | GPU enhancement                  |
| Overshoot Adapter  | 3002 | VLM streaming + sentiment        |
| RuVector           | 6333 | Vector search                    |
| Redis              | 6379 | Task queue + cache               |
| Kafka              | 9092 | Telemetry streaming              |
| Crawlset           | 8001 | Intelligence pipeline            |
| Superintendent     | 50080| Agent Zero UI                    |

---

## Submodules

```
.gitmodules:
  - intelligence-pipeline (Crawlset)
  - vendor/crawlset
  - vendor/ruvector
  - vendor/agent-zero (Manor Superintendent)
  - adapters/eeshow-adaptor (EEShow Podcast Pipeline)
  - inspiration/* (68+ reference implementations)
```

---

## Governance

**The Canon** - Immutable governance framework:
- `CANON_INDEX.md` - Master index
- `canon_global.md` - Global principles
- `canon_boris.md` - Boris orchestration rules
- `canon_fusion.md` - Fusion Core framework
- `canon_audit.md` - Audit system rules
- `canon_quivers.md` - Quiver architecture (5D boundaries)

**Ethical Constraints**:
- ❌ SOCIAL layer (peer validation seeking)
- ❌ PRESTIGE layer (status signaling)
- ✅ COGNITIVE layer (curiosity, learning)
- ✅ PRIMITIVE layer (safety, sustenance)
- ✅ TRANSCENDENT layer (universal connection)

---

## Quick Start

```bash
# 1. Clone + submodules
git clone https://github.com/prompted365/operationTorque.git
cd operationTorque
git submodule update --init --recursive

# 2. Install dependencies
npm install

# 3. Build TypeScript
npm run build

# 4. Build WASM (Boris)
cd crates/homeskillet_boris
./build-wasm.sh

# 5. Configure environment
cp .env.example .env
# Edit .env with credentials

# 6. Start services
npm run webhook:start &           # Port 3000
./scripts/start-gpu-adapter.sh &       # Port 3001
npx ts-node src/overshoot-adapter/api-server.ts &  # Port 3002
```

---

## Documentation

- **Root**: `/README.md`, `/CLAUDE.md`, `/QUICKSTART.md`
- **Whitepaper**: `/docs/WHITEPAPER.md`
- **Architecture**: `/docs/DOCS_INDEX.md`
- **Components**: `*/README.md`, `*/CLAUDE.md`
- **Integration**: `/docs/INTEGRATION_ACTION_PLAN.md`
- **Canon**: `/CANON_INDEX.md`, `/canon_*.md`

---

## Status: Production ✅

- **Phase 4 Complete**: All major systems operational
- **Performance**: 300-600 signals/sec end-to-end
- **Cost**: $0.00/mo GPU via HuggingFace
- **Governance**: Canon-enforced Reality-First development

**Document Version**: 1.1.0
**Generated**: February 14, 2026
**Authority**: System Atlas (Canonical Reference)
**Maintainer**: Prompted365 / operationTorque Team
