# operationTorque Documentation Index

Complete guide to all documentation across the operationTorque ecosystem.

---

## 🎯 Core System Documentation

| Document | Description | Status |
|----------|-------------|--------|
| [TORQUE_SYSTEM.md](../TORQUE_SYSTEM.md) | Context-aware intelligence engine overview | ✅ Production |
| [ARCHITECTURE_DIAGRAM.md](../ARCHITECTURE_DIAGRAM.md) | Complete system architecture | ✅ Production |
| [README.md](../README.md) | MeetGeek MCP Server (primary interface) | ✅ Production |

---

## 🖼️ GPU Image Enhancement (Sunlink)

### Core Documentation

| Document | Description |
|----------|-------------|
| [Sunlink Adapter README](../src/sunlink-adapter/README.md) | Backend-agnostic GPU API |
| [SUNLINK_DEPLOYMENT_GUIDE.md](../SUNLINK_DEPLOYMENT_GUIDE.md) | End-to-end deployment (685 lines) |
| [ghl-oauth2 Integration](../src/sunlink-adapter/integrations/ghl-oauth2/INTEGRATION_GUIDE.md) | Drop-in SDK (603 lines) |

### Cost & Provider Documentation

| Document | Description |
|----------|-------------|
| [GPU_COST_COMPARISON.md](./GPU_COST_COMPARISON.md) | **$0/mo** HuggingFace vs AWS/Google |
| [GPU_PROVIDER_GUIDE.md](./GPU_PROVIDER_GUIDE.md) | Toggle providers |
| [gpuaas-orchestration-architecture.md](./gpuaas-orchestration-architecture.md) | GPUaaS architecture |
| [hosted-ai-admin-api-reference.md](./hosted-ai-admin-api-reference.md) | Hosted.AI Admin API |
| [hosted-ai-user-api-reference.md](./hosted-ai-user-api-reference.md) | Hosted.AI User API |

**Quick Facts**:
- **$0.00/month**: Free Real-ESRGAN 4x via Hugging Face Spaces
- **$0.45/month**: Cloudflare AI Gateway fallback
- **$54/month**: Hosted.AI when APIs live

---

## 🤖 Boris Orchestration & Registry

| Document | Description |
|----------|-------------|
| [HOMESKILLET_BORIS_V1_ARCHITECTURE.md](../HOMESKILLET_BORIS_V1_ARCHITECTURE.md) | Boris parallel orchestration |
| [BORIS_IMPLEMENTATION_COMPLETE.md](../BORIS_IMPLEMENTATION_COMPLETE.md) | Boris integration status |
| [REGISTRY_ARCHITECTURE.md](../REGISTRY_ARCHITECTURE.md) | Tool registry & pipeline system |
| [REGISTRY_COMPLETE.md](../REGISTRY_COMPLETE.md) | Registry implementation |
| [PIPELINE_GUIDE.md](./PIPELINE_GUIDE.md) | Pipeline development |
| [TOOL_DEVELOPMENT_GUIDE.md](./TOOL_DEVELOPMENT_GUIDE.md) | MCP tool development |

---

## 📅 EESystem Scheduler & Cron

| Document | Description |
|----------|-------------|
| [cron/README.md](../cron/README.md) | Cron job system |
| [cron/QUICKSTART.md](../cron/QUICKSTART.md) | Cron setup |
| [EESYSTEM_CRON_SETUP.md](../EESYSTEM_CRON_SETUP.md) | EESystem configuration |
| [EESYSTEM_CRON_11AM_EDT.md](../EESYSTEM_CRON_11AM_EDT.md) | 11am EDT job |
| [EESYSTEM_INTEGRATION_COMPLETE.md](../EESYSTEM_INTEGRATION_COMPLETE.md) | Integration status |
| [EESYSTEM_PODCAST_INTEGRATION_PLAN.md](../EESYSTEM_PODCAST_INTEGRATION_PLAN.md) | Podcast integration |
| [SCHEDULER_VIEWPORT.md](../SCHEDULER_VIEWPORT.md) | Scheduler UI |

---

## 🔍 Signal Processing & Deduplication

