# Homeskillet Boris - Smoke Tests

**Reality-first validation for WASM package integration**

These smoke tests validate that the `homeskillet_boris` WASM package works correctly in consumer environments, following the Canon governance principle: **explicit boundaries + deterministic execution + no hallucination**.

---

## Test Suite

### 1. **`smoke-test.mjs`** - Node ESM Runtime Validation

Validates the package works in pure Node.js ESM environment.

**What it tests:**
- ✅ Module loads as ESM (`type: "module"`)
- ✅ WASM initializes without errors
- ✅ All exports are accessible
- ✅ Core mission execution (Covenant, Fusion, Execution)
- ✅ BoundaryGuard blocks ethical violations
- ✅ CadenceRhythm generates valid timing
- ✅ QQ-map resolves coordinates correctly

**Run:**
```bash
node smoke-test.mjs
```

**Expected output:**
```
🔥 Homeskillet Boris - Smoke Test

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
✅ PASS: Module loads as ESM
✅ PASS: Export exists: CovenantStrike
...
🎉 All tests passed! Package is ready for integration.
```

---

### 2. **`smoke-test.ts`** - TypeScript Type Safety Validation

Validates the package's TypeScript type definitions work correctly.

**What it tests:**
- ✅ Type definitions compile without errors
- ✅ IDE autocomplete works (via exported types)
- ✅ Type-safe mission execution
- ✅ Typed violation handling (BoundaryGuard)
- ✅ Typed timing configuration (CadenceRhythm)
- ✅ Typed coordinate resolution (QQMap)
- ✅ Typed physics computation (TimeDilationVector)

**Run:**
```bash
npx tsx smoke-test.ts
```

**Expected output:**
```
🔥 Homeskillet Boris - TypeScript Smoke Test

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
✅ PASS: CovenantStrike returns string result
   CovenantStrike: type-safe execution ✓
...
🎉 All TypeScript tests passed!
   ✓ Type definitions are correct
   ✓ IDE autocomplete will work
   ✓ Compile-time safety guaranteed
```

---

## Why These Tests Matter

### Alignment with Canon Governance

1. **Reality-first validation** - Tests run against actual compiled WASM, not mocks
2. **Explicit boundaries** - Validates `exports` map resolves correctly
3. **No hallucination** - Verifies actual function calls with real data
4. **Deterministic execution** - Same input = same output (no randomness)

### Integration Confidence

When these tests pass, you **know**:
- ✅ The package can be imported in Node ESM environments
- ✅ The package can be used in TypeScript projects with type safety
- ✅ The WASM binary loads and initializes correctly
- ✅ Core mission execution works end-to-end
- ✅ Ethical constraints are enforced (BoundaryGuard)
- ✅ Timing and coordination systems work (CadenceRhythm, QQMap)

---

## Integration Pattern

Once smoke tests pass, consumers can safely use:

```typescript
import * as BorisModule from 'homeskillet_boris';

// Initialize WASM
await BorisModule.default();

// Create engine
const engine = new BorisModule.BorisEngine();

// Execute typed mission
interface MissionSpec {
  mission_id: string;
  mission_type: 'covenant' | 'fusion' | 'execution';
  payload: Record<string, unknown>;
}

const mission: MissionSpec = {
  mission_id: 'my-mission-001',
  mission_type: 'covenant',
  payload: {
    intent: 'my-intent',
    validation: ['no-hallucination', 'deterministic']
  }
};

const result = engine.execute_mission(JSON.stringify(mission));
console.log(JSON.parse(result));
```

---

## CI/CD Integration

Add to your GitHub Actions workflow:

```yaml
- name: Run smoke tests
  run: |
    cd crates/homeskillet_boris
    node smoke-test.mjs
    npx tsx smoke-test.ts
```

---

## Troubleshooting

### Test fails: "Module loads as ESM"
- **Cause**: Missing `"type": "module"` in `package.json`
- **Fix**: Verify `pkg/package.json` has `"type": "module"`

### Test fails: "WASM initialization failed"
- **Cause**: WASM file not found or corrupted
- **Fix**: Rebuild with `./build-wasm.sh`

### Test fails: "Export exists: ..."
- **Cause**: Missing export in Rust lib.rs
- **Fix**: Verify `#[wasm_bindgen]` annotations in Rust source

### TypeScript test fails to compile
- **Cause**: Type definitions out of sync
- **Fix**: Rebuild with `wasm-pack build --target web`

---

## Success Criteria

**All tests must pass** before:
- ✅ Publishing to npm
- ✅ Integrating into downstream projects
- ✅ Deploying to production
- ✅ Creating GitHub releases

**Zero tolerance** for:
- ❌ Skipped tests
- ❌ Modified tests to "make them pass"
- ❌ Runtime errors masked as "acceptable"

This is the **Canon way**: **reality-first, zero hallucination, explicit contracts**.

---

**Last Updated**: 2026-01-18
**Status**: ✅ Ready for integration
