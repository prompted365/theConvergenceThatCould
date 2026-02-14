/**
 * Manifold Operator Simulator
 *
 * Predicts how applying an operator should move the manifold
 * Makes guidance testable, not vibes
 */

import { NarrativeSignal, ManifoldOperator, ManifoldPrediction, ManifoldState, ZoneType, MotivationLayer } from '../types';
import { emitTelemetry, manifoldOperatorApplied } from '../telemetry/kafka-emitter';

/**
 * Base class for manifold operators
 */
export abstract class BaseManifoldOperator implements ManifoldOperator {
  abstract id: string;
  abstract name: string;
  abstract type: 'transformation' | 'projection' | 'filtering' | 'fusion';

  abstract apply(signal: NarrativeSignal): NarrativeSignal;
  abstract predict(signal: NarrativeSignal): ManifoldPrediction;

  /**
   * Apply operator with telemetry
   */
  async applyWithTelemetry(signal: NarrativeSignal): Promise<NarrativeSignal> {
    // 1. Predict outcome
    const prediction = this.predict(signal);

    // 2. Get current state
    const beforeState = this.extractState(signal);

    // 3. Apply transformation
    const transformed = this.apply(signal);

    // 4. Get new state
    const afterState = this.extractState(transformed);

    // 5. Emit telemetry
    await emitTelemetry(
      manifoldOperatorApplied(
        this.id,
        signal.id,
        beforeState,
        afterState,
        prediction,
        signal.metadata.venture
      )
    );

    return transformed;
  }

  /**
   * Extract manifold state from signal
   */
  protected extractState(signal: NarrativeSignal): ManifoldState {
    return {
      zone: signal.narrative.zone,
      motivationLayer: signal.narrative.motivationLayer,
      coherence: signal.metadata.confidence,
      position: this.computeEmbedding(signal),
    };
  }

  /**
   * Compute N-dimensional embedding
   * Override in subclasses for specific embedding strategies
   */
  protected computeEmbedding(signal: NarrativeSignal): number[] {
    // Default: Simple feature vector
    return [
      this.zoneToNumber(signal.narrative.zone),
      this.motivationToNumber(signal.narrative.motivationLayer),
      signal.metadata.confidence,
      signal.grammar.volumeLayers.background.level,
      signal.grammar.volumeLayers.midground.level,
      signal.grammar.volumeLayers.foreground.level,
    ];
  }

  protected zoneToNumber(zone: ZoneType): number {
    const mapping: Record<ZoneType, number> = {
      [ZoneType.OPENER]: 0.0,
      [ZoneType.WASTELAND]: 0.33,
      [ZoneType.MODERN_WORLD]: 0.66,
      [ZoneType.RESOLUTION]: 1.0,
      [ZoneType.CUSTOM]: 0.5,
      [ZoneType.UNKNOWN]: 0.5,
    };
    return mapping[zone];
  }

  protected motivationToNumber(layer: MotivationLayer): number {
    const mapping: Record<MotivationLayer, number> = {
      [MotivationLayer.PRIMITIVE]: 0.0,
      [MotivationLayer.COGNITIVE]: 0.33,
      [MotivationLayer.SELF_IMAGE]: 0.66,
      [MotivationLayer.SOCIAL]: 1.0,      // Should never reach here
      [MotivationLayer.PRESTIGE]: 1.0,    // Should never reach here
      [MotivationLayer.TRANSCENDENT]: 0.5,
    };
    return mapping[layer];
  }
}

/**
 * Zone Transition Operator
 * Transforms signal from one narrative zone to another
 */
export class ZoneTransitionOperator extends BaseManifoldOperator {
  id = 'zone-transition';
  name = 'Zone Transition Operator';
  type: 'transformation' = 'transformation';

  constructor(private targetZone: ZoneType) {
    super();
  }

  apply(signal: NarrativeSignal): NarrativeSignal {
    return {
      ...signal,
      narrative: {
        ...signal.narrative,
        zone: this.targetZone,
      },
    };
  }

  predict(signal: NarrativeSignal): ManifoldPrediction {
    const before = this.extractState(signal);
    const after: ManifoldState = {
      ...before,
      zone: this.targetZone,
      position: [
        this.zoneToNumber(this.targetZone),
        ...before.position.slice(1),
      ],
    };

    return {
      before,
      after,
      expectedDelta: {
        zone: this.targetZone,
        coherence: this.estimateCoherenceChange(signal, this.targetZone),
      },
      confidence: 0.95, // High confidence for simple zone switch
    };
  }

