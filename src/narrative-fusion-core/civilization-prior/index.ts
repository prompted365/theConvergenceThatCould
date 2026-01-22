/**
 * Civilization Prior Index
 *
 * Analog index of timeless narratives for grounding signal processing
 * Extends with Aesop's Fables + The Prophet for archetypal patterns
 */

import { CivilizationPrior } from '../types';
import { ParsedFable, ParsedProphetChapter, parseAllPriors } from './parsers';

export interface CivilizationPriorConfig {
  aesopPath: string;
  prophetPath: string;
  embeddingDimension: number;
  enableCache: boolean;
}

/**
 * Civilization Prior Index
 * Embedding-based search over timeless narratives
 */
export class CivilizationPriorIndex {
  private priors: CivilizationPrior[] = [];
  private config: CivilizationPriorConfig;
  private embeddingCache: Map<string, number[]> = new Map();

  constructor(config: CivilizationPriorConfig) {
    this.config = config;
  }

  /**
   * Ingest Aesop's Fables and The Prophet
   */
  async ingest(): Promise<void> {
    console.log('🏛️  Ingesting Civilization Priors...');
    console.log(`  Aesop's Fables: ${this.config.aesopPath}`);
    console.log(`  The Prophet: ${this.config.prophetPath}`);

    const { fables, prophetChapters } = parseAllPriors({
      aesopPath: this.config.aesopPath,
      prophetPath: this.config.prophetPath,
    });

    // Convert fables to priors
    for (const fable of fables) {
      const prior = await this.fableToPrior(fable);
      this.priors.push(prior);
    }

    // Convert Prophet chapters to priors
    for (const chapter of prophetChapters) {
      const prior = await this.chapterToPrior(chapter);
      this.priors.push(prior);
    }

    console.log(`✓ Ingested ${this.priors.length} civilization priors`);
    console.log(`  Aesop's Fables: ${fables.length}`);
    console.log(`  The Prophet: ${prophetChapters.length}`);
  }

  /**
   * Convert fable to civilization prior
   */
  private async fableToPrior(fable: ParsedFable): Promise<CivilizationPrior> {
    const embedding = await this.computeEmbedding(fable.text);

    return {
      id: `aesop-${this.sanitizeId(fable.title)}`,
      source: 'aesops_fables',
      text: fable.text,
      embedding,
      archetype: fable.archetypes[0],
      narrativePattern: this.extractNarrativePattern(fable),
      motivationMapping: this.inferMotivation(fable.archetypes),
    };
  }

  /**
   * Convert Prophet chapter to civilization prior
   */
  private async chapterToPrior(chapter: ParsedProphetChapter): Promise<CivilizationPrior> {
    const embedding = await this.computeEmbedding(chapter.text);

    return {
      id: `prophet-${this.sanitizeId(chapter.title)}`,
      source: 'the_prophet',
      text: chapter.text,
      embedding,
      archetype: chapter.archetypes[0],
      narrativePattern: `prophet-${chapter.theme}`,
      motivationMapping: this.inferMotivation(chapter.archetypes),
    };
  }

  /**
   * Extract narrative pattern from fable
   */
  private extractNarrativePattern(fable: ParsedFable): string {
    // Common fable patterns
    if (fable.characters.length === 2) {
      return 'dyad-conflict';
    } else if (fable.characters.length > 2) {
      return 'ensemble-moral';
    } else if (fable.title.includes('And His') || fable.title.includes('And Her')) {
      return 'possession-lesson';
    }

    return 'transformation';
  }

  /**
   * Compute text embedding
   * TODO: Replace with actual embedding model (e.g., sentence-transformers)
   */
  private async computeEmbedding(text: string): Promise<number[]> {
    // Check cache
    if (this.config.enableCache && this.embeddingCache.has(text)) {
      return this.embeddingCache.get(text)!;
    }

    // Simple word-frequency based embedding for now
    // In production, use actual transformer model
    const embedding = this.simpleTextEmbedding(text);

    if (this.config.enableCache) {
      this.embeddingCache.set(text, embedding);
    }

    return embedding;
  }

