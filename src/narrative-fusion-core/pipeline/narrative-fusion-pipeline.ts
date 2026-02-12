/**
 * Narrative Fusion Pipeline
 *
 * Complete pipeline integrating:
 * - Signal ingestion
 * - Zone classification
 * - Grammar extraction
 * - Civilization prior grounding
 * - Archetype classification
 * - Frequency analysis
 * - Kafka telemetry
 *
 * COMPUTE: Batching + WASM offloading for heavy ML
 */

import { NarrativeSignal, ZoneType, MotivationLayer } from '../types';
import { SignalIngestionPipeline, SignalIngestionConfig, RawSignal } from './signal-ingestion';
import { ZoneClassifier, createZoneClassifier } from './zone-classifier';
import { GrammarExtractor, createGrammarExtractor } from './grammar-extractor';
import { CivilizationPriorIndex } from '../civilization-prior/index';
import { ArchetypeClassifier } from '../civilization-prior/archetype-classifier';
import { FrequencyAnalyzer } from '../civilization-prior/frequency-analyzer';
import { PipelineMetricsManager, createPipelineMetrics } from '../monitoring/metrics-emitter';
import { createPersistenceMonitoring } from '../monitoring/persistence-tracker';
import {
  emitTelemetry,
  signalIngested,
  zoneClassified,
  grammarExtracted,
  correlationDetected,
  ethicalViolation,
} from '../telemetry/kafka-emitter';

export interface NarrativeFusionConfig extends SignalIngestionConfig {
  // Components
  enableCivilizationPriors: boolean;
  enableArchetypeClassifier: boolean;
  enableFrequencyAnalyzer: boolean;

  // WASM offloading
  useWASMZoneClassifier: boolean;
  useWASMArchetypeClassifier: boolean;
  useWASMFrequencyAnalyzer: boolean;

  // Thresholds
  coherenceThreshold: number;
  signalStrengthThreshold: number;
  confidenceThreshold: number;
}

/**
 * Narrative Fusion Pipeline
 * Full end-to-end processing with all components
 */
export class NarrativeFusionPipeline extends SignalIngestionPipeline {
  declare protected config: NarrativeFusionConfig;

  // Core components
  private zoneClassifier?: ZoneClassifier;
  private grammarExtractor: GrammarExtractor;
  private priorIndex?: CivilizationPriorIndex;
  private archetypeClassifier?: ArchetypeClassifier;
  private frequencyAnalyzer?: FrequencyAnalyzer;

  // Metrics
  private metricsManager: PipelineMetricsManager;

  constructor(config: NarrativeFusionConfig) {
    super({
      batchWindowMs: config.batchWindowMs,
      batchSize: config.batchSize,
      parallelism: config.parallelism,
      enableMetrics: true,
      enablePersistenceTracking: true,
    });

    this.config = config;
    this.grammarExtractor = createGrammarExtractor();
    this.metricsManager = createPipelineMetrics();
  }

  /**
   * Initialize all components
   */
  async initializeComponents(
    priorIndex?: CivilizationPriorIndex,
    archetypeClassifier?: ArchetypeClassifier,
    frequencyAnalyzer?: FrequencyAnalyzer
  ): Promise<void> {
    console.log('\n🎯 Initializing Narrative Fusion Pipeline...\n');

    // 1. Zone Classifier
    console.log('1️⃣  Zone Classifier');
    this.zoneClassifier = createZoneClassifier({
      useWASM: this.config.useWASMZoneClassifier,
    });

    try {
      await this.zoneClassifier.train();
      const stats = this.zoneClassifier.getStats();
      console.log(`   ✓ Trained on ${stats.totalClips} MITO clips`);
    } catch (error) {
      console.warn(`   ⚠️  Zone classifier training failed: ${error}`);
      console.warn(`   Will use fallback zone detection`);
    }

    // 2. Grammar Extractor
    console.log('\n2️⃣  Grammar Extractor');
    console.log('   ✓ 5-section AudioX grammar parser ready');

    // 3. Civilization Prior Index
    if (this.config.enableCivilizationPriors && priorIndex) {
      console.log('\n3️⃣  Civilization Prior Index');
      this.priorIndex = priorIndex;
      const stats = this.priorIndex.getStats();
      console.log(`   ✓ ${stats.totalPriors} priors indexed`);
      console.log(`     Aesop's Fables: ${stats.aesopFables}`);
      console.log(`     The Prophet: ${stats.prophetChapters}`);
    }

    // 4. Archetype Classifier
    if (this.config.enableArchetypeClassifier && archetypeClassifier) {
      console.log('\n4️⃣  Archetype Classifier');
      this.archetypeClassifier = archetypeClassifier;
      const stats = this.archetypeClassifier.getStats();
      console.log(`   ✓ Trained on ${stats.totalTrainingExamples} examples`);
      console.log(`     Archetypes: ${Object.keys(stats.archetypes).length}`);
    }

    // 5. Frequency Analyzer
    if (this.config.enableFrequencyAnalyzer && frequencyAnalyzer) {
      console.log('\n5️⃣  Frequency Analyzer');
      this.frequencyAnalyzer = frequencyAnalyzer;
      console.log(`   ✓ Signal/noise detection ready`);
    }

    // 6. Metrics
    console.log('\n6️⃣  Metrics & Monitoring');
    const { tracker, monitor } = createPersistenceMonitoring();
    await this.initialize(this.metricsManager, tracker, monitor);
    console.log('   ✓ Pipeline metrics initialized');
    console.log('   ✓ Persistence tracking enabled');

    // Start auto-emit
    this.metricsManager.startAutoEmit(10000);

    console.log('\n✅ Narrative Fusion Pipeline Ready\n');
  }

