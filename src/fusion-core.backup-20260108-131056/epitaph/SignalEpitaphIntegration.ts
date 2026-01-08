/**
 * Signal-Epitaph Integration
 *
 * Bridges the gap between signal processing and epitaph system.
 * Allows ghosts to speak directly into the signal stream.
 */

import { EventEmitter } from 'events';
import { Signal, EnrichedSignal } from '../types/fusion-core';
import { EpitaphSystem, EnrichedPrompt, getEpitaphSystem } from './EpitaphSystem';
import { ContextPersistence, ContextScope } from '../context/ContextPersistence';
import { ValidationGate } from '../validation/ValidationGate';

export interface GhostInjectedSignal extends EnrichedSignal {
  ghost_layer?: {
    voices: Array<{
      ghost_id: string;
      message: string;
      weight: number;
    }>;
    strongest_voice?: string;
    drift_detected?: boolean;
    suggested_features?: string[];
  };
}

export interface SignalProcessor {
  processSignal(signal: Signal): Promise<EnrichedSignal>;
}

/**
 * SignalEpitaphBridge - Injects ghost voices into signal processing
 */
export class SignalEpitaphBridge extends EventEmitter {
  private epitaphSystem: EpitaphSystem;
  private contextPersistence: ContextPersistence;
  private validationGate?: ValidationGate;

  constructor(
    contextPersistence: ContextPersistence,
    validationGate?: ValidationGate
  ) {
    super();
    this.contextPersistence = contextPersistence;
    this.epitaphSystem = getEpitaphSystem(contextPersistence);
    this.validationGate = validationGate;
  }

  /**
   * Process signal through epitaph system - ghosts speak here
   */
  async processSignalWithGhosts(signal: Signal): Promise<GhostInjectedSignal> {
    // First, let the epitaph system process the signal
    const enrichedSignal = await this.epitaphSystem.processSignalWithGhosts(signal);

    // Convert to ghost-injected signal format
    const ghostInjected: GhostInjectedSignal = {
      ...enrichedSignal,
      ghost_layer: {
        voices: enrichedSignal.epitaph_chorus || [],
        strongest_voice: enrichedSignal.epitaph_chorus?.[0]?.ghost_id,
        drift_detected: enrichedSignal.drift_metrics?.warning_level > 0.5,
        suggested_features: []
      }
    };

    // If drift detected, get feature suggestions
    if (ghostInjected.ghost_layer.drift_detected) {
      const features = await this.getSuggestedFeatures(signal.context);
      ghostInjected.ghost_layer.suggested_features = features;
    }

    // Apply validation with ghost wisdom
    if (this.validationGate) {
      await this.applyGhostValidation(ghostInjected);
    }

    // Emit for monitoring
    this.emit('signal_processed_with_ghosts', {
      signal_id: signal.id,
      ghost_count: ghostInjected.ghost_layer.voices.length,
      drift_detected: ghostInjected.ghost_layer.drift_detected
    });

    return ghostInjected;
  }

  /**
   * Enrich a prompt with ghost voices for LLM processing
   */
  async enrichPromptWithGhosts(
    systemPrompt: string,
    userPrompt: string,
    context: ContextScope
  ): Promise<EnrichedPrompt> {
    // Get relevant ghosts for this context
    const location = this.getWorkflowLocation(context);
    const ghosts = await this.epitaphSystem.awakenGhosts(location, context);

    // Build enriched prompt with ghost layer
    const enrichedPrompt = this.epitaphSystem.enrichPromptWithGhosts(
      systemPrompt,
      userPrompt,
      ghosts
    );

    // Log the ghost injection
    console.log(`🎭 ${ghosts.length} ghosts speaking into prompt at ${location}`);

    return enrichedPrompt;
  }

  /**
   * Crystallize context when it completes or fails
   */
  async crystallizeContext(
    context: ContextScope,
    finalState: any,
    journey?: any
  ): Promise<void> {
    // Determine if this was a success or failure
    const wasSuccessful = this.evaluateContextSuccess(finalState);

    // Add metadata about the crystallization
    const enrichedState = {
      ...finalState,
      crystallized_at: new Date().toISOString(),
      was_successful: wasSuccessful,
      ghost_wisdom_level: this.calculateWisdomLevel(journey)
    };

    // Crystallize through epitaph system
    await this.epitaphSystem.crystallizeContext(context, enrichedState, journey);

    // Notify listeners
    this.emit('context_crystallized', {
      context_id: context.thread_id || `${context.venture}_${context.project}`,
      success: wasSuccessful,
      epitaphs_created: journey?.decisions?.length || 1
    });
  }

