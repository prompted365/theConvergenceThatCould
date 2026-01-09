# Canon Quivers: QQ-Map Structure & Navigation

**Version**: 1.0.0
**Date**: 2026-01-09
**Scope**: Quiver graph structures, QQ-Maps, and navigation patterns
**Parent**: `canon_global.md`

---

## Purpose

operationTorque is a **monorepo of quivers of quivers** (QQ-Map). Understanding this structure is essential for navigating the codebase and spawning agents at the correct quiver layer.

---

## What is a Quiver?

A **quiver** is a directed graph with:
- **Nodes**: Entities (functions, modules, actors, services)
- **Arrows**: Directed relationships (calls, dependencies, data flow)
- **Weights**: Numeric values on arrows (confidence, performance, priority)
- **Biases**: Numeric values on nodes (thresholds, defaults)
- **Activation**: Functions transforming node inputs to outputs

### From Neural Networks to Quivers

```typescript
// Neural net layer → Quiver representation
interface QuiverNode {
  id: string;
  bias: number;              // Neuron bias
  activation: 'relu' | 'sigmoid' | 'tanh' | 'identity';
  inputs: Arrow[];           // Incoming arrows
  outputs: Arrow[];          // Outgoing arrows
}

interface Arrow {
  from: string;              // Source node ID
  to: string;                // Target node ID
  weight: number;            // Connection strength
}

class Quiver {
  nodes: Map<string, QuiverNode>;
  arrows: Arrow[];

  // Forward pass through quiver
  async forward(inputs: Map<string, number>): Promise<Map<string, number>> {
    const outputs = new Map<string, number>();

    // Topological sort for execution order
    const sorted = this.topologicalSort();

    for (const nodeId of sorted) {
      const node = this.nodes.get(nodeId)!;

      // Sum weighted inputs
      let sum = node.bias;
      for (const arrow of node.inputs) {
        sum += outputs.get(arrow.from)! * arrow.weight;
      }

      // Apply activation
      outputs.set(nodeId, this.activate(sum, node.activation));
    }

    return outputs;
  }
}
```

---

## Quiver Hierarchy (QQ-Map)

### Level 0: Atomic Quivers (Functions/Modules)

**Example**: Single function quiver

```typescript
// Function: calculateConfidence(signal: Signal): number
const functionQuiver: Quiver = {
  nodes: new Map([
    ['input_signal', { bias: 0, activation: 'identity' }],
    ['check_source', { bias: 0.5, activation: 'sigmoid' }],
    ['check_anchors', { bias: 0.3, activation: 'sigmoid' }],
    ['check_recency', { bias: 0.2, activation: 'relu' }],
    ['output_confidence', { bias: 0, activation: 'identity' }],
  ]),
  arrows: [
    { from: 'input_signal', to: 'check_source', weight: 0.4 },
    { from: 'input_signal', to: 'check_anchors', weight: 0.3 },
    { from: 'input_signal', to: 'check_recency', weight: 0.3 },
    { from: 'check_source', to: 'output_confidence', weight: 0.5 },
    { from: 'check_anchors', to: 'output_confidence', weight: 0.3 },
    { from: 'check_recency', to: 'output_confidence', weight: 0.2 },
  ],
};
```

### Level 1: Module Quivers (Subsystems)

**Example**: Fusion Core as quiver

```typescript
// Fusion Core: Signal processing pipeline
const fusionCoreQuiver: Quiver = {
  nodes: new Map([
    ['ingestion', { /* ... */ }],
    ['deduplication', { /* ... */ }],
    ['correlation', { /* ... */ }],
    ['enrichment', { /* ... */ }],
    ['output', { /* ... */ }],
  ]),
  arrows: [
    { from: 'ingestion', to: 'deduplication', weight: 1.0 },
    { from: 'deduplication', to: 'correlation', weight: 1.0 },
    { from: 'correlation', to: 'enrichment', weight: 0.8 },
    { from: 'enrichment', to: 'output', weight: 1.0 },
    // Feedback loop
    { from: 'correlation', to: 'ingestion', weight: 0.2 },
  ],
};
```

