/**
 * Pattern Matcher for operationTorque
 *
 * Fuzzy matching engine that finds similar patterns across ventures.
 * Enables "solve once, apply everywhere" by identifying when patterns
 * from one venture can be applied to another.
 *
 * Performance requirement: < 100ms for pattern matching
 */

import { EventEmitter } from 'events';
import { Pattern, PatternType, PatternOccurrence } from './PatternDetector.js';
import { Venture } from '../context/ContextPersistence.js';
import { StreamSignal } from '../correlate/types.js';

// ============================================================================
// MATCHING TYPES
// ============================================================================

export interface PatternMatch {
  pattern1: Pattern;
  pattern2: Pattern;
  similarity: number;  // 0-1
  matchType: MatchType;
  matchDetails: MatchDetails;
  crossVenture: boolean;
  applicability: number;  // 0-1, how applicable pattern1 is to pattern2's context
}

export type MatchType =
  | 'exact'           // Nearly identical patterns
  | 'similar'         // Similar with minor variations
  | 'related'         // Related but with differences
  | 'analogous';      // Analogous patterns from different domains

export interface MatchDetails {
  // What matches
  matchingCharacteristics: string[];

  // What differs
  differences: string[];

  // Confidence in match
  confidence: number;

  // Specific similarities
  similarities: {
    participants?: number;      // 0-1
    artifacts?: number;         // 0-1
    temporal?: number;          // 0-1
    content?: number;           // 0-1
    outcomes?: number;          // 0-1
  };
}

export interface MatchingConfig {
  // Similarity thresholds
  exactThreshold: number;
  similarThreshold: number;
  relatedThreshold: number;

  // Fuzzy matching settings
  fuzzyNameMatch: boolean;
  fuzzyTimeMatch: boolean;
  fuzzyContentMatch: boolean;

  // Cross-venture matching
  enableCrossVenture: boolean;
  ventureWeights: Map<Venture, number>;

  // Performance
  maxMatchesPerPattern: number;
  cacheResults: boolean;
}

// ============================================================================
// PATTERN MATCHER
// ============================================================================

export class PatternMatcher extends EventEmitter {
  private config: MatchingConfig;
  private matchCache: Map<string, PatternMatch[]> = new Map();

  // Performance tracking
  private stats = {
    totalMatches: 0,
    avgMatchTime: 0,
    cacheHits: 0,
    cacheMisses: 0
  };

  constructor(config?: Partial<MatchingConfig>) {
    super();

    this.config = {
      exactThreshold: config?.exactThreshold || 0.9,
      similarThreshold: config?.similarThreshold || 0.7,
      relatedThreshold: config?.relatedThreshold || 0.5,
      fuzzyNameMatch: config?.fuzzyNameMatch !== false,
      fuzzyTimeMatch: config?.fuzzyTimeMatch !== false,
      fuzzyContentMatch: config?.fuzzyContentMatch !== false,
      enableCrossVenture: config?.enableCrossVenture !== false,
      ventureWeights: config?.ventureWeights || new Map(),
      maxMatchesPerPattern: config?.maxMatchesPerPattern || 10,
      cacheResults: config?.cacheResults !== false
    };
  }

