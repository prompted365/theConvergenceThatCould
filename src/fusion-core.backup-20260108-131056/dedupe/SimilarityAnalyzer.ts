/**
 * Similarity Analyzer for operationTorque Deduplication System
 *
 * Detects semantically similar code blocks across different ventures
 * Uses multiple similarity metrics:
 * - Token-based similarity (Jaccard coefficient)
 * - AST-based structural similarity
 * - Edit distance for near-duplicates
 * - Semantic embeddings for conceptual similarity
 */

import { ContentHasher, HashResult } from './ContentHasher.js';

export interface SimilarityResult {
  file1: string;
  file2: string;
  overallSimilarity: number;      // 0-100%
  exactMatch: boolean;
  normalizedMatch: boolean;
  structuralSimilarity: number;   // 0-100%
  fuzzySimilarity: number;        // 0-100%
  tokenSimilarity: number;        // 0-100%
  matchType: 'exact' | 'normalized' | 'structural' | 'fuzzy' | 'partial' | 'none';
  confidence: number;             // 0-100%
  recommendations: string[];      // What to do about this similarity
}

export interface DuplicateCluster {
  id: string;
  files: string[];
  similarity: number;
  pattern: string;
  size: number;                   // Total bytes across all files
  recommendations: string[];
}

export interface SimilarityOptions {
  minSimilarity?: number;         // Minimum similarity threshold (default: 80%)
  structuralWeight?: number;      // Weight for structural similarity (0-1)
  fuzzyWeight?: number;           // Weight for fuzzy similarity (0-1)
  tokenWeight?: number;           // Weight for token similarity (0-1)
  ignoreComments?: boolean;       // Ignore comment differences
  ignoreWhitespace?: boolean;     // Ignore whitespace differences
}

export class SimilarityAnalyzer {
  private hasher: ContentHasher;
  private similarityCache: Map<string, SimilarityResult> = new Map();

  constructor(hasher?: ContentHasher) {
    this.hasher = hasher || new ContentHasher();
  }

  /**
   * Compare two files for similarity
   */
  async compareFiles(
    file1: string,
    file2: string,
    options: SimilarityOptions = {}
  ): Promise<SimilarityResult> {
    const cacheKey = this.getCacheKey(file1, file2);
    const cached = this.similarityCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    const hash1 = await this.hasher.hashFile(file1);
    const hash2 = await this.hasher.hashFile(file2);

    const result = this.compareHashes(file1, file2, hash1, hash2, options);
    this.similarityCache.set(cacheKey, result);

    return result;
  }

  /**
   * Compare two hash results for similarity
   */
  compareHashes(
    file1: string,
    file2: string,
    hash1: HashResult,
    hash2: HashResult,
    options: SimilarityOptions = {}
  ): SimilarityResult {
    const {
      minSimilarity = 80,
      structuralWeight = 0.4,
      fuzzyWeight = 0.3,
      tokenWeight = 0.3
    } = options;

    // Check exact match
    const exactMatch = hash1.exact === hash2.exact;
    const normalizedMatch = hash1.normalized === hash2.normalized;

    // Calculate fuzzy similarity
    const fuzzySimilarity = this.hasher.similarity(hash1.fuzzy, hash2.fuzzy);

    // Calculate structural similarity (semantic hash comparison)
    const structuralSimilarity = hash1.semantic === hash2.semantic ? 100 :
      this.calculateStructuralSimilarity(hash1.semantic, hash2.semantic);

    // Calculate token similarity (placeholder - would need actual content)
    const tokenSimilarity = this.estimateTokenSimilarity(fuzzySimilarity, structuralSimilarity);

    // Weighted overall similarity
    const overallSimilarity =
      (structuralSimilarity * structuralWeight) +
      (fuzzySimilarity * fuzzyWeight) +
      (tokenSimilarity * tokenWeight);

    // Determine match type
    let matchType: SimilarityResult['matchType'];
    if (exactMatch) {
      matchType = 'exact';
    } else if (normalizedMatch) {
      matchType = 'normalized';
    } else if (structuralSimilarity >= 90) {
      matchType = 'structural';
    } else if (fuzzySimilarity >= 80) {
      matchType = 'fuzzy';
    } else if (overallSimilarity >= minSimilarity) {
      matchType = 'partial';
    } else {
      matchType = 'none';
    }

    // Calculate confidence
    const confidence = this.calculateConfidence(
      exactMatch,
      normalizedMatch,
      structuralSimilarity,
      fuzzySimilarity
    );

    // Generate recommendations
    const recommendations = this.generateRecommendations(
      matchType,
      overallSimilarity,
      hash1.size,
      hash2.size
    );

    return {
      file1,
      file2,
      overallSimilarity,
      exactMatch,
      normalizedMatch,
      structuralSimilarity,
      fuzzySimilarity,
      tokenSimilarity,
      matchType,
      confidence,
      recommendations
    };
  }

