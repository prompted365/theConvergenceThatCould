# Canon Boris: HomeSkilletBoris Orchestration System

**Version**: 1.0.0
**Date**: 2026-01-09
**Scope**: Boris parallel orchestration patterns and pipeline execution
**Parent**: `canon_global.md`

---

## Purpose

HomeSkilletBoris is the **anchored orchestration layer** for operationTorque that enables parallel execution of pipelines with musical cadence coordination. This document defines the canonical patterns for Boris integration.

---

## Architecture Overview

### Core Components

```rust
// Located in: crates/homeskillet_boris/src/lib.rs
pub struct HomeSkilletBoris {
    covenant: CovenantEngine,      // Agreement definitions (from ubiq-harpoon)
    fusion: FusionOrchestrator,    // Fragment processing
    strike: StrikeExecutor,        // Parallel execution
    cadence: CadenceConductor,     // 4/4 rhythm coordination
    mode: BorisMode,               // Operational mode
    boundary: BorisBoundary,       // Spatial constraints
}
```

### Operational Modes

#### Constructor Mode (Strike-Dominant)
**Use for**: Building, compilation, scaffolding, setup
```typescript
// Example: Parallel build pipeline
const executor = new BorisPipelineExecutor('./pipelines', 'constructor');
await executor.execute('boris-build-pipeline');
// Parallelizes: [compile-rust, compile-ts, run-tests] → package
```

**Performance**: 3.2x-4.5x speedup vs sequential execution

**Key Modules**:
- `src/strike.rs` - Parallel task spawning
- `src/boundary.rs` - Isolation enforcement
- `src/state.rs` - Build state tracking

#### Infrastructure Mode (Fusion-Dominant)
**Use for**: Data processing, stream handling, production services
```typescript
// Example: Data pipeline with streaming
const executor = new BorisPipelineExecutor('./pipelines', 'infrastructure');
await executor.execute('boris-data-pipeline');
// Parallelizes: [fetch-data, parse-data, validate-data] → process stream
```

**Key Modules**:
- `src/fusion.rs` - Stream fusion and correlation
- `src/cadence.rs` - Rhythm-based coordination
- `src/wasm.rs` - Browser/Node.js bridge

#### Governor Mode (Covenant-Dominant)
**Use for**: Auditing, monitoring, compliance, policy enforcement
```typescript
// Example: Audit pipeline
const executor = new BorisPipelineExecutor('./pipelines', 'governor');
await executor.execute('audit-review-pipeline');
// Sequential with oversight: audit → review → approve → adjust
```

**Key Modules**:
- `src/covenant.rs` - Agreement validation
- `src/boundary.rs` - Permission checking
- `src/state.rs` - Audit trail logging

#### Hybrid Mode (Multi-Dominant)
**Use for**: Complex workflows combining build + deploy + monitor
```typescript
// Example: Full deployment pipeline
const executor = new BorisPipelineExecutor('./pipelines', 'hybrid');
executor.setModeOverrides({
  'build-stage': 'constructor',    // Parallel builds
  'test-stage': 'infrastructure',   // Stream test results
  'audit-stage': 'governor',        // Compliance check
  'deploy-stage': 'constructor',    // Parallel deployment
});
await executor.execute('full-deployment-pipeline');
```

---

## Musical Cadence System

### 4/4 Rhythm Coordination

All Boris pipelines follow musical timing:

```rust
// From: crates/homeskillet_boris/src/cadence.rs
pub struct Cadence {
    beats_per_measure: u8,  // Always 4 for Boris
    tempo: f32,             // Tasks per minute
    current_beat: u8,       // Current position in measure
}

// The 4/4 pattern:
// Beat 1: Design (covenant definition, plan)
// Beat 2: Implement (execute tasks, parallel strike)
// Beat 3: Verify (test, validate, audit)
// Beat 4: Evolve (feedback, iterate, adjust)
```

### Cadence in Practice

