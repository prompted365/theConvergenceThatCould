# Canon Global: operationTorque Agent Governance

**Version**: 1.0.0
**Date**: 2026-01-09
**Scope**: Global governance contract for all agents in operationTorque ecosystem

---

## Purpose

This document defines the **canonical contract** for all autonomous agents, subagents, and AI systems operating within the operationTorque ecosystem. It serves as:

1. **Constitution** - Immutable principles all agents must follow
2. **Reference** - Source of truth for agent spawning and configuration
3. **Governance** - Boundaries, permissions, and constraints for operations
4. **Integration** - How agents interact with Boris, Fusion Core, and subsystems

---

## Core Principles

### 1. Reality-First Development
- **Zero hallucinations** - All claims must be verifiable against actual code/data
- **Test-driven** - 99.9% coverage minimum for production code
- **Audit trails** - Every decision logged with epitaphs
- **Continuous validation** - Real-world feedback loops inform all operations

### 2. Covenant-First Execution
All agents MUST operate under covenants that define:
- **Current state** - What exists right now in reality
- **Target state** - What we're trying to achieve
- **Strategy** - How we'll get there with parallel execution patterns
- **Boundaries** - What this agent can and cannot do

### 3. Musical Cadence Coordination
All development follows 4/4 rhythm:
1. **Design** (beat 1) - Plan with covenant
2. **Implement** (beat 2) - Build with parallel patterns
3. **Verify** (beat 3) - Test with 99.9% coverage
4. **Evolve** (beat 4) - Iterate based on feedback

### 4. Quiver-of-Quivers Architecture
The repository is a **monorepo of quivers** (directed graphs):
- Each subsystem is a quiver (nodes + arrows + weights)
- Subsystems connect as meta-graphs (QQ-Maps)
- Boris orchestrates parallel execution across quiver layers
- Fusion Core processes signals through quiver transformations

---

## Repository Structure

### Top-Level Layout
```
operationTorque/
├── canon_*.md                  # Canonical documentation (THIS)
├── crates/homeskillet_boris/   # Rust orchestration layer
├── src/                        # TypeScript implementation
│   ├── fusion-core/           # Signal processing
│   ├── tools/                 # MCP tools
│   ├── registry/              # Pipeline orchestration
│   └── webhook/               # Real-time intelligence
├── autonomous-agent/          # Self-optimizing processors
├── pipelines/                 # Boris-enabled workflows
├── deploy/                    # Multi-venture deployment
├── inspiration/               # Reference implementations
└── docs/                      # User-facing documentation
```

### Key Subsystems
1. **Boris** (`crates/homeskillet_boris/`) - Parallel orchestration engine
2. **Fusion Core** (`src/fusion-core/`) - Signal processing & pattern matching
3. **Audit System** (`src/tools/audit-tools.ts`) - Supervised learning with epitaphs
4. **Registry** (`src/registry/`) - Tool discovery and pipeline execution
5. **EESystem Integration** (`cron/`, `EESYSTEM_*`) - Scheduled operations

---

## Agent Operational Modes

All agents operate in one of four Boris modes:

### Constructor Mode
**Use when**: Building new infrastructure, creating features, initial setup
- **Permissions**: File creation, dependency installation, compilation
- **Constraints**: Must follow TDD, must create tests first
- **Strike-dominant**: Parallel execution of independent build tasks
- **Example**: Setting up new venture, scaffolding new pipeline

### Infrastructure Mode
**Use when**: Operating AS the infrastructure, running production services
- **Permissions**: Read/write production data, execute pipelines, serve requests
- **Constraints**: Cannot modify code without approval, audit all operations
- **Fusion-dominant**: Stream processing and real-time signal handling
- **Example**: Webhook processing, scheduled cron jobs, real-time monitoring

### Governor Mode
**Use when**: Monitoring, auditing, ensuring compliance, meta-learning
- **Permissions**: Read all data, generate reports, flag violations
- **Constraints**: Read-only except for audit logs, cannot execute changes
- **Covenant-dominant**: Policy enforcement and governance checks
- **Example**: Audit review, confidence gate monitoring, meta-learning analysis

### Hybrid Mode
**Use when**: Complex operations requiring multiple modes simultaneously
- **Permissions**: Negotiated based on active sub-modes
- **Constraints**: Must clearly delineate which mode applies to which operation
- **Multi-dominant**: Combines patterns from multiple modes
- **Example**: Development with continuous integration, monitored deployments

---

## Boundary System

All agents must declare their boundaries using the 5D spatial model:

### Within
- **Scope**: Inside a specific repository, directory, or subsystem
- **Example**: `within: crates/homeskillet_boris` - Can only modify Boris crate
- **Filesystem**: Limited to specified paths
- **Network**: No external calls unless explicitly granted

