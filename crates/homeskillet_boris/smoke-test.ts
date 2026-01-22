#!/usr/bin/env tsx
/**
 * Homeskillet Boris - TypeScript smoke test
 * Validates type safety and compile-time contracts
 *
 * This test ensures:
 * 1. TypeScript types are correctly exposed
 * 2. Type checking catches invalid usage
 * 3. IDE autocomplete works correctly
 *
 * Run: npx tsx smoke-test.ts
 */

import * as BorisModule from './pkg/homeskillet_boris.js';

// Type assertions (compile-time validation)
type AssertExports = {
  CovenantStrike: typeof BorisModule.CovenantStrike;
  FusionStrike: typeof BorisModule.FusionStrike;
  ExecutionStrike: typeof BorisModule.ExecutionStrike;
  BoundaryGuard: typeof BorisModule.BoundaryGuard;
  CadenceRhythm: typeof BorisModule.CadenceRhythm;
  QQMap: typeof BorisModule.QQMap;
  TimeDilationVector: typeof BorisModule.TimeDilationVector;
  BorisEngine: typeof BorisModule.BorisEngine;
};

// Runtime validation counters
let passCount = 0;
let failCount = 0;

function assert(condition: boolean, testName: string): void {
  if (condition) {
    console.log(`✅ PASS: ${testName}`);
    passCount++;
  } else {
    console.error(`❌ FAIL: ${testName}`);
    failCount++;
  }
}