  /**
   * Process single signal through full pipeline
   */
  protected async processSignal(rawSignal: RawSignal): Promise<void> {
    const startTime = Date.now();

    try {
      // Stage 1: Ingest & Emit
      await emitTelemetry(signalIngested(
        rawSignal.id,
        rawSignal.source,
        rawSignal.venture
      ));

      // Stage 2: Extract Grammar
      const grammarResult = await this.grammarExtractor.extract({
        text: rawSignal.data.text,
        metadata: rawSignal.data.metadata,
        intent: rawSignal.data.intent,
      });

      await emitTelemetry(grammarExtracted(
        rawSignal.id,
        grammarResult.extractedSections,
        rawSignal.venture
      ));

      // Stage 3: Classify Zone
      let zone = ZoneType.UNKNOWN;
      let zoneConfidence = 0;

      if (this.zoneClassifier && rawSignal.data.audioFeatures) {
        const zoneResult = await this.zoneClassifier.classify(
          rawSignal.data.audioFeatures,
          rawSignal.venture
        );

        zone = zoneResult.zone;
        zoneConfidence = zoneResult.confidence;

        await emitTelemetry(zoneClassified(
          rawSignal.id,
          zone,
          zoneConfidence,
          rawSignal.venture
        ));
      }

      // Build narrative signal
      const narrativeSignal: Partial<NarrativeSignal> = {
        id: rawSignal.id,
        source: rawSignal.source as any,
        timestamp: rawSignal.timestamp,
        narrative: {
          zone,
          motivationLayer: MotivationLayer.COGNITIVE, // Will be set by classifier
          intent: rawSignal.data.intent || '',
          constraints: [],
          emission: {
            duration: 11.0,
            sampleRate: 44100,
            channels: 2,
          },
        },
        grammar: grammarResult.grammar,
        metadata: {
          venture: rawSignal.venture,
          confidence: Math.min(grammarResult.confidence, zoneConfidence || 1.0),
          processingStage: 'raw',
        },
      };

      // Stage 4: Civilization Prior Grounding
      if (this.config.enableCivilizationPriors && this.priorIndex) {
        const embedding = await this.computeEmbedding(narrativeSignal.narrative!.intent);
        const similarPriors = await this.priorIndex.search(embedding, 5);

        const coherence = this.calculateCoherence(embedding, similarPriors.map(p => p.embedding));

        if (coherence < this.config.coherenceThreshold) {
          narrativeSignal.metadata!.confidence *= coherence;

          await emitTelemetry(ethicalViolation(
            rawSignal.id,
            'civilization_divergence',
            'coherence',
            'low',
            `Signal lacks archetypal grounding (coherence: ${(coherence * 100).toFixed(1)}%)`,
            rawSignal.venture
          ));
        }
      }

      // Stage 5: Archetype Classification
      if (this.config.enableArchetypeClassifier && this.archetypeClassifier) {
        const embedding = await this.computeEmbedding(narrativeSignal.narrative!.intent);
        const classification = await this.archetypeClassifier.classify(
          narrativeSignal.narrative!.intent,
          embedding
        );

        narrativeSignal.narrative!.motivationLayer = classification.motivationLayers[0] as MotivationLayer;

        // Block manipulative layers
        if (classification.motivationLayers.includes('social') ||
            classification.motivationLayers.includes('prestige')) {

          await emitTelemetry(ethicalViolation(
            rawSignal.id,
            'manipulative_motivation',
            classification.motivationLayers[0],
            'critical',
            'SOCIAL/PRESTIGE layer blocked',
            rawSignal.venture
          ));

          console.warn(`🚫 Signal ${rawSignal.id} blocked: manipulative motivation`);
          return;
        }
      }

      // Stage 6: Frequency Analysis
      if (this.config.enableFrequencyAnalyzer && this.frequencyAnalyzer && rawSignal.data.frequencyFeatures) {
        const analysis = await this.frequencyAnalyzer.analyze(rawSignal.data.frequencyFeatures);

        if (analysis.signalStrength < this.config.signalStrengthThreshold) {
          narrativeSignal.metadata!.confidence *= analysis.signalStrength;

          console.warn(`⚠️  Signal ${rawSignal.id}: low signal strength ${(analysis.signalStrength * 100).toFixed(1)}%`);
        }
      }

      // Record metrics
      const latency = Date.now() - startTime;
      const ingestStage = this.metricsManager.getStage('ingest');
      if (ingestStage) {
        ingestStage.observe({
          coherence: narrativeSignal.metadata!.confidence,
          latency,
          throughput: 1000 / latency,
        });
      }

      console.log(`  ✓ ${rawSignal.id}: zone=${zone}, confidence=${(narrativeSignal.metadata!.confidence * 100).toFixed(1)}%, latency=${latency}ms`);

    } catch (error) {
      console.error(`  ❌ ${rawSignal.id}: ${error}`);
      throw error;
    }
  }