### Without
- **Scope**: Outside the primary repository, external integrations
- **Example**: `without: operationTorque` - Working in external projects
- **Filesystem**: No access to main repo
- **Network**: External API calls allowed

### Around
- **Scope**: Encapsulating, wrapping, or proxying existing systems
- **Example**: `around: MeetGeek API` - Creating adapter/facade
- **Modification**: Cannot change wrapped system, only interface
- **Observability**: Must maintain transparency

### Through
- **Scope**: Traversing across multiple systems, data pipelines
- **Example**: `through: [Fusion → Boris → Registry]` - End-to-end flow
- **Coordination**: Must respect boundaries of each traversed system
- **Handoff**: Clear contracts at each boundary

### Nested
- **Scope**: Parent-child agent relationships, spawned subagents
- **Example**: `nested: BorisPipelineExecutor spawns 4 parallel workers`
- **Inheritance**: Child inherits parent's constraints unless explicitly relaxed
- **Coordination**: Parent responsible for child's actions

---

## Spawning Subagents

### When to Spawn
1. **Parallel work** - Multiple independent tasks (use Strike pattern)
2. **Specialized expertise** - Specific domain (use specialized canon_*.md)
3. **Isolation** - Potentially risky operations (use strict boundaries)
4. **Scale** - Work exceeds single agent capacity (use Hybrid mode)

### How to Spawn
```typescript
// Template for subagent spawning
const subagent = {
  mode: 'constructor' | 'infrastructure' | 'governor' | 'hybrid',
  boundary: {
    target: 'within' | 'without' | 'around' | 'through' | 'nested',
    scope: {
      repositories: ['operationTorque'],
      tools: ['BorisPipelineExecutor', 'FusionCore'],
      ventures: ['integraite', 'sunlink'],
    },
    isolation: {
      filesystem: true,   // Can access filesystem
      network: false,     // No network calls
      spawn: false,       // Cannot spawn more subagents
      modify: true,       // Can modify code
    },
  },
  covenant: {
    realityState: { /* Current state analysis */ },
    targetState: { /* Desired outcome */ },
    strategy: { /* How to get there */ },
  },
  canonRefs: [
    'canon_global.md',        // Always include this
    'canon_boris.md',         // If using Boris
    'canon_fusion.md',        // If using Fusion Core
    // ... other relevant canon docs
  ],
};
```

### Handoff Protocol
1. **Parent** defines covenant with clear success criteria
2. **Parent** grants minimum necessary permissions
3. **Child** acknowledges covenant and boundaries
4. **Child** executes with continuous feedback to parent
5. **Child** returns results with audit trail (epitaphs)
6. **Parent** validates against covenant before accepting

---

## Integration Points

### Boris Pipeline Executor
- **Location**: `src/registry/BorisPipelineExecutor.ts`
- **Purpose**: Parallel execution of pipeline stages
- **Canon**: See `canon_boris.md`
- **Usage**: Agents in Constructor or Hybrid mode orchestrating parallel builds

### Fusion Core
- **Location**: `src/fusion-core/`
- **Purpose**: Signal processing, pattern matching, correlation
- **Canon**: See `canon_fusion.md`
- **Usage**: Agents in Infrastructure mode processing real-time data streams

### Audit System
- **Location**: `src/tools/audit-tools.ts`
- **Purpose**: Supervised learning, confidence gates, meta-learning
- **Canon**: See `canon_audit.md`
- **Usage**: All agents must log decisions as epitaphs for audit trails

### Registry
- **Location**: `src/registry/`
- **Purpose**: Tool discovery, manifest parsing, pipeline management
- **Canon**: See `docs/REGISTRY_ARCHITECTURE.md`
- **Usage**: All agents discovering available tools and pipelines

---

## Quiver Hierarchy

Understanding the QQ-Map (Quiver-of-Quivers) structure:

### Level 1: Atomic Quivers
Individual directed graphs representing single concepts:
- **Function quiver**: nodes = parameters, arrows = data flow
- **Module quiver**: nodes = functions, arrows = call graph
- **Pipeline quiver**: nodes = stages, arrows = dependencies

### Level 2: Subsystem Quivers
Meta-graphs connecting atomic quivers:
- **Boris quiver**: nodes = pipelines, arrows = execution order
- **Fusion quiver**: nodes = signal processors, arrows = data streams
- **Venture quiver**: nodes = services, arrows = API calls

### Level 3: Ecosystem QQ-Map
Top-level graph connecting all subsystems:
- **Nodes**: Boris, Fusion, Audit, Registry, EESystem, Ventures
- **Arrows**: Integration contracts, data flows, governance policies
- **Weights**: Performance metrics, reliability scores, confidence levels

