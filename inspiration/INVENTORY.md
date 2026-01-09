# Inspiration Folder Inventory

## Overview
This folder contains extracted codebases, documentation, and architecture patterns from various projects. Many are production-ready or near-production quality.

---

## 🔥 Multi-Agent & Orchestration

### **cathedral-swarm** - 7-Agent Coordination System
- **Tech**: Rust backend + React/TypeScript/Vite frontend
- **Agents**: OracleVault, BellCast, FlyingButtress, StainedGlass, Cloister, LatticeWork, MycelialPulse
- **Philosophy**: "Coordination-as-a-Utility" - failure expected, recovery designed
- **Status**: Prod scaffold with configs (ubiq.toml, cohort-config.yaml, fallback-map.yaml)

### **homeskillet-csl-main** - Unified MLX + Harpoon Orchestrator
- **Tech**: Rust + Python (MLX via PyO3) + WASM
- **Features**:
  - Two-tier routing: Gemma-270M (light) → Qwen-30B (heavy)
  - Harpoon integration: Covenant system, Strike operations, Fragment processing
  - Dual deployment: Native (local MLX) or HostedAI (GPUaaS)
- **API**: v2 endpoints for /process, /covenant, /strike
- **Status**: Production with CLAUDE.md guide

### **homeskillet-csl-hosted-ai** - HostedAI Variant
- **Docs**: ARCHITECTURE.md, API.md, TROUBLESHOOTING.md
- **Focus**: GPUaaS deployment patterns

### **ubiquity-pse-prod** - Production Event Bus + TDD System
- **Tech**: TypeScript
- **Features**:
  - MCP Event Bus implementation
  - TDD guides and demos
  - Claude agent spawner
  - GitHub projects integration
  - Docker security guide
- **Status**: Production deployment files with conversation history

### **ubiq-remote-mcp** - Remote MCP Server
- **Tech**: TypeScript + Biome
- **Features**: Worker configuration types for distributed MCP execution

---

## 🧠 AI/LLM Task Management

### **qwen-task-manager** - Local-First Task Manager
- **Tech**: Zsh scripts + Ollama (Qwen 3:30B)
- **Features**:
  - AI-powered task clarification
  - Strategic prioritization
  - Behavioral activation principles
  - Agent-layer architecture (perception, memory, reasoning, exchange)
  - Claude-style `/think` mode
- **Docs**: TDD_BDD_STRATEGY.md, HYBRID_VISION.md, PHASE0_DEPLOYMENT.md

### **andromeda-strategy-engine** - Gemini AI Studio App
- **Tech**: Node.js + Gemini API
- **Status**: AI Studio deployment ready

---

## 🔗 Context & Integration Systems

### **context-casial-xpress** - Context System (Rust)
- **Tech**: Rust crates
- **Docs**: WARP.md, LICENSING.md

### **casial4** - Full MCP TypeScript Project
- **Tech**: TypeScript + Jest + ESLint
- **Features**: mcp-manifest.json, production MCP server setup

### **mcp-webstack-qoq** - MCP Web Stack (Patched)
- **Tech**: Node.js/TypeScript
- **Status**: QoQ patched version

---

## 🗺️ QQMap Systems (Multiple Variants)

### **qqmap-cap-forgex** - Capability Forge
- **Tech**: Rust
- **Version**: v0.2 ship rust

### **qqmap-pivot-rust** - Pivot System (Rust)
- **Tech**: Rust
- **Docs**: TESTING_RESULTS.md

### **qqmap-pivot-patched** - Pivot System (Patched)
- **Tech**: Rust
- **Docs**: TESTING_RESULTS.md
- **Status**: Patched version

---

## ⛓️ Blockchain & Attestation

### **triplet-anchor** - Solana Trust-through-Transparency Engine
- **Tech**: Anchor/Rust (Solana program)
- **Features**:
  - Attestation + verification + challenge flow
  - Staking and slashing mechanics
  - Economic incentives for verification
  - Event emission for indexers

### **triplet-stack** - Full Attestation Infrastructure
- **Tech**: Anchor + TypeScript (indexer/worker) + Docker Compose
- **Services**:
  - Solana program (same as triplet-anchor)
  - triplet-indexer: WebSocket → Postgres → Redis Streams
  - triplet-worker: Auto-claim attestor rewards
- **Infrastructure**: Postgres + Redis with event-driven architecture

### **uncommon-sense-dreamstack.md** - Cross-Chain Trading Infrastructure
- **Track A (Turnkey)**: Jupiter, LI.FI, Turnkey MPC, Helius
- **Track B (Bespoke)**: TSS, Geyser plugins, custom routing
- **Features**:
  - Universal swapper (DEX aggregation + cross-chain bridges)
  - Capital ramp plan ($1k → $1M+)
  - Solana/EVM/BTC code examples
  - "Sentinel" trading bot with proof aggregation

---

## 🤖 Automation & Browser

### **sisyphus-ai** - Blok Website Design & Fulfillment Pipeline
- **Tech**: Python + browser-use + Node.js
- **Features**:
  - Hybrid automation (DOM + computer vision)
  - Knowledge graph (entities/relationships)
  - Error recovery strategies
  - Web dashboard for monitoring
- **Architecture**: Controller, Knowledge Graph, Vision System, Workflow Engine, Web Dashboard

### **assistable-cal-ft** - Calendar/Scheduling Tool
- **Tech**: TBD (folder copied, needs inspection)

---

## 📚 Research & Documentation

### **eircare-patent** - EirCare System Patent Documentation
- **Docs**:
  - eircare_claims.md
  - eircare_specification.md
  - prior_art_research.md
  - brief_description_drawings.md
  - abstract.md

### **poly-phi-v-poc** - Poly-PHI-V Proof of Concept
- **Status**: v1.0 PoC
- **Source**: Skyward/Prompted stakeholder project

### **et-al-poc** - Et Al Proof of Concept
- **Tech**: Rust
- **Status**: PoC stage

---

## 🚀 Deployment-Ready Projects

**Can go straight to dogfoodprod (dfp):**
1. **homeskillet-csl-main** - MLX orchestrator
2. **cathedral-swarm** - 7-agent coordination
3. **triplet-stack** - Full attestation system with indexer/worker
4. **ubiquity-pse-prod** - Event bus + TDD system
5. **qwen-task-manager** - Task management with local AI

---

## 🛠️ Integration Opportunities for operationTorque

### Immediate Wins:
- **Event Bus Pattern** from ubiquity-pse-prod → Wire into Fusion Core
- **Worker Pattern** from triplet-stack → Auto-claim audit rewards
- **Covenant System** from homeskillet → Define transformation workflows
- **Task Management** from qwen-task-manager → TodoWrite enhancement

### Strategic:
- **Attestation System** from triplet-stack → Validate Fusion Core decisions
- **7-Agent Coordination** from cathedral-swarm → Multi-agent signal processing
- **MLX Routing** from homeskillet → Two-tier LLM routing for audit analysis

---

## Statistics
- **Total Projects**: 22
- **Rust Projects**: 10+
- **TypeScript Projects**: 8+
- **Production-Ready**: 5+
- **PoCs/Research**: 5+
- **Documentation**: 3 patent/spec sets
