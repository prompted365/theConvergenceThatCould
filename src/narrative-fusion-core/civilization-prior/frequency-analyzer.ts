/**
 * Frequency Analyzer - Narrative Frequency Levers
 *
 * Analyzes sonar frequency data as analog for narrative signal detection
 * Binary classification: Signal (Mine) vs Noise (Rock)
 *
 * Connection: Sonar frequencies distinguish mines from rocks
 *            Narrative frequencies distinguish signal from noise
 */

import * as fs from 'fs';

export interface SonarSample {
  features: number[]; // 60 frequency features
  label: 'R' | 'M'; // Rock or Mine
}

export interface FrequencyAnalysis {
  signalStrength: number; // 0-1, probability of Mine (signal)
  noiseLevel: number; // 0-1, probability of Rock (noise)
  dominantFrequencies: number[]; // Indices of strongest features
  confidence: number;
}

export interface FrequencyAnalyzerConfig {
  useWASM: boolean; // Heavy ML computation in Rust/WASM
  sonarDataPath: string;
  confidenceThreshold: number;
}

/**
 * Frequency Analyzer
 *
 * Applies sonar signal detection principles to narrative processing:
 * - High-frequency patterns = narrative signal (mines)
 * - Low-frequency patterns = background noise (rocks)
 */
export class FrequencyAnalyzer {
  private config: FrequencyAnalyzerConfig;
  private trainingData: SonarSample[] = [];
  private minePatterns: number[][] = []; // Mine frequency patterns
  private rockPatterns: number[][] = []; // Rock frequency patterns

  constructor(config: FrequencyAnalyzerConfig) {
    this.config = config;
  }

  /**
   * Load and train on sonar data
   */
  async train(): Promise<void> {
    console.log('📡 Loading sonar frequency data...');
    console.log(`  Path: ${this.config.sonarDataPath}`);

    const data = this.loadSonarData();

    this.trainingData = data;

    // Separate mine and rock patterns
    for (const sample of data) {
      if (sample.label === 'M') {
        this.minePatterns.push(sample.features);
      } else {
        this.rockPatterns.push(sample.features);
      }
    }

    console.log(`✓ Loaded ${data.length} sonar samples`);
    console.log(`  Mines (signal): ${this.minePatterns.length}`);
    console.log(`  Rocks (noise): ${this.rockPatterns.length}`);
  }

  /**
   * Load sonar data from CSV
   */
  private loadSonarData(): SonarSample[] {
    const content = fs.readFileSync(this.config.sonarDataPath, 'utf-8');
    const lines = content.split('\n').filter(l => l.trim());

    const samples: SonarSample[] = [];

    // Skip header
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      const parts = line.split(',');

      if (parts.length !== 61) continue; // 60 features + 1 label

      const features = parts.slice(0, 60).map(p => parseFloat(p));
      const label = parts[60].trim() as 'R' | 'M';

      samples.push({ features, label });
    }

