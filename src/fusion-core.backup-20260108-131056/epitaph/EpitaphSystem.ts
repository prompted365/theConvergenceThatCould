/**
 * EpitaphSystem for operationTorque
 *
 * Active ghosts that speak directly into the prompt stream between system and user layers.
 * Past contexts become living voices that guide future decisions.
 *
 * "The epitaphs are VOICES. When an agent/context traverses a path that others have walked before,
 * the epitaphs of those who came before literally inject themselves as a middle layer."
 */

import { EventEmitter } from 'events';
import { ContextScope, ContextPersistence } from '../context/ContextPersistence';
import { Signal, EnrichedSignal } from '../types/fusion-core';
import { EpitaphDatabase, DecisionPoint } from './EpitaphDatabase';
import crypto from 'crypto';

// Core epitaph structure - the ghost's voice
export interface EpitaphCore {
  // Identity & Location
  id: string;
  context_id: string;
  venture?: string;
  project?: string;
  thread_id?: string;
  workflow_location: string;  // WHERE the ghost died/crystallized

  // The Voice - what the ghost actually says
  message: string;             // Direct wisdom/warning
  motivation: string;          // WHY the decision was made
  outcome: string;             // What actually happened
  regret: string;              // What they wish they'd known

  // Voice Control
  weight: number;              // How loud the ghost speaks (0-1)
  ttl_decay: number;           // Fade rate per use (default 0.95)
  uses_count: number;          // Times this epitaph has been invoked
  relevance_threshold: number; // Minimum score to speak (default 0.7)

  // Metadata
  created_at: Date;
  environmental_snapshot?: any; // Conditions at death
  final_state?: any;            // Final context state
}

// A ghost echo - an epitaph prepared to speak
export interface GhostEcho extends EpitaphCore {
  relevance_score: number;      // How relevant to current context
  effective_weight: number;     // weight * decay^uses_count * relevance
  distance_from_location: number; // How far from current location
}

// Enriched prompt with ghost layer
export interface EnrichedPrompt {
  system: string;
  epitaph_layer?: string;       // The ghosts speak HERE
  user: string;
  metadata?: {
    ghost_count: number;
    strongest_ghost?: string;
    drift_warning?: boolean;
  };
}

// Drift metrics for anchoring
export interface DriftMetrics {
  semantic_drift: number;       // Distance from historical patterns
  decision_drift: number;       // Deviation from past decisions
  warning_level: number;        // 0-1, how concerned we should be
  suggested_anchors?: string[]; // Patterns to re-anchor to
}

export class EpitaphSystem extends EventEmitter {
  private contextPersistence: ContextPersistence;
  private epitaphCache: Map<string, EpitaphCore[]>;
  private workflowTracker: WorkflowTracker;
  private driftAnchor: DriftAnchor;
  private db: EpitaphDatabase;

  constructor(contextPersistence: ContextPersistence, dbPath: string = 'contexts/epitaphs.db') {
    super();
    this.contextPersistence = contextPersistence;
    this.epitaphCache = new Map();
    this.workflowTracker = new WorkflowTracker();
    this.driftAnchor = new DriftAnchor();

    // Initialize database
    this.db = new EpitaphDatabase(dbPath);
  }

  /**
   * Process a signal with ghost wisdom - the core integration point
   */
  async processSignalWithGhosts(signal: Signal): Promise<EnrichedSignal> {
    const location = this.workflowTracker.getCurrentLocation(signal.context);

    // Awaken the relevant ghosts
    const ghosts = await this.awakenGhosts(location, signal.context);

    // Check for drift from historical patterns
    const drift = this.driftAnchor.detectDrift(signal.context, ghosts);

    // Amplify ghost voices if drift detected
    const activeGhosts = drift.warning_level > 0.5
      ? this.driftAnchor.amplifyGhostsOnDrift(ghosts, drift)
      : ghosts;

    // Inject the ghost chorus into the signal
    const enrichedSignal: EnrichedSignal = {
      ...signal,
      epitaph_chorus: activeGhosts.map(g => ({
        ghost_id: g.context_id,
        whisper: g.message,
        strength: g.effective_weight,
        motivation: g.motivation
      })),
      drift_metrics: drift
    };

    // Update use counts for invoked epitaphs
    await this.updateUseCounts(activeGhosts);

    // Emit event for monitoring
    this.emit('ghosts_awakened', {
      location,
      ghost_count: activeGhosts.length,
      drift_level: drift.warning_level
    });

    return enrichedSignal;
  }

