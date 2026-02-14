/**
 * Zone Classifier
 *
 * Classifies signals into narrative zones (OPENER, WASTELAND, MODERN_WORLD, RESOLUTION)
 * Trains on MITO 41-clip dataset from T7 Shield
 *
 * COMPUTE: Uses WASM for heavy ML inference
 */

import { ZoneType } from '../types';
import { emitTelemetry, zoneClassified } from '../telemetry/kafka-emitter';
import * as fs from 'fs';
import * as path from 'path';

export interface ZoneClassification {
  zone: ZoneType;
  confidence: number;
  secondBest?: {
    zone: ZoneType;
    confidence: number;
  };
}

export interface ZoneClassifierConfig {
  useWASM: boolean;              // Offload to Rust/WASM for speed
  mitoDatasetPath: string;       // Path to MITO dataset on T7 Shield
  confidenceThreshold: number;   // Minimum confidence (0.7)
  embeddingDimension: number;    // 128-dim embeddings
}

export interface MITOClip {
  id: string;
  zone: ZoneType;
  audioPath: string;
  features?: number[];           // Pre-computed audio features
  embedding?: number[];          // Pre-computed embedding
}

/**
 * Zone Classifier
 * k-NN classifier trained on MITO dataset
 */
export class ZoneClassifier {
  private config: ZoneClassifierConfig;
  private trainingData: MITOClip[] = [];
  private zoneIndex: Map<ZoneType, MITOClip[]> = new Map();

  constructor(config: ZoneClassifierConfig) {
    this.config = config;
  }

  /**
   * Train on MITO dataset
   * Loads 41 clips from T7 Shield
   */
  async train(): Promise<void> {
    console.log('🎓 Training Zone Classifier on MITO dataset...');
    console.log(`  Dataset: ${this.config.mitoDatasetPath}`);

    // Check if T7 Shield is mounted
    if (!fs.existsSync(this.config.mitoDatasetPath)) {
      throw new Error(
        `MITO dataset not found at ${this.config.mitoDatasetPath}\n` +
        'Ensure T7 Shield is mounted at /Volumes/T7 Shield/'
      );
    }

    // Load MITO clips
    const clips = await this.loadMITODataset();

    this.trainingData = clips;

    // Build zone index
    for (const clip of clips) {
      if (!this.zoneIndex.has(clip.zone)) {
        this.zoneIndex.set(clip.zone, []);
      }
      this.zoneIndex.get(clip.zone)!.push(clip);
    }

    console.log(`✓ Trained on ${clips.length} MITO clips`);
    for (const [zone, examples] of this.zoneIndex.entries()) {
      console.log(`  ${zone}: ${examples.length} clips`);
    }
  }

  /**
   * Load MITO dataset from T7 Shield
   */
  private async loadMITODataset(): Promise<MITOClip[]> {
    const clips: MITOClip[] = [];

    // MITO dataset structure (from MODEL_LOCATION.md):
    // /Volumes/T7 Shield/audioXWorkBench/AudioX/mito/
    //   opener/
    //   wasteland/
    //   modern_world/
    //   eesystem/

    const zoneMap: Record<string, ZoneType> = {
      'opener': ZoneType.OPENER,
      'wasteland': ZoneType.WASTELAND,
      'modern_world': ZoneType.MODERN_WORLD,
      'eesystem': ZoneType.RESOLUTION,
    };

    for (const [zoneName, zoneType] of Object.entries(zoneMap)) {
      const zonePath = path.join(this.config.mitoDatasetPath, zoneName);

      if (!fs.existsSync(zonePath)) {
        console.warn(`⚠️  Zone directory not found: ${zonePath}`);
        continue;
      }

      const files = fs.readdirSync(zonePath).filter(f =>
        f.endsWith('.wav') || f.endsWith('.mp3') || f.endsWith('.flac')
      );

      for (const file of files) {
        const audioPath = path.join(zonePath, file);
        const clipId = `mito-${zoneName}-${path.basename(file, path.extname(file))}`;

        // Pre-compute embedding for training
        const embedding = await this.computeEmbedding(audioPath);

        clips.push({
          id: clipId,
          zone: zoneType,
          audioPath,
          embedding,
        });
      }
    }

    if (clips.length === 0) {
      throw new Error('No MITO clips found. Check dataset path.');
    }

    return clips;
  }

  /**
   * Classify signal into zone
   */
  async classify(
    audioFeatures: number[],
    venture?: string
  ): Promise<ZoneClassification> {
    if (this.config.useWASM) {
      return this.classifyWithWASM(audioFeatures);
    }

    return this.classifyJS(audioFeatures, venture);
  }

