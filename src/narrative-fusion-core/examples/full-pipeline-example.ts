/**
 * Full Pipeline Integration Example
 *
 * Demonstrates complete Narrative Fusion Pipeline with:
 * - Signal ingestion with batching
 * - Zone classification (MITO dataset)
 * - Grammar extraction (5-section)
 * - Civilization prior grounding
 * - Archetype classification
 * - Frequency analysis
 * - Kafka telemetry end-to-end
 */

import { createNarrativeFusionPipeline } from '../pipeline/narrative-fusion-pipeline';
import { createCivilizationPriorIndex } from '../civilization-prior/index';
import { createArchetypeClassifier } from '../civilization-prior/archetype-classifier';
import { createFrequencyAnalyzer } from '../civilization-prior/frequency-analyzer';
import { initTelemetryEmitter, getEmitter } from '../telemetry/kafka-emitter';

async function main() {
  console.log('🚀 Narrative Fusion Core - Full Pipeline Example\n');

  // 1. Initialize Kafka Telemetry
  console.log('1️⃣  Initializing Kafka Telemetry...');
  initTelemetryEmitter({
    brokers: ['localhost:9092'],
    topic: 'narrative-fusion-telemetry',
    clientId: 'fusion-core-example',
    enableBatching: true,
    batchSize: 100,
    batchTimeoutMs: 5000,
  });

  try {
    await getEmitter().connect();
    console.log('   ✓ Connected to Kafka\n');
  } catch (error) {
    console.warn('   ⚠️  Kafka not available, telemetry disabled');
    console.warn(`   (Start Kafka: docker run -p 9092:9092 apache/kafka)\n`);
  }

  // 2. Initialize Civilization Prior Index
  console.log('2️⃣  Loading Civilization Priors...');

  const priorIndex = await createCivilizationPriorIndex({
    aesopPath: '/Users/breydentaylor/Library/Mobile Documents/com~apple~CloudDocs/prompted_llc/prompted_sort_pile/frequencyOfNarrative/11Eleven/aesops300fablesscraped.txt',
    prophetPath: '/Users/breydentaylor/Library/Mobile Documents/com~apple~CloudDocs/prompted_llc/prompted_sort_pile/frequencyOfNarrative/11Eleven/theprophet_scrape.txt',
    embeddingDimension: 128,
    enableCache: true,
  });

  priorIndex.printSummary();

  // 3. Initialize Archetype Classifier
  console.log('\n3️⃣  Training Archetype Classifier...');

  const archetypeClassifier = createArchetypeClassifier({
    useWASM: false,  // Set true for Rust/WASM performance
    confidenceThreshold: 0.7,
    topK: 10,
  });

  const allPriors = priorIndex.getPriorsBySource('aesops_fables').concat(
    priorIndex.getPriorsBySource('the_prophet')
  );

  archetypeClassifier.train(allPriors);
  console.log('   ✓ Archetype classifier ready');

  // 4. Initialize Frequency Analyzer
  console.log('\n4️⃣  Training Frequency Analyzer...');

  const frequencyAnalyzer = createFrequencyAnalyzer({
    useWASM: false,  // Set true for Rust/WASM performance
    sonarDataPath: '/Users/breydentaylor/Library/Mobile Documents/com~apple~CloudDocs/prompted_llc/prompted_sort_pile/frequencyOfNarrative/11Eleven/sonar_data.csv',
    confidenceThreshold: 0.7,
  });

  try {
    await frequencyAnalyzer.train();
    frequencyAnalyzer.printSummary();
  } catch (error) {
    console.warn(`   ⚠️  Frequency analyzer training failed: ${error}`);
  }

  // 5. Create Pipeline
  console.log('\n5️⃣  Creating Narrative Fusion Pipeline...');

  const pipeline = createNarrativeFusionPipeline({
    batchWindowMs: 5000,
    batchSize: 100,
    parallelism: 4,

    enableCivilizationPriors: true,
    enableArchetypeClassifier: true,
    enableFrequencyAnalyzer: true,

    coherenceThreshold: 0.3,
    signalStrengthThreshold: 0.5,
    confidenceThreshold: 0.7,
  });

  await pipeline.initializeComponents(
    priorIndex,
    archetypeClassifier,
    frequencyAnalyzer
  );

  // 6. Generate Test Signals
  console.log('6️⃣  Generating test signals...\n');

  const testSignals = [
    {
      id: 'sig-001',
      source: 'test',
      timestamp: new Date(),
      data: {
        intent: 'A wise old sage teaches the young about patience and perseverance',
        text: 'The story begins with a quiet, contemplative atmosphere. Soft piano and strings create a sense of wisdom and age.',
        audioFeatures: generateMockAudioFeatures(128),
        frequencyFeatures: generateMockFrequencyFeatures(60),
        metadata: {
          soundDesign: ['piano', 'strings', 'ambient'],
          narrative: 'wise, contemplative, patient',
        },
      },
      venture: 'integraite',
    },
    {
      id: 'sig-002',
      source: 'test',
      timestamp: new Date(),
      data: {
        intent: 'A cunning fox outwits a vain crow through clever flattery',
        text: 'Playful and mischievous energy with quick, darting melodies. The mood is lighthearted but with an undertone of trickery.',
        audioFeatures: generateMockAudioFeatures(128),
        frequencyFeatures: generateMockFrequencyFeatures(60),
        metadata: {
          soundDesign: ['pizzicato', 'woodwinds', 'playful percussion'],
          narrative: 'mischievous, clever, playful',
        },
      },
      venture: 'integraite',
    },
    {
      id: 'sig-003',
      source: 'test',
      timestamp: new Date(),
      data: {
        intent: 'Manipulative advertisement targeting insecurities to sell products',
        text: 'Flashy, attention-grabbing music with aggressive marketing hooks',
        audioFeatures: generateMockAudioFeatures(128),
        frequencyFeatures: generateMockFrequencyFeatures(60),
        metadata: {
          soundDesign: ['synth', 'bass', 'aggressive drums'],
          narrative: 'manipulative, commercial, flashy',
        },
      },
      venture: 'integraite',
    },
  ];

  // 7. Enqueue signals
  console.log('7️⃣  Enqueuing signals...');
  for (const signal of testSignals) {
    pipeline.enqueue(signal);
    console.log(`   + ${signal.id}: ${signal.data.intent.substring(0, 50)}...`);
  }

  // 8. Start pipeline
  console.log('\n8️⃣  Starting pipeline...\n');
  console.log('=' .repeat(80));

  // Start pipeline in background
  const pipelinePromise = pipeline.start();

  // Wait for processing
  await new Promise(resolve => setTimeout(resolve, 8000));

  // 9. Stop pipeline
  console.log('\n' + '='.repeat(80));
  console.log('\n9️⃣  Stopping pipeline...');
  pipeline.stop();

  await new Promise(resolve => setTimeout(resolve, 1000));

  // 10. Cleanup
  console.log('\n🔟  Cleanup...');
  try {
    await getEmitter().disconnect();
    console.log('   ✓ Kafka disconnected');
  } catch (error) {
    // Kafka not connected
  }

  console.log('\n✅ Example complete!\n');

  process.exit(0);
}

/**
 * Generate mock audio features
 */
function generateMockAudioFeatures(dimension: number): number[] {
  const features = new Array(dimension);
  for (let i = 0; i < dimension; i++) {
    features[i] = Math.random();
  }
  return features;
}

/**
 * Generate mock frequency features (60-dim)
 */
function generateMockFrequencyFeatures(dimension: number): number[] {
  const features = new Array(dimension);
  for (let i = 0; i < dimension; i++) {
    // Generate realistic frequency distribution
    features[i] = Math.random() * Math.exp(-i / 10);
  }
  return features;
}

// Run example
main().catch(error => {
  console.error('Error:', error);
  process.exit(1);
});