  /**
   * Find matches for a pattern
   * Performance requirement: < 100ms
   */
  async findMatches(
    pattern: Pattern,
    candidates: Pattern[],
    options?: {
      minSimilarity?: number;
      crossVentureOnly?: boolean;
      sameVentureOnly?: boolean;
    }
  ): Promise<PatternMatch[]> {
    const startTime = Date.now();

    try {
      // Check cache
      const cacheKey = this.getCacheKey(pattern, options);
      if (this.config.cacheResults && this.matchCache.has(cacheKey)) {
        this.stats.cacheHits++;
        return this.matchCache.get(cacheKey)!;
      }

      this.stats.cacheMisses++;

      // Filter candidates
      let filtered = candidates.filter(c => c.id !== pattern.id);

      if (options?.crossVentureOnly) {
        filtered = filtered.filter(c =>
          !this.shareVentures(pattern.ventures, c.ventures)
        );
      }

      if (options?.sameVentureOnly) {
        filtered = filtered.filter(c =>
          this.shareVentures(pattern.ventures, c.ventures)
        );
      }

      // Calculate matches
      const matches: PatternMatch[] = [];

      for (const candidate of filtered) {
        const match = this.calculateMatch(pattern, candidate);

        if (match.similarity >= (options?.minSimilarity || this.config.relatedThreshold)) {
          matches.push(match);
        }
      }

      // Sort by similarity
      matches.sort((a, b) => b.similarity - a.similarity);

      // Limit results
      const limited = matches.slice(0, this.config.maxMatchesPerPattern);

      // Cache results
      if (this.config.cacheResults) {
        this.matchCache.set(cacheKey, limited);
      }

      // Update stats
      const matchTime = Date.now() - startTime;
      this.updateStats(matchTime);

      if (matchTime > 100) {
        console.warn(`[PatternMatcher] Slow matching: ${matchTime}ms`);
      }

      return limited;
    } catch (error) {
      console.error('[PatternMatcher] Matching failed:', error);
      throw error;
    }
  }

  /**
   * Find cross-venture patterns that could be applied elsewhere
   */
  async findCrossVentureOpportunities(
    patterns: Pattern[],
    targetVenture?: Venture
  ): Promise<Array<{
    sourcePattern: Pattern;
    targetVenture: Venture;
    applicability: number;
    recommendations: string[];
  }>> {
    const opportunities: Array<{
      sourcePattern: Pattern;
      targetVenture: Venture;
      applicability: number;
      recommendations: string[];
    }> = [];

    // Group patterns by venture
    const venturePatterns = this.groupByVenture(patterns);

    for (const [venture, venturePatternList] of venturePatterns) {
      if (targetVenture && venture !== targetVenture) continue;

      // Find patterns from other ventures that could apply here
      for (const pattern of patterns) {
        if (pattern.ventures.includes(venture)) continue;

        const applicability = this.calculateApplicability(pattern, venture, venturePatternList);

        if (applicability >= 0.6) {
          opportunities.push({
            sourcePattern: pattern,
            targetVenture: venture,
            applicability,
            recommendations: this.generateApplicationRecommendations(pattern, venture)
          });
        }
      }
    }

    return opportunities.sort((a, b) => b.applicability - a.applicability);
  }

  /**
   * Match a signal against known patterns
   */
  async matchSignalToPatterns(
    signal: StreamSignal,
    patterns: Pattern[]
  ): Promise<Array<{
    pattern: Pattern;
    similarity: number;
    confidence: number;
  }>> {
    const matches: Array<{
      pattern: Pattern;
      similarity: number;
      confidence: number;
    }> = [];

    for (const pattern of patterns) {
      const similarity = this.calculateSignalPatternSimilarity(signal, pattern);

      if (similarity >= this.config.relatedThreshold) {
        matches.push({
          pattern,
          similarity,
          confidence: similarity * pattern.metrics.confidence
        });
      }
    }

    return matches.sort((a, b) => b.confidence - a.confidence);
  }

  /**
   * Find similar patterns within a single venture
   */
  async findSimilarPatterns(
    pattern: Pattern,
    patterns: Pattern[],
    venture?: Venture
  ): Promise<PatternMatch[]> {
    return this.findMatches(pattern, patterns, {
      sameVentureOnly: venture !== undefined,
      minSimilarity: this.config.similarThreshold
    });
  }

  /**
   * Find analogous patterns from different ventures
   */
  async findAnalogousPatterns(
    pattern: Pattern,
    patterns: Pattern[]
  ): Promise<PatternMatch[]> {
    return this.findMatches(pattern, patterns, {
      crossVentureOnly: true,
      minSimilarity: this.config.relatedThreshold
    });
  }

  /**
   * Get performance statistics
   */
  getStats() {
    return {
      ...this.stats,
      cacheSize: this.matchCache.size,
      cacheHitRate: this.stats.cacheHits / (this.stats.cacheHits + this.stats.cacheMisses) || 0
    };
  }

  /**
   * Clear match cache
   */
  clearCache(): void {
    this.matchCache.clear();
  }