### Level 2: System Quivers (Cross-Subsystem)

**Example**: Boris + Fusion + Audit integration

```typescript
// operationTorque core systems
const systemQuiver: Quiver = {
  nodes: new Map([
    ['boris_orchestrator', { /* ... */ }],
    ['fusion_core', { /* ... */ }],
    ['audit_system', { /* ... */ }],
    ['registry', { /* ... */ }],
    ['webhook_handler', { /* ... */ }],
  ]),
  arrows: [
    // Boris executes pipelines
    { from: 'boris_orchestrator', to: 'registry', weight: 1.0 },

    // Pipelines generate signals
    { from: 'boris_orchestrator', to: 'fusion_core', weight: 0.8 },

    // Signals create epitaphs
    { from: 'fusion_core', to: 'audit_system', weight: 0.9 },

    // Audits inform Boris decisions
    { from: 'audit_system', to: 'boris_orchestrator', weight: 0.5 },

    // Webhooks trigger processing
    { from: 'webhook_handler', to: 'fusion_core', weight: 1.0 },
  ],
};
```

### Level 3: Ecosystem QQ-Map (Ventures)

**Example**: Multi-venture ecosystem

```typescript
// Top-level QQ-Map
const ecosystemQQMap: Quiver = {
  nodes: new Map([
    ['integraite', { /* ... */ }],
    ['sunlink', { /* ... */ }],
    ['forge', { /* ... */ }],
    ['eesystem', { /* ... */ }],
    ['voicelens', { /* ... */ }],
    ['shared_boris', { /* ... */ }],
    ['shared_fusion', { /* ... */ }],
    ['shared_audit', { /* ... */ }],
  ]),
  arrows: [
    // Ventures use shared infrastructure
    { from: 'integraite', to: 'shared_boris', weight: 0.9 },
    { from: 'sunlink', to: 'shared_boris', weight: 0.7 },

    // Cross-venture data flows
    { from: 'integraite', to: 'eesystem', weight: 0.4 },
    { from: 'voicelens', to: 'forge', weight: 0.3 },

    // Shared infrastructure creates audit logs
    { from: 'shared_boris', to: 'shared_audit', weight: 1.0 },
    { from: 'shared_fusion', to: 'shared_audit', weight: 0.9 },
  ],
};
```

---

## HyperQuiver Extension

### Multilinear Hyperedges

A **HyperQuiver** extends quivers with **k-ary edges** (hyperedges):

```rust
// From: inspiration/ubiquity-rs-workspace/ubiquity-rs/crates/ubiquity-hyperquiver/src/lib.rs
pub struct HyperEdge {
    pub dims: Vec<usize>,      // Dimensions of input tensors
    pub out_dim: usize,        // Output dimension
    pub weights: Vec<Array2<f32>>,  // Weight matrices for each input
}

impl HyperEdge {
    pub fn apply(&self, inputs: &[Array1<f32>]) -> Array1<f32> {
        // Multilinear combination
        let mut result = Array1::zeros(self.out_dim);
        for (i, (input, weight_matrix)) in inputs.iter().zip(&self.weights).enumerate() {
            result = result + weight_matrix.dot(input);
        }
        result
    }
}
```

**Use case**: Modeling complex interactions where multiple inputs jointly determine output

**Example**: Actor collaboration quiver
- **Nodes**: Actors (people, agents, systems)
- **HyperEdges**: Collaborations (3+ actors working together)
- **Weights**: Contribution of each actor to collaboration outcome

---

## Navigation Patterns

### Depth-First Traversal

```typescript
class QuiverNavigator {
  async depthFirstTraverse(
    startNode: string,
    visitor: (node: QuiverNode) => Promise<void>
  ): Promise<void> {
    const visited = new Set<string>();
    const stack = [startNode];

    while (stack.length > 0) {
      const nodeId = stack.pop()!;
      if (visited.has(nodeId)) continue;

      visited.add(nodeId);
      const node = this.quiver.nodes.get(nodeId)!;
      await visitor(node);

      // Push children onto stack
      for (const arrow of node.outputs) {
        stack.push(arrow.to);
      }
    }
  }
}
```

