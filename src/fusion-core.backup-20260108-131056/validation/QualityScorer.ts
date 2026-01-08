/**
 * operationTorque Quality Scorer
 *
 * Assesses overall data and system quality across multiple dimensions.
 * Provides actionable recommendations for quality improvement.
 */

import {
  QualityScore,
  QualityDimensions,
  QualityRecommendation,
  SignalQualityMetrics,
} from './types.js';

export class QualityScorer {
  /**
   * Score signal quality
   */
  scoreSignal(metrics: SignalQualityMetrics): QualityScore {
    const dimensions: QualityDimensions = {
      completeness: metrics.completeness,
      accuracy: metrics.confidence,
      consistency: 1.0, // Would need historical data to assess
      timeliness: this.calculateTimeliness(metrics.freshness_hours),
      enrichment: this.calculateEnrichment(metrics),
      correlation: this.calculateCorrelation(metrics),
      deduplication: 1.0, // Would need duplicate detection data
      reliability: metrics.source_reliability,
      performance: 1.0, // Would need performance metrics
      availability: 1.0, // Would need availability data
    };

    const overall = this.calculateOverallScore(dimensions);
    const recommendation = this.generateRecommendation(dimensions, overall);

    return {
      overall,
      dimensions,
      timestamp: new Date(),
      recommendation,
    };
  }

  /**
   * Score system quality
   */
  scoreSystem(
    completeness: number,
    accuracy: number,
    uptime: number,
    errorRate: number,
    latency_ms: number
  ): QualityScore {
    const dimensions: QualityDimensions = {
      completeness,
      accuracy,
      consistency: 1.0 - errorRate,
      timeliness: this.scoreLatency(latency_ms),
      enrichment: completeness, // Proxy for enrichment
      correlation: completeness, // Proxy for correlation
      deduplication: 1.0,
      reliability: 1.0 - errorRate,
      performance: this.scoreLatency(latency_ms),
      availability: uptime,
    };

    const overall = this.calculateOverallScore(dimensions);
    const recommendation = this.generateRecommendation(dimensions, overall);

    return {
      overall,
      dimensions,
      timestamp: new Date(),
      recommendation,
    };
  }

  /**
   * Score processing quality
   */
  scoreProcessing(
    dataLoss: number,
      enrichmentComplete: boolean,
      correlationsComputed: boolean,
      deduplicationAccuracy: number
  ): QualityScore {
    const dimensions: QualityDimensions = {
      completeness: 1.0 - dataLoss,
      accuracy: deduplicationAccuracy,
      consistency: 1.0,
      timeliness: 1.0,
      enrichment: enrichmentComplete ? 1.0 : 0.5,
      correlation: correlationsComputed ? 1.0 : 0.5,
      deduplication: deduplicationAccuracy,
      reliability: 1.0 - dataLoss,
      performance: 1.0,
      availability: 1.0,
    };

    const overall = this.calculateOverallScore(dimensions);
    const recommendation = this.generateRecommendation(dimensions, overall);

    return {
      overall,
      dimensions,
      timestamp: new Date(),
      recommendation,
    };
  }

  // ============================================================================
  // PRIVATE HELPERS
  // ============================================================================

  private calculateOverallScore(dimensions: QualityDimensions): number {
    // Weighted average of quality dimensions
    const weights = {
      completeness: 0.15,
      accuracy: 0.15,
      consistency: 0.1,
      timeliness: 0.1,
      enrichment: 0.1,
      correlation: 0.1,
      deduplication: 0.1,
      reliability: 0.1,
      performance: 0.05,
      availability: 0.05,
    };

    return (
      dimensions.completeness * weights.completeness +
      dimensions.accuracy * weights.accuracy +
      dimensions.consistency * weights.consistency +
      dimensions.timeliness * weights.timeliness +
      dimensions.enrichment * weights.enrichment +
      dimensions.correlation * weights.correlation +
      dimensions.deduplication * weights.deduplication +
      dimensions.reliability * weights.reliability +
      dimensions.performance * weights.performance +
      dimensions.availability * weights.availability
    );
  }