  /**
   * Awaken ghosts relevant to the current context
   */
  async awakenGhosts(location: string, context: ContextScope): Promise<GhostEcho[]> {
    // Get ghosts who died at this exact location
    const locationGhosts = await this.queryGhostsByLocation(location);

    // Get ghosts from similar contexts
    const contextualGhosts = await this.queryGhostsBySimilarity(context);

    // Combine and score all potential ghosts
    const allGhosts = [...locationGhosts, ...contextualGhosts];
    const scoredGhosts = await this.scoreGhostRelevance(allGhosts, context, location);

    // Filter by relevance threshold and sort by effective weight
    const activeGhosts = scoredGhosts
      .filter(g => g.relevance_score >= g.relevance_threshold)
      .sort((a, b) => b.effective_weight - a.effective_weight)
      .slice(0, 5); // Maximum 5 voices in the chorus

    return activeGhosts;
  }

  /**
   * Enrich a prompt with ghost voices - they speak between system and user
   */
  enrichPromptWithGhosts(
    systemPrompt: string,
    userPrompt: string,
    ghosts: GhostEcho[]
  ): EnrichedPrompt {
    if (ghosts.length === 0) {
      return { system: systemPrompt, user: userPrompt };
    }

    // Build the ghost layer - each ghost speaks
    const ghostVoices = ghosts.map((g, i) => {
      const prefix = g.effective_weight > 0.8 ? '⚠️ STRONG ECHO' : '👻 Echo';
      return `[${prefix} from ${g.context_id}]: "${g.message}"
  → Motivation: ${g.motivation}
  → Outcome: ${g.outcome}
  ${g.regret ? `→ Regret: ${g.regret}` : ''}`;
    });

    const epitaphLayer = `
=== ECHOES FROM PAST CONTEXTS ===
${ghostVoices.join('\n\n')}
=== END ECHOES ===
`;

    return {
      system: systemPrompt,
      epitaph_layer: epitaphLayer,
      user: userPrompt,
      metadata: {
        ghost_count: ghosts.length,
        strongest_ghost: ghosts[0]?.context_id,
        drift_warning: ghosts.some(g => g.message.includes('DRIFT WARNING'))
      }
    };
  }

  /**
   * Crystallize a context into epitaphs when it dies/completes
   */
  async crystallizeContext(
    context: ContextScope,
    finalState: any,
    journey?: any
  ): Promise<void> {
    // Extract the journey if not provided
    const contextJourney = journey || await this.extractJourney(context);

    // Create epitaphs at each significant decision point
    for (const decision of contextJourney.decisions) {
      const epitaph = await this.generateEpitaph(
        context,
        decision,
        finalState,
        contextJourney
      );

      await this.persistEpitaph(epitaph);
    }

    // Create a summary epitaph for the overall context
    const summaryEpitaph = await this.generateSummaryEpitaph(
      context,
      contextJourney,
      finalState
    );

    await this.persistEpitaph(summaryEpitaph);

    // Clear cache for this location to force refresh
    this.invalidateCache(context);

    // Emit crystallization event
    this.emit('context_crystallized', {
      context_id: context.thread_id || 'unknown',
      epitaph_count: contextJourney.decisions.length + 1,
      final_state: finalState
    });
  }

