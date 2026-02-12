# prompted365 Ecosystem Integration Map

**Version**: 1.0.0
**Last Updated**: 2026-01-30
**Purpose**: Document integration points between operationTorque and the prompted365 ecosystem

---

## Executive Summary

operationTorque serves as the **multi-domain signal processing substrate** - the North Star arm of Ubiquity OS. It integrates key prompted365 repos as:

1. **Dependencies** - Published packages (npm/crates.io)
2. **Submodules** - Git submodules for vendored code
3. **Inspiration** - Reference implementations and patterns

---

## Current Integration Status

### ✅ Active Submodules

| Repository | Path | Purpose | Integration Point |
|------------|------|---------|------------------|
| **ruvector** | `vendor/ruvector` | Vector database operations | Powers intelligence-pipeline backend vector search |
| **TBD: crawlset** | `vendor/crawlset` | Web intelligence extraction | Will feed Fusion Core's signal ingestion |
| **TBD: lionpride** | `vendor/lionpride` | Multi-agent orchestration | Will orchestrate Boris Strike missions |

### 📦 Package Dependencies

| Package | Registry | Version | Purpose | Integration Point |
|---------|----------|---------|---------|------------------|
| **casial-core** | [crates.io](https://crates.io/crates/casial-core) | 0.1.4 | Context coordination engine | **NOT VENDORED** - Add as Cargo dependency for paradox-resilient context management in Boris |
| **@prompted-llc/context-casial-xpress-wasm** | npm | 0.1.0 | WASM bindings for casial-core | **NOT VENDORED** - Add as npm dependency for browser/Node.js context coordination |

### 📚 Inspirational References

Located in `inspiration/` - these are reference implementations, not active code:

| Repository | Purpose | Key Learnings | Status |
|------------|---------|---------------|--------|
| **context-casial-xpress** | Consciousness-aware context coordination | Rust workspace structure, Fair Use licensing | **MIGRATE TO DEPENDENCY** |
| **ubiq-harpoon** | AI orchestration with MLX support | Python orchestration patterns | Reference only (Python-based) |
| **homeskillet-csl-\*** | Covenant/Fusion/Strike patterns | Core patterns implemented in Boris WASM | Patterns extracted, repos archived |

---

## Integration Points: How prompted365 Repos Connect to operationTorque

### 1. Context Coordination Layer

**Component**: casial-core → Boris WASM
**Integration Point**: `crates/homeskillet_boris/src/lib.rs`

```rust
// ADD TO homeskillet_boris/Cargo.toml
[dependencies]
casial-core = "0.1.4"

// INTEGRATION PATTERN:
// Boris missions (Covenant/Fusion/Strike) use casial-core for:
// - Paradox-resilient context management during multi-agent orchestration
// - Consciousness-aware signal routing in Fusion Core
// - Boundary constraint coordination across ventures
```

**Why This Matters**:
- Boris handles **Covenant/Fusion/Strike** orchestration
- casial-core provides **paradox-resilient context** management
- Together they enable **multi-venture autonomous operations** without context collapse

---

### 2. Vector Intelligence Layer

**Component**: ruvector → intelligence-pipeline
**Integration Point**: `intelligence-pipeline/backend/src/ruvector/`

```typescript
// CURRENT INTEGRATION (via submodule):
// vendor/ruvector/ provides:
// - Rust-based vector operations
// - npm packages (ruvllm, ruvbot, tiny-dancer)
// - SwarmCoordinator for multi-agent tasks

// operationTorque uses ruvector for:
// - Semantic search in intelligence-pipeline
// - Vector embeddings for signal correlation
// - Swarm-based task distribution
```

**Why This Matters**:
- Intelligence pipeline needs **high-performance vector search**
- ruvector provides **memory-safe Rust implementation**
- Enables **semantic signal correlation** in Fusion Core

---

### 3. Web Intelligence Layer (Proposed)

**Component**: crawlset → Fusion Core
**Integration Point**: `src/fusion-core/sources/web-signals.ts`

```typescript
// PROPOSED INTEGRATION:
// Add crawlset as submodule for web signal extraction without vendor lock-in

// operationTorque would use crawlset for:
// - Web signal ingestion (complement to MeetGeek webhooks)
// - Baseline of Firecrawl's extraction + Exa's websets + Spark's distributed processing
// - Self-hosted web intelligence (no API costs)

// Integration with existing webhook system:
src/webhook/
├── meetgeek-webhook.ts      # Meeting signals (✅ LIVE)
├── web-signals.ts           # Web signals via crawlset (🔄 PROPOSED)
└── github-webhook.ts        # Code signals (planned)
```

**Why This Matters**:
- operationTorque's mission: **"Defend meaning by measuring signals against fixed reference points"**
- crawlset provides **vendor-independent web intelligence**
- Complements MeetGeek for **multi-modal signal ingestion**

---

### 4. Multi-Agent Orchestration Layer

**Canonical**: Boris WASM (`crates/homeskillet_boris/`, crates.io v1.0.0)

#### Boris WASM (Rust/WASM) - CANONICAL
- **Language**: Rust, compiled to WASM
- **Published**: crates.io v1.0.0
- **Description**: Production Covenant/Fusion/Strike orchestration with BoundaryGuard, CadenceRhythm, QQ-map, TimeDilationVector
- **Status**: Active development in `crates/homeskillet_boris/`

#### theConvergenceThatCould (TypeScript) - ARCHIVED
- **Language**: TypeScript
- **Date Range**: January 4-8, 2026
- **Description**: Exploratory snapshot that prototyped Covenant/Fusion/Strike patterns in TypeScript
- **Status**: Archived to `docs/archive/convergence-reference/`
- **Outcome**: Reviewed and confirmed as predecessor to Boris WASM. All patterns already exist in operationTorque (either in Boris WASM or the TypeScript source tree). No code integration needed.

#### lionpride (Python) - Future Consideration
- **Language**: Python
- **Last Updated**: 2025-11-23
- **Description**: Multi-agent production framework
- **Fit**: Moderate - only if specialized Python multi-agent needs emerge

#### ubiq-harpoon (Python) - Reference Only
- **Language**: Python
- **Last Updated**: 2025-10-05
- **Description**: AI orchestration platform with MLX support
- **Fit**: Low - MLX-specific, Python-based

**DECISION (2026-01-30)**:
1. theConvergenceThatCould has been **reviewed and archived** -- it was the prototype for Boris WASM
2. Boris WASM is the **canonical orchestration layer** (Rust/WASM, published to crates.io)
3. Reference documentation preserved at `docs/archive/convergence-reference/`
4. lionpride remains a future consideration if specialized Python multi-agent needs emerge

---

### 5. MCP Integration Layer

**Component**: supabase-godmode (Proposed)
**Integration Point**: `tools/mcp/supabase-godmode/`

```typescript
// PROPOSED INTEGRATION:
// operationTorque already has MCP architecture:
tools/mcp/
├── meetgeek-mcp-torque/     # Meeting intelligence (✅ LIVE)
└── supabase-godmode/        # Database management (🔄 PROPOSED)

// supabase-godmode would provide:
// - Complete Supabase project management via MCP
// - OAuth authentication flows
// - Data persistence for Audit System
```

**Why This Matters**:
- operationTorque's **Audit System** needs persistent storage
- supabase-godmode provides **MCP-native database management**
- Complements existing MeetGeek MCP integration

---

### 6. CRM Integration Layer

**Component**: ghl-mcp-middleware
**Integration Point**: `src/sunlink-adapter/integrations/ghl-oauth2/`

```typescript
// CURRENT STATE:
// operationTorque has GHL OAuth2 integration:
src/sunlink-adapter/integrations/ghl-oauth2/
├── ghl-oauth2-client.ts
├── ghl-oauth2-server.ts
└── INTEGRATION_GUIDE.md

// ghl-mcp-middleware provides:
// - GoHighLevel middleware as MCP server
// - Streamlit frontend
// - Enhanced MCP protocol support

// DECISION NEEDED:
// Option A: Merge ghl-mcp-middleware MCP features into existing sunlink-adapter
// Option B: Add ghl-mcp-middleware as standalone MCP server in tools/mcp/
// Option C: Cross-reference only (keep separate)
```

**Why This Matters**:
- Sunlink venture needs **robust GHL integration**
- MCP standardization provides **better tool composability**
- Decision impacts **architecture consistency**

---

## Orchestration Architecture Comparison

### Current: Boris WASM (Rust/WASM)
```rust
// crates/homeskillet_boris/src/
pub enum MissionType {
    Covenant,  // Human-AI co-creation with ethical constraints
    Fusion,    // Signal correlation across sources
    Strike,    // Autonomous execution with boundaries
}

// Built-in features:
// - BoundaryGuard (SOCIAL/PRESTIGE blocking)
// - CadenceRhythm (timing/sync)
// - QQ-map (spatial resolution)
// - TimeDilationVector (relativistic time)
```

### Archived: theConvergenceThatCould (TypeScript)
```typescript
// ARCHIVED - January 2026 exploratory snapshot
// Was: HomeSkilletBoris orchestration layer in TypeScript
// CONCLUSION: Predecessor to Boris WASM (archived learnings)
// All patterns now live in Boris WASM (Rust/WASM) or operationTorque src/
// Reference docs: docs/archive/convergence-reference/
```

### Candidate: lionpride (Python)
```python
# Multi-agent production framework
# Python-based, mature (updated Nov 2025)

# USE CASE: If operationTorque needs specialized multi-agent coordination
# that Boris WASM doesn't cover (e.g., Python ML agent swarms)
```

---

## Recommended Integration Workflow

### Phase 1: Package Dependencies (No Git Needed)

```bash
# Add casial-core to Boris WASM
cd crates/homeskillet_boris
cargo add casial-core --version 0.1.4

# Add WASM bindings to operationTorque root
npm install @prompted-llc/context-casial-xpress-wasm
```

**Benefit**: Immediate context coordination in Boris missions

---

### Phase 2: Strategic Submodules

```bash
# HIGH VALUE: Web intelligence without vendor lock-in
git submodule add https://github.com/prompted365/crawlset.git vendor/crawlset

# RESOLVED: theConvergenceThatCould reviewed and archived (2026-01-30)
# It was a predecessor to Boris WASM - NOT added as submodule
# Reference docs preserved at docs/archive/convergence-reference/

# CONDITIONAL: Only if lionpride adds unique value:
git submodule add https://github.com/prompted365/lionpride.git vendor/lionpride

# MCP EXPANSION: Database management
git submodule add https://github.com/prompted365/supabase-godmode.git tools/mcp/supabase-godmode
```

---

### Phase 3: Merge Overlapping Code

1. **GHL Integration**: Decide merge vs standalone for ghl-mcp-middleware
2. **AudioX Consolidation**: Review if audioxWorkBench should merge with inspiration/audiox-*
3. **Archive Inspiration**: Move fully-extracted patterns from inspiration/ to docs/archive/

---

## Integration Principles

### 1. Dependency vs Submodule Decision Tree

```
Is it YOUR published package (crates.io/npm)?
├─ YES → Use as dependency (casial-core, @prompted-llc/*)
└─ NO → Is it stable upstream code?
    ├─ YES → Use as submodule (ruvector, crawlset)
    └─ NO → Keep in inspiration/ for reference
```

### 2. Language Integration Strategy

- **Rust**: Compile to WASM for TypeScript interop (Boris pattern)
- **Python**: Keep isolated in tools/python/, expose via HTTP/MCP
- **TypeScript**: First-class citizen in src/

### 3. Avoid Duplication

- **Don't vendor your own packages** - use dependency management
- **Don't duplicate orchestration** - Boris WASM is canonical (theConvergenceThatCould archived)
- **Don't keep dead inspiration** - archive fully-extracted patterns

---

## Next Steps

### Immediate (Ready to Execute)
1. ✅ Add casial-core as Cargo dependency in Boris WASM
2. ✅ Add crawlset as submodule for web intelligence

### Investigation Required
1. ~~Clone and review theConvergenceThatCould to compare with Boris WASM~~ -- DONE (2026-01-30): Archived to `docs/archive/convergence-reference/`
2. Determine if ghl-mcp-middleware should merge into sunlink-adapter
3. Audit inspiration/ directory for fully-extracted patterns to archive

### Future Consideration
1. ⏳ Evaluate lionpride if specialized Python multi-agent needs emerge
2. ⏳ Consider audioxWorkBench integration if AudioX work expands
3. ⏳ Expand MCP ecosystem with additional prompted365 MCP servers

---

## Maintenance

### Updating Submodules
```bash
# Update all submodules
git submodule update --remote --merge

# Update specific submodule
cd vendor/ruvector
git pull origin main
cd ../..
git add vendor/ruvector
git commit -m "chore: update ruvector submodule"
```

### Dependency Updates
```bash
# Update Rust dependencies
cd crates/homeskillet_boris
cargo update

# Update npm dependencies
npm update @prompted-llc/context-casial-xpress-wasm
```

---

## Contact & Governance

**Owner**: Prompted LLC
**Repository**: https://github.com/prompted365/operationTorque
**License**: Mixed (see individual component licenses)
**Governance**: Canon principles - explicit boundaries, deterministic resolution

---

## Appendix: Full prompted365 Repo List

### High-Priority Integration Candidates
- ✅ **ruvector** - Already integrated
- 🔄 **crawlset** - Web intelligence (recommend submodule)
- Archived **theConvergenceThatCould** - Predecessor to Boris WASM (archived to `docs/archive/convergence-reference/`)
- 🔄 **supabase-godmode** - MCP database management (recommend submodule)
- 🔍 **ghl-mcp-middleware** - CRM integration (needs merge decision)

### Standalone Ventures (Keep Separate)
- **vcp-voicelens-demo** - VoiceLens venture
- **bridge-by-integraite** - Integraite venture
- **3dayA** - 3-day AI agency
- **solarLeads** - Solar lead generation
- **ee-podcast** - Everything's Energy podcast

### Archived/Inspirational
- **homeskillet-csl-\*** - Patterns extracted to Boris WASM
- **ubiq-harpoon** - Python orchestration reference
- **context-casial-xpress** - Migrate to dependency

### Upstream Forks (Not for Integration)
- **ruv-fann**, **openskills**, **crush**, **proofloop**, etc.

---

**Document Status**: Updated 2026-01-30
**Last Action**: theConvergenceThatCould reviewed, archived to `docs/archive/convergence-reference/`
**Next Review**: After ghl-mcp-middleware merge decision
