/**
 * Phase 3: Audio Generation Example
 *
 * Demonstrates full audio generation pipeline:
 * - AudioX model integration
 * - Zone-specific crossfades
 * - Boris Strike parallelization
 * - End-to-end signal → audio
 */

import { createAudioGenerationPipeline } from '../audio/audio-generation-pipeline';
import { createZoneCrossfadeEngine } from '../audio/zone-crossfades';
import { NarrativeSignal, ZoneType, MotivationLayer, SignalType, NarrativeGrammar } from '../types';

/**
 * Create example narrative signals
 */
function createExampleSignals(): NarrativeSignal[] {
  const signals: NarrativeSignal[] = [];

  // Signal 1: OPENER - Journey begins
  signals.push({
    id: 'sig-opener-001',
    source: 'example' as any,
    type: SignalType.AUDIO_GENERATED,
    payload: {},
    anchors: [],
    timestamp: new Date(),
    narrative: {
      zone: ZoneType.OPENER,
      motivationLayer: MotivationLayer.COGNITIVE,
      intent: 'A journey begins with anticipation and wonder',
      constraints: [],
      emission: {
        duration: 11.0,
        sampleRate: 44100,
        channels: 2,
      },
    },
    grammar: {
      soundDesign: ['pad', 'ambient', 'sparkle'],
      volumeLayers: {
        background: { elements: ['pad'], level: -18, density: 0.4 },
        midground: { elements: ['ambient'], level: -12, density: 0.5 },
        foreground: { elements: ['sparkle'], level: -6, density: 0.3 },
      },
      spatial: { position: 'center', width: 0.7, depth: 0.6, movement: 'expanding' },
      narrative: 'hopeful, expansive, bright',
      exclude: ['distortion', 'harsh'],
    },
    metadata: {
      venture: 'phase3-example',
      confidence: 0.89,
      processingStage: 'correlated',
    },
  });

  // Signal 2: WASTELAND - Harsh reality
  signals.push({
    id: 'sig-wasteland-001',
    source: 'example' as any,
    type: SignalType.AUDIO_GENERATED,
    payload: {},
    anchors: [],
    timestamp: new Date(),
    narrative: {
      zone: ZoneType.WASTELAND,
      motivationLayer: MotivationLayer.PRIMITIVE,
      intent: 'Desolation and emptiness, searching for meaning',
      constraints: [],
      emission: {
        duration: 15.0,
        sampleRate: 44100,
        channels: 2,
      },
    },
    grammar: {
      soundDesign: ['drone', 'texture', 'wind'],
      volumeLayers: {
        background: { elements: ['drone'], level: -15, density: 0.8 },
        midground: { elements: ['texture'], level: -9, density: 0.6 },
        foreground: { elements: ['wind'], level: -3, density: 0.4 },
      },
      spatial: { position: 'wide', width: 1.0, depth: 0.8, movement: 'drifting' },
      narrative: 'sparse, barren, haunting',
      exclude: ['bright', 'melodic'],
    },
    metadata: {
      venture: 'phase3-example',
      confidence: 0.92,
      processingStage: 'correlated',
    },
  });

  // Signal 3: MODERN_WORLD - Civilization's noise
  signals.push({
    id: 'sig-modern-001',
    source: 'example' as any,
    type: SignalType.AUDIO_GENERATED,
    payload: {},
    anchors: [],
    timestamp: new Date(),
    narrative: {
      zone: ZoneType.MODERN_WORLD,
      motivationLayer: MotivationLayer.COGNITIVE,
      intent: 'The complexity and chaos of modern life',
      constraints: [],
      emission: {
        duration: 12.0,
        sampleRate: 44100,
        channels: 2,
      },
    },
    grammar: {
      soundDesign: ['rhythm', 'pulse', 'glitch', 'digital'],
      volumeLayers: {
        background: { elements: ['pulse'], level: -12, density: 0.9 },
        midground: { elements: ['rhythm', 'glitch'], level: -6, density: 0.7 },
        foreground: { elements: ['digital'], level: 0, density: 0.5 },
      },
      spatial: { position: 'center', width: 0.6, depth: 0.5, movement: 'pulsing' },
      narrative: 'busy, structured, mechanical',
      exclude: ['organic', 'calm'],
    },
    metadata: {
      venture: 'phase3-example',
      confidence: 0.87,
      processingStage: 'correlated',
    },
  });

  // Signal 4: RESOLUTION - Natural emergence
  signals.push({
    id: 'sig-eesystem-001',
    source: 'example' as any,
    type: SignalType.AUDIO_GENERATED,
    payload: {},
    anchors: [],
    timestamp: new Date(),
    narrative: {
      zone: ZoneType.RESOLUTION,
      motivationLayer: MotivationLayer.TRANSCENDENT,
      intent: 'Dissolution into the natural world, emergence of life',
      constraints: [],
      emission: {
        duration: 18.0,
        sampleRate: 44100,
        channels: 2,
      },
    },
    grammar: {
      soundDesign: ['organic', 'evolving', 'field-recording', 'harmony'],
      volumeLayers: {
        background: { elements: ['field-recording'], level: -20, density: 0.5 },
        midground: { elements: ['organic', 'evolving'], level: -10, density: 0.7 },
        foreground: { elements: ['harmony'], level: -4, density: 0.4 },
      },
      spatial: { position: 'wide', width: 1.0, depth: 0.9, movement: 'flowing' },
      narrative: 'fluid, alive, transcendent',
      exclude: ['synthetic', 'harsh'],
    },
    metadata: {
      venture: 'phase3-example',
      confidence: 0.94,
      processingStage: 'correlated',
    },
  });

  return signals;
}

