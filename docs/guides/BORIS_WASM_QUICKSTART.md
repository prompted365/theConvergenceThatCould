# Boris WASM Package - Quick Start Guide

**Get started with `homeskillet_boris` in 5 minutes**

**Status**: ✅ Production Ready
**Package**: `homeskillet_boris` v1.0.0
**Last Updated**: 2026-01-18

---

## What is Boris WASM?

`homeskillet_boris` is a high-performance Rust/WASM package providing:
- ✅ **Covenant/Fusion/Strike** mission patterns
- ✅ **BoundaryGuard** for ethical constraint enforcement
- ✅ **CadenceRhythm** for precise timing
- ✅ **QQ-map** for spatial navigation
- ✅ **5-10x speedup** over JavaScript implementations

---

## Quick Start

### 1. Build the Package

```bash
cd /Users/breydentaylor/operationTorque/crates/homeskillet_boris
./build-wasm.sh
```

**Expected output**:
```
🦀 Building WASM package...
✅ Compilation successful
📦 Package ready at: pkg/
```

---

### 2. Link for Local Development

```bash
# In the Boris package directory
npm link

# In your project directory
cd /path/to/your-project
npm link homeskillet_boris
```

---

### 3. Basic Usage

**Node.js / ESM**:

```javascript
import * as BorisModule from 'homeskillet_boris';

// Initialize WASM (required once)
await BorisModule.default();

// Create engine
const engine = new BorisModule.BorisEngine();

// Execute mission
const result = engine.execute_mission(JSON.stringify({
  mission_id: 'quickstart-001',
  mission_type: 'covenant',
  payload: {
    intent: 'anchor',
    boundary: 'strict'
  }
}));

console.log(JSON.parse(result));
// { status: 'completed', mission_id: 'quickstart-001', ... }
```

---

### 4. TypeScript Usage

```typescript
import * as BorisModule from 'homeskillet_boris';

interface MissionSpec {
  mission_id: string;
  mission_type: 'covenant' | 'fusion' | 'execution';
  payload: Record<string, unknown>;
}

async function runMission(spec: MissionSpec): Promise<void> {
  // Initialize WASM
  await BorisModule.default();

  // Execute
  const engine = new BorisModule.BorisEngine();
  const result = engine.execute_mission(JSON.stringify(spec));

  // Parse result
  const parsed = JSON.parse(result);
  console.log(`Mission ${parsed.mission_id}: ${parsed.status}`);
}

// Run
await runMission({
  mission_id: 'ts-quickstart-001',
  mission_type: 'covenant',
  payload: { intent: 'anchor' }
});
```

---

## Validate Installation

### Run Smoke Tests

**ESM Runtime Test**:
```bash
cd /Users/breydentaylor/operationTorque/crates/homeskillet_boris
node smoke-test.mjs
```

**Expected output**:
```
🔥 Homeskillet Boris - Smoke Test
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
✅ PASS: Module loads as ESM
✅ PASS: Export exists: CovenantStrike
...
🎉 All tests passed! Package is ready for integration.
```

**TypeScript Test**:
```bash
npx tsx smoke-test.ts
```

**Expected output**:
```
🔥 Homeskillet Boris - TypeScript Smoke Test
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
✅ PASS: CovenantStrike returns string result
...
🎉 All TypeScript tests passed!
   ✓ Type definitions are correct
   ✓ IDE autocomplete will work
   ✓ Compile-time safety guaranteed
```

---

## Common Use Cases

### 1. Covenant Mission (Anchored Execution)

```typescript
const covenant = new BorisModule.CovenantStrike();
const result = covenant.execute({
  intent: 'anchor',
  boundary: 'strict',
  validation: ['no-hallucination', 'deterministic']
});
```

---

### 2. Fusion Strike (Signal Merging)

```typescript
const fusion = new BorisModule.FusionStrike();

const sources = [
  { id: 'signal-A', weight: 0.6, zone: 'OPENER' },
  { id: 'signal-B', weight: 0.4, zone: 'OPENER' }
];

const result = fusion.merge(sources.map(s => JSON.stringify(s)));
const fused = JSON.parse(result);
```

---

### 3. Boundary Guard (Ethical Constraints)

```typescript
const guard = new BorisModule.BoundaryGuard();

const violation = {
  layer: 'SOCIAL',
  violation_type: 'social_manipulation',
  confidence: 0.95
};

if (guard.should_block(JSON.stringify(violation))) {
  console.log('❌ Signal blocked by ethical constraints');
} else {
  console.log('✅ Signal passes ethical review');
}
```

---

### 4. Cadence Rhythm (Timing)

```typescript
const cadence = new BorisModule.CadenceRhythm();

cadence.configure(JSON.stringify({
  target_fps: 60,
  time_window_ms: 1000,
  adaptive: true
}));

const tickInterval = cadence.next_tick();
console.log(`Next tick in ${tickInterval}ms`);
```

---

### 5. QQ-map (Spatial Navigation)

```typescript
const qqmap = new BorisModule.QQMap();

const queryPoint = { x: 0.5, y: 0.5 };
const result = qqmap.find_nearest_quiver(JSON.stringify(queryPoint));
const nearest = JSON.parse(result);

console.log(`Nearest quiver: ${nearest.quiver_id}`);
console.log(`Distance: ${nearest.distance}`);
```

---

## Integration Patterns

### Pattern 1: Mission Queue Processor