  /**
   * Generate an epitaph from a decision point
   */
  private async generateEpitaph(
    context: ContextScope,
    decision: any,
    finalState: any,
    journey: any
  ): Promise<EpitaphCore> {
    // Calculate initial weight based on outcome quality
    const weight = this.calculateEpitaphWeight(decision, finalState);

    // Extract wisdom from the decision
    const wisdom = this.extractWisdom(decision, finalState, journey);

    return {
      id: `epitaph_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      context_id: context.thread_id || `${context.venture}_${context.project}`,
      venture: context.venture,
      project: context.project,
      thread_id: context.thread_id,
      workflow_location: decision.location || this.workflowTracker.getCurrentLocation(context),

      message: wisdom.message,
      motivation: wisdom.motivation,
      outcome: wisdom.outcome,
      regret: wisdom.regret,

      weight,
      ttl_decay: 0.95,
      uses_count: 0,
      relevance_threshold: 0.7,

      created_at: new Date(),
      environmental_snapshot: await this.captureEnvironment(),
      final_state: finalState
    };
  }

  /**
   * Extract wisdom from a decision and its outcome
   */
  private extractWisdom(decision: any, finalState: any, journey: any): {
    message: string;
    motivation: string;
    outcome: string;
    regret: string;
  } {
    // Determine if the decision was successful
    const wasSuccessful = this.evaluateSuccess(decision, finalState);

    // Build the core message
    const message = wasSuccessful
      ? `✓ ${decision.action} worked here. ${decision.key_insight || ''}`
      : `✗ Avoid ${decision.action}. ${decision.failure_reason || 'It leads to problems.'}`;

    // Extract motivation
    const motivation = decision.reasoning ||
      `Chose ${decision.action} because ${decision.context_factors?.join(', ') || 'it seemed right'}`;

    // Describe outcome
    const outcome = wasSuccessful
      ? decision.positive_result || 'Success'
      : decision.negative_result || 'Failure';

    // Express regret (what we wish we'd known)
    const regret = this.extractRegret(decision, finalState, journey);

    return { message, motivation, outcome, regret };
  }

  /**
   * Extract regrets - these become feature discovery opportunities
   */
  private extractRegret(decision: any, finalState: any, journey: any): string {
    const regrets = [];

    // Check for overlooked features
    if (decision.features_missed) {
      regrets.push(`Didn't know about ${decision.features_missed.join(', ')}`);
    }

    // Check for better alternatives discovered later
    if (journey.better_alternative) {
      regrets.push(`Should have used ${journey.better_alternative}`);
    }

    // Check for timing issues
    if (decision.timing_issue) {
      regrets.push(`Should have waited for ${decision.timing_issue}`);
    }

    return regrets.join('. ') || 'None - this was the right choice at the time.';
  }

  // Helper methods using real database
  private async queryGhostsByLocation(location: string): Promise<EpitaphCore[]> {
    // Check cache first
    const cacheKey = `location:${location}`;
    if (this.epitaphCache.has(cacheKey)) {
      return this.epitaphCache.get(cacheKey)!;
    }

    // Query database
    const epitaphs = await this.db.queryByLocation(location);

    // Cache for 5 minutes
    this.epitaphCache.set(cacheKey, epitaphs);
    setTimeout(() => this.epitaphCache.delete(cacheKey), 5 * 60 * 1000);

    return epitaphs;
  }

  private async queryGhostsBySimilarity(context: ContextScope): Promise<EpitaphCore[]> {
    // Check cache first
    const cacheKey = `context:${context.venture}:${context.project}:${context.thread_id}`;
    if (this.epitaphCache.has(cacheKey)) {
      return this.epitaphCache.get(cacheKey)!;
    }

    // Query database
    const epitaphs = await this.db.queryBySimilarity(context);

    // Cache for 5 minutes
    this.epitaphCache.set(cacheKey, epitaphs);
    setTimeout(() => this.epitaphCache.delete(cacheKey), 5 * 60 * 1000);

    return epitaphs;
  }