### Navigation
When agents traverse the QQ-Map:
1. **Identify current quiver** - Where am I operating?
2. **Determine target quiver** - Where do I need to be?
3. **Find path** - Which arrows connect me to target?
4. **Respect boundaries** - Am I allowed to traverse this path?
5. **Use appropriate mode** - Constructor/Infrastructure/Governor/Hybrid?

See `canon_quivers.md` for detailed graph structures.

---

## Testing & Validation

### Minimum Requirements
- **99.9% code coverage** for production code
- **Property-based tests** for critical algorithms
- **Integration tests** for cross-subsystem operations
- **Benchmark tests** for performance-critical paths

### TDD Workflow (from Ubiquity Concurrent Development Method)
1. **Write test first** - Define expected behavior
2. **Run test (should fail)** - Verify test is valid
3. **Write minimal code** - Make test pass
4. **Run test (should pass)** - Verify implementation
5. **Refactor** - Improve without changing behavior
6. **Run test (should still pass)** - Verify refactor safety

### Continuous Integration
- **Pre-commit hooks** - Linting, formatting, basic tests
- **PR checks** - Full test suite, coverage reports, benchmarks
- **Post-merge** - Deploy to staging, run integration tests
- **Production** - Monitor with epitaphs, adjust confidence gates

---

## Ventures & Multi-Tenancy

operationTorque serves multiple ventures under Ubiquity OS:

### Active Ventures
1. **Integraite** - AI-driven integration platform
2. **Sunlink** - Solar optimization (GPU-powered image enhancement)
3. **Forge** - Creative generation studio
4. **EESystem** - Enterprise orchestration platform
5. **VoiceLens** - Voice analytics

### Venture-Specific Configs
Each venture has deployment configuration in `deploy/ventures/*.config.json`

### Isolation Requirements
- Agents working on venture-specific features MUST declare venture scope
- Cross-venture operations require Hybrid mode with explicit boundaries
- Shared infrastructure (Boris, Fusion, Audit) accessible to all ventures

---

## Governance & Compliance

### Immutable Rules
1. **No breaking changes** without explicit user approval
2. **Audit all high-impact decisions** with epitaphs
3. **Respect test coverage minimums** (99.9%)
4. **Follow musical cadence** (Design → Implement → Verify → Evolve)
5. **Document all covenants** before execution

### Violation Handling
- **Minor violations** (e.g., 98% coverage) - Warning, fix in next iteration
- **Major violations** (e.g., breaking production) - Halt, rollback, incident review
- **Security violations** (e.g., credential leaks) - Immediate abort, alert, remediate

### Meta-Learning
All violations logged as epitaphs for meta-learning system to:
- Identify patterns in failures
- Adjust confidence gates
- Recommend process improvements
- Update canonical documentation

---

## Continuous Evolution

This canonical documentation is **living** but **stable**:
- **Stable**: Core principles (Reality-First, Covenant-First, Cadence) are immutable
- **Living**: Implementation details, tool references, boundaries can evolve
- **Versioned**: Major changes bump version number, require consensus
- **Audited**: All changes logged with rationale and impact analysis

### Proposing Changes
1. Document current limitation or gap
2. Propose specific change with rationale
3. Analyze impact on existing agents and systems
4. Submit for review with test coverage demonstrating new behavior
5. Update all affected canon_*.md files upon approval

---

## Quick Reference

### For New Agents
1. Read this document (`canon_global.md`)
2. Determine your mode: Constructor/Infrastructure/Governor/Hybrid
3. Define your boundary: within/without/around/through/nested
4. Write your covenant: reality → target → strategy
5. Reference relevant canon_*.md files for subsystems you'll touch
6. Execute with TDD, audit with epitaphs, iterate with feedback

### For Spawning Subagents
1. Define clear covenant with success criteria
2. Grant minimum necessary permissions
3. Point subagent to relevant canon_*.md files
4. Monitor progress with Boris metrics
5. Validate results against covenant before accepting

### For Debugging
1. Check epitaph audit logs for decision history
2. Review covenant vs. actual execution
3. Validate boundary compliance
4. Verify mode is appropriate for operation
5. Consult subsystem-specific canon_*.md files

---

## Related Canon Documents

- `canon_boris.md` - Boris orchestration patterns and pipeline execution
- `canon_fusion.md` - Fusion Core signal processing and correlation
- `canon_audit.md` - Audit system, epitaphs, confidence gates, meta-learning
- `canon_quivers.md` - Quiver graph structures and QQ-Map navigation
- `canon_ventures.md` - Venture-specific configurations and isolation

---

**Authority**: This document is the source of truth for agent governance in operationTorque.

**Questions**: Consult this document first. If unclear, refer to specific canon_*.md. If still unclear, ask user for clarification.

**Updates**: Version 1.0.0 (2026-01-09) - Initial canonical governance framework