  private estimateCoherenceChange(signal: NarrativeSignal, targetZone: ZoneType): number {
    // Estimate how zone change affects coherence
    const zoneDistance = Math.abs(
      this.zoneToNumber(signal.narrative.zone) - this.zoneToNumber(targetZone)
    );

    // Larger zone jumps reduce coherence more
    return -zoneDistance * 0.3;
  }
}

/**
 * Motivation Layer Projection Operator
 * Projects signal onto different motivation layer
 */
export class MotivationProjectionOperator extends BaseManifoldOperator {
  id = 'motivation-projection';
  name = 'Motivation Layer Projection';
  type: 'projection' = 'projection';

  constructor(private targetLayer: MotivationLayer) {
    super();
  }

  apply(signal: NarrativeSignal): NarrativeSignal {
    return {
      ...signal,
      narrative: {
        ...signal.narrative,
        motivationLayer: this.targetLayer,
      },
    };
  }

  predict(signal: NarrativeSignal): ManifoldPrediction {
    const before = this.extractState(signal);
    const after: ManifoldState = {
      ...before,
      motivationLayer: this.targetLayer,
      position: [
        before.position[0],
        this.motivationToNumber(this.targetLayer),
        ...before.position.slice(2),
      ],
    };

    return {
      before,
      after,
      expectedDelta: {
        motivationLayer: this.targetLayer,
        coherence: this.estimateMotivationCoherence(this.targetLayer),
      },
      confidence: 0.85,
    };
  }

  private estimateMotivationCoherence(layer: MotivationLayer): number {
    // Lower layers are more coherent (less manipulation risk)
    const coherenceMap: Record<MotivationLayer, number> = {
      [MotivationLayer.PRIMITIVE]: 0.95,
      [MotivationLayer.COGNITIVE]: 0.85,
      [MotivationLayer.SELF_IMAGE]: 0.75,
      [MotivationLayer.SOCIAL]: 0.4,      // Low coherence - manipulative
      [MotivationLayer.PRESTIGE]: 0.2,    // Very low - highly manipulative
      [MotivationLayer.TRANSCENDENT]: 0.9,
    };
    return coherenceMap[layer] - 0.5; // Delta from baseline 0.5
  }
}

/**
 * Coherence Filtering Operator
 * Filters signals based on coherence threshold
 */
export class CoherenceFilterOperator extends BaseManifoldOperator {
  id = 'coherence-filter';
  name = 'Coherence Filter';
  type: 'filtering' = 'filtering';

  constructor(private threshold: number) {
    super();
  }

  apply(signal: NarrativeSignal): NarrativeSignal {
    const coherence = signal.metadata.confidence;

    if (coherence < this.threshold) {
      // Mark as filtered
      return {
        ...signal,
        metadata: {
          ...signal.metadata,
          processingStage: 'raw',  // Reset to raw
          confidence: coherence * 0.5, // Penalize
        },
      };
    }

    return signal;
  }

  predict(signal: NarrativeSignal): ManifoldPrediction {
    const before = this.extractState(signal);
    const passes = signal.metadata.confidence >= this.threshold;

    const after: ManifoldState = {
      ...before,
      coherence: passes ? before.coherence : before.coherence * 0.5,
    };

    return {
      before,
      after,
      expectedDelta: {
        coherence: passes ? 0 : -before.coherence * 0.5,
      },
      confidence: 1.0, // Deterministic filter
    };
  }
}

/**
 * Zone Fusion Operator
 * Fuses signals from the same zone
 */
export class ZoneFusionOperator extends BaseManifoldOperator {
  id = 'zone-fusion';
  name = 'Zone Fusion Operator';
  type: 'fusion' = 'fusion';

  apply(signal: NarrativeSignal): NarrativeSignal {
    // This would typically operate on multiple signals
    // For now, mark as zone-fused
    return {
      ...signal,
      metadata: {
        ...signal.metadata,
        processingStage: 'correlated',
      },
    };
  }

  predict(signal: NarrativeSignal): ManifoldPrediction {
    const before = this.extractState(signal);
    const after: ManifoldState = {
      ...before,
      coherence: Math.min(1.0, before.coherence * 1.2), // Fusion increases coherence
    };

    return {
      before,
      after,
      expectedDelta: {
        coherence: 0.2,
      },
      confidence: 0.75,
    };
  }
}