  private async scoreGhostRelevance(
    ghosts: EpitaphCore[],
    context: ContextScope,
    location: string
  ): Promise<GhostEcho[]> {
    // Score and transform epitaphs into echoes
    return ghosts.map(g => {
      // Calculate relevance based on multiple factors
      let relevanceScore = 0.5;  // Base score

      // Location match bonus
      if (g.workflow_location === location) {
        relevanceScore += 0.3;
      } else if (g.workflow_location.startsWith(location.split('/')[0])) {
        relevanceScore += 0.1;
      }

      // Context match bonus
      if (g.venture === context.venture) relevanceScore += 0.1;
      if (g.project === context.project) relevanceScore += 0.1;

      // Calculate distance from current location
      const locationParts = location.split('/');
      const epitaphParts = g.workflow_location.split('/');
      const commonParts = locationParts.filter((part, i) => epitaphParts[i] === part);
      const distance = Math.max(locationParts.length, epitaphParts.length) - commonParts.length;

      // Calculate effective weight with decay
      const effectiveWeight = g.weight * Math.pow(g.ttl_decay, g.uses_count);

      return {
        ...g,
        relevance_score: Math.min(1, relevanceScore),
        effective_weight: effectiveWeight,
        distance_from_location: distance
      };
    });
  }

  private async updateUseCounts(ghosts: GhostEcho[]): Promise<void> {
    // Extract IDs and update in database
    const ghostIds = ghosts.map(g => g.id);
    await this.db.incrementUseCount(ghostIds);

    // Also record the chorus event
    const location = this.workflowTracker.getCurrentLocation({} as any);
    const contextId = ghosts[0]?.context_id || 'unknown';
    const hasDriftWarning = ghosts.some(g => g.message.includes('DRIFT WARNING'));

    await this.db.recordChorus(location, contextId, ghosts, hasDriftWarning);
  }

  private async persistEpitaph(epitaph: EpitaphCore): Promise<void> {
    await this.db.saveEpitaph(epitaph);
    console.log('Epitaph crystallized:', epitaph.id);
  }

  private calculateEpitaphWeight(decision: any, finalState: any): number {
    // Calculate weight based on outcome importance
    let weight = 0.5;  // Base weight

    // Success/failure impact
    if (finalState.success) {
      weight += 0.2;
    } else if (finalState.criticalFailure) {
      weight = 0.9;  // Critical failures speak louder
    }

    // Complexity factor
    if (decision.complexity === 'high') weight += 0.1;

    // Learning value
    if (decision.features_missed?.length > 0) weight += 0.1;
    if (decision.timing_issue) weight += 0.1;

    return Math.min(1.0, weight);
  }

  private evaluateSuccess(decision: any, finalState: any): boolean {
    // Determine if decision was successful
    if (decision.outcome) return decision.outcome === 'success';
    if (finalState.success !== undefined) return finalState.success;

    // Check for failure indicators
    if (finalState.errors?.length > 0) return false;
    if (decision.negative_result) return false;

    // Default to success if no clear failure
    return true;
  }

  private async extractJourney(context: ContextScope): Promise<any> {
    // Extract journey from context persistence
    const journey = {
      decisions: [],
      milestones: [],
      better_alternative: null
    };

    // Get context history from persistence
    const contextHistory = await this.contextPersistence.retrieveContext(
      context.venture,
      context.project,
      context.thread_id
    );

    if (contextHistory) {
      // Extract decision points from history
      if (contextHistory.decision_points) {
        journey.decisions = contextHistory.decision_points;
      }

      // Extract milestones
      if (contextHistory.milestones) {
        journey.milestones = contextHistory.milestones;
      }
    }

    return journey;
  }