**Use case**: Following dependency chains (e.g., "What does this module depend on?")

### Breadth-First Traversal

```typescript
class QuiverNavigator {
  async breadthFirstTraverse(
    startNode: string,
    visitor: (node: QuiverNode, depth: number) => Promise<void>
  ): Promise<void> {
    const visited = new Set<string>();
    const queue: Array<[string, number]> = [[startNode, 0]];

    while (queue.length > 0) {
      const [nodeId, depth] = queue.shift()!;
      if (visited.has(nodeId)) continue;

      visited.add(nodeId);
      const node = this.quiver.nodes.get(nodeId)!;
      await visitor(node, depth);

      // Enqueue children
      for (const arrow of node.outputs) {
        queue.push([arrow.to, depth + 1]);
      }
    }
  }
}
```

**Use case**: Finding shortest path between two nodes (e.g., "How does X connect to Y?")

### Subquiver Extraction

```typescript
class QuiverNavigator {
  extractSubquiver(nodeIds: string[]): Quiver {
    const subquiver = new Quiver();

    // Add nodes
    for (const id of nodeIds) {
      const node = this.quiver.nodes.get(id);
      if (node) {
        subquiver.nodes.set(id, node);
      }
    }

    // Add arrows connecting nodes within subquiver
    for (const arrow of this.quiver.arrows) {
      if (nodeIds.includes(arrow.from) && nodeIds.includes(arrow.to)) {
        subquiver.arrows.push(arrow);
      }
    }

    return subquiver;
  }
}
```

**Use case**: Isolating a subsystem for focused analysis or agent boundary definition

---

## Practical Examples

### Example 1: Boris Pipeline as Quiver

```typescript
// Pipeline: boris-build-pipeline
const pipelineQuiver: Quiver = {
  nodes: new Map([
    ['compile-ts', { bias: 0, activation: 'identity' }],
    ['compile-rust', { bias: 0, activation: 'identity' }],
    ['build-wasm', { bias: 0.1, activation: 'relu' }],      // Slight bias (prefer success)
    ['run-unit-tests', { bias: 0.2, activation: 'relu' }],
    ['run-integration-tests', { bias: 0.3, activation: 'relu' }],
    ['package', { bias: 0, activation: 'identity' }],
  ]),
  arrows: [
    // Independent compilations (parallel)
    { from: 'start', to: 'compile-ts', weight: 1.0 },
    { from: 'start', to: 'compile-rust', weight: 1.0 },

    // WASM depends on Rust
    { from: 'compile-rust', to: 'build-wasm', weight: 1.0 },

    // Tests depend on compilations
    { from: 'compile-ts', to: 'run-unit-tests', weight: 0.5 },
    { from: 'compile-rust', to: 'run-unit-tests', weight: 0.5 },

    { from: 'run-unit-tests', to: 'run-integration-tests', weight: 1.0 },

    // Package depends on everything
    { from: 'build-wasm', to: 'package', weight: 0.3 },
    { from: 'run-integration-tests', to: 'package', weight: 0.7 },
  ],
};

// Boris Strike pattern: Execute nodes with no dependencies in parallel
const strikeGroups = pipelineQuiver.findParallelGroups();
// Result: [[compile-ts, compile-rust], [build-wasm, run-unit-tests], [run-integration-tests], [package]]
```

### Example 2: Fusion Core Signal Flow

```typescript
// Fusion Core as HyperQuiver (multiple signals fused together)
const fusionHyperQuiver: HyperQuiver = {
  nodes: new Map([
    ['signal_a', { /* MeetGeek transcript */ }],
    ['signal_b', { /* Webhook event */ }],
    ['signal_c', { /* Audit log */ }],
    ['correlation_engine', { /* Fuses a + b + c */ }],
    ['insight', { /* Output */ }],
  ]),
  hyperedges: [
    {
      from: ['signal_a', 'signal_b', 'signal_c'],
      to: 'correlation_engine',
      dims: [128, 128, 128],  // Each signal embedded to 128-dim vector
      out_dim: 256,           // Fused representation
      weights: [/* learned weight matrices */],
    },
    {
      from: ['correlation_engine'],
      to: 'insight',
      dims: [256],
      out_dim: 64,            // Compressed insight
      weights: [/* projection matrix */],
    },
  ],
};
```

