# Canon Documentation Index

**Canonical governance and reference documentation for operationTorque agents**

---

## What is Canon?

**Canon** documents are the **source of truth** for how autonomous agents, subagents, and AI systems operate within operationTorque. They define:

1. **Immutable principles** - Core rules all agents must follow
2. **Operational patterns** - How to use Boris, Fusion, Audit systems correctly
3. **Boundary enforcement** - Where agents can and cannot operate
4. **Integration contracts** - How subsystems interact

**Authority**: When in doubt, consult Canon. Canon overrides all other documentation.

---

## Quick Start for Agents

### New Agent Checklist

1. **Read `canon_global.md` first** - Understand core principles
2. **Determine your mode** - Constructor / Infrastructure / Governor / Hybrid
3. **Define your boundary** - Within / Without / Around / Through / Nested
4. **Write your covenant** - Reality state → Target state → Strategy
5. **Reference relevant canon files** - Based on subsystems you'll use

### For Spawning Subagents

1. Define covenant with clear success criteria
2. Grant minimum necessary permissions
3. Point subagent to relevant canon_*.md files (always include canon_global.md)
4. Monitor with Boris metrics or Fusion correlation
5. Validate results against covenant

---

## Canon Documents

### 🌐 `canon_global.md` - ALWAYS READ THIS FIRST

**Required reading for all agents**

Core principles and governance:
- Reality-First Development (zero hallucinations)
- Covenant-First Execution (plan before acting)
- Musical Cadence (4/4 rhythm: Design → Implement → Verify → Evolve)
- Quiver-of-Quivers Architecture (monorepo structure)
- Boris Operational Modes (Constructor/Infrastructure/Governor/Hybrid)
- Boundary System (Within/Without/Around/Through/Nested)
- Spawning Subagents (when, how, handoff protocol)
- Testing Requirements (99.9% coverage minimum)

**When to reference**:
- Always, for any agent operation
- When spawning subagents (include in canonRefs)
- When unsure about boundaries or permissions

---

### 🤖 `canon_boris.md` - Boris Orchestration

**Read if**: Using BorisPipelineExecutor, creating pipelines, parallel execution

Topics:
- Four operational modes (Constructor/Infrastructure/Governor/Hybrid)
- Musical cadence system (4/4 rhythm coordination)
- Boundary system (5D spatial model)
- Covenant-first execution (reality → target → strategy)
- Strike pattern (parallel execution with dependency resolution)
- Integration with operationTorque (BorisPipelineExecutor)
- Performance benchmarks (3.2x-4.5x speedup)
- Per-venture deployment configurations

**Key files**:
- `crates/homeskillet_boris/src/` - Rust implementation
- `src/registry/BorisPipelineExecutor.ts` - TypeScript integration
- `pipelines/boris-*-pipeline/` - Example pipelines
- `tools/boris-*/` - Boris-aware tools

**When to reference**:
- Building or executing pipelines
- Parallelizing independent tasks
- Deploying to ventures
- Governor mode for pipeline monitoring

---

### 🌊 `canon_fusion.md` - Signal Processing

**Read if**: Processing real-time data, correlation, pattern detection

Topics:
- Signal types and structure (meeting transcripts, webhooks, audits, metrics)
- Signal processing pipeline (ingestion → deduplication → correlation → enrichment)
- Anchor system (actor/mission/pattern/location/time/venture)
- Cross-venture correlation (finding connections between ventures)
- Integration with Boris (streaming fusion)
- Integration with Audit (epitaph signals)
- Quiver integration (signals as graph nodes)

**Key files**:
- `src/fusion-core/signals/` - Signal types and processors
- `src/fusion-core/correlation/` - Correlation engine and timeline
- `src/fusion-core/deduplication/` - Deduplication system
- `src/fusion-core/anchors/` - Actor graphs and anchors

**When to reference**:
- Processing webhooks or event streams
- Detecting patterns across signals
- Correlating data across ventures
- Infrastructure mode for real-time processing

---

### 📋 `canon_audit.md` - Epitaphs & Meta-Learning

**Read if**: Making AI decisions, logging for audit, meta-learning