  // === Private Helper Methods ===

  /**
   * Calculate match between two patterns
   */
  private calculateMatch(pattern1: Pattern, pattern2: Pattern): PatternMatch {
    const similarities = {
      participants: this.calculateParticipantSimilarity(pattern1, pattern2),
      artifacts: this.calculateArtifactSimilarity(pattern1, pattern2),
      temporal: this.calculateTemporalSimilarity(pattern1, pattern2),
      content: this.calculateContentSimilarity(pattern1, pattern2),
      outcomes: this.calculateOutcomeSimilarity(pattern1, pattern2)
    };

    // Weighted average
    const similarity =
      similarities.participants * 0.2 +
      similarities.artifacts * 0.2 +
      similarities.temporal * 0.15 +
      similarities.content * 0.3 +
      similarities.outcomes * 0.15;

    const matchType = this.determineMatchType(similarity);
    const crossVenture = !this.shareVentures(pattern1.ventures, pattern2.ventures);
    const applicability = this.calculateApplicability(pattern1, pattern2.ventures[0], [pattern2]);

    const matchDetails: MatchDetails = {
      matchingCharacteristics: this.extractMatchingCharacteristics(pattern1, pattern2, similarities),
      differences: this.extractDifferences(pattern1, pattern2),
      confidence: (pattern1.metrics.confidence + pattern2.metrics.confidence) / 2,
      similarities
    };

    return {
      pattern1,
      pattern2,
      similarity,
      matchType,
      matchDetails,
      crossVenture,
      applicability
    };
  }

  /**
   * Calculate participant similarity
   */
  private calculateParticipantSimilarity(pattern1: Pattern, pattern2: Pattern): number {
    const participants1 = new Set(pattern1.characteristics.participants);
    const participants2 = new Set(pattern2.characteristics.participants);

    if (participants1.size === 0 && participants2.size === 0) return 1;
    if (participants1.size === 0 || participants2.size === 0) return 0;

    const intersection = new Set(
      [...participants1].filter(p => participants2.has(p))
    );

    const union = new Set([...participants1, ...participants2]);

    return intersection.size / union.size;
  }

  /**
   * Calculate artifact similarity
   */
  private calculateArtifactSimilarity(pattern1: Pattern, pattern2: Pattern): number {
    const artifacts1 = new Set(pattern1.characteristics.artifacts);
    const artifacts2 = new Set(pattern2.characteristics.artifacts);

    if (artifacts1.size === 0 && artifacts2.size === 0) return 1;
    if (artifacts1.size === 0 || artifacts2.size === 0) return 0;

    // Use fuzzy matching for file paths/artifacts
    let matchCount = 0;

    for (const art1 of artifacts1) {
      for (const art2 of artifacts2) {
        if (this.fuzzyMatch(art1, art2)) {
          matchCount++;
          break;
        }
      }
    }

    return matchCount / Math.max(artifacts1.size, artifacts2.size);
  }

  /**
   * Calculate temporal similarity
   */
  private calculateTemporalSimilarity(pattern1: Pattern, pattern2: Pattern): number {
    const temp1 = pattern1.characteristics.temporalSignature;
    const temp2 = pattern2.characteristics.temporalSignature;

    if (!temp1 || !temp2) return 0.5;  // Neutral if no temporal data

    let score = 0;
    let factors = 0;

    // Time of day
    if (temp1.timeOfDay && temp2.timeOfDay) {
      score += temp1.timeOfDay === temp2.timeOfDay ? 1 : 0;
      factors++;
    }

    // Day of week
    if (temp1.dayOfWeek && temp2.dayOfWeek) {
      const overlap = temp1.dayOfWeek.filter(d => temp2.dayOfWeek!.includes(d));
      score += overlap.length / Math.max(temp1.dayOfWeek.length, temp2.dayOfWeek.length);
      factors++;
    }

    // Frequency
    if (temp1.frequency && temp2.frequency) {
      score += temp1.frequency === temp2.frequency ? 1 : 0.5;
      factors++;
    }

    // Duration
    if (temp1.duration && temp2.duration) {
      const diff = Math.abs(temp1.duration - temp2.duration);
      const avg = (temp1.duration + temp2.duration) / 2;
      score += Math.max(0, 1 - diff / avg);
      factors++;
    }

    return factors > 0 ? score / factors : 0.5;
  }

