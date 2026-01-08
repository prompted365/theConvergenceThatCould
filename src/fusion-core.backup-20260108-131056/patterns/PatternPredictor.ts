/**
 * Pattern Predictor for operationTorque
 *
 * Predicts when patterns will occur next based on historical data.
 * Learns from temporal patterns and provides early warnings.
 */

import { EventEmitter } from 'events';
import { Pattern, PatternType } from './PatternDetector.js';
import { Venture } from '../context/ContextPersistence.js';

export interface PatternPrediction {
  pattern: Pattern;
  predictions: PredictedOccurrence[];
  confidence: number;
  reasoning: string[];
}

export interface PredictedOccurrence {
  predictedTime: Date;
  confidence: number;
  context?: {
    venture?: Venture;
    participants?: string[];
    triggers?: string[];
  };
  probability: number;  // 0-1
}

export class PatternPredictor extends EventEmitter {
  /**
   * Predict next occurrence of a pattern
   */
  async predictNext(pattern: Pattern, horizon: 'day' | 'week' | 'month' = 'week'): Promise<PatternPrediction> {
    const predictions = this.generatePredictions(pattern, horizon);
    const confidence = this.calculatePredictionConfidence(pattern);
    const reasoning = this.explainPrediction(pattern);

    return {
      pattern,
      predictions,
      confidence,
      reasoning
    };
  }

  /**
   * Predict all patterns for a venture
   */
  async predictForVenture(
    patterns: Pattern[],
    venture: Venture,
    horizon: 'day' | 'week' | 'month' = 'week'
  ): Promise<PatternPrediction[]> {
    const venturePatterns = patterns.filter(p => p.ventures.includes(venture));
    return Promise.all(venturePatterns.map(p => this.predictNext(p, horizon)));
  }

  /**
   * Get upcoming pattern occurrences
   */
  async getUpcoming(patterns: Pattern[], days = 7): Promise<Array<{
    date: Date;
    predictions: PatternPrediction[];
  }>> {
    const upcoming = new Map<string, PatternPrediction[]>();

    for (const pattern of patterns) {
      const prediction = await this.predictNext(pattern, 'week');

      for (const pred of prediction.predictions) {
        const dateKey = pred.predictedTime.toISOString().split('T')[0];
        if (!upcoming.has(dateKey)) {
          upcoming.set(dateKey, []);
        }
        upcoming.get(dateKey)!.push(prediction);
      }
    }

    return Array.from(upcoming.entries())
      .map(([dateStr, preds]) => ({
        date: new Date(dateStr),
        predictions: preds
      }))
      .sort((a, b) => a.date.getTime() - b.date.getTime())
      .slice(0, days);
  }

  /**
   * Generate predictions based on pattern history
   */
  private generatePredictions(pattern: Pattern, horizon: 'day' | 'week' | 'month'): PredictedOccurrence[] {
    const predictions: PredictedOccurrence[] = [];
    const temporal = pattern.characteristics.temporalSignature;

    if (!temporal) return predictions;

    const now = new Date();
    const horizonDays = horizon === 'day' ? 1 : horizon === 'week' ? 7 : 30;

    // Predict based on frequency
    if (temporal.frequency) {
      const interval = this.getIntervalMs(temporal.frequency);
      const lastOccurrence = pattern.lastSeen;
      let nextTime = new Date(lastOccurrence.getTime() + interval);

      while (nextTime.getTime() - now.getTime() <= horizonDays * 24 * 60 * 60 * 1000) {
        predictions.push({
          predictedTime: new Date(nextTime),
          confidence: pattern.metrics.confidence,
          probability: this.calculateProbability(pattern, nextTime),
          context: {
            participants: pattern.characteristics.participants
          }
        });

        nextTime = new Date(nextTime.getTime() + interval);
      }
    }

    // Predict based on day of week
    if (temporal.dayOfWeek && temporal.dayOfWeek.length > 0) {
      const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const targetDays = temporal.dayOfWeek.map(d => dayNames.indexOf(d));

      for (let i = 0; i < horizonDays; i++) {
        const checkDate = new Date(now.getTime() + i * 24 * 60 * 60 * 1000);
        if (targetDays.includes(checkDate.getDay())) {
          // Set to typical time of day
          const hour = temporal.timeOfDay === 'morning' ? 9 : temporal.timeOfDay === 'afternoon' ? 14 : 17;
          checkDate.setHours(hour, 0, 0, 0);

          predictions.push({
            predictedTime: checkDate,
            confidence: pattern.metrics.confidence * 0.8,
            probability: this.calculateProbability(pattern, checkDate)
          });
        }
      }
    }

    return predictions.sort((a, b) => a.predictedTime.getTime() - b.predictedTime.getTime());
  }