```typescript
import * as BorisModule from 'homeskillet_boris';

class MissionProcessor {
  private engine: any;

  async initialize() {
    await BorisModule.default();
    this.engine = new BorisModule.BorisEngine();
  }

  async processMission(mission: any) {
    const result = this.engine.execute_mission(JSON.stringify(mission));
    return JSON.parse(result);
  }

  async processBatch(missions: any[]) {
    return Promise.all(missions.map(m => this.processMission(m)));
  }
}

// Usage
const processor = new MissionProcessor();
await processor.initialize();

const results = await processor.processBatch([
  { mission_id: '001', mission_type: 'covenant', payload: {...} },
  { mission_id: '002', mission_type: 'fusion', payload: {...} },
  { mission_id: '003', mission_type: 'execution', payload: {...} }
]);
```

---

### Pattern 2: Ethical Filter Pipeline

```typescript
import * as BorisModule from 'homeskillet_boris';

class EthicalFilterPipeline {
  private guard: any;

  async initialize() {
    await BorisModule.default();
    this.guard = new BorisModule.BoundaryGuard();
  }

  filterSignals(signals: any[]) {
    return signals.filter(signal => {
      const violation = this.checkViolation(signal);
      return !this.guard.should_block(JSON.stringify(violation));
    });
  }

  checkViolation(signal: any) {
    return {
      layer: signal.layer || 'UNKNOWN',
      violation_type: signal.type,
      confidence: signal.confidence || 0.5
    };
  }
}

// Usage
const filter = new EthicalFilterPipeline();
await filter.initialize();

const cleanSignals = filter.filterSignals(rawSignals);
console.log(`Passed: ${cleanSignals.length}/${rawSignals.length}`);
```

---

### Pattern 3: Adaptive Timing Controller

```typescript
import * as BorisModule from 'homeskillet_boris';

class AdaptiveTimer {
  private cadence: any;

  async initialize(targetFps: number) {
    await BorisModule.default();
    this.cadence = new BorisModule.CadenceRhythm();
    this.cadence.configure(JSON.stringify({
      target_fps: targetFps,
      time_window_ms: 1000,
      adaptive: true
    }));
  }

  async runLoop(callback: () => void) {
    while (true) {
      const tickInterval = this.cadence.next_tick();
      await new Promise(resolve => setTimeout(resolve, tickInterval));
      callback();
    }
  }
}

// Usage
const timer = new AdaptiveTimer();
await timer.initialize(60);

await timer.runLoop(() => {
  console.log(`Tick at ${new Date().toISOString()}`);
});
```

---

## Troubleshooting

### Issue: "Cannot find module 'homeskillet_boris'"

**Solution**:
```bash
# Rebuild WASM
cd /Users/breydentaylor/operationTorque/crates/homeskillet_boris
./build-wasm.sh

# Re-link
npm link
```

---

### Issue: "WASM initialization failed"

**Solution**: Ensure you call `await BorisModule.default()` before using any classes:

```typescript
// ❌ Wrong
const engine = new BorisModule.BorisEngine();  // Error!

// ✅ Correct
await BorisModule.default();
const engine = new BorisModule.BorisEngine();  // Works!
```

---

### Issue: TypeScript type errors

**Solution**: Ensure your `tsconfig.json` has:

```json
{
  "compilerOptions": {
    "module": "ES2022",
    "moduleResolution": "node16",
    "target": "ES2022",
    "lib": ["ES2022"],
    "resolveJsonModule": true
  }
}
```

---

### Issue: Performance not as expected

**Solution**: Verify WASM is actually being used:

```typescript
await BorisModule.default();
console.log('WASM loaded:', typeof BorisModule.BorisEngine === 'function');
```

If you see `false`, check that `pkg/homeskillet_boris_bg.wasm` exists.

---

## Next Steps

### 1. Read Full Documentation

- [Boris WASM Package Docs](../architecture/HOMESKILLET_BORIS_WASM_PACKAGE.md)
- [Boris Architecture](../../HOMESKILLET_BORIS_V1_ARCHITECTURE.md)
- [Smoke Test Guide](../../crates/homeskillet_boris/SMOKE_TEST.md)

### 2. Explore Examples

```bash
cd /Users/breydentaylor/operationTorque/crates/homeskillet_boris
# Review smoke-test.mjs and smoke-test.ts for more patterns
```

### 3. Integrate into Your Project

Follow integration patterns above or create custom orchestration logic.

### 4. Performance Testing

Benchmark WASM vs JavaScript implementations:

```typescript
// JavaScript implementation
const jsStart = Date.now();
for (let i = 0; i < 1000; i++) {
  jsImplementation();
}
const jsTime = Date.now() - jsStart;

// WASM implementation
const wasmStart = Date.now();
for (let i = 0; i < 1000; i++) {
  engine.execute_mission(JSON.stringify(mission));
}
const wasmTime = Date.now() - wasmStart;

console.log(`Speedup: ${(jsTime / wasmTime).toFixed(1)}x`);
```

---

## Canon Governance Alignment

This package follows **Canon governance principles**:

1. ✅ **Reality-first validation** - Smoke tests against actual WASM
2. ✅ **Explicit boundaries** - Exports map for deterministic resolution
3. ✅ **Zero hallucination** - Real function calls, real data
4. ✅ **Deterministic execution** - Same input = same output

---

## Support

**Issues**: [GitHub Issues](https://github.com/prompted365/operationTorque/issues)

**Documentation**: [Full Docs](../architecture/HOMESKILLET_BORIS_WASM_PACKAGE.md)

**Repository**: https://github.com/prompted365/operationTorque

---

**Last Updated**: 2026-01-18
**Status**: ✅ Production Ready
**Version**: 1.0.0