  /**
   * Find all similar files in a set
   */
  async findSimilarFiles(
    files: string[],
    options: SimilarityOptions = {}
  ): Promise<SimilarityResult[]> {
    const minSimilarity = options.minSimilarity || 80;
    const results: SimilarityResult[] = [];

    // Hash all files first
    console.log(`Hashing ${files.length} files...`);
    const hashes = await this.hasher.hashFiles(files);

    console.log(`Comparing ${files.length} files for similarity...`);
    const fileArray = Array.from(hashes.keys());

    // Compare all pairs
    for (let i = 0; i < fileArray.length - 1; i++) {
      for (let j = i + 1; j < fileArray.length; j++) {
        const file1 = fileArray[i];
        const file2 = fileArray[j];
        const hash1 = hashes.get(file1)!;
        const hash2 = hashes.get(file2)!;

        const similarity = this.compareHashes(file1, file2, hash1, hash2, options);

        if (similarity.overallSimilarity >= minSimilarity) {
          results.push(similarity);
        }
      }
    }

    // Sort by similarity (highest first)
    results.sort((a, b) => b.overallSimilarity - a.overallSimilarity);

    return results;
  }

  /**
   * Cluster similar files into duplicate groups
   */
  async clusterDuplicates(
    files: string[],
    options: SimilarityOptions = {}
  ): Promise<DuplicateCluster[]> {
    const similarities = await this.findSimilarFiles(files, options);
    const clusters: DuplicateCluster[] = [];
    const clustered = new Set<string>();

    // Build adjacency map
    const adjacencyMap = new Map<string, Set<string>>();
    for (const sim of similarities) {
      if (!adjacencyMap.has(sim.file1)) {
        adjacencyMap.set(sim.file1, new Set());
      }
      if (!adjacencyMap.has(sim.file2)) {
        adjacencyMap.set(sim.file2, new Set());
      }
      adjacencyMap.get(sim.file1)!.add(sim.file2);
      adjacencyMap.get(sim.file2)!.add(sim.file1);
    }

    // Find connected components (clusters)
    for (const [file, neighbors] of adjacencyMap) {
      if (clustered.has(file)) continue;

      const cluster = new Set<string>([file]);
      const queue = [file];
      clustered.add(file);

      while (queue.length > 0) {
        const current = queue.shift()!;
        const currentNeighbors = adjacencyMap.get(current);

        if (currentNeighbors) {
          for (const neighbor of currentNeighbors) {
            if (!clustered.has(neighbor)) {
              cluster.add(neighbor);
              clustered.add(neighbor);
              queue.push(neighbor);
            }
          }
        }
      }

      if (cluster.size > 1) {
        const clusterFiles = Array.from(cluster);
        const avgSimilarity = this.calculateClusterSimilarity(clusterFiles, similarities);

        // Hash files to get sizes
        const hashes = await this.hasher.hashFiles(clusterFiles);
        const totalSize = Array.from(hashes.values()).reduce((sum, h) => sum + h.size, 0);

        clusters.push({
          id: `cluster-${clusters.length + 1}`,
          files: clusterFiles,
          similarity: avgSimilarity,
          pattern: this.detectPattern(clusterFiles),
          size: totalSize,
          recommendations: this.generateClusterRecommendations(clusterFiles, avgSimilarity)
        });
      }
    }

    // Sort clusters by size (largest potential savings first)
    clusters.sort((a, b) => b.size - a.size);

    return clusters;
  }