  /**
   * Calculate content similarity
   */
  private calculateContentSimilarity(pattern1: Pattern, pattern2: Pattern): number {
    const sig1 = new Set(pattern1.characteristics.signature);
    const sig2 = new Set(pattern2.characteristics.signature);

    if (sig1.size === 0 && sig2.size === 0) return 0.5;
    if (sig1.size === 0 || sig2.size === 0) return 0;

    const intersection = new Set([...sig1].filter(s => sig2.has(s)));
    const union = new Set([...sig1, ...sig2]);

    return intersection.size / union.size;
  }

  /**
   * Calculate outcome similarity
   */
  private calculateOutcomeSimilarity(pattern1: Pattern, pattern2: Pattern): number {
    // Compare success rates
    const diff = Math.abs(pattern1.metrics.successRate - pattern2.metrics.successRate);
    return 1 - diff;
  }

  /**
   * Calculate signal-pattern similarity
   */
  private calculateSignalPatternSimilarity(signal: StreamSignal, pattern: Pattern): number {
    let score = 0;
    let factors = 0;

    // Check participants
    const signalParticipants = new Set(signal.context.participants || []);
    const patternParticipants = new Set(pattern.characteristics.participants);

    if (signalParticipants.size > 0 && patternParticipants.size > 0) {
      const overlap = new Set([...signalParticipants].filter(p => patternParticipants.has(p)));
      score += overlap.size / patternParticipants.size;
      factors++;
    }

    // Check keywords
    const signalKeywords = new Set(signal.content.keywords || []);
    const patternSignature = new Set(pattern.characteristics.signature);

    if (signalKeywords.size > 0 && patternSignature.size > 0) {
      const overlap = new Set([...signalKeywords].filter(k => patternSignature.has(k)));
      score += overlap.size / patternSignature.size;
      factors++;
    }

    // Check venture
    if (signal.context.scope?.venture && pattern.ventures.includes(signal.context.scope.venture)) {
      score += 1;
      factors++;
    }

    return factors > 0 ? score / factors : 0;
  }

  /**
   * Determine match type based on similarity
   */
  private determineMatchType(similarity: number): MatchType {
    if (similarity >= this.config.exactThreshold) return 'exact';
    if (similarity >= this.config.similarThreshold) return 'similar';
    if (similarity >= this.config.relatedThreshold) return 'related';
    return 'analogous';
  }

  /**
   * Calculate how applicable a pattern is to a venture
   */
  private calculateApplicability(
    pattern: Pattern,
    targetVenture: Venture,
    existingPatterns: Pattern[]
  ): number {
    let score = 0;

    // Higher score if pattern is already in multiple ventures
    score += pattern.ventures.length * 0.2;

    // Higher score if pattern has high success rate
    score += pattern.metrics.successRate * 0.3;

    // Higher score if pattern has high confidence
    score += pattern.metrics.confidence * 0.2;

    // Lower score if similar patterns already exist in target
    const similarExists = existingPatterns.some(p =>
      p.type === pattern.type && this.calculateContentSimilarity(p, pattern) > 0.7
    );
    if (similarExists) score -= 0.3;

    // Apply venture weights if configured
    const weight = this.config.ventureWeights.get(targetVenture) || 1;
    score *= weight;

    return Math.max(0, Math.min(1, score));
  }

  /**
   * Generate recommendations for applying pattern to venture
   */
  private generateApplicationRecommendations(
    pattern: Pattern,
    targetVenture: Venture
  ): string[] {
    const recommendations: string[] = [];

    recommendations.push(
      `Apply ${pattern.name} from ${pattern.ventures.join(', ')} to ${targetVenture}`
    );

    if (pattern.type === 'solution') {
      recommendations.push('Adapt solution pattern to local context');
      recommendations.push('Test thoroughly before full deployment');
    }

    if (pattern.type === 'workflow') {
      recommendations.push('Map workflow steps to existing processes');
      recommendations.push('Identify any venture-specific modifications needed');
    }

    if (pattern.insights.recommendations.length > 0) {
      recommendations.push(...pattern.insights.recommendations);
    }

    return recommendations;
  }