/**
 * Operator Simulator
 * Tests operators and validates predictions
 */
export class OperatorSimulator {
  private operators: Map<string, ManifoldOperator> = new Map();

  registerOperator(operator: ManifoldOperator): void {
    this.operators.set(operator.id, operator);
  }

  /**
   * Simulate operator application
   * Returns actual result vs predicted result
   */
  async simulate(
    operatorId: string,
    signal: NarrativeSignal
  ): Promise<{
    prediction: ManifoldPrediction;
    actual: NarrativeSignal;
    accuracy: number;
  }> {
    const operator = this.operators.get(operatorId);
    if (!operator) {
      throw new Error(`Operator not found: ${operatorId}`);
    }

    // 1. Get prediction
    const prediction = operator.predict(signal);

    // 2. Apply operator
    const actual = operator.apply(signal);

    // 3. Extract actual state
    const actualState = this.extractState(actual);

    // 4. Calculate accuracy
    const accuracy = this.calculateAccuracy(prediction.after, actualState);

    return { prediction, actual, accuracy };
  }

  /**
   * Batch simulate across multiple signals
   */
  async batchSimulate(
    operatorId: string,
    signals: NarrativeSignal[]
  ): Promise<{
    avgAccuracy: number;
    results: Array<{ prediction: ManifoldPrediction; actual: NarrativeSignal; accuracy: number }>;
  }> {
    const results = await Promise.all(
      signals.map(s => this.simulate(operatorId, s))
    );

    const avgAccuracy = results.reduce((sum, r) => sum + r.accuracy, 0) / results.length;

    return { avgAccuracy, results };
  }

  private extractState(signal: NarrativeSignal): ManifoldState {
    return {
      zone: signal.narrative.zone,
      motivationLayer: signal.narrative.motivationLayer,
      coherence: signal.metadata.confidence,
      position: this.computeEmbedding(signal),
    };
  }

  private computeEmbedding(signal: NarrativeSignal): number[] {
    return [
      this.zoneToNumber(signal.narrative.zone),
      this.motivationToNumber(signal.narrative.motivationLayer),
      signal.metadata.confidence,
    ];
  }

  private zoneToNumber(zone: ZoneType): number {
    const mapping: Record<ZoneType, number> = {
      [ZoneType.OPENER]: 0.0,
      [ZoneType.WASTELAND]: 0.33,
      [ZoneType.MODERN_WORLD]: 0.66,
      [ZoneType.RESOLUTION]: 1.0,
      [ZoneType.CUSTOM]: 0.5,
      [ZoneType.UNKNOWN]: 0.5,
    };
    return mapping[zone];
  }

  private motivationToNumber(layer: MotivationLayer): number {
    const mapping: Record<MotivationLayer, number> = {
      [MotivationLayer.PRIMITIVE]: 0.0,
      [MotivationLayer.COGNITIVE]: 0.33,
      [MotivationLayer.SELF_IMAGE]: 0.66,
      [MotivationLayer.SOCIAL]: 1.0,
      [MotivationLayer.PRESTIGE]: 1.0,
      [MotivationLayer.TRANSCENDENT]: 0.5,
    };
    return mapping[layer];
  }

  /**
   * Calculate accuracy of prediction vs actual
   */
  private calculateAccuracy(predicted: ManifoldState, actual: ManifoldState): number {
    let score = 0;
    let total = 0;

    // Zone match
    if (predicted.zone === actual.zone) score += 1;
    total += 1;

    // Motivation layer match
    if (predicted.motivationLayer === actual.motivationLayer) score += 1;
    total += 1;

    // Coherence delta (within 10%)
    const coherenceDiff = Math.abs(predicted.coherence - actual.coherence);
    if (coherenceDiff < 0.1) score += 1;
    total += 1;

    // Position similarity (cosine similarity)
    const posSimilarity = this.cosineSimilarity(predicted.position, actual.position);
    score += posSimilarity;
    total += 1;

    return score / total;
  }

  private cosineSimilarity(a: number[], b: number[]): number {
    const dotProduct = a.reduce((sum, val, i) => sum + val * b[i], 0);
    const magA = Math.sqrt(a.reduce((sum, val) => sum + val * val, 0));
    const magB = Math.sqrt(b.reduce((sum, val) => sum + val * val, 0));
    return dotProduct / (magA * magB);
  }
}