  /**
   * Calculate prediction confidence
   */
  private calculatePredictionConfidence(pattern: Pattern): number {
    let confidence = pattern.metrics.confidence;

    // Higher confidence if pattern is stable
    confidence *= pattern.metrics.stability;

    // Lower confidence if few occurrences
    if (pattern.metrics.totalOccurrences < 5) {
      confidence *= 0.7;
    }

    // Higher confidence if recent activity
    const daysSinceLastSeen = (Date.now() - pattern.lastSeen.getTime()) / (24 * 60 * 60 * 1000);
    if (daysSinceLastSeen > 30) {
      confidence *= 0.8;
    }

    return Math.min(1, confidence);
  }

  /**
   * Calculate probability for specific time
   */
  private calculateProbability(pattern: Pattern, time: Date): number {
    let probability = pattern.metrics.confidence;

    const temporal = pattern.characteristics.temporalSignature;
    if (temporal) {
      // Check day of week match
      if (temporal.dayOfWeek) {
        const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const dayName = dayNames[time.getDay()];
        if (temporal.dayOfWeek.includes(dayName)) {
          probability *= 1.2;
        } else {
          probability *= 0.5;
        }
      }

      // Check time of day match
      if (temporal.timeOfDay) {
        const hour = time.getHours();
        const matches =
          (temporal.timeOfDay === 'morning' && hour >= 6 && hour < 12) ||
          (temporal.timeOfDay === 'afternoon' && hour >= 12 && hour < 17) ||
          (temporal.timeOfDay === 'evening' && hour >= 17);

        if (matches) {
          probability *= 1.2;
        } else {
          probability *= 0.7;
        }
      }
    }

    return Math.min(1, probability);
  }

  /**
   * Explain prediction reasoning
   */
  private explainPrediction(pattern: Pattern): string[] {
    const reasoning: string[] = [];
    const temporal = pattern.characteristics.temporalSignature;

    reasoning.push(`Pattern occurs ${pattern.metrics.totalOccurrences} times with ${Math.round(pattern.metrics.confidence * 100)}% confidence`);

    if (temporal?.frequency) {
      reasoning.push(`Typical frequency: ${temporal.frequency}`);
    }

    if (temporal?.dayOfWeek && temporal.dayOfWeek.length > 0) {
      reasoning.push(`Usually occurs on: ${temporal.dayOfWeek.join(', ')}`);
    }

    if (temporal?.timeOfDay) {
      reasoning.push(`Typically in the ${temporal.timeOfDay}`);
    }

    const daysSinceLastSeen = Math.floor(
      (Date.now() - pattern.lastSeen.getTime()) / (24 * 60 * 60 * 1000)
    );
    reasoning.push(`Last seen ${daysSinceLastSeen} days ago`);

    return reasoning;
  }

  /**
   * Convert frequency to milliseconds
   */
  private getIntervalMs(frequency: string): number {
    const intervals: Record<string, number> = {
      'multiple_daily': 4 * 60 * 60 * 1000,
      'daily': 24 * 60 * 60 * 1000,
      'weekly': 7 * 24 * 60 * 60 * 1000,
      'monthly': 30 * 24 * 60 * 60 * 1000
    };

    return intervals[frequency] || 7 * 24 * 60 * 60 * 1000;
  }
}

export function getPatternPredictor(): PatternPredictor {
  return new PatternPredictor();
}
