/**
 * Cross-Venture Pattern Analysis for operationTorque
 *
 * Analyzes patterns across ventures to find "solve once, apply everywhere" opportunities.
 * Identifies which patterns from one venture can be applied to others.
 */

import { EventEmitter } from 'events';
import { Pattern, PatternType } from './PatternDetector.js';
import { PatternMatch } from './PatternMatcher.js';
import { Venture } from '../context/ContextPersistence.js';

export interface CrossVentureInsight {
  sourceVenture: Venture;
  targetVenture: Venture;
  sharedPatterns: Pattern[];
  uniquePatterns: {
    source: Pattern[];
    target: Pattern[];
  };
  opportunities: CrossVentureOpportunity[];
  convergenceScore: number;  // 0-1, how similar the ventures are
}

export interface CrossVentureOpportunity {
  id: string;
  type: 'apply_pattern' | 'merge_solution' | 'standardize' | 'extract_common';
  title: string;
  description: string;
  sourcePattern: Pattern;
  targetVenture: Venture;
  applicability: number;  // 0-1
  impact: 'low' | 'medium' | 'high';
  effort: 'low' | 'medium' | 'high';
  priority: number;  // 0-100
  recommendations: string[];
}

export interface VenturePatternProfile {
  venture: Venture;
  totalPatterns: number;
  patternsByType: Map<PatternType, number>;
  topPatterns: Pattern[];
  uniquePatterns: Pattern[];
  characteristics: {
    mostCommonType: PatternType;
    averageConfidence: number;
    totalOccurrences: number;
    keyParticipants: string[];
  };
}

export class CrossVenturePatterns extends EventEmitter {
  /**
   * Analyze patterns across two ventures
   */
  async analyze(
    venture1: Venture,
    venture2: Venture,
    allPatterns: Pattern[]
  ): Promise<CrossVentureInsight> {
    const v1Patterns = allPatterns.filter(p => p.ventures.includes(venture1));
    const v2Patterns = allPatterns.filter(p => p.ventures.includes(venture2));

    // Find shared patterns
    const sharedPatterns = v1Patterns.filter(p => p.ventures.includes(venture2));

    // Find unique patterns
    const uniqueV1 = v1Patterns.filter(p => !p.ventures.includes(venture2));
    const uniqueV2 = v2Patterns.filter(p => !p.ventures.includes(venture1));

    // Find opportunities
    const opportunities = this.findOpportunities(uniqueV1, venture2, v2Patterns)
      .concat(this.findOpportunities(uniqueV2, venture1, v1Patterns));

    // Calculate convergence score
    const convergenceScore = this.calculateConvergence(v1Patterns, v2Patterns);

    return {
      sourceVenture: venture1,
      targetVenture: venture2,
      sharedPatterns,
      uniquePatterns: {
        source: uniqueV1,
        target: uniqueV2
      },
      opportunities: opportunities.sort((a, b) => b.priority - a.priority),
      convergenceScore
    };
  }

  /**
   * Analyze all venture combinations
   */
  async analyzeAll(patterns: Pattern[]): Promise<CrossVentureInsight[]> {
    const ventures: Venture[] = ['sunlink', 'voicelens', 'eesystem', 'forge', 'ubiquity'];
    const insights: CrossVentureInsight[] = [];

    for (let i = 0; i < ventures.length; i++) {
      for (let j = i + 1; j < ventures.length; j++) {
        const insight = await this.analyze(ventures[i], ventures[j], patterns);
        insights.push(insight);
      }
    }

    return insights.sort((a, b) => b.convergenceScore - a.convergenceScore);
  }