  /**
   * Simple text embedding (word frequency + positional)
   * Replace with actual model in production
   */
  private simpleTextEmbedding(text: string): number[] {
    const dim = this.config.embeddingDimension;
    const embedding = new Array(dim).fill(0);

    // Normalize text
    const words = text.toLowerCase()
      .replace(/[^\w\s]/g, '')
      .split(/\s+/)
      .filter(w => w.length > 2);

    // Word frequency features
    const wordCounts: Record<string, number> = {};
    for (const word of words) {
      wordCounts[word] = (wordCounts[word] || 0) + 1;
    }

    // Hash words to embedding dimensions
    for (const [word, count] of Object.entries(wordCounts)) {
      const hash = this.hashString(word);
      const idx = hash % dim;
      embedding[idx] += count / words.length;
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
   * Simple string hash function
   */
  private hashString(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash);
  }

  /**
   * Infer motivation layers from archetypes
   */
  private inferMotivation(archetypes: string[]): any[] {
    // Import from types
    const MotivationLayer = {
      PRIMITIVE: 'primitive',
      COGNITIVE: 'cognitive',
      SELF_IMAGE: 'self_image',
      SOCIAL: 'social',
      PRESTIGE: 'prestige',
    };

    const motivations: any[] = [];

    const motivationMap: Record<string, string> = {
      'king': MotivationLayer.PRESTIGE,
      'predator': MotivationLayer.PRIMITIVE,
      'trickster': MotivationLayer.COGNITIVE,
      'fool': MotivationLayer.SELF_IMAGE,
      'underdog': MotivationLayer.PRIMITIVE,
      'sage': MotivationLayer.COGNITIVE,
      'seeker': MotivationLayer.COGNITIVE,
      'creator': MotivationLayer.COGNITIVE,
      'caregiver': MotivationLayer.PRIMITIVE,
    };

    for (const archetype of archetypes) {
      const motivation = motivationMap[archetype];
      if (motivation && !motivations.includes(motivation)) {
        motivations.push(motivation);
      }
    }

    return motivations.length > 0 ? motivations : [MotivationLayer.COGNITIVE];
  }

  /**
   * Search for similar priors using cosine similarity
   */
  search(queryEmbedding: number[], topK: number = 5): CivilizationPrior[] {
    const similarities = this.priors.map(prior => ({
      prior,
      similarity: this.cosineSimilarity(queryEmbedding, prior.embedding),
    }));

    // Sort by similarity descending
    similarities.sort((a, b) => b.similarity - a.similarity);

    return similarities.slice(0, topK).map(s => s.prior);
  }

  /**
   * Search by text query
   */
  async searchByText(query: string, topK: number = 5): Promise<CivilizationPrior[]> {
    const queryEmbedding = await this.computeEmbedding(query);
    return this.search(queryEmbedding, topK);
  }

  /**
   * Get prior by ID
   */
  getPriorById(id: string): CivilizationPrior | undefined {
    return this.priors.find(p => p.id === id);
  }

  /**
   * Get all priors by source
   */
  getPriorsBySource(source: 'aesops_fables' | 'the_prophet' | 'custom'): CivilizationPrior[] {
    return this.priors.filter(p => p.source === source);
  }

  /**
   * Get priors by archetype
   */
  getPriorsByArchetype(archetype: string): CivilizationPrior[] {
    return this.priors.filter(p => p.archetype === archetype);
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
   * Sanitize string for ID
   */
  private sanitizeId(str: string): string {
    return str.toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/\s+/g, '-')
      .substring(0, 50);
  }

  /**
   * Get statistics
   */
  getStats(): {
    totalPriors: number;
    aesopFables: number;
    prophetChapters: number;
    uniqueArchetypes: number;
    averageTextLength: number;
  } {
    const aesopFables = this.getPriorsBySource('aesops_fables').length;
    const prophetChapters = this.getPriorsBySource('the_prophet').length;

    const archetypes = new Set(this.priors.map(p => p.archetype).filter(a => a));

    const avgLength = this.priors.reduce((sum, p) => sum + p.text.length, 0) / this.priors.length;

    return {
      totalPriors: this.priors.length,
      aesopFables,
      prophetChapters,
      uniqueArchetypes: archetypes.size,
      averageTextLength: Math.round(avgLength),
    };
  }

  /**
   * Print summary
   */
  printSummary(): void {
    const stats = this.getStats();

    console.log('\n🏛️  Civilization Prior Index Summary');
    console.log('='.repeat(80));
    console.log(`Total Priors: ${stats.totalPriors}`);
    console.log(`  Aesop's Fables: ${stats.aesopFables}`);
    console.log(`  The Prophet: ${stats.prophetChapters}`);
    console.log(`Unique Archetypes: ${stats.uniqueArchetypes}`);
    console.log(`Average Text Length: ${stats.averageTextLength} characters`);
    console.log('='.repeat(80));
  }
}

/**
 * Create and initialize index
 */
export async function createCivilizationPriorIndex(
  config: CivilizationPriorConfig
): Promise<CivilizationPriorIndex> {
  const index = new CivilizationPriorIndex(config);
  await index.ingest();
  return index;
}