  /**
   * JavaScript k-NN classification
   */
  private async classifyJS(
    audioFeatures: number[],
    venture?: string
  ): Promise<ZoneClassification> {
    // Compute embedding from audio features
    const embedding = this.audioFeaturesToEmbedding(audioFeatures);

    // Find k=5 nearest MITO clips
    const k = 5;
    const distances = this.trainingData.map(clip => ({
      clip,
      distance: this.euclideanDistance(embedding, clip.embedding || []),
    }));

    distances.sort((a, b) => a.distance - b.distance);
    const nearest = distances.slice(0, k);

    // Vote on zone
    const zoneVotes: Record<string, number> = {};

    for (const { clip, distance } of nearest) {
      const vote = 1 / (1 + distance); // Inverse distance weighting
      zoneVotes[clip.zone] = (zoneVotes[clip.zone] || 0) + vote;
    }

    // Find winner
    let bestZone = ZoneType.UNKNOWN;
    let bestScore = 0;

    for (const [zone, score] of Object.entries(zoneVotes)) {
      if (score > bestScore) {
        bestScore = score;
        bestZone = zone as ZoneType;
      }
    }

    const confidence = bestScore / k;

    // Find second best
    let secondBestZone = ZoneType.UNKNOWN;
    let secondBestScore = 0;

    for (const [zone, score] of Object.entries(zoneVotes)) {
      if (zone !== bestZone && score > secondBestScore) {
        secondBestScore = score;
        secondBestZone = zone as ZoneType;
      }
    }

    return {
      zone: bestZone,
      confidence,
      secondBest: secondBestScore > 0 ? {
        zone: secondBestZone,
        confidence: secondBestScore / k,
      } : undefined,
    };
  }

  /**
   * WASM classification (stub)
   */
  private async classifyWithWASM(audioFeatures: number[]): Promise<ZoneClassification> {
    // TODO: Implement WASM module
    //
    // const wasmModule = await import('../../crates/zone_classifier/pkg/zone_classifier');
    // return wasmModule.classify(audioFeatures, this.trainingData);

    console.warn('WASM zone classifier not implemented, falling back to JS');
    return this.classifyJS(audioFeatures);
  }

  /**
   * Batch classification
   */
  async classifyBatch(
    samples: Array<{ features: number[]; venture?: string }>
  ): Promise<ZoneClassification[]> {
    if (this.config.useWASM) {
      return this.classifyBatchWASM(samples);
    }

    // Sequential JS classification
    const results: ZoneClassification[] = [];
    for (const sample of samples) {
      results.push(await this.classifyJS(sample.features, sample.venture));
    }

    return results;
  }

  /**
   * WASM batch classification (stub)
   */
  private async classifyBatchWASM(
    samples: Array<{ features: number[]; venture?: string }>
  ): Promise<ZoneClassification[]> {
    console.warn('WASM batch classifier not implemented, falling back to JS');

    const results: ZoneClassification[] = [];
    for (const sample of samples) {
      results.push(await this.classifyJS(sample.features, sample.venture));
    }

    return results;
  }

  /**
   * Compute embedding from audio file
   * In production, use actual audio processing
   */
  private async computeEmbedding(audioPath: string): Promise<number[]> {
    // Stub: Random embedding for now
    // In production, extract mel-spectogram features, apply CNN, etc.

    const embedding = new Array(this.config.embeddingDimension).fill(0);

    // Hash file path to seed deterministic random
    const hash = this.hashString(audioPath);
    const random = this.seededRandom(hash);

    for (let i = 0; i < embedding.length; i++) {
      embedding[i] = random();
    }

    // Normalize
    const magnitude = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
    if (magnitude > 0) {
      for (let i = 0; i < embedding.length; i++) {
        embedding[i] /= magnitude;
      }
    }

    return embedding;
  }

  /**
   * Convert audio features to embedding
   */
  private audioFeaturesToEmbedding(features: number[]): number[] {
    // Simple feature reduction
    // In production, use actual learned projection

    const embedding = new Array(this.config.embeddingDimension).fill(0);

    for (let i = 0; i < features.length; i++) {
      const idx = i % embedding.length;
      embedding[idx] += features[i];
    }

    // Normalize
    const magnitude = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
    if (magnitude > 0) {
      for (let i = 0; i < embedding.length; i++) {
        embedding[i] /= magnitude;
      }
    }

    return embedding;
  }

  /**
   * Euclidean distance
   */
  private euclideanDistance(a: number[], b: number[]): number {
    if (a.length !== b.length) {
      throw new Error('Embeddings must have same dimension');
    }

    let sum = 0;
    for (let i = 0; i < a.length; i++) {
      sum += Math.pow(a[i] - b[i], 2);
    }

    return Math.sqrt(sum);
  }

  /**
   * Hash string to number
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

  /**
   * Seeded random number generator
   */
  private seededRandom(seed: number): () => number {
    let state = seed;
    return () => {
      state = (state * 9301 + 49297) % 233280;
      return state / 233280;
    };
  }

  /**
   * Get training statistics
   */
  getStats(): {
    totalClips: number;
    zones: Record<string, number>;
  } {
    const zones: Record<string, number> = {};

    for (const [zone, clips] of this.zoneIndex.entries()) {
      zones[zone] = clips.length;
    }

    return {
      totalClips: this.trainingData.length,
      zones,
    };
  }
}

/**
 * Create zone classifier
 */
export function createZoneClassifier(
  config?: Partial<ZoneClassifierConfig>
): ZoneClassifier {
  const defaultConfig: ZoneClassifierConfig = {
    useWASM: false,  // Set true when WASM module ready
    mitoDatasetPath: '/Volumes/T7 Shield/audioXWorkBench/AudioX/mito',
    confidenceThreshold: 0.7,
    embeddingDimension: 128,
  };

  return new ZoneClassifier({ ...defaultConfig, ...config });
}
