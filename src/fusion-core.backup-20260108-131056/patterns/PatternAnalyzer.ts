/**
 * Pattern Analyzer for operationTorque
 *
 * Analyzes pattern effectiveness and ROI.
 * Provides insights into which patterns work best and where.
 */

import { EventEmitter } from 'events';
import { Pattern, PatternType } from './PatternDetector.js';
import { Venture } from '../context/ContextPersistence.js';

export interface PatternEffectiveness {
  pattern: Pattern;
  effectiveness: number;  // 0-1
  metrics: {
    successRate: number;
    adoptionRate: number;
    impactScore: number;
    consistencyScore: number;
  };
  roi: PatternROI;
  trends: PatternTrend[];
  recommendations: string[];
}

export interface PatternROI {
  timeSaved: number;        // Minutes per week
  errorsPrevented: number;  // Count
  costSavings: number;      // Estimated cost savings
  applicability: number;    // How many places it can be applied
  overallScore: number;     // 0-100
}

export interface PatternTrend {
  timestamp: Date;
  metric: 'occurrences' | 'confidence' | 'success_rate';
  value: number;
  change: 'increasing' | 'decreasing' | 'stable';
}

export class PatternAnalyzer extends EventEmitter {
  /**
   * Analyze pattern effectiveness
   */
  async analyzeEffectiveness(pattern: Pattern): Promise<PatternEffectiveness> {
    const metrics = {
      successRate: pattern.metrics.successRate,
      adoptionRate: this.calculateAdoptionRate(pattern),
      impactScore: pattern.metrics.impactScore / 100,
      consistencyScore: pattern.metrics.stability
    };

    const effectiveness =
      metrics.successRate * 0.3 +
      metrics.adoptionRate * 0.2 +
      metrics.impactScore * 0.3 +
      metrics.consistencyScore * 0.2;

    const roi = this.calculateROI(pattern);
    const trends = this.analyzeTrends(pattern);
    const recommendations = this.generateRecommendations(pattern, effectiveness, roi);

    return {
      pattern,
      effectiveness,
      metrics,
      roi,
      trends,
      recommendations
    };
  }

  /**
   * Compare patterns
   */
  async comparePatterns(patterns: Pattern[]): Promise<{
    best: Pattern;
    worst: Pattern;
    comparison: Map<string, PatternEffectiveness>;
  }> {
    const effectiveness = new Map<string, PatternEffectiveness>();

    for (const pattern of patterns) {
      effectiveness.set(pattern.id, await this.analyzeEffectiveness(pattern));
    }

    const sorted = Array.from(effectiveness.values())
      .sort((a, b) => b.effectiveness - a.effectiveness);

    return {
      best: sorted[0].pattern,
      worst: sorted[sorted.length - 1].pattern,
      comparison: effectiveness
    };
  }

  /**
   * Calculate pattern ROI
   */
  private calculateROI(pattern: Pattern): PatternROI {
    const timeSaved = pattern.metrics.totalOccurrences * 15; // 15 min per occurrence
    const errorsPrevented = Math.floor(pattern.metrics.totalOccurrences * (1 - pattern.metrics.successRate) * 2);
    const costSavings = timeSaved * 2; // $2/min rough estimate
    const applicability = pattern.ventures.length * 10;

    const overallScore = Math.min(100,
      (timeSaved / 100) * 30 +
      errorsPrevented * 5 +
      applicability * 2
    );

    return {
      timeSaved,
      errorsPrevented,
      costSavings,
      applicability,
      overallScore
    };
  }

  /**
   * Calculate adoption rate
   */
  private calculateAdoptionRate(pattern: Pattern): number {
    const possibleVentures = 5; // Total ventures in ecosystem
    return pattern.ventures.length / possibleVentures;
  }

  /**
   * Analyze pattern trends
   */
  private analyzeTrends(pattern: Pattern): PatternTrend[] {
    const trends: PatternTrend[] = [];

    if (pattern.evolution.length >= 2) {
      const recent = pattern.evolution.slice(-5);

      // Analyze occurrences trend
      const occurrences = recent.map(e => e.metrics.totalOccurrences || 0);
      trends.push({
        timestamp: new Date(),
        metric: 'occurrences',
        value: occurrences[occurrences.length - 1],
        change: this.detectTrend(occurrences)
      });

      // Analyze confidence trend
      const confidences = recent.map(e => e.metrics.confidence || 0);
      trends.push({
        timestamp: new Date(),
        metric: 'confidence',
        value: confidences[confidences.length - 1],
        change: this.detectTrend(confidences)
      });
    }

    return trends;
  }

  /**
   * Detect trend direction
   */
  private detectTrend(values: number[]): 'increasing' | 'decreasing' | 'stable' {
    if (values.length < 2) return 'stable';

    const first = values[0];
    const last = values[values.length - 1];
    const diff = last - first;
    const threshold = first * 0.1;

    if (diff > threshold) return 'increasing';
    if (diff < -threshold) return 'decreasing';
    return 'stable';
  }

  /**
   * Generate recommendations
   */
  private generateRecommendations(
    pattern: Pattern,
    effectiveness: number,
    roi: PatternROI
  ): string[] {
    const recommendations: string[] = [];

    if (effectiveness > 0.8) {
      recommendations.push('High effectiveness - consider expanding to more ventures');
    }

    if (roi.overallScore > 70) {
      recommendations.push('High ROI - prioritize for automation');
    }

    if (pattern.ventures.length < 3) {
      recommendations.push('Low adoption - evaluate barriers to cross-venture use');
    }

    if (pattern.metrics.successRate < 0.7) {
      recommendations.push('Low success rate - review and refine pattern');
    }

    return recommendations;
  }
}

export function getPatternAnalyzer(): PatternAnalyzer {
  return new PatternAnalyzer();
}
