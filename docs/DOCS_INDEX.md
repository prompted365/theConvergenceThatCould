# operationTorque Documentation Index

Complete guide to all documentation across the operationTorque ecosystem.

**Last Updated**: 2026-01-13

---

## 🚀 Quick Start

| Document | Description | Audience |
|----------|-------------|----------|
| [README.md](../README.md) | Main overview and setup | Everyone |
| [FEATURES.md](../FEATURES.md) | Complete feature showcase | Everyone |
| [GOVERNANCE.md](../GOVERNANCE.md) | Governance model and security | Everyone |
| [SETUP.md](guides/SETUP.md) | Initial installation steps | New users |
| [BORIS_WASM_QUICKSTART.md](guides/BORIS_WASM_QUICKSTART.md) | Boris WASM package quickstart | Developers |

---

## 🏗️ Core Architecture

### System Design

| Document | Description | Status |
|----------|-------------|--------|
| [ARCHITECTURE_DIAGRAM.md](architecture/ARCHITECTURE_DIAGRAM.md) | Complete system architecture | ✅ Current |
| [TORQUE_SYSTEM.md](architecture/TORQUE_SYSTEM.md) | Context-aware intelligence engine | ✅ Current |
| [HOMESKILLET_BORIS_V1_ARCHITECTURE.md](architecture/HOMESKILLET_BORIS_V1_ARCHITECTURE.md) | Boris parallel orchestration | ✅ Current |
| [DEDUPLICATION_SYSTEM.md](architecture/DEDUPLICATION_SYSTEM.md) | Signal deduplication architecture | ✅ Current |
| [CORRELATION_ENGINE_SUMMARY.md](architecture/CORRELATION_ENGINE_SUMMARY.md) | Cross-venture correlation | ✅ Current |
| [UNIFIED_TIMELINE_IMPLEMENTATION.md](architecture/UNIFIED_TIMELINE_IMPLEMENTATION.md) | Unified timeline view | ✅ Current |

### Registry & Pipeline Orchestration

| Document | Description | Status |
|----------|-------------|--------|
| [REGISTRY_ARCHITECTURE.md](architecture/REGISTRY_ARCHITECTURE.md) | Tool registry and pipeline system | ✅ Current |
| [PIPELINE_GUIDE.md](guides/PIPELINE_GUIDE.md) | Pipeline development guide | ✅ Current |

---

## 🤖 Boris Orchestration System

| Document | Description | Status |
|----------|-------------|--------|
| [HOMESKILLET_BORIS_V1_ARCHITECTURE.md](architecture/HOMESKILLET_BORIS_V1_ARCHITECTURE.md) | Boris parallel orchestration architecture | ✅ Current |
| [HOMESKILLET_BORIS_WASM_PACKAGE.md](architecture/HOMESKILLET_BORIS_WASM_PACKAGE.md) | Boris WASM package documentation | ✅ Current |
| [BORIS_IMPLEMENTATION_COMPLETE.md](dev_journals/BORIS_IMPLEMENTATION_COMPLETE.md) | Boris integration status (4 phases complete) | ✅ Current |
| [REGISTRY_ARCHITECTURE.md](architecture/REGISTRY_ARCHITECTURE.md) | Tool registry & pipeline system | ✅ Current |
| [REGISTRY_COMPLETE.md](dev_journals/REGISTRY_COMPLETE.md) | Registry implementation | ✅ Current |
| [PIPELINE_GUIDE.md](guides/PIPELINE_GUIDE.md) | Pipeline development guide | ✅ Current |
| [TOOL_DEVELOPMENT_GUIDE.md](guides/TOOL_DEVELOPMENT_GUIDE.md) | MCP tool development | ✅ Current |

**Boris Performance**: 3.2x-4.5x speedup for parallel pipeline execution

### Boris WASM Package

**Production-Ready Rust/WASM Package**: `homeskillet_boris` v1.0.0

**Key Features**:
- ✅ Covenant/Fusion/Strike patterns
- ✅ BoundaryGuard (SOCIAL/PRESTIGE blocking)
- ✅ CadenceRhythm (precise timing)
- ✅ QQ-map (spatial navigation)
- ✅ TimeDilationVector (relativistic computations)
- ✅ Full TypeScript type definitions
- ✅ Zero-copy WASM (5-10x speedup)

**Package Location**: `crates/homeskillet_boris/pkg/`

**Installation**:
```bash
cd crates/homeskillet_boris
./build-wasm.sh
npm link
```