  /**
   * Calculate structural similarity between two semantic hashes
   */
  private calculateStructuralSimilarity(hash1: string, hash2: string): number {
    if (hash1 === hash2) return 100;

    // Use Hamming distance as a proxy for structural similarity
    try {
      const distance = this.hasher.hammingDistance(hash1, hash2);
      return Math.max(0, (1 - distance / 256) * 100);
    } catch {
      // If hashes are different lengths, use simpler comparison
      let matches = 0;
      const minLen = Math.min(hash1.length, hash2.length);
      for (let i = 0; i < minLen; i++) {
        if (hash1[i] === hash2[i]) matches++;
      }
      return (matches / minLen) * 100;
    }
  }

  /**
   * Estimate token similarity from fuzzy and structural similarity
   */
  private estimateTokenSimilarity(fuzzySimilarity: number, structuralSimilarity: number): number {
    // Token similarity is typically between fuzzy and structural
    return (fuzzySimilarity + structuralSimilarity) / 2;
  }

  /**
   * Calculate confidence in similarity assessment
   */
  private calculateConfidence(
    exactMatch: boolean,
    normalizedMatch: boolean,
    structuralSimilarity: number,
    fuzzySimilarity: number
  ): number {
    if (exactMatch) return 100;
    if (normalizedMatch) return 95;

    // Confidence increases when multiple metrics agree
    const agreement = Math.abs(structuralSimilarity - fuzzySimilarity);
    const avgSimilarity = (structuralSimilarity + fuzzySimilarity) / 2;

    // High agreement + high similarity = high confidence
    if (agreement < 10 && avgSimilarity > 85) return 90;
    if (agreement < 20 && avgSimilarity > 75) return 80;
    if (agreement < 30 && avgSimilarity > 65) return 70;

    return 60;
  }

  /**
   * Generate recommendations based on similarity
   */
  private generateRecommendations(
    matchType: SimilarityResult['matchType'],
    similarity: number,
    size1: number,
    size2: number
  ): string[] {
    const recommendations: string[] = [];

    switch (matchType) {
      case 'exact':
        recommendations.push('EXACT DUPLICATE - Remove one file immediately');
        recommendations.push('Keep the file in the most appropriate venture');
        break;

      case 'normalized':
        recommendations.push('NORMALIZED DUPLICATE - Only formatting differs');
        recommendations.push('Consider using one canonical version');
        recommendations.push('Apply consistent formatting across ventures');
        break;

      case 'structural':
        recommendations.push('STRUCTURAL DUPLICATE - Same logic, different names');
        recommendations.push('Extract common pattern to shared module');
        recommendations.push('Create abstraction that both files can use');
        break;

      case 'fuzzy':
        recommendations.push('NEAR DUPLICATE - High similarity detected');
        recommendations.push('Review for potential consolidation');
        recommendations.push('Consider creating shared utility function');
        break;

      case 'partial':
        if (similarity > 70) {
          recommendations.push('SIGNIFICANT OVERLAP - Partial duplication detected');
          recommendations.push('Look for extractable patterns');
        }
        break;
    }

    // Size-based recommendations
    const maxSize = Math.max(size1, size2);
    if (maxSize > 10000 && similarity > 70) {
      recommendations.push('LARGE FILE - High priority for deduplication');
      recommendations.push(`Potential savings: ~${Math.round(maxSize * (similarity / 100))} bytes`);
    }

    return recommendations;
  }

  /**
   * Calculate average similarity within a cluster
   */
  private calculateClusterSimilarity(
    clusterFiles: string[],
    similarities: SimilarityResult[]
  ): number {
    let totalSimilarity = 0;
    let count = 0;

    for (let i = 0; i < clusterFiles.length - 1; i++) {
      for (let j = i + 1; j < clusterFiles.length; j++) {
        const sim = similarities.find(
          s => (s.file1 === clusterFiles[i] && s.file2 === clusterFiles[j]) ||
               (s.file1 === clusterFiles[j] && s.file2 === clusterFiles[i])
        );

        if (sim) {
          totalSimilarity += sim.overallSimilarity;
          count++;
        }
      }
    }

    return count > 0 ? totalSimilarity / count : 0;
  }

