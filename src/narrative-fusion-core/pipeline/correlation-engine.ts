/**
 * Correlation Engine - Zone-Aware Signal Correlation
 *
 * Correlates signals within same narrative zones
 * Uses civilization priors for semantic grounding
 *
 * COMPUTE: WASM offloading for pairwise similarity computation
 */

import { NarrativeSignal, ZoneType } from '../types';
import { emitTelemetry, correlationDetected } from '../telemetry/kafka-emitter';
import { CivilizationPriorIndex } from '../civilization-prior/index';

export interface CorrelationResult {
  signal1: string;
  signal2: string;
  type: CorrelationType;
  confidence: number;
  similarity: number;
  sharedPriors: string[];  // Civilization priors supporting correlation
  temporalDistance: number; // How far apart in time
}

export enum CorrelationType {
  SEMANTIC = 'semantic',           // Similar meaning/intent
  GRAMMATICAL = 'grammatical',     // Similar audio grammar
  ARCHETYPAL = 'archetypal',       // Same archetype pattern
  TEMPORAL = 'temporal',           // Close in time
  ZONE_COHERENT = 'zone_coherent', // Strong zone alignment
}

export interface CorrelationConfig {
  useWASM: boolean;                // Offload to Rust/WASM
  groupByZone: boolean;            // Only correlate within zones
  minSimilarity: number;           // Minimum similarity threshold (0.7)
  maxTemporalDistance: number;     // Max signals apart (5)
  maxPairwiseComparisons: number;  // Limit for compute (1000)
  useCivilizationPriors: boolean;  // Ground in priors
}

/**
 * Correlation Engine
 * Finds related signals within narrative zones
 */
export class CorrelationEngine {
  private config: CorrelationConfig;
  private priorIndex?: CivilizationPriorIndex;

  constructor(config: CorrelationConfig) {
    this.config = config;
  }

  /**
   * Initialize with civilization prior index
   */
  initialize(priorIndex?: CivilizationPriorIndex): void {
    this.priorIndex = priorIndex;
    console.log('🔗 Correlation Engine initialized');
    console.log(`   Zone-aware: ${this.config.groupByZone}`);
    console.log(`   Min similarity: ${this.config.minSimilarity}`);
    console.log(`   Max temporal distance: ${this.config.maxTemporalDistance}`);
    console.log(`   Civilization priors: ${this.config.useCivilizationPriors ? 'enabled' : 'disabled'}`);
  }

  /**
   * Correlate signals (zone-aware)
   */
  async correlate(signals: NarrativeSignal[]): Promise<CorrelationResult[]> {
    if (signals.length === 0) return [];

    console.log(`\n🔗 Correlating ${signals.length} signals...`);

    // Group by zone if enabled
    const groups = this.config.groupByZone
      ? this.groupByZone(signals)
      : { all: signals };

    const allCorrelations: CorrelationResult[] = [];

    for (const [zone, groupSignals] of Object.entries(groups)) {
      console.log(`   Zone ${zone}: ${groupSignals.length} signals`);

      const correlations = await this.correlateGroup(groupSignals);
      allCorrelations.push(...correlations);

      console.log(`   → Found ${correlations.length} correlations`);
    }

    console.log(`✓ Total correlations: ${allCorrelations.length}\n`);

    // Emit telemetry
    for (const corr of allCorrelations) {
      await emitTelemetry(correlationDetected(
        corr.signal1,
        corr.signal2,
        corr.type,
        corr.confidence
      ));
    }

    return allCorrelations;
  }

  /**
   * Correlate within a group
   */
  private async correlateGroup(signals: NarrativeSignal[]): Promise<CorrelationResult[]> {
    if (signals.length < 2) return [];

    if (this.config.useWASM) {
      return this.correlateGroupWASM(signals);
    }

    return this.correlateGroupJS(signals);
  }