**Usage**:
```typescript
import * as BorisModule from 'homeskillet_boris';
await BorisModule.default();
const engine = new BorisModule.BorisEngine();
```

**Testing**:
```bash
node smoke-test.mjs  # ESM runtime validation
npx tsx smoke-test.ts  # TypeScript type validation
```

---

## 🖼️ GPU Image Enhancement

### Core Documentation

| Document | Description | Status |
|----------|-------------|--------|
| [GPU Adapter Overview](adapters/GPU_ADAPTER.md) | Complete adapter documentation | ✅ Current |
| [GPU Adapter README](../src/gpu-adapter/README.md) | Backend-agnostic GPU API | ✅ Current |
| [GPU_DEPLOYMENT_GUIDE.md](guides/GPU_DEPLOYMENT_GUIDE.md) | End-to-end deployment | ✅ Current |
| [ghl-oauth2 Integration](../src/gpu-adapter/integrations/ghl-oauth2/INTEGRATION_GUIDE.md) | Drop-in SDK | ✅ Current |

### GPU Provider Documentation

| Document | Description | Status |
|----------|-------------|--------|
| [GPU_COST_COMPARISON.md](guides/GPU_COST_COMPARISON.md) | Cost analysis: **$0/mo** HuggingFace vs AWS/Google | ✅ Current |
| [GPU_PROVIDER_GUIDE.md](guides/GPU_PROVIDER_GUIDE.md) | Toggle between providers | ✅ Current |
| [gpuaas-orchestration-architecture.md](api-reference/gpuaas-orchestration-architecture.md) | GPUaaS architecture | 🔄 Legacy |
| [gpuaas-implementation-complete.md](api-reference/gpuaas-implementation-complete.md) | GPUaaS implementation | 🔄 Legacy |
| [hosted-ai-admin-api-reference.md](api-reference/hosted-ai-admin-api-reference.md) | Hosted.AI Admin API | 📚 Reference |
| [hosted-ai-user-api-reference.md](api-reference/hosted-ai-user-api-reference.md) | Hosted.AI User API | 📚 Reference |

**Summary**:
- **$0.00/month**: Free Real-ESRGAN 4x upscaling via Hugging Face Spaces
- **Smart Fallback**: Cloudflare ($0.45/mo) → Hosted.AI ($54/mo when live)
- **4x Resolution**: 512×512px → 2048×2048px for solar imagery

---

## 📅 Scheduling & Cron

| Document | Description | Status |
|----------|-------------|--------|
| [cron/README.md](../cron/README.md) | Cron job system | ✅ Current |
| [cron/QUICKSTART.md](../cron/QUICKSTART.md) | Cron setup quickstart | ✅ Current |
| [EESYSTEM_INTEGRATION_COMPLETE.md](../EESYSTEM_INTEGRATION_COMPLETE.md) | Integration status | ✅ Current |
| [SCHEDULER_VIEWPORT.md](../SCHEDULER_VIEWPORT.md) | Scheduler viewport UI | ✅ Current |
| [EESYSTEM_CRON_SETUP.md](archive/EESYSTEM_CRON_SETUP.md) | EESystem configuration | 📦 Archived |
| [EESYSTEM_CRON_11AM_EDT.md](archive/EESYSTEM_CRON_11AM_EDT.md) | 11am EDT job | 📦 Archived |
| [EESYSTEM_PODCAST_INTEGRATION_PLAN.md](archive/EESYSTEM_PODCAST_INTEGRATION_PLAN.md) | Podcast integration plan | 📦 Archived |

---

## 🔍 Signal Processing & Deduplication

| Document | Description | Status |
|----------|-------------|--------|
| [DEDUPLICATION_SYSTEM.md](architecture/DEDUPLICATION_SYSTEM.md) | Deduplication architecture | ✅ Current |
| [DEDUPE_QUICKSTART.md](guides/DEDUPE_QUICKSTART.md) | Dedupe setup guide | ✅ Current |
| [CORRELATION_ENGINE_SUMMARY.md](architecture/CORRELATION_ENGINE_SUMMARY.md) | Cross-venture correlation | ✅ Current |
| [UNIFIED_TIMELINE_IMPLEMENTATION.md](architecture/UNIFIED_TIMELINE_IMPLEMENTATION.md) | Unified timeline | ✅ Current |
| [VALIDATION_GATES_COMPLETE.md](dev_journals/VALIDATION_GATES_COMPLETE.md) | Validation gates | ✅ Current |

---