/**
 * Example 1: Generate single audio segment
 */
async function example1SingleGeneration(): Promise<void> {
  console.log('\n' + '='.repeat(80));
  console.log('Example 1: Single Audio Generation');
  console.log('='.repeat(80));

  const pipeline = createAudioGenerationPipeline({
    outputDir: './output/phase3-examples',
    useBorisStrike: false,  // Single generation doesn't need parallelization
    venture: 'phase3-example-1',
  });

  await pipeline.initialize();

  const signals = createExampleSignals();
  const signal = signals[0];  // OPENER signal

  console.log(`\nGenerating audio for signal: ${signal.id}`);
  console.log(`  Zone: ${signal.narrative.zone}`);
  console.log(`  Intent: ${signal.narrative.intent}`);
  console.log(`  Duration: ${signal.narrative.emission.duration}s`);

  const result = await pipeline.generateSingle(signal);

  console.log(`\n✓ Generated audio:`);
  console.log(`  Duration: ${result.metadata.duration.toFixed(2)}s`);
  console.log(`  Sample rate: ${result.metadata.sampleRate} Hz`);
  console.log(`  Channels: ${result.metadata.channels}`);
  console.log(`  Peak level: ${result.metadata.peakLevel.toFixed(2)} dBFS`);
  console.log(`  RMS level: ${result.metadata.rmsLevel.toFixed(2)} dBFS`);
  console.log(`  Inference time: ${result.inferenceTime}ms`);

  await pipeline.shutdown();
}

/**
 * Example 2: Zone crossfade demonstration
 */
async function example2ZoneCrossfades(): Promise<void> {
  console.log('\n' + '='.repeat(80));
  console.log('Example 2: Zone-Specific Crossfades');
  console.log('='.repeat(80));

  const crossfadeEngine = createZoneCrossfadeEngine();

  // Print crossfade matrix
  crossfadeEngine.printMatrix();

  // Demonstrate specific crossfades
  const transitions = [
    { from: ZoneType.OPENER, to: ZoneType.WASTELAND },
    { from: ZoneType.WASTELAND, to: ZoneType.MODERN_WORLD },
    { from: ZoneType.MODERN_WORLD, to: ZoneType.RESOLUTION },
  ];

  console.log('\nCrossfade Specifications:');
  console.log('='.repeat(80));

  for (const transition of transitions) {
    const spec = crossfadeEngine.getCrossfadeSpec(transition.from, transition.to);

    console.log(`\n${spec.fromZone} → ${spec.toZone}:`);
    console.log(`  Curve: ${spec.curve}`);
    console.log(`  Duration: ${spec.duration}s`);
    console.log(`  Parameters: ${JSON.stringify(spec.parameters)}`);
    console.log(`  Narrative: "${spec.narrative}"`);
  }
}

/**
 * Example 3: Boris Strike parallel generation
 */
async function example3BorisStrike(): Promise<void> {
  console.log('\n' + '='.repeat(80));
  console.log('Example 3: Boris Strike Parallel Generation');
  console.log('='.repeat(80));

  const pipeline = createAudioGenerationPipeline({
    outputDir: './output/phase3-examples',
    useBorisStrike: true,
    numWorkers: 4,
    applyCrossfades: false,  // No crossfades for this test
    venture: 'phase3-example-3',
  });

  await pipeline.initialize();

  const signals = createExampleSignals();

  console.log(`\nGenerating ${signals.length} signals in parallel...`);

  for (const signal of signals) {
    console.log(`  - ${signal.id}: ${signal.narrative.zone} (${signal.narrative.emission.duration}s)`);
  }

  const mix = await pipeline.generateSequence(signals);

  console.log(`\n✓ Parallel generation complete:`);
  console.log(`  Total duration: ${mix.metadata.totalDuration.toFixed(2)}s`);
  console.log(`  Segments: ${mix.metadata.numSegments}`);
  console.log(`  Peak level: ${mix.metadata.peakLevel.toFixed(2)} dBFS`);
  console.log(`  RMS level: ${mix.metadata.rmsLevel.toFixed(2)} dBFS`);
  console.log(`  Zone sequence: ${mix.metadata.zoneSequence.join(' → ')}`);

  // Print Boris Strike stats
  const stats = pipeline.getStats();
  if (stats.borisStrikeStats) {
    console.log('\n⚡ Boris Strike Worker Stats:');
    for (const workerStat of stats.borisStrikeStats) {
      console.log(`  ${workerStat.workerId}: ${workerStat.processedCount} requests, avg ${workerStat.avgInferenceTime.toFixed(2)}ms`);
    }
  }

  await pipeline.shutdown();
}