  private generateRecommendation(dimensions: QualityDimensions, overall: number): QualityRecommendation {
    const issues: string[] = [];
    const suggestions: string[] = [];

    // Check each dimension
    if (dimensions.completeness < 0.8) {
      issues.push('Data completeness below 80%');
      suggestions.push('Ensure all required fields are populated in source data');
    }

    if (dimensions.accuracy < 0.85) {
      issues.push('Data accuracy below 85%');
      suggestions.push('Review and improve data extraction and validation logic');
    }

    if (dimensions.consistency < 0.9) {
      issues.push('Data consistency issues detected');
      suggestions.push('Implement stronger consistency checks and temporal validation');
    }

    if (dimensions.timeliness < 0.7) {
      issues.push('Data is not fresh');
      suggestions.push('Increase sync frequency or reduce processing delays');
    }

    if (dimensions.enrichment < 0.7) {
      issues.push('Low enrichment rate');
      suggestions.push('Ensure entity extraction and keyword analysis are functioning');
    }

    if (dimensions.correlation < 0.6) {
      issues.push('Low correlation rate');
      suggestions.push('Review correlation algorithms and thresholds');
    }

    if (dimensions.deduplication < 0.9) {
      issues.push('Deduplication accuracy is low');
      suggestions.push('Tune deduplication thresholds and similarity measures');
    }

    if (dimensions.reliability < 0.95) {
      issues.push('System reliability below target');
      suggestions.push('Investigate and fix recurring errors');
    }

    if (dimensions.performance < 0.8) {
      issues.push('Performance below target');
      suggestions.push('Optimize slow operations and consider caching');
    }

    if (dimensions.availability < 0.99) {
      issues.push('Availability below 99%');
      suggestions.push('Implement better error handling and circuit breakers');
    }

    // Determine action and priority
    let action: 'continue' | 'investigate' | 'remediate' | 'alert';
    let priority: 'low' | 'medium' | 'high' | 'critical';

    if (overall >= 0.9) {
      action = 'continue';
      priority = 'low';
    } else if (overall >= 0.8) {
      action = 'investigate';
      priority = 'medium';
    } else if (overall >= 0.7) {
      action = 'remediate';
      priority = 'high';
    } else {
      action = 'alert';
      priority = 'critical';
    }

    // Critical checks
    if (dimensions.reliability < 0.9 || dimensions.availability < 0.95) {
      action = 'alert';
      priority = 'critical';
    }

    return {
      action,
      priority,
      issues,
      suggestions,
    };
  }

  private calculateTimeliness(freshness_hours: number): number {
    // Score decays over time
    // 0-1 hour: 1.0
    // 1-24 hours: 0.9-0.7
    // 1-7 days: 0.7-0.3
    // > 7 days: < 0.3

    if (freshness_hours <= 1) return 1.0;
    if (freshness_hours <= 24) return 1.0 - (freshness_hours - 1) * 0.01;
    if (freshness_hours <= 168) return 0.7 - ((freshness_hours - 24) / 144) * 0.4;
    return 0.3 * Math.exp(-(freshness_hours - 168) / 336);
  }

  private calculateEnrichment(metrics: SignalQualityMetrics): number {
    // Score based on enrichment completeness
    let score = 0;

    // Content length contributes
    if (metrics.content_length > 100) score += 0.3;
    else if (metrics.content_length > 50) score += 0.2;
    else if (metrics.content_length > 10) score += 0.1;

    // Entities contribute
    if (metrics.entity_count > 5) score += 0.4;
    else if (metrics.entity_count > 2) score += 0.3;
    else if (metrics.entity_count > 0) score += 0.2;

    // Correlations contribute
    if (metrics.correlation_count > 3) score += 0.3;
    else if (metrics.correlation_count > 1) score += 0.2;
    else if (metrics.correlation_count > 0) score += 0.1;

    return Math.min(1.0, score);
  }

  private calculateCorrelation(metrics: SignalQualityMetrics): number {
    // Score based on correlation count
    if (metrics.correlation_count >= 5) return 1.0;
    if (metrics.correlation_count >= 3) return 0.8;
    if (metrics.correlation_count >= 1) return 0.6;
    return 0.4; // Still acceptable with no correlations
  }

  private scoreLatency(latency_ms: number): number {
    // Performance scoring based on latency
    if (latency_ms <= 100) return 1.0;
    if (latency_ms <= 500) return 0.9;
    if (latency_ms <= 1000) return 0.8;
    if (latency_ms <= 2000) return 0.7;
    if (latency_ms <= 5000) return 0.5;
    return 0.3;
  }
}

// Singleton instance
let qualityScorerInstance: QualityScorer | null = null;

export function getQualityScorer(): QualityScorer {
  if (!qualityScorerInstance) {
    qualityScorerInstance = new QualityScorer();
  }
  return qualityScorerInstance;
}