| Document | Description |
|----------|-------------|
| [DEDUPLICATION_SYSTEM.md](../DEDUPLICATION_SYSTEM.md) | Deduplication architecture |
| [DEDUPE_QUICKSTART.md](../DEDUPE_QUICKSTART.md) | Dedupe setup |
| [CORRELATION_ENGINE_SUMMARY.md](../CORRELATION_ENGINE_SUMMARY.md) | Cross-venture correlation |
| [UNIFIED_TIMELINE_IMPLEMENTATION.md](../UNIFIED_TIMELINE_IMPLEMENTATION.md) | Unified timeline |
| [VALIDATION_GATES_COMPLETE.md](../VALIDATION_GATES_COMPLETE.md) | Validation gates |

---

## 🖥️ Screenpipe Integration

| Document | Description |
|----------|-------------|
| [SCREENPIPE_INTEGRATION.md](../SCREENPIPE_INTEGRATION.md) | OCR integration |
| [SCREENPIPE_QUICKSTART.md](../SCREENPIPE_QUICKSTART.md) | Quickstart guide |

---

## 🛠️ Tools & NER Engine

### NER (Named Entity Recognition)

| Document | Description |
|----------|-------------|
| [NER README](../tools/python/ner-engine/README.md) | NER overview |
| [NER_README.md](../tools/python/ner-engine/NER_README.md) | Detailed NER docs |
| [TESTING.md](../tools/python/ner-engine/TESTING.md) | NER testing |
| [VENV_AND_STAGING.md](../tools/python/ner-engine/VENV_AND_STAGING.md) | Virtual env setup |

### Batch Processing

| Document | Description |
|----------|-------------|
| [NER Batch Processing](../pipelines/ner-batch-processing/README.md) | Batch NER |

---

## 🎧 Webhook System & Autonomous Agents

### Webhook Documentation

| Document | Description |
|----------|-------------|
| [webhook README](../src/webhook/README.md) | Audit-first intelligence |
| [MONITORING_IMPLEMENTATION.md](../MONITORING_IMPLEMENTATION.md) | Production monitoring |

### Autonomous Agents

| Document | Description |
|----------|-------------|
| [Autonomous Agent README](../autonomous-agent/README.md) | Self-optimizing processor |
| [audit-mcp-tools.md](../autonomous-agent/instructions/audit-mcp-tools.md) | Audit tools |
| [confidence-gates.md](../autonomous-agent/instructions/confidence-gates.md) | Confidence gates |
| [meta-learning-analyzer.md](../autonomous-agent/instructions/meta-learning-analyzer.md) | Meta-learning |
| [monitoring-alerting.md](../autonomous-agent/instructions/monitoring-alerting.md) | Monitoring & alerts |

---

## 🚀 Deployment & Production

| Document | Description |
|----------|-------------|
| [PRODUCTION_DEPLOYMENT.md](../PRODUCTION_DEPLOYMENT.md) | Production guide |
| [DEPENDENCIES_UPDATE.md](../DEPENDENCIES_UPDATE.md) | Dependency management |
| [SETUP.md](../SETUP.md) | Initial setup |

---

## 📚 Reference Documentation

Located in `docs/reference-docs/`:
- API specifications
- Integration references
- Technical specifications

---

## 🗂️ Documentation Status Legend

| Symbol | Meaning |
|--------|---------|
| ✅ Production | Active, maintained |
| 🚧 In Progress | Under development |
| 🔄 Legacy | Historical reference |
| 📚 Reference | API specs |

---

## 🔗 External Resources

- [MeetGeek API Docs](https://docs.meetgeek.ai/)
- [MeetGeek MCP Quick Start](https://support.meetgeek.ai/en/articles/11939580-mcp-server)
- [Model Context Protocol](https://modelcontextprotocol.io/)
- [Hugging Face Pricing](https://huggingface.co/pricing)
- [Cloudflare Workers AI](https://developers.cloudflare.com/workers-ai/)
- [Real-ESRGAN Paper](https://arxiv.org/abs/2107.10833)

---

**Repository**: https://github.com/prompted365/operationTorque

**Last Updated**: 2026-01-08
