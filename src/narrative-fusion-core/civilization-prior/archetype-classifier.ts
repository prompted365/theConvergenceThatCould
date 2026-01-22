/**
 * Archetype Classifier
 *
 * ML-based classifier for narrative archetypes
 * Uses civilization priors as training baseline
 *
 * NOTE: Heavy classification can be offloaded to Rust/WASM
 */

import { CivilizationPrior } from '../types';

export interface ArchetypeClassification {
  archetype: string;
  confidence: number;
  supportingPriors: string[]; // IDs of supporting civilization priors
  motivationLayers: string[];
}

export interface ArchetypeClassifierConfig {
  useWASM: boolean; // If true, delegate to Rust/WASM classifier
  confidenceThreshold: number;
  topK: number;
}

/**
 * Archetype Classifier
 * Replaces heuristics with ML-based classification
 */
export class ArchetypeClassifier {
  private config: ArchetypeClassifierConfig;
  private trainingData: CivilizationPrior[] = [];
  private archetypeIndex: Map<string, CivilizationPrior[]> = new Map();

  constructor(config: ArchetypeClassifierConfig) {
    this.config = config;
  }

  /**
   * Train classifier on civilization priors
   */
  train(priors: CivilizationPrior[]): void {
    console.log(`🎓 Training archetype classifier on ${priors.length} priors...`);

    this.trainingData = priors;

    // Build archetype index
    for (const prior of priors) {
      if (!prior.archetype) continue;

      if (!this.archetypeIndex.has(prior.archetype)) {
        this.archetypeIndex.set(prior.archetype, []);
      }

      this.archetypeIndex.get(prior.archetype)!.push(prior);
    }

    console.log(`✓ Trained on ${this.archetypeIndex.size} unique archetypes`);
    for (const [archetype, examples] of this.archetypeIndex.entries()) {
      console.log(`  ${archetype}: ${examples.length} examples`);
    }
  }

  /**
   * Classify text into archetype
   */
  async classify(text: string, embedding: number[]): Promise<ArchetypeClassification> {
    if (this.config.useWASM) {
      return this.classifyWithWASM(text, embedding);
    }

    return this.classifyJS(text, embedding);
  }

  /**
   * JavaScript-based classification
   * Uses k-NN with civilization prior embeddings
   */
  private async classifyJS(text: string, embedding: number[]): Promise<ArchetypeClassification> {
    // Find k-nearest priors
    const similarities = this.trainingData.map(prior => ({
      prior,
      similarity: this.cosineSimilarity(embedding, prior.embedding),
    }));

    // Sort by similarity
    similarities.sort((a, b) => b.similarity - a.similarity);

    // Get top-k
    const topK = similarities.slice(0, this.config.topK);

    // Vote on archetype
    const archetypeVotes: Record<string, { count: number; totalSimilarity: number; priors: string[] }> = {};

    for (const { prior, similarity } of topK) {
      if (!prior.archetype) continue;

      if (!archetypeVotes[prior.archetype]) {
        archetypeVotes[prior.archetype] = {
          count: 0,
          totalSimilarity: 0,
          priors: [],
        };
      }

      archetypeVotes[prior.archetype].count++;
      archetypeVotes[prior.archetype].totalSimilarity += similarity;
      archetypeVotes[prior.archetype].priors.push(prior.id);
    }

    // Find winning archetype
    let bestArchetype = 'unknown';
    let bestScore = 0;

    for (const [archetype, votes] of Object.entries(archetypeVotes)) {
      // Score = average similarity * vote count
      const score = (votes.totalSimilarity / votes.count) * votes.count;
      if (score > bestScore) {
        bestScore = score;
        bestArchetype = archetype;
      }
    }

    const confidence = topK.length > 0
      ? archetypeVotes[bestArchetype]?.totalSimilarity / archetypeVotes[bestArchetype]?.count || 0
      : 0;

    // Get motivation layers from supporting priors
    const supportingPriors = archetypeVotes[bestArchetype]?.priors || [];
    const motivationLayers = this.aggregateMotivations(supportingPriors);

    return {
      archetype: bestArchetype,
      confidence,
      supportingPriors,
      motivationLayers,
    };
  }