Topics:
- Epitaph structure (decision + context + rationale + confidence + outcome)
- Confidence gates (auto-process / require-audit / block thresholds)
- Epitaph lifecycle (creation → human audit → meta-learning)
- Integration with Fusion Core (epitaph signals)
- Integration with Boris (pipeline auditing)
- Autonomous agent workflows (continuous audit processing)
- Monitoring and alerting (metrics, alert conditions)

**Key files**:
- `src/tools/audit-tools.ts` - Audit MCP tools
- `autonomous-agent/` - Autonomous audit processors
- `audit-logs/` - Pending, completed, and meta-learning logs
- `cron/CLAUDE.md` (originally EESYSTEM_CRON_11AM_EDT.md, now archived) - Scheduled audit reviews

**When to reference**:
- Before making any AI decision
- When confidence is < 0.95 (may require audit)
- Governor mode for audit review
- Meta-learning from past decisions

---

### 🔗 `canon_quivers.md` - Graph Structure & Navigation

**Read if**: Navigating codebase, understanding system architecture, defining boundaries

Topics:
- Quiver definition (nodes + arrows + weights + biases + activation)
- Quiver hierarchy (atomic → module → system → ecosystem)
- HyperQuiver extension (multilinear hyperedges for complex interactions)
- Navigation patterns (depth-first, breadth-first, subquiver extraction)
- Practical examples (Boris pipelines, Fusion flow, agent boundaries)
- Quiver-based agent spawning

**Key files**:
- `inspiration/ubiquity-quiver/` - Reference implementation
- `inspiration/ubiquity-hyperquiver/` - HyperQuiver extension
- `inspiration/qq-map-web-interface.html` - Interactive visualization

**When to reference**:
- Defining agent boundaries (extract subquiver)
- Understanding dependencies between modules
- Spawning agents at specific quiver levels
- Modeling complex multi-input interactions (HyperQuiver)

---

## Relationship Between Canon Docs

```
canon_global.md (PARENT - READ FIRST)
    ├── Defines: Core principles, modes, boundaries, spawning protocol
    ├── References: All other canon docs as subsystem specifics
    │
    ├─── canon_boris.md
    │      ├── Specializes: Parallel orchestration patterns
    │      ├── Integrates: Fusion (streaming), Audit (epitaphs), Quivers (pipeline graphs)
    │      └── Use when: Building/executing pipelines, parallel work
    │
    ├─── canon_fusion.md
    │      ├── Specializes: Real-time signal processing
    │      ├── Integrates: Boris (pipeline signals), Audit (epitaph signals), Quivers (signal graphs)
    │      └── Use when: Processing events, detecting patterns, correlating data
    │
    ├─── canon_audit.md
    │      ├── Specializes: Supervised learning, human-in-the-loop
    │      ├── Integrates: Fusion (epitaph signals), Boris (pipeline audits)
    │      └── Use when: Making AI decisions, requiring human oversight
    │
    └─── canon_quivers.md
           ├── Specializes: Graph structure, navigation, boundaries
           ├── Integrates: Boris (pipelines as quivers), Fusion (signals as quivers)
           └── Use when: Understanding architecture, defining boundaries
```

---

## Usage Patterns

### Pattern 1: Constructor Agent Building New Feature

```typescript
const agent = {
  mode: 'constructor',
  boundary: { target: 'within', scope: { repositories: ['operationTorque'] } },
  covenant: { /* reality → target → strategy */ },
  canonRefs: [
    'canon_global.md',    // Core principles
    'canon_boris.md',     // For parallel builds
    'canon_audit.md',     // For logging decisions
  ],
};
```

### Pattern 2: Infrastructure Agent Processing Webhooks

```typescript
const agent = {
  mode: 'infrastructure',
  boundary: { target: 'through', scope: { systems: ['webhook', 'fusion', 'audit'] } },
  covenant: { /* reality → target → strategy */ },
  canonRefs: [
    'canon_global.md',    // Core principles
    'canon_fusion.md',    // For signal processing
    'canon_audit.md',     // For confidence gates
  ],
};
```

### Pattern 3: Governor Agent Auditing Decisions