  /**
   * Get profile for a specific venture
   */
  async getVentureProfile(venture: Venture, patterns: Pattern[]): Promise<VenturePatternProfile> {
    const venturePatterns = patterns.filter(p => p.ventures.includes(venture));

    // Count by type
    const patternsByType = new Map<PatternType, number>();
    for (const pattern of venturePatterns) {
      patternsByType.set(pattern.type, (patternsByType.get(pattern.type) || 0) + 1);
    }

    // Find most common type
    let mostCommonType: PatternType = 'decision';
    let maxCount = 0;
    for (const [type, count] of patternsByType) {
      if (count > maxCount) {
        maxCount = count;
        mostCommonType = type;
      }
    }

    // Calculate averages
    const averageConfidence = venturePatterns.reduce((sum, p) => sum + p.metrics.confidence, 0) / venturePatterns.length;
    const totalOccurrences = venturePatterns.reduce((sum, p) => sum + p.metrics.totalOccurrences, 0);

    // Get key participants
    const participantCounts = new Map<string, number>();
    for (const pattern of venturePatterns) {
      for (const participant of pattern.characteristics.participants) {
        participantCounts.set(participant, (participantCounts.get(participant) || 0) + 1);
      }
    }

    const keyParticipants = Array.from(participantCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name]) => name);

    // Get top patterns
    const topPatterns = [...venturePatterns]
      .sort((a, b) => b.metrics.impactScore - a.metrics.impactScore)
      .slice(0, 10);

    // Get unique patterns
    const uniquePatterns = venturePatterns.filter(p => p.ventures.length === 1);

    return {
      venture,
      totalPatterns: venturePatterns.length,
      patternsByType,
      topPatterns,
      uniquePatterns,
      characteristics: {
        mostCommonType,
        averageConfidence,
        totalOccurrences,
        keyParticipants
      }
    };
  }

  /**
   * Find best opportunities for cross-venture application
   */
  async findBestOpportunities(patterns: Pattern[], limit = 10): Promise<CrossVentureOpportunity[]> {
    const insights = await this.analyzeAll(patterns);
    const allOpportunities = insights.flatMap(i => i.opportunities);

    return allOpportunities
      .sort((a, b) => b.priority - a.priority)
      .slice(0, limit);
  }

  /**
   * Find patterns that should be standardized
   */
  async findStandardizationOpportunities(patterns: Pattern[]): Promise<Array<{
    pattern: Pattern;
    venturesUsing: Venture[];
    venturesMissing: Venture[];
    priority: number;
  }>> {
    const opportunities: Array<{
      pattern: Pattern;
      venturesUsing: Venture[];
      venturesMissing: Venture[];
      priority: number;
    }> = [];

    const allVentures: Venture[] = ['sunlink', 'voicelens', 'eesystem', 'forge', 'ubiquity'];

    for (const pattern of patterns) {
      // Skip if already in all ventures
      if (pattern.ventures.length === allVentures.length) continue;

      // Skip low confidence patterns
      if (pattern.metrics.confidence < 0.7) continue;

      const venturesMissing = allVentures.filter(v => !pattern.ventures.includes(v));

      // Calculate priority
      const priority =
        pattern.metrics.impactScore * 0.4 +
        pattern.metrics.confidence * 100 * 0.3 +
        pattern.ventures.length * 10 * 0.3;

      opportunities.push({
        pattern,
        venturesUsing: pattern.ventures,
        venturesMissing,
        priority
      });
    }

    return opportunities.sort((a, b) => b.priority - a.priority);
  }

  // === Private Helper Methods ===

  /**
   * Find opportunities to apply patterns cross-venture
   */
  private findOpportunities(
    sourcePatterns: Pattern[],
    targetVenture: Venture,
    targetPatterns: Pattern[]
  ): CrossVentureOpportunity[] {
    const opportunities: CrossVentureOpportunity[] = [];

    for (const sourcePattern of sourcePatterns) {
      // Skip low confidence patterns
      if (sourcePattern.metrics.confidence < 0.6) continue;

      // Check if similar pattern already exists
      const similarExists = targetPatterns.some(tp =>
        tp.type === sourcePattern.type &&
        this.calculateSimilarity(tp, sourcePattern) > 0.7
      );

      if (similarExists) continue;

      // Calculate applicability
      const applicability = this.calculateApplicability(sourcePattern, targetVenture);

      if (applicability < 0.5) continue;

      const opportunity: CrossVentureOpportunity = {
        id: `opp_${sourcePattern.id}_${targetVenture}`,
        type: this.determineOpportunityType(sourcePattern),
        title: `Apply ${sourcePattern.name} to ${targetVenture}`,
        description: `${sourcePattern.description} could benefit ${targetVenture}`,
        sourcePattern,
        targetVenture,
        applicability,
        impact: this.assessImpact(sourcePattern),
        effort: this.assessEffort(sourcePattern),
        priority: this.calculatePriority(sourcePattern, applicability),
        recommendations: this.generateRecommendations(sourcePattern, targetVenture)
      };

      opportunities.push(opportunity);
    }

    return opportunities;
  }

  /**
   * Calculate convergence between ventures
   */
  private calculateConvergence(patterns1: Pattern[], patterns2: Pattern[]): number {
    if (patterns1.length === 0 || patterns2.length === 0) return 0;

    // Count shared patterns
    const shared = patterns1.filter(p1 =>
      patterns2.some(p2 => p1.id === p2.id)
    ).length;

    // Calculate similarity of unique patterns
    const unique1 = patterns1.filter(p1 =>
      !patterns2.some(p2 => p1.id === p2.id)
    );

    const unique2 = patterns2.filter(p2 =>
      !patterns1.some(p1 => p1.id === p2.id)
    );

    let similaritySum = 0;
    let comparisons = 0;

    for (const p1 of unique1) {
      for (const p2 of unique2) {
        if (p1.type === p2.type) {
          similaritySum += this.calculateSimilarity(p1, p2);
          comparisons++;
        }
      }
    }

    const avgSimilarity = comparisons > 0 ? similaritySum / comparisons : 0;

    // Combine shared count and similarity
    const totalPatterns = patterns1.length + patterns2.length;
    const sharedScore = (shared * 2) / totalPatterns;
    const similarityScore = avgSimilarity;

    return (sharedScore * 0.6 + similarityScore * 0.4);
  }

  /**
   * Calculate similarity between patterns
   */
  private calculateSimilarity(p1: Pattern, p2: Pattern): number {
    const sig1 = new Set(p1.characteristics.signature);
    const sig2 = new Set(p2.characteristics.signature);

    const intersection = new Set([...sig1].filter(s => sig2.has(s)));
    const union = new Set([...sig1, ...sig2]);

    return intersection.size / union.size;
  }

  /**
   * Calculate applicability to venture
   */
  private calculateApplicability(pattern: Pattern, targetVenture: Venture): number {
    let score = 0.5; // Base score

    // Higher if pattern is successful
    score += pattern.metrics.successRate * 0.3;

    // Higher if pattern is confident
    score += pattern.metrics.confidence * 0.2;

    return Math.min(1, score);
  }

  /**
   * Determine opportunity type
   */
  private determineOpportunityType(pattern: Pattern): CrossVentureOpportunity['type'] {
    if (pattern.type === 'solution') return 'apply_pattern';
    if (pattern.ventures.length > 2) return 'standardize';
    return 'extract_common';
  }

  /**
   * Assess impact
   */
  private assessImpact(pattern: Pattern): 'low' | 'medium' | 'high' {
    if (pattern.metrics.impactScore >= 70) return 'high';
    if (pattern.metrics.impactScore >= 40) return 'medium';
    return 'low';
  }

  /**
   * Assess effort
   */
  private assessEffort(pattern: Pattern): 'low' | 'medium' | 'high' {
    if (pattern.type === 'code') return 'high';
    if (pattern.type === 'workflow') return 'medium';
    return 'low';
  }

  /**
   * Calculate priority
   */
  private calculatePriority(pattern: Pattern, applicability: number): number {
    return Math.min(100,
      pattern.metrics.impactScore * 0.4 +
      pattern.metrics.confidence * 100 * 0.3 +
      applicability * 100 * 0.3
    );
  }

  /**
   * Generate recommendations
   */
  private generateRecommendations(pattern: Pattern, targetVenture: Venture): string[] {
    return [
      `Review ${pattern.name} implementation in ${pattern.ventures.join(', ')}`,
      `Adapt pattern for ${targetVenture} context`,
      `Test in ${targetVenture} before full rollout`,
      ...pattern.insights.recommendations
    ];
  }
}

export function getCrossVenturePatterns(): CrossVenturePatterns {
  return new CrossVenturePatterns();
}