    return samples;
  }

  /**
   * Analyze frequency pattern
   * Returns signal vs noise classification
   */
  async analyze(features: number[]): Promise<FrequencyAnalysis> {
    if (this.config.useWASM) {
      return this.analyzeWithWASM(features);
    }

    return this.analyzeJS(features);
  }

  /**
   * JavaScript-based analysis
   * Uses k-NN classification
   */
  private async analyzeJS(features: number[]): Promise<FrequencyAnalysis> {
    if (features.length !== 60) {
      throw new Error('Expected 60 frequency features');
    }

    // Find nearest neighbors from both classes
    const mineDistances = this.minePatterns.map(pattern =>
      this.euclideanDistance(features, pattern)
    );

    const rockDistances = this.rockPatterns.map(pattern =>
      this.euclideanDistance(features, pattern)
    );

    // Get k=5 nearest from each class
    const k = 5;
    const nearestMines = mineDistances.slice().sort((a, b) => a - b).slice(0, k);
    const nearestRocks = rockDistances.slice().sort((a, b) => a - b).slice(0, k);

    // Average distances
    const avgMineDistance = nearestMines.reduce((sum, d) => sum + d, 0) / k;
    const avgRockDistance = nearestRocks.reduce((sum, d) => sum + d, 0) / k;

    // Convert distances to probabilities (inverse distance weighting)
    const mineProb = 1 / (1 + avgMineDistance);
    const rockProb = 1 / (1 + avgRockDistance);

    // Normalize
    const total = mineProb + rockProb;
    const signalStrength = mineProb / total;
    const noiseLevel = rockProb / total;

    // Find dominant frequencies (top 5 features by magnitude)
    const dominantFrequencies = features
      .map((val, idx) => ({ idx, val }))
      .sort((a, b) => b.val - a.val)
      .slice(0, 5)
      .map(f => f.idx);

    const confidence = Math.max(signalStrength, noiseLevel);

    return {
      signalStrength,
      noiseLevel,
      dominantFrequencies,
      confidence,
    };
  }

  /**
   * Rust/WASM-based analysis (stub)
   */
  private async analyzeWithWASM(features: number[]): Promise<FrequencyAnalysis> {
    // TODO: Implement WASM module
    //
    // const wasmModule = await import('../../crates/frequency_analyzer/pkg/frequency_analyzer');
    // return wasmModule.analyze(features, this.minePatterns, this.rockPatterns);

    console.warn('WASM frequency analyzer not implemented, falling back to JS');
    return this.analyzeJS(features);
  }

  /**
   * Batch analysis
   */
  async analyzeBatch(samples: number[][]): Promise<FrequencyAnalysis[]> {
    if (this.config.useWASM) {
      return this.analyzeBatchWASM(samples);
    }

    const results: FrequencyAnalysis[] = [];
    for (const sample of samples) {
      results.push(await this.analyzeJS(sample));
    }

    return results;
  }

  /**
   * WASM batch analysis (stub)
   */
  private async analyzeBatchWASM(samples: number[][]): Promise<FrequencyAnalysis[]> {
    console.warn('WASM batch analyzer not implemented, falling back to JS');

    const results: FrequencyAnalysis[] = [];
    for (const sample of samples) {
      results.push(await this.analyzeJS(sample));
    }

    return results;
  }

  /**
   * Euclidean distance between feature vectors
   */
  private euclideanDistance(a: number[], b: number[]): number {
    if (a.length !== b.length) {
      throw new Error('Feature vectors must have same length');
    }

    let sum = 0;
    for (let i = 0; i < a.length; i++) {
      sum += Math.pow(a[i] - b[i], 2);
    }

    return Math.sqrt(sum);
  }

  /**
   * Get frequency statistics from training data
   */
  getFrequencyStats(): {
    mineFeatureMeans: number[];
    rockFeatureMeans: number[];
    discriminativeFeatures: number[]; // Features with largest difference
  } {
    // Calculate means for each feature
    const mineFeatureMeans = this.calculateFeatureMeans(this.minePatterns);
    const rockFeatureMeans = this.calculateFeatureMeans(this.rockPatterns);

    // Find most discriminative features (largest absolute difference)
    const differences = mineFeatureMeans.map((val, idx) =>
      Math.abs(val - rockFeatureMeans[idx])
    );

    const discriminativeFeatures = differences
      .map((diff, idx) => ({ idx, diff }))
      .sort((a, b) => b.diff - a.diff)
      .slice(0, 10)
      .map(f => f.idx);

    return {
      mineFeatureMeans,
      rockFeatureMeans,
      discriminativeFeatures,
    };
  }

  /**
   * Calculate feature means
   */
  private calculateFeatureMeans(patterns: number[][]): number[] {
    if (patterns.length === 0) return [];

    const numFeatures = patterns[0].length;
    const means = new Array(numFeatures).fill(0);

    for (const pattern of patterns) {
      for (let i = 0; i < numFeatures; i++) {
        means[i] += pattern[i];
      }
    }

    for (let i = 0; i < numFeatures; i++) {
      means[i] /= patterns.length;
    }

    return means;
  }

  /**
   * Print analysis summary
   */
  printSummary(): void {
    const stats = this.getFrequencyStats();

    console.log('\n📡 Frequency Analysis Summary');
    console.log('='.repeat(80));
    console.log(`Training Samples: ${this.trainingData.length}`);
    console.log(`  Signal (Mines): ${this.minePatterns.length}`);
    console.log(`  Noise (Rocks): ${this.rockPatterns.length}`);
    console.log(`\nMost Discriminative Frequencies (indices):`);
    console.log(`  ${stats.discriminativeFeatures.join(', ')}`);
    console.log('='.repeat(80));
  }
}

/**
 * Create frequency analyzer
 */
export function createFrequencyAnalyzer(
  config: Partial<FrequencyAnalyzerConfig> = {}
): FrequencyAnalyzer {
  const defaultConfig: FrequencyAnalyzerConfig = {
    useWASM: false, // Set to true when WASM module is ready
    sonarDataPath: '/Users/breydentaylor/Library/Mobile Documents/com~apple~CloudDocs/prompted_llc/prompted_sort_pile/frequencyOfNarrative/11Eleven/sonar_data.csv',
    confidenceThreshold: 0.7,
  };

  return new FrequencyAnalyzer({ ...defaultConfig, ...config });
}
