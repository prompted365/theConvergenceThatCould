/**
 * Content Hasher for operationTorque Deduplication System
 *
 * Provides multiple hashing strategies for detecting duplicate code and content:
 * - Exact hash: Byte-for-byte identical content
 * - Normalized hash: Whitespace and formatting independent
 * - Semantic hash: Structure-aware hashing for code similarity
 * - Fuzzy hash: For near-duplicate detection
 */

import crypto from 'crypto';
import { promises as fs } from 'fs';
import path from 'path';

export interface HashResult {
  exact: string;           // SHA-256 of exact content
  normalized: string;      // SHA-256 of normalized content
  semantic: string;        // Structure-based hash
  fuzzy: string;          // Simhash for near-duplicate detection
  size: number;           // File/content size in bytes
  timestamp: string;      // When hash was computed
}

export interface HashOptions {
  computeExact?: boolean;
  computeNormalized?: boolean;
  computeSemantic?: boolean;
  computeFuzzy?: boolean;
}

export class ContentHasher {
  private hashCache: Map<string, HashResult> = new Map();
  private readonly cacheSize: number;

  constructor(cacheSize = 10000) {
    this.cacheSize = cacheSize;
  }

  /**
   * Hash file content with all strategies
   */
  async hashFile(
    filePath: string,
    options: HashOptions = { computeExact: true, computeNormalized: true, computeSemantic: true, computeFuzzy: true }
  ): Promise<HashResult> {
    const content = await fs.readFile(filePath, 'utf-8');
    const cacheKey = `file:${filePath}`;

    // Check cache
    const cached = this.hashCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    const result = await this.hashContent(content, options);

    // Cache result
    this.addToCache(cacheKey, result);

    return result;
  }

  /**
   * Hash string content with all strategies
   */
  async hashContent(
    content: string,
    options: HashOptions = { computeExact: true, computeNormalized: true, computeSemantic: true, computeFuzzy: true }
  ): Promise<HashResult> {
    const result: HashResult = {
      exact: '',
      normalized: '',
      semantic: '',
      fuzzy: '',
      size: Buffer.byteLength(content, 'utf-8'),
      timestamp: new Date().toISOString()
    };

    if (options.computeExact !== false) {
      result.exact = this.computeExactHash(content);
    }

    if (options.computeNormalized !== false) {
      result.normalized = this.computeNormalizedHash(content);
    }

    if (options.computeSemantic !== false) {
      result.semantic = this.computeSemanticHash(content);
    }

    if (options.computeFuzzy !== false) {
      result.fuzzy = this.computeFuzzyHash(content);
    }

    return result;
  }

  /**
   * Compute exact SHA-256 hash
   */
  private computeExactHash(content: string): string {
    return crypto
      .createHash('sha256')
      .update(content)
      .digest('hex');
  }

  /**
   * Compute normalized hash (whitespace and formatting independent)
   */
  private computeNormalizedHash(content: string): string {
    const normalized = this.normalizeContent(content);
    return crypto
      .createHash('sha256')
      .update(normalized)
      .digest('hex');
  }

  /**
   * Normalize content for hashing
   * - Remove comments
   * - Normalize whitespace
   * - Remove empty lines
   * - Sort imports (for code)
   */
  private normalizeContent(content: string): string {
    return content
      // Remove single-line comments
      .replace(/\/\/.*$/gm, '')
      // Remove multi-line comments
      .replace(/\/\*[\s\S]*?\*\//g, '')
      // Normalize whitespace
      .replace(/\s+/g, ' ')
      // Remove leading/trailing whitespace from lines
      .split('\n')
      .map(line => line.trim())
      // Remove empty lines
      .filter(line => line.length > 0)
      .join('\n')
      .trim()
      .toLowerCase();
  }

  /**
   * Compute semantic hash based on code structure
   * Extracts key structural elements:
   * - Function/class signatures
   * - Import statements
   * - Type definitions
   * - Variable declarations
   */
  private computeSemanticHash(content: string): string {
    const semanticTokens: string[] = [];

    // Extract imports
    const imports = content.match(/^import\s+.*$/gm) || [];
    semanticTokens.push(...imports.sort());

    // Extract function declarations
    const functions = content.match(/(?:function|async function)\s+\w+\s*\([^)]*\)/g) || [];
    semanticTokens.push(...functions);

    // Extract class declarations
    const classes = content.match(/class\s+\w+(?:\s+extends\s+\w+)?/g) || [];
    semanticTokens.push(...classes);

    // Extract interface/type declarations
    const types = content.match(/(?:interface|type)\s+\w+/g) || [];
    semanticTokens.push(...types);

    // Extract method signatures
    const methods = content.match(/(?:public|private|protected)?\s*(?:async)?\s*\w+\s*\([^)]*\)\s*:/g) || [];
    semanticTokens.push(...methods);

    // Extract const/let/var declarations
    const variables = content.match(/(?:const|let|var)\s+\w+/g) || [];
    semanticTokens.push(...variables);

    const semanticFingerprint = semanticTokens.join('|').toLowerCase();