  /**
   * Extract matching characteristics
   */
  private extractMatchingCharacteristics(
    pattern1: Pattern,
    pattern2: Pattern,
    similarities: MatchDetails['similarities']
  ): string[] {
    const matching: string[] = [];

    if (similarities.participants! > 0.5) {
      matching.push('Similar participants');
    }

    if (similarities.artifacts! > 0.5) {
      matching.push('Similar artifacts');
    }

    if (similarities.temporal! > 0.7) {
      matching.push('Similar timing patterns');
    }

    if (similarities.content! > 0.6) {
      matching.push('Similar content/keywords');
    }

    if (similarities.outcomes! > 0.8) {
      matching.push('Similar outcomes');
    }

    return matching;
  }

  /**
   * Extract differences between patterns
   */
  private extractDifferences(pattern1: Pattern, pattern2: Pattern): string[] {
    const differences: string[] = [];

    if (!this.shareVentures(pattern1.ventures, pattern2.ventures)) {
      differences.push('Different ventures');
    }

    if (pattern1.type !== pattern2.type) {
      differences.push('Different pattern types');
    }

    const freqDiff = Math.abs(pattern1.metrics.frequency - pattern2.metrics.frequency);
    if (freqDiff > pattern1.metrics.frequency * 0.5) {
      differences.push('Different frequencies');
    }

    return differences;
  }

  /**
   * Group patterns by venture
   */
  private groupByVenture(patterns: Pattern[]): Map<Venture, Pattern[]> {
    const groups = new Map<Venture, Pattern[]>();

    for (const pattern of patterns) {
      for (const venture of pattern.ventures) {
        if (!groups.has(venture)) {
          groups.set(venture, []);
        }
        groups.get(venture)!.push(pattern);
      }
    }

    return groups;
  }

  /**
   * Check if patterns share any ventures
   */
  private shareVentures(ventures1: Venture[], ventures2: Venture[]): boolean {
    return ventures1.some(v => ventures2.includes(v));
  }

  /**
   * Fuzzy string matching
   */
  private fuzzyMatch(str1: string, str2: string): boolean {
    if (!this.config.fuzzyNameMatch) {
      return str1 === str2;
    }

    // Levenshtein distance-based fuzzy matching
    const distance = this.levenshteinDistance(
      str1.toLowerCase(),
      str2.toLowerCase()
    );

    const maxLen = Math.max(str1.length, str2.length);
    const similarity = 1 - distance / maxLen;

    return similarity >= 0.7;
  }

  /**
   * Calculate Levenshtein distance
   */
  private levenshteinDistance(str1: string, str2: string): number {
    const matrix: number[][] = [];

    for (let i = 0; i <= str2.length; i++) {
      matrix[i] = [i];
    }

    for (let j = 0; j <= str1.length; j++) {
      matrix[0][j] = j;
    }

    for (let i = 1; i <= str2.length; i++) {
      for (let j = 1; j <= str1.length; j++) {
        if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j] + 1
          );
        }
      }
    }

    return matrix[str2.length][str1.length];
  }

  /**
   * Generate cache key
   */
  private getCacheKey(pattern: Pattern, options?: any): string {
    return `${pattern.id}_${JSON.stringify(options || {})}`;
  }

  /**
   * Update performance stats
   */
  private updateStats(matchTime: number): void {
    this.stats.totalMatches++;
    this.stats.avgMatchTime =
      (this.stats.avgMatchTime * 0.9) + (matchTime * 0.1);
  }
}

// Singleton instance
let patternMatcherInstance: PatternMatcher | null = null;

export function getPatternMatcher(config?: Partial<MatchingConfig>): PatternMatcher {
  if (!patternMatcherInstance) {
    patternMatcherInstance = new PatternMatcher(config);
  }
  return patternMatcherInstance;
}