## 🎵 Webhook System (Real-Time Intelligence)

| Document | Description | Status |
|----------|-------------|--------|
| [Webhook Intelligence Overview](adapters/WEBHOOK_INTELLIGENCE.md) | Complete webhook documentation | ✅ Current |
| [Webhook README](../src/webhook/README.md) | Audit-first intelligence system | ✅ Current |
| [MONITORING_IMPLEMENTATION.md](dev_journals/MONITORING_IMPLEMENTATION.md) | Production monitoring | ✅ Current |

**Features**:
- Real-time event ingestion (MeetGeek webhooks)
- Supervised learning with audit-first architecture
- 90% auto-process, 10% human audit
- Meta-learning and confidence gates

---

## 🤖 Autonomous Agents

| Document | Description | Status |
|----------|-------------|--------|
| [Autonomous Agent README](../autonomous-agent/README.md) | Self-optimizing signal processor | ✅ Current |
| [audit-mcp-tools.md](../autonomous-agent/instructions/audit-mcp-tools.md) | Audit MCP tool instructions | ✅ Current |
| [confidence-gates.md](../autonomous-agent/instructions/confidence-gates.md) | Confidence gate configuration | ✅ Current |
| [meta-learning-analyzer.md](../autonomous-agent/instructions/meta-learning-analyzer.md) | Meta-learning system | ✅ Current |
| [monitoring-alerting.md](../autonomous-agent/instructions/monitoring-alerting.md) | Monitoring & alerting | ✅ Current |

---

## 🖥️ Screenpipe Integration (Archived)

| Document | Description | Status |
|----------|-------------|--------|
| [SCREENPIPE_INTEGRATION.md](archive/SCREENPIPE_INTEGRATION.md) | OCR integration | 📦 Archived |
| [SCREENPIPE_QUICKSTART.md](archive/SCREENPIPE_QUICKSTART.md) | Quickstart guide | 📦 Archived |

---

## 🧠 Superintendent (Mogul)

| Document | Description | Status |
|----------|-------------|--------|
| [SYSTEM_ATLAS.md](../SYSTEM_ATLAS.md) | Full system atlas (Mogul section) | ✅ Current |
| [MOGUL_OPERATIONAL_PLAN.md](../MOGUL_OPERATIONAL_PLAN.md) | Mogul operational plan | ✅ Current |

**Mogul** is the Agent Zero superintendent running in Docker (`manor-superintendent`, port 50080). Features bicameral memory (FAISS + RuVector), Quiver Drift tracking, and native tools (`ruvector_query`, `crawlset_extract`, `boris_strike`, `eeshow_pipeline`).

---

## 🎙️ EEShow Podcast Pipeline

| Document | Description | Status |
|----------|-------------|--------|
| [adapters/eeshow-adaptor/](../adapters/eeshow-adaptor/) | EEShow podcast adaptor | ✅ Current |

RSS-driven pipeline for the Everything's Energy Show. Extracts episodes, runs NER, correlates with existing signals, and syncs to Airtable. Managed by Mogul via the `eeshow_pipeline` tool.

---

## 🛠️ Tools & Development

### Tool Development

| Document | Description | Status |
|----------|-------------|--------|
| [TOOL_DEVELOPMENT_GUIDE.md](./TOOL_DEVELOPMENT_GUIDE.md) | MCP tool development guide | ✅ Current |

### NER Engine (Named Entity Recognition)

| Document | Description | Status |
|----------|-------------|--------|
| [NER README](../tools/python/ner-engine/README.md) | NER overview | ✅ Current |
| [NER_README.md](../tools/python/ner-engine/NER_README.md) | Detailed NER docs | ✅ Current |
| [TESTING.md](../tools/python/ner-engine/TESTING.md) | NER testing | ✅ Current |
| [VENV_AND_STAGING.md](../tools/python/ner-engine/VENV_AND_STAGING.md) | Virtual env setup | ✅ Current |

### Batch Processing

| Document | Description | Status |
|----------|-------------|--------|
| [NER Batch Processing](../pipelines/ner-batch-processing/README.md) | Batch NER | ✅ Current |

---

## 🚀 Deployment & Production

| Document | Description | Status |
|----------|-------------|--------|
| [PRODUCTION_DEPLOYMENT.md](guides/PRODUCTION_DEPLOYMENT.md) | Production guide | ✅ Current |
| [DEPENDENCIES_UPDATE.md](archive/DEPENDENCIES_UPDATE.md) | Dependency management | 📦 Archived |

---

