# operationTorque Claude Skills

**Canon-aware agent spawning skills for operationTorque**

---

## Overview

These skills enable spawning autonomous agents with proper canon documentation references. Each skill follows the canonical governance framework defined in `canon_global.md` and related canon documents.

---

## Available Skills

### 🔨 `spawn-constructor-agent`

**Use for**: Building features, parallel compilation, infrastructure setup

**Mode**: Constructor (Strike-dominant)

**Key canon refs**:
- `canon_global.md` - Core principles
- `canon_boris.md` - Parallel execution patterns
- `canon_audit.md` - Decision logging

**Example usage**:
```
/spawn-constructor-agent
```

**When to use**:
- Building new features or modules
- Running parallel builds (TypeScript + Rust + WASM)
- Scaffolding new infrastructure
- Setting up new ventures

---

### 🌊 `spawn-infrastructure-agent`

**Use for**: Real-time processing, webhook handling, production services

**Mode**: Infrastructure (Fusion-dominant)

**Key canon refs**:
- `canon_global.md` - Core principles
- `canon_fusion.md` - Signal processing
- `canon_audit.md` - Confidence gates

**Example usage**:
```
/spawn-infrastructure-agent
```

**When to use**:
- Processing webhooks (MeetGeek, external APIs)
- Handling real-time event streams
- Running scheduled cron jobs (EESystem)
- Serving production traffic

---

### 👁️ `spawn-governor-agent`

**Use for**: Auditing, monitoring, compliance, meta-learning

**Mode**: Governor (Covenant-dominant)

**Key canon refs**:
- `canon_global.md` - Core principles
- `canon_audit.md` - Epitaph review
- `canon_fusion.md` - Pattern detection

**Example usage**:
```
/spawn-governor-agent
```

**When to use**:
- Reviewing pending audits (epitaphs)
- Performing meta-learning analysis
- Checking compliance with canonical policies
- Generating governance reports

---

### 🔍 `explore-quiver-structure`

**Use for**: Understanding architecture, mapping dependencies, defining boundaries

**Mode**: N/A (exploration, not execution)

**Key canon refs**:
- `canon_global.md` - QQ-Map overview
- `canon_quivers.md` - Detailed structure
- `CANON_INDEX.md` - Repository context

**Example usage**:
```
/explore-quiver-structure
```

**When to use**:
- Understanding subsystem architecture
- Finding dependencies ("What depends on X?")
- Defining tight agent boundaries (subquiver extraction)
- Planning refactoring or breaking changes

---

## Skill Structure

Each skill JSON contains:

```json
{
  "name": "skill-name",
  "description": "Brief description",
  "version": "1.0.0",
  "instructions": "Detailed markdown instructions",
  "tags": ["tag1", "tag2"]
}
```

The `instructions` field contains comprehensive guidance including:
- Purpose and prerequisites
- Covenant templates
- Spawning patterns with examples
- Integration patterns
- Common mistakes to avoid
- Success criteria

---

## Canonical Framework

All skills reference the canonical documentation system:

```
CANON_INDEX.md (start here)
    ├── canon_global.md (MANDATORY for all agents)
    ├── canon_boris.md (parallel orchestration)
    ├── canon_fusion.md (signal processing)
    ├── canon_audit.md (epitaphs & meta-learning)
    └── canon_quivers.md (graph structure)
```

**Rule**: Every agent MUST read `canon_global.md` before executing.

---

## Usage Guidelines

### 1. Choose the Right Mode

- **Constructor**: Building, compiling, creating
- **Infrastructure**: Running, processing, serving
- **Governor**: Auditing, monitoring, compliance
- **Hybrid**: Complex workflows combining multiple modes

### 2. Define Covenant First

Before spawning, always define:
- **Reality State**: What exists now
- **Target State**: What we want to achieve
- **Strategy**: How we'll get there

### 3. Set Proper Boundaries

- **Within**: Constrained to specific directories
- **Without**: External to main repo
- **Around**: Wrapping/observing existing systems
- **Through**: Traversing multiple systems
- **Nested**: Parent-child relationship

### 4. Reference Canon Docs

Always include relevant canon_*.md files in the agent's instructions.

### 5. Validate Results

Check that:
- Covenant success criteria met
- Test coverage ≥ 99.9% (if code changes)
- All decisions logged as epitaphs
- Boundaries respected

---

## Integration with Boris

Constructor and Infrastructure modes should leverage Boris for parallel execution:

```typescript
import { BorisPipelineExecutor } from './src/registry/BorisPipelineExecutor';

const executor = new BorisPipelineExecutor('./pipelines', mode);
await executor.execute(pipelineName);
```

See `canon_boris.md` for Strike pattern and performance benchmarks.

---

## Integration with Fusion Core

Infrastructure mode should use Fusion for signal processing:

```typescript
import { SignalProcessor } from './src/fusion-core/signals/processor';

const processor = new SignalProcessor();
const signal = await processor.ingest(rawSignal);
const deduped = await processor.deduplicate(signal);
const correlations = await processor.correlate(deduped);
const enriched = await processor.enrich(deduped);
```

See `canon_fusion.md` for correlation patterns.

---

## Integration with Audit System

All modes MUST log decisions as epitaphs:

```typescript
const epitaph = {
  decision: 'what was decided',
  context: /* input data */,
  rationale: 'why this decision',
  confidence: 0.85,  // 0.0-1.0
  outcome: 'pending',
};

await createEpitaph(epitaph);
```

Governor mode uses Audit MCP tools for review:
- `getPendingAudits()`
- `submitAudit()`
- `getMetaLearningReport()`

See `canon_audit.md` for confidence gates and meta-learning.

---

## Creating New Skills

To add a new skill:

1. Create `.claude/skills/skill-name.json`
2. Follow the structure above
3. Include relevant canon refs in instructions
4. Add examples and success criteria
5. Update this README

---

## Troubleshooting

### Agent Not Following Canon

**Problem**: Agent making decisions without covenant, ignoring boundaries, etc.

**Solution**:
1. Check that `canon_global.md` is explicitly listed in canonRefs
2. Use exact wording: "READ canon_global.md FIRST"
3. Include specific principles in prompt: "Follow Reality-First development"

### Agent Exceeding Boundary

**Problem**: Agent modifying files outside declared scope

**Solution**:
1. Be specific in boundary definition
2. Use `within` target with explicit file paths
3. Set `modify: false` for read-only operations

### Low Test Coverage

**Problem**: Agent not meeting 99.9% coverage requirement

**Solution**:
1. Emphasize TDD in prompt: "Write tests FIRST"
2. Reference canon_global.md section on testing
3. Use Constructor mode (enforces TDD)

### Missing Epitaphs

**Problem**: Decisions not logged for audit

**Solution**:
1. Explicitly require: "Log all decisions as epitaphs"
2. Reference canon_audit.md
3. Include epitaph template in prompt

---

## Version History

- **v1.0.0** (2026-01-09) - Initial skill library
  - spawn-constructor-agent
  - spawn-infrastructure-agent
  - spawn-governor-agent
  - explore-quiver-structure

---

## Related Documentation

- `CANON_INDEX.md` - Overview of canonical system
- `canon_global.md` - Core governance principles
- `canon_boris.md` - Boris orchestration
- `canon_fusion.md` - Signal processing
- `canon_audit.md` - Epitaph system
- `canon_quivers.md` - QQ-Map structure

---

**Authority**: These skills implement the canonical governance framework defined in `canon_global.md`.

**Questions**: Consult relevant canon_*.md documents or ask the user for clarification.