  /**
   * Rust/WASM-based classification (stub)
   * TODO: Implement actual WASM classifier
   */
  private async classifyWithWASM(text: string, embedding: number[]): Promise<ArchetypeClassification> {
    // For now, delegate to JS
    // In production, call into Rust/WASM module:
    //
    // const wasmModule = await import('../../crates/archetype_classifier/pkg/archetype_classifier');
    // return wasmModule.classify(text, embedding, this.trainingData);

    console.warn('WASM classifier not implemented, falling back to JS');
    return this.classifyJS(text, embedding);
  }

  /**
   * Aggregate motivation layers from supporting priors
   */
  private aggregateMotivations(priorIds: string[]): string[] {
    const motivations = new Set<string>();

    for (const priorId of priorIds) {
      const prior = this.trainingData.find(p => p.id === priorId);
      if (prior && prior.motivationMapping) {
        for (const motivation of prior.motivationMapping) {
          motivations.add(motivation);
        }
      }
    }

    return Array.from(motivations);
  }

  /**
   * Batch classify multiple texts
   */
  async classifyBatch(
    inputs: Array<{ text: string; embedding: number[] }>
  ): Promise<ArchetypeClassification[]> {
    if (this.config.useWASM) {
      // Batch processing is where WASM really shines
      return this.classifyBatchWASM(inputs);
    }

    // Sequential JS classification
    const results: ArchetypeClassification[] = [];
    for (const input of inputs) {
      results.push(await this.classify(input.text, input.embedding));
    }

    return results;
  }

  /**
   * WASM batch classification (stub)
   */
  private async classifyBatchWASM(
    inputs: Array<{ text: string; embedding: number[] }>
  ): Promise<ArchetypeClassification[]> {
    console.warn('WASM batch classifier not implemented, falling back to JS');

    const results: ArchetypeClassification[] = [];
    for (const input of inputs) {
      results.push(await this.classifyJS(input.text, input.embedding));
    }

    return results;
  }

  /**
   * Cosine similarity
   */
  private cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length) {
      throw new Error('Embedding dimensions must match');
    }

    const dotProduct = a.reduce((sum, val, i) => sum + val * b[i], 0);
    const magA = Math.sqrt(a.reduce((sum, val) => sum + val * val, 0));
    const magB = Math.sqrt(b.reduce((sum, val) => sum + val * val, 0));

    if (magA === 0 || magB === 0) return 0;
    return dotProduct / (magA * magB);
  }

  /**
   * Get archetype examples
   */
  getArchetypeExamples(archetype: string, limit: number = 5): CivilizationPrior[] {
    const examples = this.archetypeIndex.get(archetype) || [];
    return examples.slice(0, limit);
  }

  /**
   * Get all available archetypes
   */
  getAvailableArchetypes(): string[] {
    return Array.from(this.archetypeIndex.keys());
  }

  /**
   * Get training stats
   */
  getStats(): {
    totalTrainingExamples: number;
    archetypes: Record<string, number>;
  } {
    const archetypes: Record<string, number> = {};

    for (const [archetype, examples] of this.archetypeIndex.entries()) {
      archetypes[archetype] = examples.length;
    }

    return {
      totalTrainingExamples: this.trainingData.length,
      archetypes,
    };
  }
}

/**
 * Create archetype classifier
 */
export function createArchetypeClassifier(
  config: Partial<ArchetypeClassifierConfig> = {}
): ArchetypeClassifier {
  const defaultConfig: ArchetypeClassifierConfig = {
    useWASM: false, // Set to true when WASM module is ready
    confidenceThreshold: 0.7,
    topK: 10,
  };

  return new ArchetypeClassifier({ ...defaultConfig, ...config });
}