  /**
   * Compute embedding from text
   * Simple implementation - use actual model in production
   */
  private async computeEmbedding(text: string): Promise<number[]> {
    const dim = 128;
    const embedding = new Array(dim).fill(0);

    const words = text.toLowerCase().split(/\s+/);
    for (const word of words) {
      const hash = this.hashString(word);
      const idx = hash % dim;
      embedding[idx] += 1;
    }

    // Normalize
    const magnitude = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
    if (magnitude > 0) {
      for (let i = 0; i < dim; i++) {
        embedding[i] /= magnitude;
      }
    }

    return embedding;
  }

  /**
   * Calculate coherence from embedding similarity
   */
  private calculateCoherence(embedding: number[], priorEmbeddings: number[][]): number {
    if (priorEmbeddings.length === 0) return 1.0;

    let totalSimilarity = 0;
    for (const priorEmbed of priorEmbeddings) {
      totalSimilarity += this.cosineSimilarity(embedding, priorEmbed);
    }

    return totalSimilarity / priorEmbeddings.length;
  }

  /**
   * Cosine similarity
   */
  private cosineSimilarity(a: number[], b: number[]): number {
    const dotProduct = a.reduce((sum, val, i) => sum + val * b[i], 0);
    const magA = Math.sqrt(a.reduce((sum, val) => sum + val * val, 0));
    const magB = Math.sqrt(b.reduce((sum, val) => sum + val * val, 0));

    if (magA === 0 || magB === 0) return 0;
    return dotProduct / (magA * magB);
  }

  /**
   * Hash string
   */
  private hashString(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash);
  }
}

/**
 * Create narrative fusion pipeline
 */
export function createNarrativeFusionPipeline(
  config?: Partial<NarrativeFusionConfig>
): NarrativeFusionPipeline {
  const defaultConfig: NarrativeFusionConfig = {
    batchWindowMs: 5000,
    batchSize: 100,
    parallelism: 4,
    enableMetrics: true,
    enablePersistenceTracking: true,

    enableCivilizationPriors: true,
    enableArchetypeClassifier: true,
    enableFrequencyAnalyzer: true,

    useWASMZoneClassifier: false,      // Set true when WASM ready
    useWASMArchetypeClassifier: false,
    useWASMFrequencyAnalyzer: false,

    coherenceThreshold: 0.3,
    signalStrengthThreshold: 0.5,
    confidenceThreshold: 0.7,
  };

  return new NarrativeFusionPipeline({ ...defaultConfig, ...config });
}