```typescript
const agent = {
  mode: 'governor',
  boundary: { target: 'around', scope: { systems: ['audit', 'fusion'] } },
  covenant: { /* reality → target → strategy */ },
  canonRefs: [
    'canon_global.md',    // Core principles
    'canon_audit.md',     // For epitaph review
    'canon_fusion.md',    // For pattern detection
  ],
};
```

### Pattern 4: Hybrid Agent Full Deployment

```typescript
const agent = {
  mode: 'hybrid',
  boundary: { target: 'nested', scope: { /* full system */ } },
  covenant: { /* reality → target → strategy */ },
  canonRefs: [
    'canon_global.md',    // Core principles
    'canon_boris.md',     // For orchestration
    'canon_fusion.md',    // For monitoring
    'canon_audit.md',     // For compliance
    'canon_quivers.md',   // For navigation
  ],
};
```

---

## Updating Canon

### Stability Guarantee

- **Core principles** (Reality-First, Covenant-First, Cadence) are **immutable**
- **Implementation details** can evolve with versioning
- **Major changes** require version bump and impact analysis

### Proposing Changes

1. Document current limitation or gap
2. Propose specific change with rationale
3. Analyze impact on existing agents/systems
4. Submit for review with test coverage
5. Update all affected canon_*.md files

### Version History

- **v1.1.0** (2026-02-14) - Identity refactors, new components, documentation consolidation
  - Sunlink Adapter renamed to GPU Adapter (`src/gpu-adapter/`)
  - Added EEShow Podcast Adaptor (`adapters/eeshow-adaptor/`)
  - Added Harpoon Compliance Strike Engine (`crates/harpoon/`)
  - Added Compliance Modules (`compliance-modules/`)
  - Added `eeshow_pipeline` Mogul native tool
  - Archived 8 legacy root docs to `docs/archive/`
  - Fixed broken absolute path in Repository Context

- **v1.0.0** (2026-01-09) - Initial canonical governance framework
  - `canon_global.md` - Core principles and governance
  - `canon_boris.md` - Boris orchestration patterns
  - `canon_fusion.md` - Signal processing and correlation
  - `canon_audit.md` - Epitaph system and meta-learning
  - `canon_quivers.md` - QQ-Map structure and navigation

---

## Repository Context

### File Tree Overview

See SYSTEM_ATLAS.md for the canonical component inventory.

**Key directories**:
```
operationTorque/
├── canon_*.md                  # THIS - Canonical documentation
├── crates/homeskillet_boris/   # Rust orchestration (Boris)
├── src/
│   ├── fusion-core/           # Signal processing (Fusion)
│   ├── tools/                 # MCP tools (Audit, etc.)
│   ├── registry/              # Pipeline management
│   └── webhook/               # Real-time intelligence
├── autonomous-agent/          # Self-optimizing processors
├── pipelines/                 # Boris-enabled workflows
├── deploy/                    # Multi-venture deployment
├── inspiration/               # Reference implementations
└── docs/                      # User-facing documentation
```

### Related Documentation

- `TORQUE_SYSTEM.md` - System overview
- `ARCHITECTURE_DIAGRAM.md` - Architecture visualization
- `HOMESKILLET_BORIS_V1_ARCHITECTURE.md` - Boris detailed architecture
- `BORIS_IMPLEMENTATION_COMPLETE.md` - Boris status
- `docs/DOCS_INDEX.md` - All documentation index

---

## For Humans

If you're a human developer reading this:

1. **Start with `canon_global.md`** - Understand the philosophy
2. **Read subsystem canon docs** - Based on what you're working on
3. **Spawn agents with canon refs** - They'll follow these principles
4. **Update canon when needed** - With proper versioning and review

If you're an AI agent reading this:

1. **`canon_global.md` is mandatory** - Read it now if you haven't
2. **Follow the covenant pattern** - Always define reality → target → strategy
3. **Respect boundaries** - Never exceed declared scope
4. **Log epitaphs** - All decisions create audit trail
5. **Reference canon in subagents** - Pass down the knowledge

---

**Questions?** Consult the relevant canon_*.md file. Still unclear? Ask the user.

**Authority**: This index and all canon_*.md files are the source of truth for agent governance in operationTorque.

**Last Updated**: 2026-02-14 (v1.1.0)