  /**
   * Get suggested features based on ghost regrets
   */
  private async getSuggestedFeatures(context: ContextScope): Promise<string[]> {
    const location = this.getWorkflowLocation(context);

    // This would query the database for discovered features
    // that past ghosts wished they had known about
    const features = [
      'Consider using ValidationGate for signal quality',
      'Pattern detection might reveal hidden correlations',
      'Check if this workflow has a known automation'
    ];

    return features.slice(0, 3);
  }

  /**
   * Apply ghost wisdom to validation
   */
  private async applyGhostValidation(signal: GhostInjectedSignal): Promise<void> {
    if (!this.validationGate) return;

    // If ghosts are warning strongly, increase validation strictness
    const strongWarnings = signal.ghost_layer?.voices.filter(v => v.weight > 0.7) || [];

    if (strongWarnings.length > 0) {
      // Apply stricter validation when ghosts are concerned
      signal.validation_metadata = {
        ...signal.validation_metadata,
        ghost_warnings: strongWarnings.length,
        validation_level: 'strict',
        reason: 'Ghost voices indicate potential issues'
      };
    }
  }

  /**
   * Get workflow location from context
   */
  private getWorkflowLocation(context: ContextScope): string {
    const parts = [];

    if (context.venture) parts.push(context.venture);
    if (context.project) parts.push(context.project);
    if (context.thread_id) parts.push(context.thread_id);

    // Add any current workflow step if available
    if (context['current_step']) {
      parts.push(context['current_step']);
    }

    return parts.join('/') || 'root';
  }

  /**
   * Evaluate if context was successful
   */
  private evaluateContextSuccess(finalState: any): boolean {
    // Check explicit success flag
    if (typeof finalState.success === 'boolean') {
      return finalState.success;
    }

    // Check for error indicators
    if (finalState.errors?.length > 0) return false;
    if (finalState.failed === true) return false;
    if (finalState.status === 'failed') return false;

    // Check for success indicators
    if (finalState.completed === true) return true;
    if (finalState.status === 'success') return true;
    if (finalState.achieved_goals?.length > 0) return true;

    // Default to successful if no clear failure
    return true;
  }

  /**
   * Calculate wisdom level from journey
   */
  private calculateWisdomLevel(journey: any): number {
    if (!journey) return 0.5;

    let wisdomLevel = 0.5;

    // Increase for decisions made
    if (journey.decisions?.length > 0) {
      wisdomLevel += Math.min(0.2, journey.decisions.length * 0.02);
    }

    // Increase for features discovered
    if (journey.features_discovered?.length > 0) {
      wisdomLevel += 0.1;
    }

    // Increase for patterns recognized
    if (journey.patterns_recognized?.length > 0) {
      wisdomLevel += 0.1;
    }

    // Decrease for repeated failures
    if (journey.repeated_failures > 2) {
      wisdomLevel -= 0.2;
    }

    return Math.max(0, Math.min(1, wisdomLevel));
  }
}

/**
 * Middleware for injecting ghosts into signal pipeline
 */
export function createGhostMiddleware(
  contextPersistence: ContextPersistence
): (signal: Signal) => Promise<Signal> {
  const bridge = new SignalEpitaphBridge(contextPersistence);

  return async (signal: Signal): Promise<Signal> => {
    // Process signal through ghost layer
    const ghostInjected = await bridge.processSignalWithGhosts(signal);

    // Return the enriched signal
    return ghostInjected;
  };
}

/**
 * Create a ghost-aware signal processor
 */
export function createGhostAwareProcessor(
  baseProcessor: SignalProcessor,
  contextPersistence: ContextPersistence
): SignalProcessor {
  const bridge = new SignalEpitaphBridge(contextPersistence);

  return {
    async processSignal(signal: Signal): Promise<EnrichedSignal> {
      // First, get ghost wisdom
      const ghostInjected = await bridge.processSignalWithGhosts(signal);

      // Then process through base processor
      const processed = await baseProcessor.processSignal(ghostInjected);

      // Merge ghost layer into processed signal
      return {
        ...processed,
        ...ghostInjected.ghost_layer ? { ghost_layer: ghostInjected.ghost_layer } : {}
      };
    }
  };
}

// Export singleton bridge instance
let bridgeInstance: SignalEpitaphBridge | null = null;

export function getSignalEpitaphBridge(
  contextPersistence?: ContextPersistence,
  validationGate?: ValidationGate
): SignalEpitaphBridge {
  if (!bridgeInstance) {
    if (!contextPersistence) {
      throw new Error('ContextPersistence required for initial bridge creation');
    }
    bridgeInstance = new SignalEpitaphBridge(contextPersistence, validationGate);
  }
  return bridgeInstance;
}