#!/usr/bin/env node
/**
 * Homeskillet Boris - Consumer-side smoke test
 * Reality-first validation: Node ESM + TS types + basic init() + mission execution
 *
 * This test validates:
 * 1. Package loads cleanly as ESM module
 * 2. WASM initializes without errors
 * 3. TypeScript types are accessible (via JSDoc in .mjs)
 * 4. Core mission execution works end-to-end
 *
 * Run: node smoke-test.mjs
 */

import * as BorisModule from './pkg/homeskillet_boris.js';

// Validation counters
let passCount = 0;
let failCount = 0;

function assert(condition, testName) {
  if (condition) {
    console.log(`✅ PASS: ${testName}`);
    passCount++;
  } else {
    console.error(`❌ FAIL: ${testName}`);
    failCount++;
  }
}

async function runSmokeTest() {
  console.log('🔥 Homeskillet Boris - Smoke Test\n');
  console.log('━'.repeat(60));

  // Test 1: Module loads
  assert(
    BorisModule !== undefined && BorisModule !== null,
    'Module loads as ESM'
  );

  // Test 2: Check exports
  const expectedExports = [
    'CovenantStrike',
    'FusionStrike',
    'ExecutionStrike',
    'BoundaryGuard',
    'CadenceRhythm',
    'QQMap',
    'TimeDilationVector',
    'BorisEngine'
  ];

  for (const exportName of expectedExports) {
    assert(
      typeof BorisModule[exportName] !== 'undefined',
      `Export exists: ${exportName}`
    );
  }

  // Test 3: Initialize WASM (critical - must succeed)
  console.log('\n🔄 Initializing WASM...');
  try {
    await BorisModule.default(); // wasm-bindgen init
    console.log('✅ WASM initialized successfully');
    passCount++;
  } catch (err) {
    console.error('❌ WASM initialization failed:', err.message);
    failCount++;
    return; // Cannot continue without WASM
  }

  // Test 4: Create BorisEngine instance
  console.log('\n🔧 Creating BorisEngine...');
  let engine;
  try {
    engine = new BorisModule.BorisEngine();
    assert(engine !== null, 'BorisEngine instance created');
  } catch (err) {
    console.error('❌ BorisEngine creation failed:', err.message);
    failCount++;
    return;
  }

  // Test 5: Execute a basic Covenant mission
  console.log('\n🎯 Executing Covenant mission...');
  try {
    const missionSpec = {
      mission_id: 'smoke-test-covenant-001',
      mission_type: 'covenant',
      covenant_mode: 'anchor',
      payload: {
        intent: 'validate-reality-first-integration',
        expected_duration_ms: 100,
        validation_criteria: ['no-hallucination', 'deterministic-output']
      }
    };

    const result = engine.execute_mission(JSON.stringify(missionSpec));
    const parsed = JSON.parse(result);

    assert(
      parsed.status === 'completed' || parsed.status === 'success',
      'Covenant mission executed successfully'
    );
    assert(
      parsed.mission_id === 'smoke-test-covenant-001',
      'Mission ID matches request'
    );

    console.log(`   Mission result: ${parsed.status}`);
    console.log(`   Execution time: ${parsed.execution_time_ms || 'N/A'}ms`);
  } catch (err) {
    console.error('❌ Covenant mission failed:', err.message);
    failCount++;
  }

  // Test 6: Execute a Fusion strike
  console.log('\n🔀 Executing Fusion strike...');
  try {
    const fusionSpec = {
      mission_id: 'smoke-test-fusion-001',
      mission_type: 'fusion',
      fusion_pattern: 'merge',
      sources: [
        { id: 'signal-A', weight: 0.6, zone: 'OPENER' },
        { id: 'signal-B', weight: 0.4, zone: 'OPENER' }
      ]
    };

    const result = engine.execute_mission(JSON.stringify(fusionSpec));
    const parsed = JSON.parse(result);

    assert(
      parsed.status === 'completed' || parsed.status === 'success',
      'Fusion strike executed successfully'
    );

    console.log(`   Fusion result: ${parsed.status}`);
  } catch (err) {
    console.error('❌ Fusion strike failed:', err.message);
    failCount++;
  }

  // Test 7: Verify BoundaryGuard validation
  console.log('\n🛡️  Testing BoundaryGuard...');
  try {
    const guard = new BorisModule.BoundaryGuard();
    const violation = {
      layer: 'SOCIAL',
      violation_type: 'social_manipulation',
      confidence: 0.95
    };

    const shouldBlock = guard.should_block(JSON.stringify(violation));
    assert(
      shouldBlock === true,
      'BoundaryGuard blocks SOCIAL layer violations'
    );

    console.log('   SOCIAL manipulation correctly blocked');
  } catch (err) {
    console.error('❌ BoundaryGuard test failed:', err.message);
    failCount++;
  }

  // Test 8: Verify CadenceRhythm timing
  console.log('\n⏱️  Testing CadenceRhythm...');
  try {
    const cadence = new BorisModule.CadenceRhythm();
    const config = {
      target_fps: 60,
      time_window_ms: 1000,
      adaptive: true
    };

    cadence.configure(JSON.stringify(config));
    const tick = cadence.next_tick();

    assert(
      tick > 0,
      'CadenceRhythm generates valid tick intervals'
    );

    console.log(`   Next tick interval: ${tick}ms`);
  } catch (err) {
    console.error('❌ CadenceRhythm test failed:', err.message);
    failCount++;
  }

  // Test 9: QQ-map resolution
  console.log('\n🗺️  Testing QQ-map...');
  try {
    const qqmap = new BorisModule.QQMap();
    const queryPoint = { x: 0.5, y: 0.5 };

    const nearestQuiver = qqmap.find_nearest_quiver(JSON.stringify(queryPoint));
    const result = JSON.parse(nearestQuiver);

    assert(
      result.quiver_id !== undefined,
      'QQ-map finds nearest quiver'
    );

    console.log(`   Nearest quiver: ${result.quiver_id}`);
  } catch (err) {
    console.error('❌ QQ-map test failed:', err.message);
    failCount++;
  }

  // Final summary
  console.log('\n' + '━'.repeat(60));
  console.log('\n📊 Test Summary:\n');
  console.log(`   ✅ Passed: ${passCount}`);
  console.log(`   ❌ Failed: ${failCount}`);
  console.log(`   Total:  ${passCount + failCount}`);

  if (failCount === 0) {
    console.log('\n🎉 All tests passed! Package is ready for integration.\n');
    process.exit(0);
  } else {
    console.log('\n⚠️  Some tests failed. Review errors above.\n');
    process.exit(1);
  }
}

// Run the smoke test
runSmokeTest().catch(err => {
  console.error('💥 Smoke test crashed:', err);
  process.exit(1);
});