### Example 3: Agent Boundary as Subquiver

```typescript
// Agent constrained to Boris subsystem
const borisBoundary = quiverNavigator.extractSubquiver([
  'crates/homeskillet_boris',
  'src/registry/BorisPipelineExecutor.ts',
  'pipelines/boris-*',
  'tools/boris-*',
]);

// Agent can only operate within this subquiver
const agent = new BoundedAgent({
  mode: 'constructor',
  boundary: {
    target: 'within',
    scope: { quiver: borisBoundary },
  },
});
```

---

## Quiver-Based Agent Spawning

### Spawning at Different Quiver Levels

```typescript
interface QuiverSpawnConfig {
  level: 'atomic' | 'module' | 'system' | 'ecosystem';
  quiverId: string;
  mode: BorisMode;
  permissions: {
    read: boolean;
    write: boolean;
    execute: boolean;
    spawn: boolean;
  };
}

class QuiverAwareAgentSpawner {
  async spawnAgent(config: QuiverSpawnConfig): Promise<Agent> {
    // 1. Extract target quiver
    const targetQuiver = await this.quiverRegistry.get(config.level, config.quiverId);

    // 2. Define boundary as quiver traversal rules
    const boundary: BorisBoundary = {
      target: 'within',
      scope: {
        nodes: Array.from(targetQuiver.nodes.keys()),
        maxDepth: this.getLevelDepth(config.level),
      },
      isolation: {
        filesystem: config.permissions.write,
        network: false,  // Generally disabled unless explicitly granted
        spawn: config.permissions.spawn,
        modify: config.permissions.write,
      },
    };

    // 3. Spawn agent with quiver-aware covenant
    return new Agent({
      mode: config.mode,
      boundary,
      covenant: {
        realityState: { quiver: targetQuiver },
        targetState: { /* ... */ },
        strategy: { /* ... */ },
      },
      canonRefs: this.getRelevantCanonDocs(config.level),
    });
  }
}
```

---

## Agent Guidelines

### Determining Your Quiver Level
1. **Atomic** - Working on single function/module (rare for agents)
2. **Module** - Working on subsystem (Boris, Fusion, Audit, etc.)
3. **System** - Cross-subsystem work (Boris + Fusion integration)
4. **Ecosystem** - Multi-venture operations (rare, usually Hybrid mode)

### Navigation Best Practices
1. **Start local** - Begin at your immediate quiver, expand if needed
2. **Respect arrows** - Follow dependencies, don't create circular deps
3. **Check weights** - High-weight arrows are critical paths
4. **Identify cycles** - Feedback loops require special handling
5. **Extract subquivers** - Isolate for focused work

### When to Use HyperQuiver
1. **Multi-source fusion** - Combining 3+ signals/inputs
2. **Complex interactions** - Non-linear combinations required
3. **Actor collaboration** - Modeling team dynamics
4. **Venture bridges** - Cross-venture integration points

---

## Related Canon Documents

- `canon_global.md` - Parent document, QQ-Map overview
- `canon_boris.md` - Boris as quiver orchestrator
- `canon_fusion.md` - Fusion Core as signal quiver processor
- `inspiration/ubiquity-quiver/` - Reference implementation
- `inspiration/ubiquity-hyperquiver/` - HyperQuiver extension

---

## Further Reading

### In inspiration/ Folder

```
inspiration/ubiquity-rs-workspace/ubiquity-rs/crates/
├── ubiquity-quiver/          # Core quiver implementation
│   └── src/lib.rs           # Quiver struct, forward pass
├── ubiquity-hyperquiver/    # HyperQuiver extension
│   └── src/lib.rs           # Multilinear hyperedges
└── qq-map-web-interface.html # Interactive QQ-Map visualization
```

---

**Authority**: This document defines quiver structures and navigation for operationTorque.

**Updates**: Version 1.0.0 (2026-01-09) - Initial quiver canonical documentation