## 📖 Development Journals

Implementation status and completion documentation:

| Document | Description | Status |
|----------|-------------|--------|
| [BORIS_IMPLEMENTATION_COMPLETE.md](dev_journals/BORIS_IMPLEMENTATION_COMPLETE.md) | Boris orchestration complete | ✅ Completed |
| [MERGE_COMPLETE.md](dev_journals/MERGE_COMPLETE.md) | Branch merge status | ✅ Completed |
| [VALIDATION_GATES_COMPLETE.md](dev_journals/VALIDATION_GATES_COMPLETE.md) | Validation gates complete | ✅ Completed |
| [REGISTRY_COMPLETE.md](dev_journals/REGISTRY_COMPLETE.md) | Registry implementation | ✅ Completed |
| [EESYSTEM_INTEGRATION_COMPLETE.md](dev_journals/EESYSTEM_INTEGRATION_COMPLETE.md) | EESystem integration | ✅ Completed |
| [MONITORING_IMPLEMENTATION.md](dev_journals/MONITORING_IMPLEMENTATION.md) | Monitoring implementation | ✅ Completed |

---

## 📚 Reference Documentation

### API References

Located in `docs/reference-docs/`:
- MeetGeek API references
- GPU provider API specs
- Integration specifications

### Dataset Anchors & Harpoons

| Document | Description | Status |
|----------|-------------|--------|
| [INSTRUCTORCA_HARPOON_MANIFEST.md](reference-docs/INSTRUCTORCA_HARPOON_MANIFEST.md) | InstructOrca dataset anchor system | ✅ Current |

**InstructOrca Harpoon System**:
- **Location**: `/Volumes/T7 Shield/instructOrcaWorkBench/orca-agentinstruct-1M-v1/`
- **Dataset**: Microsoft Orca AgentInstruct 1M (1,050,040 instruction pairs)
- **Winch Tool**: `tools/python/instructorca-loader/instructorca_winch.py`
- **17 Categories**: code, reasoning, knowledge, creativity, agent workflows, etc.
- **Strike Profiles**: Predefined category combinations for specific use cases

**Quick Access**:
```python
from instructorca_winch import OrcaWinch
winch = OrcaWinch()
creative = winch.pull('creative_content')
reasoning = winch.pull_profile('reasoning')
```

---

## 🗂️ Documentation Status Legend

| Symbol | Meaning | Description |
|--------|---------|-------------|
| ✅ Current | Active | Up-to-date, actively maintained |
| 🚧 In Progress | Work in Progress | Being developed or updated |
| 📦 Archived | Archived | Moved to `docs/archive/`, superseded |
| 🔄 Legacy | Historical | Older documentation, may be outdated |
| 📚 Reference | Reference Only | API specs, not user-facing guides |

---

## 📝 Contributing Documentation

When creating new documentation:

1. **Location**:
   - Core overviews: Root directory (`FEATURES.md`, `GOVERNANCE.md`)
   - Architecture: `docs/architecture/`
   - Guides & how-tos: `docs/guides/`
   - Adapter overviews: `docs/adapters/`
   - API reference: `docs/api-reference/`
   - Dev journals: `docs/dev_journals/`
   - Component-specific: Within component directory (`src/*/README.md`)

2. **Naming Convention**:
   - Uppercase with underscores: `SYSTEM_NAME_GUIDE.md`
   - Lowercase for reference: `api-reference.md`
   - Adapters: `ADAPTER_NAME.md` in `docs/adapters/`

3. **Structure**:
   - Clear title and description
   - Quick start section
   - Detailed explanation
   - Examples
   - Troubleshooting
   - Related documentation links

4. **Update This Index**:
   - Add new docs to appropriate section
   - Update status
   - Link from README if user-facing

---

## 🔗 External Resources

- [MeetGeek API Docs](https://docs.meetgeek.ai/)
- [MeetGeek MCP Quick Start](https://support.meetgeek.ai/en/articles/11939580-mcp-server)
- [Model Context Protocol](https://modelcontextprotocol.io/)
- [Hugging Face Pricing](https://huggingface.co/pricing)
- [Cloudflare Workers AI](https://developers.cloudflare.com/workers-ai/)
- [Real-ESRGAN Paper](https://arxiv.org/abs/2107.10833)

---

## 📞 Getting Help

**Issues**: [GitHub Issues](https://github.com/prompted365/operationTorque/issues)

**Repository**: https://github.com/prompted365/operationTorque

---

**Last Updated**: 2026-02-14