```typescript
// Pipeline stages map to beats:
{
  "pipeline": {
    "name": "example-pipeline",
    "cadence": {
      "tempo": 60,  // 60 tasks per minute
      "measure": 4  // 4/4 time signature
    },
    "stages": [
      { "name": "design", "beat": 1, "parallel": false },
      { "name": "implement", "beat": 2, "parallel": true },   // Strike!
      { "name": "verify", "beat": 3, "parallel": true },      // Parallel tests
      { "name": "evolve", "beat": 4, "parallel": false }
    ]
  }
}
```

**Why Musical Cadence?**
- **Predictable rhythm** - Teams know when to expect outputs
- **Coordination** - Multiple pipelines synchronize on beats
- **Flow state** - Developers work in rhythm with system
- **Auditability** - Timestamp alignment for debugging

---

## Boundary System (5D Spatial Model)

### Boundary Definition

```typescript
// From: src/registry/BorisPipelineExecutor.ts
interface BorisBoundary {
  target: 'within' | 'without' | 'around' | 'through' | 'nested';
  scope: {
    repositories: string[];   // Git repos this can access
    tools: string[];          // MCP tools available
    pipelines: string[];      // Pipelines allowed to execute
    ventures: string[];       // Integraite, Sunlink, etc.
  };
  isolation: {
    filesystem: boolean;      // Can access filesystem
    network: boolean;         // Can make network calls
    spawn: boolean;           // Can create subagents
    modify: boolean;          // Can modify code/data
  };
}
```

### Boundary Enforcement

```rust
// From: crates/homeskillet_boris/src/boundary.rs
impl HomeSkilletBoris {
    pub fn check_boundary(&self, operation: &Operation) -> Result<(), BoundaryViolation> {
        // Verify operation respects declared boundaries
        match self.boundary.target {
            Within(scope) => {
                if !scope.contains(&operation.path) {
                    return Err(BoundaryViolation::OutOfScope);
                }
            }
            // ... other boundary checks
        }
        Ok(())
    }
}
```

**Enforcement**:
- **Pre-execution** - All operations validated before running
- **Runtime** - Continuous monitoring with hooks
- **Post-execution** - Audit trail logged with epitaphs

---

## Covenant-First Execution

### Covenant Structure

```typescript
// Every Boris pipeline begins with a covenant
interface BorisConvenant {
  id: string;
  title: string;

  // Current state (REALITY-FIRST)
  realityState: {
    tools: Map<string, ToolManifest>;        // What tools exist
    pipelines: Map<string, Pipeline>;        // What pipelines exist
    ventures: Map<string, VentureState>;     // What ventures exist
    capabilities: string[];                  // What we can do
    blockers: string[];                      // What's preventing progress
  };

  // Target state (GOAL)
  targetState: {
    requiredCapabilities: string[];          // What we need to achieve
    desiredTools: string[];                  // Tools to build/use
    ventureMilestones: Milestone[];          // Venture-specific goals
    successCriteria: Criteria[];             // How we know we're done
    timeline: Timeline;                      // When we expect completion
  };

  // Execution strategy (HOW)
  strategy: {
    mode: BorisMode;                         // Constructor/Infrastructure/Governor/Hybrid
    strikeTargets?: StrikeTarget[];          // For parallel execution
    fusionStreams?: Stream[];                // For data processing
    covenantGates?: Gate[];                  // For governance checks
    cadence: Cadence;                        // Musical timing
  };
}
```

### Example Covenant