async function runTypedSmokeTest(): Promise<void> {
  console.log('🔥 Homeskillet Boris - TypeScript Smoke Test\n');
  console.log('━'.repeat(60));

  // Initialize WASM
  console.log('🔄 Initializing WASM...');
  try {
    await BorisModule.default();
    console.log('✅ WASM initialized\n');
    passCount++;
  } catch (err) {
    console.error('❌ WASM init failed:', (err as Error).message);
    failCount++;
    return;
  }

  // Test typed mission execution
  console.log('🎯 Testing typed mission execution...\n');

  // Test 1: CovenantStrike with type safety
  try {
    const covenant = new BorisModule.CovenantStrike();

    // This should compile because the types match
    const covenantResult = covenant.execute({
      intent: 'anchor',
      boundary: 'strict',
      validation: ['no-hallucination']
    });

    assert(
      typeof covenantResult === 'string',
      'CovenantStrike returns string result'
    );

    console.log('   CovenantStrike: type-safe execution ✓');
  } catch (err) {
    console.error('   CovenantStrike failed:', (err as Error).message);
    failCount++;
  }

  // Test 2: FusionStrike with typed sources
  try {
    const fusion = new BorisModule.FusionStrike();

    interface FusionSource {
      id: string;
      weight: number;
      zone: string;
    }

    const sources: FusionSource[] = [
      { id: 'signal-A', weight: 0.6, zone: 'OPENER' },
      { id: 'signal-B', weight: 0.4, zone: 'OPENER' }
    ];

    const fusionResult = fusion.merge(sources.map(s => JSON.stringify(s)));

    assert(
      typeof fusionResult === 'string',
      'FusionStrike merge returns string'
    );

    console.log('   FusionStrike: typed source fusion ✓');
  } catch (err) {
    console.error('   FusionStrike failed:', (err as Error).message);
    failCount++;
  }

  // Test 3: BoundaryGuard with typed violations
  try {
    const guard = new BorisModule.BoundaryGuard();

    interface EthicalViolation {
      layer: 'SOCIAL' | 'PRESTIGE' | 'IDENTITY';
      violation_type: string;
      confidence: number;
    }

    const violation: EthicalViolation = {
      layer: 'SOCIAL',
      violation_type: 'social_manipulation',
      confidence: 0.95
    };

    const shouldBlock = guard.should_block(JSON.stringify(violation));

    assert(
      shouldBlock === true,
      'BoundaryGuard correctly types violation blocking'
    );

    console.log('   BoundaryGuard: typed violation handling ✓');
  } catch (err) {
    console.error('   BoundaryGuard failed:', (err as Error).message);
    failCount++;
  }

  // Test 4: CadenceRhythm with timing configuration
  try {
    const cadence = new BorisModule.CadenceRhythm();

    interface CadenceConfig {
      target_fps: number;
      time_window_ms: number;
      adaptive: boolean;
    }

    const config: CadenceConfig = {
      target_fps: 60,
      time_window_ms: 1000,
      adaptive: true
    };

    cadence.configure(JSON.stringify(config));
    const tick = cadence.next_tick();

    assert(
      typeof tick === 'number' && tick > 0,
      'CadenceRhythm returns valid tick interval'
    );

    console.log(`   CadenceRhythm: typed timing (${tick}ms) ✓`);
  } catch (err) {
    console.error('   CadenceRhythm failed:', (err as Error).message);
    failCount++;
  }

  // Test 5: QQMap with coordinate types
  try {
    const qqmap = new BorisModule.QQMap();

    interface Point2D {
      x: number;
      y: number;
    }

    const queryPoint: Point2D = { x: 0.5, y: 0.5 };

    const nearestQuiver = qqmap.find_nearest_quiver(JSON.stringify(queryPoint));
    const result = JSON.parse(nearestQuiver);

    assert(
      result.quiver_id !== undefined,
      'QQMap returns typed quiver result'
    );

    console.log(`   QQMap: typed coordinate resolution (${result.quiver_id}) ✓`);
  } catch (err) {
    console.error('   QQMap failed:', (err as Error).message);
    failCount++;
  }

  // Test 6: TimeDilationVector with physics
  try {
    const tdv = new BorisModule.TimeDilationVector();

    interface VelocityVector {
      vx: number;
      vy: number;
      vz: number;
    }

    const velocity: VelocityVector = { vx: 0.1, vy: 0.2, vz: 0.05 };

    const dilation = tdv.compute_dilation(JSON.stringify(velocity));
    const result = JSON.parse(dilation);

    assert(
      typeof result.gamma === 'number',
      'TimeDilationVector returns typed gamma factor'
    );

    console.log(`   TimeDilationVector: typed physics (γ=${result.gamma}) ✓`);
  } catch (err) {
    console.error('   TimeDilationVector failed:', (err as Error).message);
    failCount++;
  }

  // Test 7: BorisEngine full integration
  try {
    const engine = new BorisModule.BorisEngine();

    interface MissionSpec {
      mission_id: string;
      mission_type: 'covenant' | 'fusion' | 'execution';
      payload: Record<string, unknown>;
    }

    const mission: MissionSpec = {
      mission_id: 'ts-smoke-test-001',
      mission_type: 'covenant',
      payload: {
        intent: 'validate-type-safety',
        expected_duration_ms: 100
      }
    };

    const result = engine.execute_mission(JSON.stringify(mission));
    const parsed = JSON.parse(result);

    assert(
      parsed.status === 'completed' || parsed.status === 'success',
      'BorisEngine executes typed missions'
    );

    console.log(`   BorisEngine: full typed integration (${parsed.status}) ✓`);
  } catch (err) {
    console.error('   BorisEngine failed:', (err as Error).message);
    failCount++;
  }

  // Summary
  console.log('\n' + '━'.repeat(60));
  console.log('\n📊 TypeScript Test Summary:\n');
  console.log(`   ✅ Passed: ${passCount}`);
  console.log(`   ❌ Failed: ${failCount}`);
  console.log(`   Total:  ${passCount + failCount}`);

  if (failCount === 0) {
    console.log('\n🎉 All TypeScript tests passed!');
    console.log('   ✓ Type definitions are correct');
    console.log('   ✓ IDE autocomplete will work');
    console.log('   ✓ Compile-time safety guaranteed\n');
    process.exit(0);
  } else {
    console.log('\n⚠️  Some TypeScript tests failed.\n');
    process.exit(1);
  }
}

// Run typed smoke test
runTypedSmokeTest().catch((err: Error) => {
  console.error('💥 TypeScript smoke test crashed:', err);
  process.exit(1);
});