  /**
   * JavaScript pairwise correlation
   */
  private async correlateGroupJS(signals: NarrativeSignal[]): Promise<CorrelationResult[]> {
    const correlations: CorrelationResult[] = [];
    const n = signals.length;

    // Limit pairwise comparisons for compute
    const maxComparisons = Math.min(
      (n * (n - 1)) / 2,
      this.config.maxPairwiseComparisons
    );

    let comparisons = 0;

    for (let i = 0; i < n && comparisons < maxComparisons; i++) {
      for (let j = i + 1; j < n && comparisons < maxComparisons; j++) {
        const temporalDistance = Math.abs(j - i);

        // Skip if too far apart
        if (temporalDistance > this.config.maxTemporalDistance) {
          continue;
        }

        const corr = await this.computeCorrelation(
          signals[i],
          signals[j],
          temporalDistance
        );

        if (corr && corr.similarity >= this.config.minSimilarity) {
          correlations.push(corr);
        }

        comparisons++;
      }
    }

    return correlations;
  }

  /**
   * WASM pairwise correlation (stub)
   */
  private async correlateGroupWASM(signals: NarrativeSignal[]): Promise<CorrelationResult[]> {
    // TODO: Implement WASM module
    //
    // const wasmModule = await import('../../crates/correlation_engine/pkg/correlation_engine');
    // return wasmModule.correlate_batch(signals, this.config);

    console.warn('WASM correlation not implemented, falling back to JS');
    return this.correlateGroupJS(signals);
  }

  /**
   * Compute correlation between two signals
   */
  private async computeCorrelation(
    signal1: NarrativeSignal,
    signal2: NarrativeSignal,
    temporalDistance: number
  ): Promise<CorrelationResult | null> {
    // 1. Semantic similarity (intent embeddings)
    const semanticSimilarity = await this.computeSemanticSimilarity(signal1, signal2);

    // 2. Grammatical similarity (sound design, volume layers)
    const grammaticalSimilarity = this.computeGrammaticalSimilarity(signal1, signal2);

    // 3. Archetypal similarity (motivation layers)
    const archetypeSimilarity = this.computeArchetypeSimilarity(signal1, signal2);

    // 4. Temporal proximity
    const temporalSimilarity = 1.0 - (temporalDistance / this.config.maxTemporalDistance);

    // 5. Zone coherence
    const zoneCoherence = signal1.narrative.zone === signal2.narrative.zone ? 1.0 : 0.0;

    // Weighted average
    const similarity =
      semanticSimilarity * 0.3 +
      grammaticalSimilarity * 0.2 +
      archetypeSimilarity * 0.2 +
      temporalSimilarity * 0.1 +
      zoneCoherence * 0.2;

    // Determine correlation type
    let type = CorrelationType.SEMANTIC;
    let maxScore = semanticSimilarity;

    if (grammaticalSimilarity > maxScore) {
      type = CorrelationType.GRAMMATICAL;
      maxScore = grammaticalSimilarity;
    }
    if (archetypeSimilarity > maxScore) {
      type = CorrelationType.ARCHETYPAL;
      maxScore = archetypeSimilarity;
    }
    if (temporalSimilarity > 0.8 && temporalSimilarity > maxScore) {
      type = CorrelationType.TEMPORAL;
      maxScore = temporalSimilarity;
    }
    if (zoneCoherence > 0.9 && zoneCoherence > maxScore) {
      type = CorrelationType.ZONE_COHERENT;
    }

    // Get shared civilization priors
    const sharedPriors = await this.findSharedPriors(signal1, signal2);

    return {
      signal1: signal1.id,
      signal2: signal2.id,
      type,
      confidence: maxScore,
      similarity,
      sharedPriors,
      temporalDistance,
    };
  }

  /**
   * Compute semantic similarity via intent embeddings
   */
  private async computeSemanticSimilarity(
    signal1: NarrativeSignal,
    signal2: NarrativeSignal
  ): Promise<number> {
    const emb1 = await this.computeEmbedding(signal1.narrative.intent);
    const emb2 = await this.computeEmbedding(signal2.narrative.intent);

    return this.cosineSimilarity(emb1, emb2);
  }