```typescript
const buildCovenant: BorisConvenant = {
  id: 'build-20260109-001',
  title: 'Parallel build of all TypeScript and Rust modules',

  realityState: {
    tools: new Map([
      ['tsc', { installed: true, version: '5.3.3' }],
      ['cargo', { installed: true, version: '1.75.0' }],
    ]),
    pipelines: new Map([
      ['boris-build-pipeline', { status: 'defined', tested: true }],
    ]),
    capabilities: ['compile-ts', 'compile-rust', 'run-tests'],
    blockers: ['sequential execution is slow (45 minutes)'],
  },

  targetState: {
    requiredCapabilities: ['parallel-compile', 'parallel-test'],
    successCriteria: [
      { metric: 'build-time', target: '<15 minutes', current: '45 minutes' },
      { metric: 'test-coverage', target: '>99.9%', current: '99.2%' },
    ],
    timeline: { start: new Date(), deadline: new Date(+new Date() + 3600000) }, // 1 hour
  },

  strategy: {
    mode: 'constructor',
    strikeTargets: [
      { id: 'compile-ts', dependencies: [] },
      { id: 'compile-rust', dependencies: [] },
      { id: 'run-unit-tests', dependencies: ['compile-ts', 'compile-rust'] },
      { id: 'run-integration-tests', dependencies: ['compile-ts', 'compile-rust'] },
    ],
    cadence: { beats_per_measure: 4, tempo: 60 },
  },
};
```

---

## Strike Pattern (Parallel Execution)

### Strike Targets

```rust
// From: crates/homeskillet_boris/src/strike.rs
pub struct StrikeTarget {
    pub id: String,
    pub dependencies: Vec<String>,    // Must complete before this
    pub executor: Box<dyn Executor>,  // How to execute
    pub timeout: Duration,            // Max execution time
    pub retry: RetryPolicy,           // Retry on failure
}

impl HomeSkilletBoris {
    pub async fn execute_strike(&mut self, targets: Vec<StrikeTarget>) -> Result<Vec<Output>> {
        // 1. Build dependency graph
        let graph = self.build_dependency_graph(targets);

        // 2. Find independent targets (no dependencies)
        let ready = graph.find_ready_targets();

        // 3. Execute ready targets in parallel
        let results = self.parallel_execute(ready).await?;

        // 4. Recurse with updated graph
        if graph.has_remaining() {
            let next_ready = graph.mark_complete(&results);
            return self.execute_strike(next_ready).await;
        }

        Ok(results)
    }
}
```

### Example: Parallel Build

```typescript
// From: test/test-boris-pipeline.ts
const buildStrike: StrikeTarget[] = [
  {
    id: 'compile-fusion-core',
    dependencies: [],
    executor: new TypeScriptCompiler('src/fusion-core'),
  },
  {
    id: 'compile-tools',
    dependencies: [],
    executor: new TypeScriptCompiler('src/tools'),
  },
  {
    id: 'compile-boris-crate',
    dependencies: [],
    executor: new RustCompiler('crates/homeskillet_boris'),
  },
  {
    id: 'run-unit-tests',
    dependencies: ['compile-fusion-core', 'compile-tools'],
    executor: new JestRunner('**/*.test.ts'),
  },
  {
    id: 'build-wasm',
    dependencies: ['compile-boris-crate'],
    executor: new WasmBuilder('crates/homeskillet_boris'),
  },
];

// Boris executes:
// Round 1 (parallel): compile-fusion-core, compile-tools, compile-boris-crate
// Round 2 (parallel): run-unit-tests, build-wasm
```

**Performance**: Linear scaling up to 16 parallel workers, 3.2x-4.5x speedup

---

## Integration with operationTorque

### BorisPipelineExecutor

```typescript
// From: src/registry/BorisPipelineExecutor.ts
export class BorisPipelineExecutor extends PipelineExecutor {
  private borisCore: HomeSkilletBoris;  // WASM module
  private mode: BorisMode;

  constructor(pipelineDir: string, mode: BorisMode) {
    super(pipelineDir);
    this.mode = mode;
    this.borisCore = await initBorIS();  // Load WASM
  }

  async execute(pipelineName: string): Promise<ExecutionResult> {
    // 1. Load pipeline manifest
    const pipeline = await this.loadPipeline(pipelineName);

    // 2. Create covenant
    const covenant = this.createCovenant(pipeline);

    // 3. Group stages by dependencies (find parallel opportunities)
    const stageGroups = this.groupStagesByDependencies(pipeline.stages);

    // 4. Execute groups in Boris
    for (const group of stageGroups) {
      if (group.length > 1) {
        // Parallel execution via Boris Strike
        await this.borisCore.executeStrike(group.map(s => s.toStrikeTarget()));
      } else {
        // Sequential execution
        await this.executeStage(group[0]);
      }
    }

    // 5. Validate against covenant
    return this.validateCovenant(covenant);
  }
}
```