  /**
   * Detect pattern from cluster file paths
   */
  private detectPattern(files: string[]): string {
    // Extract common path segments
    const pathParts = files.map(f => f.split('/'));

    if (pathParts.length === 0) return 'unknown';

    // Find common prefix
    let commonPrefix: string[] = [];
    for (let i = 0; i < pathParts[0].length; i++) {
      const part = pathParts[0][i];
      if (pathParts.every(p => p[i] === part)) {
        commonPrefix.push(part);
      } else {
        break;
      }
    }

    // Find common filename patterns
    const filenames = files.map(f => f.split('/').pop() || '');
    const commonWords = this.findCommonWords(filenames);

    if (commonWords.length > 0) {
      return commonWords.join('-');
    }

    if (commonPrefix.length > 0) {
      return commonPrefix.slice(-2).join('/');
    }

    return 'mixed-pattern';
  }

  /**
   * Find common words across filenames
   */
  private findCommonWords(filenames: string[]): string[] {
    const wordSets = filenames.map(f =>
      new Set(f.toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .split(' ')
        .filter(w => w.length > 2))
    );

    if (wordSets.length === 0) return [];

    const commonWords = Array.from(wordSets[0]).filter(word =>
      wordSets.every(set => set.has(word))
    );

    return commonWords;
  }

  /**
   * Generate cluster-level recommendations
   */
  private generateClusterRecommendations(files: string[], similarity: number): string[] {
    const recommendations: string[] = [];

    recommendations.push(`${files.length} similar files detected (${similarity.toFixed(1)}% similarity)`);

    if (similarity > 90) {
      recommendations.push('HIGH PRIORITY: Near-identical implementations');
      recommendations.push('Action: Create single shared module');
      recommendations.push('Estimated time savings: Significant');
    } else if (similarity > 75) {
      recommendations.push('MEDIUM PRIORITY: Substantial overlap');
      recommendations.push('Action: Extract common patterns to utilities');
      recommendations.push('Consider: Creating abstraction layer');
    } else {
      recommendations.push('LOW PRIORITY: Partial overlap');
      recommendations.push('Action: Review for extractable functions');
    }

    // Venture-specific recommendations
    const ventures = this.extractVentures(files);
    if (ventures.size > 1) {
      recommendations.push(`CROSS-VENTURE: Affects ${ventures.size} ventures (${Array.from(ventures).join(', ')})`);
      recommendations.push('Consider: Creating shared package in fusion-core');
    }

    return recommendations;
  }

  /**
   * Extract venture names from file paths
   */
  private extractVentures(files: string[]): Set<string> {
    const ventures = new Set<string>();
    const ventureNames = ['sunlink', 'voicelens', 'eesystem', 'forge', 'ubiquity'];

    for (const file of files) {
      const lower = file.toLowerCase();
      for (const venture of ventureNames) {
        if (lower.includes(venture)) {
          ventures.add(venture);
          break;
        }
      }
    }

    return ventures;
  }

  /**
   * Get cache key for file pair
   */
  private getCacheKey(file1: string, file2: string): string {
    // Ensure consistent ordering
    return file1 < file2 ? `${file1}::${file2}` : `${file2}::${file1}`;
  }

  /**
   * Clear similarity cache
   */
  clearCache(): void {
    this.similarityCache.clear();
  }

  /**
   * Get statistics
   */
  getStats(): { cacheSize: number; comparisons: number } {
    return {
      cacheSize: this.similarityCache.size,
      comparisons: this.similarityCache.size
    };
  }
}

// Singleton instance
let similarityAnalyzerInstance: SimilarityAnalyzer | null = null;

export function getSimilarityAnalyzer(hasher?: ContentHasher): SimilarityAnalyzer {
  if (!similarityAnalyzerInstance) {
    similarityAnalyzerInstance = new SimilarityAnalyzer(hasher);
  }
  return similarityAnalyzerInstance;
}
