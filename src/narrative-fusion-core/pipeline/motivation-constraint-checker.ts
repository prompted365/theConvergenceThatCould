/**
 * Motivation Constraint Checker
 *
 * Ethical constraint system that blocks manipulative motivation layers
 * Uses archetype classifier to detect SOCIAL/PRESTIGE patterns
 *
 * COMPUTE: Lightweight classification, already done in pipeline
 */

import { NarrativeSignal, MotivationLayer } from '../types';
import { ArchetypeClassifier, ArchetypeClassification } from '../civilization-prior/archetype-classifier';
import { emitTelemetry, ethicalViolation } from '../telemetry/kafka-emitter';

export interface MotivationViolation {
  signalId: string;
  violationType: 'social_manipulation' | 'prestige_exploitation' | 'excessive_salience';
  detectedLayer: MotivationLayer;
  confidence: number;
  remediation: string;
  blockedAt: Date;
}

export interface MotivationConstraintConfig {
  blockSocialLayer: boolean;        // Block SOCIAL (true)
  blockPrestigeLayer: boolean;      // Block PRESTIGE (true)
  maxSalienceLevel: number;         // Max foreground level (0 dB)
  enableTelemetry: boolean;         // Emit violations (true)
}

/**
 * Motivation Constraint Checker
 * Enforces ethical boundaries by construction
 */
export class MotivationConstraintChecker {
  private config: MotivationConstraintConfig;
  private violations: MotivationViolation[] = [];
  private maxViolations: number = 1000;

  constructor(config: MotivationConstraintConfig) {
    this.config = config;
  }

  /**
   * Check signal against motivation constraints
   * Returns null if blocked, signal if passes
   */
  async check(
    signal: NarrativeSignal,
    classification?: ArchetypeClassification
  ): Promise<NarrativeSignal | null> {
    const violations: MotivationViolation[] = [];

    // 1. Check motivation layer
    if (classification) {
      const layerViolation = this.checkMotivationLayer(signal, classification);
      if (layerViolation) {
        violations.push(layerViolation);
      }
    }

    // 2. Check salience level (volume foreground)
    const salienceViolation = this.checkSalienceLevel(signal);
    if (salienceViolation) {
      violations.push(salienceViolation);
    }

    // 3. Handle violations
    if (violations.length > 0) {
      for (const violation of violations) {
        this.violations.push(violation);

        if (this.config.enableTelemetry) {
          await emitTelemetry(ethicalViolation(
            signal.id,
            violation.violationType,
            violation.detectedLayer,
            'critical',
            violation.remediation,
            signal.metadata.venture
          ));
        }

        console.warn(`🚫 Signal ${signal.id} BLOCKED: ${violation.violationType}`);
        console.warn(`   Layer: ${violation.detectedLayer}, Confidence: ${(violation.confidence * 100).toFixed(1)}%`);
        console.warn(`   Remediation: ${violation.remediation}`);
      }

      // Prune old violations
      this.pruneViolations();

      return null; // Block signal
    }

    return signal; // Pass signal
  }

  /**
   * Check motivation layer against constraints
   */
  private checkMotivationLayer(
    signal: NarrativeSignal,
    classification: ArchetypeClassification
  ): MotivationViolation | null {
    // Check for SOCIAL layer
    if (this.config.blockSocialLayer &&
        classification.motivationLayers.includes('social')) {
      return {
        signalId: signal.id,
        violationType: 'social_manipulation',
        detectedLayer: MotivationLayer.SOCIAL,
        confidence: classification.confidence,
        remediation: 'SOCIAL layer blocked - signal attempts social proof manipulation',
        blockedAt: new Date(),
      };
    }

    // Check for PRESTIGE layer
    if (this.config.blockPrestigeLayer &&
        classification.motivationLayers.includes('prestige')) {
      return {
        signalId: signal.id,
        violationType: 'prestige_exploitation',
        detectedLayer: MotivationLayer.PRESTIGE,
        confidence: classification.confidence,
        remediation: 'PRESTIGE layer blocked - signal exploits status anxiety',
        blockedAt: new Date(),
      };
    }

    return null;
  }

  /**
   * Check salience level (prevents excessive foreground)
   */
  private checkSalienceLevel(signal: NarrativeSignal): MotivationViolation | null {
    const foregroundLevel = signal.grammar.volumeLayers.foreground.level;

    if (foregroundLevel > this.config.maxSalienceLevel) {
      return {
        signalId: signal.id,
        violationType: 'excessive_salience',
        detectedLayer: signal.narrative.motivationLayer,
        confidence: 1.0,
        remediation: `Foreground level ${foregroundLevel}dB exceeds max ${this.config.maxSalienceLevel}dB - reduces to limit`,
        blockedAt: new Date(),
      };
    }

    return null;
  }

  /**
   * Get violation statistics
   */
  getStats(): {
    totalViolations: number;
    socialManipulation: number;
    prestigeExploitation: number;
    excessiveSalience: number;
    recentViolations: MotivationViolation[];
  } {
    const socialManipulation = this.violations.filter(v =>
      v.violationType === 'social_manipulation'
    ).length;

    const prestigeExploitation = this.violations.filter(v =>
      v.violationType === 'prestige_exploitation'
    ).length;

    const excessiveSalience = this.violations.filter(v =>
      v.violationType === 'excessive_salience'
    ).length;

    return {
      totalViolations: this.violations.length,
      socialManipulation,
      prestigeExploitation,
      excessiveSalience,
      recentViolations: this.violations.slice(-10),
    };
  }

  /**
   * Print summary
   */
  printSummary(): void {
    const stats = this.getStats();

    console.log('\n🚫 Motivation Constraint Violations Summary');
    console.log('='.repeat(80));
    console.log(`Total Violations: ${stats.totalViolations}`);
    console.log(`  Social Manipulation: ${stats.socialManipulation}`);
    console.log(`  Prestige Exploitation: ${stats.prestigeExploitation}`);
    console.log(`  Excessive Salience: ${stats.excessiveSalience}`);

    if (stats.recentViolations.length > 0) {
      console.log(`\nRecent Violations (last 10):`);
      for (const violation of stats.recentViolations) {
        console.log(`  🚫 ${violation.signalId}: ${violation.violationType} (${violation.detectedLayer})`);
      }
    }

    console.log('='.repeat(80));
  }

  /**
   * Prune old violations
   */
  private pruneViolations(): void {
    if (this.violations.length > this.maxViolations) {
      this.violations = this.violations.slice(-this.maxViolations);
    }
  }
}

/**
 * Create motivation constraint checker
 */
export function createMotivationConstraintChecker(
  config?: Partial<MotivationConstraintConfig>
): MotivationConstraintChecker {
  const defaultConfig: MotivationConstraintConfig = {
    blockSocialLayer: true,
    blockPrestigeLayer: true,
    maxSalienceLevel: 0,  // 0 dB max
    enableTelemetry: true,
  };

  return new MotivationConstraintChecker({ ...defaultConfig, ...config });
}