### Tool Manifests

Boris-aware tools declare parallel capabilities:

```json
// From: tools/boris-builder/manifest.json
{
  "name": "boris-builder",
  "version": "1.0.0",
  "description": "Parallel compilation and builds",
  "borisCapable": true,
  "preferredMode": "constructor",
  "parallelTasks": [
    "compile-typescript",
    "compile-rust",
    "build-wasm",
    "run-tests"
  ],
  "dependencies": {
    "compile-rust": [],
    "compile-typescript": [],
    "build-wasm": ["compile-rust"],
    "run-tests": ["compile-typescript", "compile-rust"]
  }
}
```

---

## Performance Benchmarks

### From: benchmark/boris-benchmark.ts

```typescript
// Real results from Boris implementation
const benchmarkResults = {
  'sequential-build': {
    duration: '45 minutes',
    stages: 8,
    parallelization: 1,
  },
  'boris-build-constructor': {
    duration: '14 minutes',
    stages: 8,
    parallelization: 4.5,
    speedup: '3.2x',
  },
  'boris-data-infrastructure': {
    duration: '8 minutes',
    stages: 6,
    parallelization: 4.2,
    speedup: '4.5x',
  },
  'memory-overhead': {
    sequential: '450 MB',
    boris: '620 MB',
    increase: '+38%',
    note: 'Acceptable for speedup gained',
  },
};
```

**Scalability**: Linear up to 16 workers, diminishing returns after 24 workers

---

## Deployment

### Per-Venture Configurations

```json
// From: deploy/ventures/integraite.config.json
{
  "venture": "integraite",
  "borisMode": "hybrid",
  "deployment": {
    "platform": "kubernetes",
    "replicas": 3,
    "borisWorkers": 8
  },
  "pipelines": [
    "integraite-build-pipeline",
    "integraite-test-pipeline",
    "integraite-deploy-pipeline"
  ]
}
```

### Deployment Orchestrator

```typescript
// From: deploy/deploy-boris.ts
class BorisDeploymentOrchestrator {
  async deployVenture(ventureName: string) {
    const config = await this.loadVentureConfig(ventureName);
    const executor = new BorisPipelineExecutor(
      `./pipelines/${ventureName}`,
      config.borisMode
    );

    // Execute deployment pipeline with Boris orchestration
    await executor.execute(`${ventureName}-deploy-pipeline`);
  }
}
```

---

## Agent Guidelines

### When to Use Boris
1. **Parallel builds** - Multiple independent compilation targets
2. **Data pipelines** - Stream processing with multiple transforms
3. **Test execution** - Parallel test suites
4. **Multi-venture ops** - Coordinated actions across ventures

### When NOT to Use Boris
1. **Simple sequential tasks** - Single command, no parallelization
2. **Interactive operations** - Requiring user input
3. **Stateful sequences** - Each step depends on exact state from previous

### Best Practices
1. **Define covenant first** - Understand reality, target, strategy
2. **Identify strike targets** - What can run in parallel?
3. **Respect boundaries** - Declare and enforce isolation
4. **Monitor performance** - Use Boris benchmarks to validate speedup
5. **Audit with epitaphs** - Log all Boris executions for meta-learning

---

## Related Canon Documents

- `canon_global.md` - Parent document with governance principles
- `canon_fusion.md` - Fusion Core integration with Boris streams
- `canon_audit.md` - Epitaph logging for Boris executions
- `docs/BORIS_IMPLEMENTATION_COMPLETE.md` - Implementation status
- `docs/HOMESKILLET_BORIS_V1_ARCHITECTURE.md` - Detailed architecture

---

**Authority**: This document defines Boris orchestration patterns for operationTorque.

**Updates**: Version 1.0.0 (2026-01-09) - Initial Boris canonical documentation