    return crypto
      .createHash('sha256')
      .update(semanticFingerprint)
      .digest('hex');
  }

  /**
   * Compute fuzzy hash using simhash algorithm
   * Allows detection of near-duplicates (e.g., 80%+ similar)
   */
  private computeFuzzyHash(content: string): string {
    const features = this.extractFeatures(content);
    const hashBits = 256;
    const v = new Array(hashBits).fill(0);

    for (const feature of features) {
      const hash = crypto.createHash('sha256').update(feature).digest();

      for (let i = 0; i < hashBits / 8; i++) {
        const byte = hash[i];
        for (let j = 0; j < 8; j++) {
          const bit = (byte >> j) & 1;
          if (bit === 1) {
            v[i * 8 + j]++;
          } else {
            v[i * 8 + j]--;
          }
        }
      }
    }

    // Convert to final hash
    let simhash = '';
    for (let i = 0; i < hashBits; i++) {
      simhash += v[i] >= 0 ? '1' : '0';
    }

    // Convert binary string to hex
    return BigInt('0b' + simhash).toString(16).padStart(64, '0');
  }

  /**
   * Extract features for fuzzy hashing
   * Uses n-grams and structural tokens
   */
  private extractFeatures(content: string): string[] {
    const features: string[] = [];
    const normalized = content.toLowerCase().replace(/\s+/g, ' ');

    // Character n-grams (trigrams)
    const n = 3;
    for (let i = 0; i < normalized.length - n + 1; i++) {
      features.push(normalized.substring(i, i + n));
    }

    // Word tokens
    const words = normalized.split(/\s+/);
    features.push(...words);

    // Word bigrams
    for (let i = 0; i < words.length - 1; i++) {
      features.push(`${words[i]} ${words[i + 1]}`);
    }

    return features;
  }

  /**
   * Calculate Hamming distance between two fuzzy hashes
   * Lower distance = more similar
   */
  hammingDistance(hash1: string, hash2: string): number {
    if (hash1.length !== hash2.length) {
      throw new Error('Hash lengths must match for Hamming distance');
    }

    // Convert hex to binary
    const bin1 = BigInt('0x' + hash1).toString(2).padStart(256, '0');
    const bin2 = BigInt('0x' + hash2).toString(2).padStart(256, '0');

    let distance = 0;
    for (let i = 0; i < bin1.length; i++) {
      if (bin1[i] !== bin2[i]) {
        distance++;
      }
    }

    return distance;
  }

  /**
   * Calculate similarity percentage between two fuzzy hashes
   * 100% = identical, 0% = completely different
   */
  similarity(hash1: string, hash2: string): number {
    const distance = this.hammingDistance(hash1, hash2);
    const maxDistance = 256; // Hash bit length
    return (1 - distance / maxDistance) * 100;
  }

  /**
   * Batch hash multiple files in parallel
   */
  async hashFiles(
    filePaths: string[],
    options?: HashOptions,
    concurrency = 10
  ): Promise<Map<string, HashResult>> {
    const results = new Map<string, HashResult>();
    const chunks = this.chunkArray(filePaths, concurrency);

    for (const chunk of chunks) {
      const promises = chunk.map(async (filePath) => {
        try {
          const hash = await this.hashFile(filePath, options);
          return { filePath, hash };
        } catch (error) {
          console.error(`Error hashing file ${filePath}:`, error);
          return null;
        }
      });

      const chunkResults = await Promise.all(promises);
      chunkResults
        .filter(r => r !== null)
        .forEach(r => results.set(r!.filePath, r!.hash));
    }

    return results;
  }

  /**
   * Add result to cache with LRU eviction
   */
  private addToCache(key: string, result: HashResult): void {
    // Simple LRU: if cache is full, delete oldest entry
    if (this.hashCache.size >= this.cacheSize) {
      const firstKey = this.hashCache.keys().next().value;
      this.hashCache.delete(firstKey);
    }
    this.hashCache.set(key, result);
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.hashCache.clear();
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): { size: number; maxSize: number; hitRate: number } {
    return {
      size: this.hashCache.size,
      maxSize: this.cacheSize,
      hitRate: 0 // TODO: Track cache hits/misses
    };
  }

  /**
   * Utility: Chunk array into smaller arrays
   */
  private chunkArray<T>(array: T[], chunkSize: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < array.length; i += chunkSize) {
      chunks.push(array.slice(i, i + chunkSize));
    }
    return chunks;
  }

  /**
   * Export hashes to JSON file
   */
  async exportHashes(
    hashes: Map<string, HashResult>,
    outputPath: string
  ): Promise<void> {
    const data = Object.fromEntries(hashes);
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await fs.writeFile(outputPath, JSON.stringify(data, null, 2));
  }

  /**
   * Import hashes from JSON file
   */
  async importHashes(inputPath: string): Promise<Map<string, HashResult>> {
    const data = await fs.readFile(inputPath, 'utf-8');
    const parsed = JSON.parse(data);
    return new Map(Object.entries(parsed));
  }
}

// Singleton instance
let contentHasherInstance: ContentHasher | null = null;

export function getContentHasher(cacheSize?: number): ContentHasher {
  if (!contentHasherInstance) {
    contentHasherInstance = new ContentHasher(cacheSize);
  }
  return contentHasherInstance;
}