  /**
   * Compute grammatical similarity
   */
  private computeGrammaticalSimilarity(
    signal1: NarrativeSignal,
    signal2: NarrativeSignal
  ): number {
    let score = 0;
    let count = 0;

    // Sound design overlap
    const soundOverlap = this.setOverlap(
      signal1.grammar.soundDesign,
      signal2.grammar.soundDesign
    );
    score += soundOverlap;
    count++;

    // Volume layer similarity
    const volumeSimilarity =
      this.cosineSimilarity(
        [
          signal1.grammar.volumeLayers.background.level,
          signal1.grammar.volumeLayers.midground.level,
          signal1.grammar.volumeLayers.foreground.level,
        ],
        [
          signal2.grammar.volumeLayers.background.level,
          signal2.grammar.volumeLayers.midground.level,
          signal2.grammar.volumeLayers.foreground.level,
        ]
      );
    score += volumeSimilarity;
    count++;

    // Spatial similarity
    const spatialSimilarity =
      signal1.grammar.spatial.position === signal2.grammar.spatial.position ? 1.0 : 0.5;
    score += spatialSimilarity;
    count++;

    return score / count;
  }

  /**
   * Compute archetype similarity
   */
  private computeArchetypeSimilarity(
    signal1: NarrativeSignal,
    signal2: NarrativeSignal
  ): number {
    return signal1.narrative.motivationLayer === signal2.narrative.motivationLayer ? 1.0 : 0.3;
  }

  /**
   * Find shared civilization priors
   */
  private async findSharedPriors(
    signal1: NarrativeSignal,
    signal2: NarrativeSignal
  ): Promise<string[]> {
    if (!this.config.useCivilizationPriors || !this.priorIndex) {
      return [];
    }

    const emb1 = await this.computeEmbedding(signal1.narrative.intent);
    const emb2 = await this.computeEmbedding(signal2.narrative.intent);

    const priors1 = await this.priorIndex.search(emb1, 3);
    const priors2 = await this.priorIndex.search(emb2, 3);

    // Find intersection
    const ids1 = new Set(priors1.map(p => p.id));
    const ids2 = new Set(priors2.map(p => p.id));

    const shared: string[] = [];
    for (const id of ids1) {
      if (ids2.has(id)) {
        shared.push(id);
      }
    }

    return shared;
  }

  /**
   * Group signals by zone
   */
  private groupByZone(signals: NarrativeSignal[]): Record<string, NarrativeSignal[]> {
    const groups: Record<string, NarrativeSignal[]> = {};

    for (const signal of signals) {
      const zone = signal.narrative.zone;
      if (!groups[zone]) {
        groups[zone] = [];
      }
      groups[zone].push(signal);
    }

    return groups;
  }

  /**
   * Set overlap (Jaccard similarity)
   */
  private setOverlap(set1: string[], set2: string[]): number {
    if (set1.length === 0 && set2.length === 0) return 1.0;
    if (set1.length === 0 || set2.length === 0) return 0.0;

    const s1 = new Set(set1);
    const s2 = new Set(set2);

    let intersection = 0;
    for (const item of s1) {
      if (s2.has(item)) intersection++;
    }

    const union = s1.size + s2.size - intersection;
    return intersection / union;
  }

  /**
   * Compute embedding (simple implementation)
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
 * Create correlation engine
 */
export function createCorrelationEngine(
  config?: Partial<CorrelationConfig>
): CorrelationEngine {
  const defaultConfig: CorrelationConfig = {
    useWASM: false,  // Set true when WASM ready
    groupByZone: true,
    minSimilarity: 0.7,
    maxTemporalDistance: 5,
    maxPairwiseComparisons: 1000,
    useCivilizationPriors: true,
  };

  return new CorrelationEngine({ ...defaultConfig, ...config });
}
