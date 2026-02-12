# Homeskillet Boris (WASM)

**High-Performance Orchestration Engine for operationTorque**

## Overview
Homeskillet Boris is the Rust/WASM core of the operationTorque orchestration engine. It enables parallel mission execution using the Strike pattern, achieving significant performance gains over pure JavaScript implementations.

## Key Features
- **Strike Pattern**: Parallel execution of independent missions.
- **Musical Cadence**: operations are synchronized to a 4/4 rhythm (Design, Implement, Verify, Evolve).
- **Type Safety**: Full TypeScript definitions generated from Rust types.
- **Performance**: 3-4.5x speedup compared to JS execution.

## Usage

### Prerequisites
- Rust (stable)
- `wasm-pack`

### Build

```bash
./build-wasm.sh
```

### Testing

```bash
# Run ESM smoke test
node smoke-test.mjs

# Run TypeScript smoke test
npx tsx smoke-test.ts
```

### Integration

```typescript
import * as BorisModule from 'homeskillet_boris';

async function init() {
  await BorisModule.default();
  const config = BorisModule.ConfigFactory.constructor(true, 120);
  const engine = new BorisModule.BorisEngine(config);
  // ...
}
```

## Architecture
See [HOMESKILLET_BORIS_WASM_PACKAGE.md](../../docs/architecture/HOMESKILLET_BORIS_WASM_PACKAGE.md) for detailed architecture documentation.