/**
 * Example 4: Full narrative sequence with crossfades
 */
async function example4FullSequence(): Promise<void> {
  console.log('\n' + '='.repeat(80));
  console.log('Example 4: Full Narrative Sequence (All Zones with Crossfades)');
  console.log('='.repeat(80));

  const pipeline = createAudioGenerationPipeline({
    outputDir: './output/phase3-examples',
    useBorisStrike: true,
    numWorkers: 4,
    applyCrossfades: true,
    normalizeOutput: true,
    venture: 'phase3-example-4',
  });

  await pipeline.initialize();

  const signals = createExampleSignals();

  console.log(`\nNarrative Journey:`);
  for (let i = 0; i < signals.length; i++) {
    const signal = signals[i];
    console.log(`  ${i + 1}. ${signal.narrative.zone} (${signal.narrative.emission.duration}s)`);
    console.log(`     "${signal.narrative.intent}"`);
  }

  const outputFile = 'narrative-journey-full.wav';
  const outputPath = await pipeline.generateAndSave(signals, outputFile);

  console.log(`\n✓ Full narrative sequence saved to: ${outputPath}`);

  await pipeline.shutdown();
}

/**
 * Example 5: Comparison - Sequential vs Boris Strike
 */
async function example5PerformanceComparison(): Promise<void> {
  console.log('\n' + '='.repeat(80));
  console.log('Example 5: Performance Comparison (Sequential vs Boris Strike)');
  console.log('='.repeat(80));

  const signals = createExampleSignals();

  // Sequential generation
  console.log('\n🔄 Sequential Generation:');
  const sequentialPipeline = createAudioGenerationPipeline({
    outputDir: './output/phase3-examples',
    useBorisStrike: false,
    applyCrossfades: false,
    venture: 'phase3-example-5-sequential',
  });

  await sequentialPipeline.initialize();

  const sequentialStart = Date.now();
  await sequentialPipeline.generateSequence(signals);
  const sequentialTime = Date.now() - sequentialStart;

  await sequentialPipeline.shutdown();

  console.log(`\n  Sequential time: ${sequentialTime}ms`);

  // Boris Strike generation
  console.log('\n⚡ Boris Strike Generation:');
  const borisStrikePipeline = createAudioGenerationPipeline({
    outputDir: './output/phase3-examples',
    useBorisStrike: true,
    numWorkers: 4,
    applyCrossfades: false,
    venture: 'phase3-example-5-boris',
  });

  await borisStrikePipeline.initialize();

  const borisStart = Date.now();
  const borisMix = await borisStrikePipeline.generateSequence(signals);
  const borisTime = Date.now() - borisStart;

  await borisStrikePipeline.shutdown();

  console.log(`\n  Boris Strike time: ${borisTime}ms`);

  // Calculate speedup
  const speedup = sequentialTime / borisTime;

  console.log(`\n📊 Performance Results:`);
  console.log('='.repeat(80));
  console.log(`  Sequential: ${sequentialTime}ms`);
  console.log(`  Boris Strike: ${borisTime}ms`);
  console.log(`  Speedup: ${speedup.toFixed(2)}x`);
  console.log(`  Expected range: 3.2x-4.5x`);

  if (speedup >= 3.2) {
    console.log(`\n✅ PASS - Boris Strike achieved target speedup!`);
  } else {
    console.log(`\n⚠️  WARN - Speedup below target (may be due to stub inference)`);
  }
}

/**
 * Run all examples
 */
async function runExamples(): Promise<void> {
  console.log('\n🎵 Phase 3: Audio Generation Examples');
  console.log('Demonstrating AudioX integration, crossfades, and parallelization\n');

  try {
    await example1SingleGeneration();
    await example2ZoneCrossfades();
    await example3BorisStrike();
    await example4FullSequence();
    await example5PerformanceComparison();

    console.log('\n' + '='.repeat(80));
    console.log('\n✅ All Phase 3 examples completed!\n');
  } catch (error) {
    console.error('\n❌ Example failed:', error);
    process.exit(1);
  }
}

// Run examples
runExamples();