  private async generateSummaryEpitaph(
    context: ContextScope,
    journey: any,
    finalState: any
  ): Promise<EpitaphCore> {
    // Generate overall summary epitaph
    const id = `epitaph_summary_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

    // Build summary message from journey
    const successCount = journey.decisions.filter(d => d.outcome === 'success').length;
    const totalDecisions = journey.decisions.length;

    const message = totalDecisions > 0
      ? `Journey completed with ${successCount}/${totalDecisions} successful decisions. ${
          finalState.key_learning || 'Each step taught valuable lessons.'
        }`
      : 'Context completed its purpose.';

    const motivation = `Navigated ${context.venture}/${context.project} to ${
      finalState.success ? 'successful completion' : 'gain important insights'
    }`;

    const outcome = finalState.summary ||
      (finalState.success ? 'Mission accomplished' : 'Valuable lessons learned');

    // Extract key regret from journey
    const regrets = journey.decisions
      .filter(d => d.features_missed?.length > 0)
      .map(d => d.features_missed)
      .flat();

    const regret = regrets.length > 0
      ? `Overlooked features: ${regrets.slice(0, 3).join(', ')}`
      : 'Journey was well-navigated with available knowledge';

    return {
      id,
      context_id: context.thread_id || `${context.venture}_${context.project}`,
      venture: context.venture,
      project: context.project,
      thread_id: context.thread_id,
      workflow_location: this.workflowTracker.getCurrentLocation(context),
      message,
      motivation,
      outcome,
      regret,
      weight: 0.7,  // Summary epitaphs have good weight
      ttl_decay: 0.98,  // Decay slower than individual decisions
      uses_count: 0,
      relevance_threshold: 0.6,
      created_at: new Date(),
      environmental_snapshot: await this.captureEnvironment(),
      final_state: finalState
    };
  }

  private async captureEnvironment(): Promise<any> {
    // Capture current environmental state
    const environment = {
      timestamp: new Date().toISOString(),
      system: {
        platform: process.platform,
        nodeVersion: process.version,
        memory: process.memoryUsage(),
        uptime: process.uptime()
      },
      activeStreams: [],  // Would be populated from stream monitoring
      resourceUsage: {
        cpu: process.cpuUsage(),
        memory: process.memoryUsage()
      },
      externalConditions: {
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        locale: Intl.DateTimeFormat().resolvedOptions().locale
      }
    };

    return environment;
  }

  private invalidateCache(context: ContextScope): void {
    // Clear relevant caches
    const location = this.workflowTracker.getCurrentLocation(context);
    this.epitaphCache.delete(location);
  }
}

/**
 * WorkflowTracker - Knows WHERE we are in the execution path
 */
export class WorkflowTracker {
  getCurrentLocation(context: any): string {
    // Build hierarchical workflow location
    const parts = [];

    if (context.venture) parts.push(context.venture);
    if (context.project) parts.push(context.project);
    if (context.thread_id) parts.push(context.thread_id);
    if (context.current_step) parts.push(context.current_step);

    return parts.join('/') || 'root';
  }

  recordDecisionPoint(context: ContextScope, decision: any): void {
    // Mark significant waypoints where ghosts should speak
    console.log(`Decision point recorded at ${this.getCurrentLocation(context)}`);
  }
}

/**
 * DriftAnchor - Detects when we're drifting from historical patterns
 */
export class DriftAnchor {
  detectDrift(context: ContextScope, epitaphs: GhostEcho[]): DriftMetrics {
    if (epitaphs.length === 0) {
      return {
        semantic_drift: 0,
        decision_drift: 0,
        warning_level: 0
      };
    }

    // Extract patterns from epitaphs
    const historicalPatterns = this.extractPatterns(epitaphs);
    const currentPattern = this.extractCurrentPattern(context);

    // Calculate drift metrics
    const semanticDrift = this.calculateSemanticDistance(historicalPatterns, currentPattern);
    const decisionDrift = this.calculateDecisionDrift(historicalPatterns, context);

    // Determine warning level
    const warningLevel = Math.max(semanticDrift, decisionDrift);

    return {
      semantic_drift: semanticDrift,
      decision_drift: decisionDrift,
      warning_level: warningLevel,
      suggested_anchors: warningLevel > 0.7 ? this.suggestAnchors(historicalPatterns) : undefined
    };
  }

  amplifyGhostsOnDrift(ghosts: GhostEcho[], drift: DriftMetrics): GhostEcho[] {
    if (drift.warning_level > 0.7) {
      // Make ghosts louder when drift is high
      return ghosts.map(g => ({
        ...g,
        weight: Math.min(1.0, g.weight * 1.5),
        message: `⚠️ DRIFT WARNING: ${g.message}`,
        effective_weight: Math.min(1.0, g.effective_weight * 1.5)
      }));
    }
    return ghosts;
  }

  private extractPatterns(epitaphs: GhostEcho[]): any {
    // Extract patterns from epitaph history
    const patterns = {
      decisions: new Map<string, number>(),
      workflows: new Set<string>(),
      outcomes: { success: 0, failure: 0 },
      features: new Set<string>(),
      timings: []
    };

    for (const epitaph of epitaphs) {
      // Track decision patterns
      const decision = epitaph.motivation.toLowerCase();
      patterns.decisions.set(decision, (patterns.decisions.get(decision) || 0) + 1);

      // Track workflow patterns
      patterns.workflows.add(epitaph.workflow_location);

      // Track outcome patterns
      if (epitaph.outcome.includes('success') || epitaph.outcome.includes('✓')) {
        patterns.outcomes.success++;
      } else {
        patterns.outcomes.failure++;
      }

      // Track missed features from regrets
      const featureMatch = epitaph.regret.match(/about ([^,]+)/g);
      if (featureMatch) {
        featureMatch.forEach(f => patterns.features.add(f));
      }
    }

    return patterns;
  }

  private extractCurrentPattern(context: ContextScope): any {
    // Extract pattern from current context
    return {
      location: this.workflowTracker.getCurrentLocation(context),
      venture: context.venture,
      project: context.project,
      temporal: context.temporal_marker,
      parent: context.parent_context
    };
  }

  private calculateSemanticDistance(historical: any, current: any): number {
    // Calculate semantic drift
    if (!historical.workflows || historical.workflows.size === 0) {
      return 0;  // No history to compare
    }

    // Check if current location matches any historical workflow
    const locationMatch = Array.from(historical.workflows).some(
      w => current.location.startsWith(w) || w.startsWith(current.location)
    );

    if (locationMatch) {
      return 0;  // Perfect match
    }

    // Calculate distance based on path similarity
    const currentParts = current.location.split('/');
    let minDistance = 1.0;

    for (const workflow of historical.workflows) {
      const workflowParts = workflow.split('/');
      const commonParts = currentParts.filter((p, i) => workflowParts[i] === p);
      const distance = 1 - (commonParts.length / Math.max(currentParts.length, workflowParts.length));
      minDistance = Math.min(minDistance, distance);
    }

    return minDistance;
  }

  private calculateDecisionDrift(historical: any, context: ContextScope): number {
    // Calculate decision pattern drift
    if (!historical.decisions || historical.decisions.size === 0) {
      return 0;  // No history to compare
    }

    // Check success/failure ratio drift
    const totalOutcomes = historical.outcomes.success + historical.outcomes.failure;
    if (totalOutcomes === 0) return 0;

    const historicalSuccessRate = historical.outcomes.success / totalOutcomes;

    // If we're in a context with many failures but history shows success, there's drift
    if (historicalSuccessRate > 0.7 && historical.outcomes.failure > 2) {
      return 0.5;  // Moderate drift
    }

    // If we're repeating failed patterns
    if (historicalSuccessRate < 0.3 && historical.outcomes.failure > 5) {
      return 0.8;  // High drift - we're in dangerous territory
    }

    return 0;
  }

  private suggestAnchors(patterns: any): string[] {
    // Suggest patterns to re-anchor to
    const anchors: string[] = [];

    // Suggest successful workflows
    if (patterns.workflows) {
      const successfulWorkflows = Array.from(patterns.workflows)
        .filter(w => !w.includes('failure'))
        .slice(0, 3);
      anchors.push(...successfulWorkflows.map(w => `Return to workflow: ${w}`));
    }

    // Suggest missed features
    if (patterns.features && patterns.features.size > 0) {
      const features = Array.from(patterns.features).slice(0, 2);
      anchors.push(...features.map(f => `Consider using ${f}`));
    }

    // Suggest timing adjustments
    if (patterns.outcomes && patterns.outcomes.failure > patterns.outcomes.success) {
      anchors.push('Slow down - history shows rushing leads to failures');
    }

    return anchors;
  }
}

// Export singleton getter
let epitaphSystemInstance: EpitaphSystem | null = null;

export function getEpitaphSystem(contextPersistence?: ContextPersistence): EpitaphSystem {
  if (!epitaphSystemInstance) {
    if (!contextPersistence) {
      throw new Error('ContextPersistence required for initial EpitaphSystem creation');
    }
    epitaphSystemInstance = new EpitaphSystem(contextPersistence);
  }
  return epitaphSystemInstance;
}