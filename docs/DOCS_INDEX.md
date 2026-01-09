# operationTorque Documentation Index

Complete guide to all documentation across the operationTorque ecosystem.

---

## 🚀 Quick Start

| Document | Description | Audience |
|----------|-------------|----------|
| [README.md](../README.md) | Main overview and setup | Everyone |
| [SETUP.md](../SETUP.md) | Initial installation steps | New users |
| [TORQUE_SYSTEM.md](../TORQUE_SYSTEM.md) | System overview and CLI usage | Core users |

---

## 🏗️ Core Architecture

### System Design

| Document | Description | Status |
|----------|-------------|--------|
| [ARCHITECTURE_DIAGRAM.md](../ARCHITECTURE_DIAGRAM.md) | Complete system architecture | ✅ Current |
| [TORQUE_SYSTEM.md](../TORQUE_SYSTEM.md) | Context-aware intelligence engine | ✅ Current |
| [HOMESKILLET_BORIS_V1_ARCHITECTURE.md](../HOMESKILLET_BORIS_V1_ARCHITECTURE.md) | Boris parallel orchestration | ✅ Current |

### Registry & Pipeline Orchestration

| Document | Description | Status |
|----------|-------------|--------|
| [REGISTRY_ARCHITECTURE.md](../REGISTRY_ARCHITECTURE.md) | Tool registry and pipeline system | ✅ Current |
| [REGISTRY_COMPLETE.md](../REGISTRY_COMPLETE.md) | Registry implementation complete | ✅ Current |
| [PIPELINE_GUIDE.md](./PIPELINE_GUIDE.md) | Pipeline development guide | ✅ Current |
| [BORIS_IMPLEMENTATION_COMPLETE.md](../BORIS_IMPLEMENTATION_COMPLETE.md) | Boris integration complete | ✅ Current |

---

## 🤖 Boris Orchestration System

| Document | Description | Status |
|----------|-------------|--------|
| [HOMESKILLET_BORIS_V1_ARCHITECTURE.md](../HOMESKILLET_BORIS_V1_ARCHITECTURE.md) | Boris parallel orchestration architecture | ✅ Current |
| [BORIS_IMPLEMENTATION_COMPLETE.md](../BORIS_IMPLEMENTATION_COMPLETE.md) | Boris integration status (4 phases complete) | ✅ Current |
| [REGISTRY_ARCHITECTURE.md](../REGISTRY_ARCHITECTURE.md) | Tool registry & pipeline system | ✅ Current |
| [REGISTRY_COMPLETE.md](../REGISTRY_COMPLETE.md) | Registry implementation | ✅ Current |
| [PIPELINE_GUIDE.md](./PIPELINE_GUIDE.md) | Pipeline development guide | ✅ Current |
| [TOOL_DEVELOPMENT_GUIDE.md](./TOOL_DEVELOPMENT_GUIDE.md) | MCP tool development | ✅ Current |

**Boris Performance**: 3.2x-4.5x speedup for parallel pipeline execution

---

## 🖼️ GPU Image Enhancement (Sunlink)

### Core Documentation

| Document | Description | Status |
|----------|-------------|--------|
| [Sunlink Adapter README](../src/sunlink-adapter/README.md) | Backend-agnostic GPU API | ✅ Current |
| [SUNLINK_DEPLOYMENT_GUIDE.md](../SUNLINK_DEPLOYMENT_GUIDE.md) | End-to-end deployment (685 lines) | ✅ Current |
| [ghl-oauth2 Integration](../src/sunlink-adapter/integrations/ghl-oauth2/INTEGRATION_GUIDE.md) | Drop-in SDK (603 lines) | ✅ Current |

### GPU Provider Documentation

| Document | Description | Status |
|----------|-------------|--------|
| [GPU_COST_COMPARISON.md](./GPU_COST_COMPARISON.md) | Cost analysis: **$0/mo** HuggingFace vs AWS/Google | ✅ Current |
| [GPU_PROVIDER_GUIDE.md](./GPU_PROVIDER_GUIDE.md) | Toggle between providers | ✅ Current |
| [gpuaas-orchestration-architecture.md](./gpuaas-orchestration-architecture.md) | GPUaaS architecture | 🔄 Legacy |
| [gpuaas-implementation-complete.md](./gpuaas-implementation-complete.md) | GPUaaS implementation | 🔄 Legacy |
| [hosted-ai-admin-api-reference.md](./hosted-ai-admin-api-reference.md) | Hosted.AI Admin API | 📚 Reference |
| [hosted-ai-user-api-reference.md](./hosted-ai-user-api-reference.md) | Hosted.AI User API | 📚 Reference |

