/**
 * Manifold Operator Tests
 *
 * Tests manifold operators with prediction accuracy tracking
 * Validates that guidance is testable, not vibes
 */

import {
  OperatorSimulator,
  ZoneTransitionOperator,
  MotivationProjectionOperator,
  CoherenceFilterOperator,
  ZoneFusionOperator,
} from '../manifold/operator-simulator';
import { NarrativeSignal, ZoneType, MotivationLayer, SignalType } from '../types';

/**
 * Create test signal
 */
function createTestSignal(overrides?: Partial<NarrativeSignal>): NarrativeSignal {
  return {
    id: 'test-signal-001',
    source: 'test' as any,
    type: SignalType.AUDIO_GENERATED,
    payload: {},
    anchors: [],
    timestamp: new Date(),
    narrative: {
      zone: ZoneType.WASTELAND,
      motivationLayer: MotivationLayer.COGNITIVE,
      intent: 'A test signal for manifold operations',
      constraints: [],
      emission: {
        duration: 11.0,
        sampleRate: 44100,
        channels: 2,
      },
    },
    grammar: {
      soundDesign: ['ambient', 'drone'],
      volumeLayers: {
        background: { elements: ['pad'], level: -12, density: 0.3 },
        midground: { elements: ['harmony'], level: -6, density: 0.6 },
        foreground: { elements: ['melody'], level: 0, density: 0.9 },
      },
      spatial: { position: 'center', width: 0.5, depth: 0.5, movement: 'static' },
      narrative: 'contemplative, sparse',
      exclude: [],
    },
    metadata: {
      venture: 'test',
      confidence: 0.85,
      processingStage: 'raw',
    },
    ...overrides,
  };
}

/**
 * Test Zone Transition Operator
 */
async function testZoneTransition(): Promise<void> {
  console.log('\n1️⃣  Testing Zone Transition Operator');
  console.log('='.repeat(80));

  const simulator = new OperatorSimulator();
  const operator = new ZoneTransitionOperator(ZoneType.MODERN_WORLD);

  simulator.registerOperator(operator);

  const signal = createTestSignal();

  console.log(`\nBefore: zone=${signal.narrative.zone}`);

  const result = await simulator.simulate('zone-transition', signal);

  console.log(`After: zone=${result.actual.narrative.zone}`);
  console.log(`\nPrediction:`);
  console.log(`  Expected zone: ${result.prediction.after.zone}`);
  console.log(`  Expected coherence delta: ${result.prediction.expectedDelta.coherence?.toFixed(3)}`);
  console.log(`  Prediction confidence: ${(result.prediction.confidence * 100).toFixed(1)}%`);
  console.log(`\nAccuracy: ${(result.accuracy * 100).toFixed(1)}%`);

  if (result.accuracy > 0.9) {
    console.log('✅ PASS - High prediction accuracy');
  } else {
    console.log('⚠️  WARN - Lower than expected accuracy');
  }
}

/**
 * Test Motivation Projection Operator
 */
async function testMotivationProjection(): Promise<void> {
  console.log('\n2️⃣  Testing Motivation Projection Operator');
  console.log('='.repeat(80));

  const simulator = new OperatorSimulator();
  const operator = new MotivationProjectionOperator(MotivationLayer.PRIMITIVE);

  simulator.registerOperator(operator);

  const signal = createTestSignal();

  console.log(`\nBefore: motivation=${signal.narrative.motivationLayer}`);

  const result = await simulator.simulate('motivation-projection', signal);

  console.log(`After: motivation=${result.actual.narrative.motivationLayer}`);
  console.log(`\nPrediction:`);
  console.log(`  Expected motivation: ${result.prediction.after.motivationLayer}`);
  console.log(`  Expected coherence: ${result.prediction.expectedDelta.coherence?.toFixed(3)}`);
  console.log(`  Prediction confidence: ${(result.prediction.confidence * 100).toFixed(1)}%`);
  console.log(`\nAccuracy: ${(result.accuracy * 100).toFixed(1)}%`);

  if (result.accuracy > 0.85) {
    console.log('✅ PASS - High prediction accuracy');
  } else {
    console.log('⚠️  WARN - Lower than expected accuracy');
  }
}

/**
 * Test Coherence Filter Operator
 */