**Summary**:
- **$0.00/month**: Free Real-ESRGAN 4x upscaling via Hugging Face Spaces
- **Smart Fallback**: Cloudflare ($0.45/mo) → Hosted.AI ($54/mo when live)
- **4x Resolution**: 512×512px → 2048×2048px for solar imagery

---

## 📅 EESystem Scheduler & Cron

| Document | Description | Status |
|----------|-------------|--------|
| [cron/README.md](../cron/README.md) | Cron job system | ✅ Current |
| [cron/QUICKSTART.md](../cron/QUICKSTART.md) | Cron setup quickstart | ✅ Current |
| [EESYSTEM_CRON_SETUP.md](../EESYSTEM_CRON_SETUP.md) | EESystem configuration | ✅ Current |
| [EESYSTEM_CRON_11AM_EDT.md](../EESYSTEM_CRON_11AM_EDT.md) | 11am EDT job | ✅ Current |
| [EESYSTEM_INTEGRATION_COMPLETE.md](../EESYSTEM_INTEGRATION_COMPLETE.md) | Integration status | ✅ Current |
| [EESYSTEM_PODCAST_INTEGRATION_PLAN.md](../EESYSTEM_PODCAST_INTEGRATION_PLAN.md) | Podcast integration plan | 🚧 In Progress |
| [SCHEDULER_VIEWPORT.md](../SCHEDULER_VIEWPORT.md) | Scheduler viewport UI | ✅ Current |

---

## 🔍 Signal Processing & Deduplication

| Document | Description | Status |
|----------|-------------|--------|
| [DEDUPLICATION_SYSTEM.md](../DEDUPLICATION_SYSTEM.md) | Deduplication architecture | ✅ Current |
| [DEDUPE_QUICKSTART.md](../DEDUPE_QUICKSTART.md) | Dedupe setup guide | ✅ Current |
| [CORRELATION_ENGINE_SUMMARY.md](../CORRELATION_ENGINE_SUMMARY.md) | Cross-venture correlation | ✅ Current |
| [UNIFIED_TIMELINE_IMPLEMENTATION.md](../UNIFIED_TIMELINE_IMPLEMENTATION.md) | Unified timeline | ✅ Current |
| [VALIDATION_GATES_COMPLETE.md](../VALIDATION_GATES_COMPLETE.md) | Validation gates | ✅ Current |

---

## 🎧 Webhook System (Real-Time Intelligence)

| Document | Description | Status |
|----------|-------------|--------|
| [Webhook README](../src/webhook/README.md) | Audit-first intelligence system | ✅ Current |
| [MONITORING_IMPLEMENTATION.md](../MONITORING_IMPLEMENTATION.md) | Production monitoring | ✅ Current |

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

## 🖥️ Screenpipe Integration

| Document | Description | Status |
|----------|-------------|--------|
| [SCREENPIPE_INTEGRATION.md](../SCREENPIPE_INTEGRATION.md) | OCR integration | 🚧 In Progress |
| [SCREENPIPE_QUICKSTART.md](../SCREENPIPE_QUICKSTART.md) | Quickstart guide | 🚧 In Progress |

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
| [PRODUCTION_DEPLOYMENT.md](../PRODUCTION_DEPLOYMENT.md) | Production guide | ✅ Current |
| [DEPENDENCIES_UPDATE.md](../DEPENDENCIES_UPDATE.md) | Dependency management | ✅ Current |

---

## 📚 Reference Documentation

### API References

Located in `docs/reference-docs/`:
- MeetGeek API references
- GPU provider API specs
- Integration specifications

---

## 🗂️ Documentation Status Legend

| Symbol | Meaning | Description |
|--------|---------|-------------|
| ✅ Current | Active | Up-to-date, actively maintained |
| 🚧 In Progress | Work in Progress | Being developed or updated |
| 🔄 Legacy | Historical | Older documentation, may be outdated |
| 📚 Reference | Reference Only | API specs, not user-facing guides |

---

## 📝 Contributing Documentation

When creating new documentation:

1. **Location**:
   - Core architecture: Root directory (`*.md`)
   - API/technical docs: `docs/` directory
   - Component-specific: Within component directory (`src/*/`)

2. **Naming Convention**:
   - Uppercase with underscores: `SYSTEM_NAME_GUIDE.md`
   - Lowercase for reference: `api-reference.md`

3. **Structure**:
   - Clear title and description
   - Quick start section
   - Detailed explanation
   - Examples
   - Troubleshooting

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

**Last Updated**: 2026-01-09