async function testCoherenceFilter(): Promise<void> {
  console.log('\n3️⃣  Testing Coherence Filter Operator');
  console.log('='.repeat(80));

  const simulator = new OperatorSimulator();
  const operator = new CoherenceFilterOperator(0.7);

  simulator.registerOperator(operator);

  // Test with low coherence signal
  const lowCoherenceSignal = createTestSignal({
    metadata: { venture: 'test', confidence: 0.5, processingStage: 'raw' },
  });

  console.log(`\nLow coherence signal: ${lowCoherenceSignal.metadata.confidence}`);

  const result1 = await simulator.simulate('coherence-filter', lowCoherenceSignal);

  console.log(`After filter: ${result1.actual.metadata.confidence}`);
  console.log(`Prediction accuracy: ${(result1.accuracy * 100).toFixed(1)}%`);

  // Test with high coherence signal
  const highCoherenceSignal = createTestSignal({
    metadata: { venture: 'test', confidence: 0.9, processingStage: 'raw' },
  });

  console.log(`\nHigh coherence signal: ${highCoherenceSignal.metadata.confidence}`);

  const result2 = await simulator.simulate('coherence-filter', highCoherenceSignal);

  console.log(`After filter: ${result2.actual.metadata.confidence}`);
  console.log(`Prediction accuracy: ${(result2.accuracy * 100).toFixed(1)}%`);

  if (result1.accuracy > 0.95 && result2.accuracy > 0.95) {
    console.log('✅ PASS - Deterministic filter works correctly');
  } else {
    console.log('❌ FAIL - Filter not working as expected');
  }
}

/**
 * Test Zone Fusion Operator
 */
async function testZoneFusion(): Promise<void> {
  console.log('\n4️⃣  Testing Zone Fusion Operator');
  console.log('='.repeat(80));

  const simulator = new OperatorSimulator();
  const operator = new ZoneFusionOperator();

  simulator.registerOperator(operator);

  const signal = createTestSignal();

  console.log(`\nBefore fusion: coherence=${signal.metadata.confidence}`);

  const result = await simulator.simulate('zone-fusion', signal);

  console.log(`After fusion: coherence=${result.actual.metadata.confidence}`);
  console.log(`\nPrediction:`);
  console.log(`  Expected coherence delta: ${result.prediction.expectedDelta.coherence?.toFixed(3)}`);
  console.log(`  Prediction confidence: ${(result.prediction.confidence * 100).toFixed(1)}%`);
  console.log(`\nAccuracy: ${(result.accuracy * 100).toFixed(1)}%`);

  if (result.accuracy > 0.7) {
    console.log('✅ PASS - Fusion prediction reasonable');
  } else {
    console.log('⚠️  WARN - Fusion prediction could be improved');
  }
}

/**
 * Batch test multiple signals
 */
async function testBatchOperations(): Promise<void> {
  console.log('\n5️⃣  Testing Batch Operations');
  console.log('='.repeat(80));

  const simulator = new OperatorSimulator();
  const operator = new ZoneTransitionOperator(ZoneType.RESOLUTION);

  simulator.registerOperator(operator);

  const signals = [
    createTestSignal({ id: 'batch-001' }),
    createTestSignal({ id: 'batch-002', narrative: { ...createTestSignal().narrative, zone: ZoneType.OPENER } }),
    createTestSignal({ id: 'batch-003', narrative: { ...createTestSignal().narrative, zone: ZoneType.MODERN_WORLD } }),
  ];

  console.log(`\nBatch simulating ${signals.length} signals...`);

  const result = await simulator.batchSimulate('zone-transition', signals);

  console.log(`Average accuracy: ${(result.avgAccuracy * 100).toFixed(1)}%`);

  for (let i = 0; i < result.results.length; i++) {
    const r = result.results[i];
    console.log(`  Signal ${i + 1}: ${(r.accuracy * 100).toFixed(1)}%`);
  }

  if (result.avgAccuracy > 0.85) {
    console.log('✅ PASS - Batch operations accurate');
  } else {
    console.log('⚠️  WARN - Batch accuracy could be improved');
  }
}

/**
 * Run all tests
 */
async function runTests(): Promise<void> {
  console.log('\n🧪 Manifold Operator Tests');
  console.log('Testing prediction accuracy for guidance validation\n');
  console.log('='.repeat(80));

  try {
    await testZoneTransition();
    await testMotivationProjection();
    await testCoherenceFilter();
    await testZoneFusion();
    await testBatchOperations();

    console.log('\n' + '='.repeat(80));
    console.log('\n✅ All tests completed!\n');
  } catch (error) {
    console.error('\n❌ Test failed:', error);
    process.exit(1);
  }
}

// Run tests
runTests();
