/**
 * Agent Lifecycle Manager for Epitaph System
 *
 * Manages the birth, life, and crystallization of autonomous agents.
 * When agents complete their mission or fail, their wisdom becomes epitaphs.
 */

import { EventEmitter } from 'events';
import { EpitaphSystem, EpitaphCore } from './EpitaphSystem';
import { ContextScope, ContextPersistence } from '../context/ContextPersistence';
import { EpitaphDatabase } from './EpitaphDatabase';
import crypto from 'crypto';

export interface AgentState {
  id: string;
  name: string;
  born_at: Date;
  status: 'active' | 'completing' | 'failed' | 'crystallized';
  mission: string;
  context: ContextScope;
  decision_log: DecisionRecord[];
  theory_of_mind: TheoryOfMind;
  learning_events: LearningEvent[];
  environmental_state: any;
}

export interface DecisionRecord {
  timestamp: Date;
  location: string;
  action: string;
  reasoning: string;
  confidence: number;
  outcome?: 'success' | 'failure' | 'pending';
  features_used: string[];
  features_missed?: string[];
  execution_time?: number;
  error?: string;
}

export interface TheoryOfMind {
  self_model: {
    capabilities: string[];
    limitations: string[];
    success_patterns: Map<string, number>;
    failure_patterns: Map<string, number>;
  };
  world_model: {
    actors: Map<string, ActorModel>;
    workflows: Map<string, WorkflowPattern>;
    discovered_features: Set<string>;
  };
}

export interface ActorModel {
  id: string;
  reliability: number;
  interaction_count: number;
  trust_level: number;
  predicted_behavior?: string;
}

export interface WorkflowPattern {
  path: string;
  success_rate: number;
  average_duration: number;
  common_failures: string[];
  best_practices: string[];
}

export interface LearningEvent {
  timestamp: Date;
  type: 'discovery' | 'correction' | 'optimization' | 'failure';
  description: string;
  impact: number;  // -1 to 1
  applied: boolean;
}

/**
 * Manages agent lifecycle from birth to crystallization
 */
export class AgentLifecycleManager extends EventEmitter {
  private agents: Map<string, AgentState> = new Map();
  private epitaphSystem: EpitaphSystem;
  private contextPersistence: ContextPersistence;
  private db: EpitaphDatabase;

  constructor(
    epitaphSystem: EpitaphSystem,
    contextPersistence: ContextPersistence
  ) {
    super();
    this.epitaphSystem = epitaphSystem;
    this.contextPersistence = contextPersistence;
    this.db = new EpitaphDatabase();
  }

  /**
   * Birth of an agent - beginning of its journey
   */
  async birthAgent(
    name: string,
    mission: string,
    context: ContextScope
  ): Promise<AgentState> {
    const agentId = `agent_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

    const agent: AgentState = {
      id: agentId,
      name,
      born_at: new Date(),
      status: 'active',
      mission,
      context,
      decision_log: [],
      theory_of_mind: {
        self_model: {
          capabilities: [],
          limitations: [],
          success_patterns: new Map(),
          failure_patterns: new Map()
        },
        world_model: {
          actors: new Map(),
          workflows: new Map(),
          discovered_features: new Set()
        }
      },
      learning_events: [],
      environmental_state: await this.captureEnvironment()
    };

    this.agents.set(agentId, agent);

    // Listen to past ghosts on birth
    await this.listenToGhosts(agent);

    this.emit('agent_born', {
      agent_id: agentId,
      name,
      mission,
      context
    });

    return agent;
  }

  /**
   * Record a decision made by the agent
   */
  async recordDecision(
    agentId: string,
    decision: Omit<DecisionRecord, 'timestamp'>
  ): Promise<void> {
    const agent = this.agents.get(agentId);
    if (!agent) throw new Error(`Agent ${agentId} not found`);

    const record: DecisionRecord = {
      ...decision,
      timestamp: new Date()
    };

    agent.decision_log.push(record);

    // Update Theory of Mind based on decision
    this.updateTheoryOfMind(agent, record);

    // Track learning if features were missed
    if (record.features_missed && record.features_missed.length > 0) {
      agent.learning_events.push({
        timestamp: new Date(),
        type: 'discovery',
        description: `Discovered features: ${record.features_missed.join(', ')}`,
        impact: 0.5,
        applied: false
      });

      // Add to world model
      record.features_missed.forEach(f =>
        agent.theory_of_mind.world_model.discovered_features.add(f)
      );
    }

    this.emit('decision_recorded', {
      agent_id: agentId,
      decision: record
    });
  }

  /**
   * Complete agent's mission - time to crystallize
   */
  async completeAgent(
    agentId: string,
    finalState: any
  ): Promise<void> {
    const agent = this.agents.get(agentId);
    if (!agent) throw new Error(`Agent ${agentId} not found`);

    agent.status = 'completing';

    // Build the journey from decision log
    const journey = this.buildJourney(agent);

    // Determine success/failure
    const wasSuccessful = this.evaluateMission(agent, finalState);

    // Pen the epitaphs - the agent's wisdom becomes voices
    await this.penEpitaphs(agent, journey, finalState, wasSuccessful);

    // Crystallize the context
    await this.epitaphSystem.crystallizeContext(
      agent.context,
      {
        ...finalState,
        agent_id: agent.id,
        agent_name: agent.name,
        mission: agent.mission,
        success: wasSuccessful,
        theory_of_mind: this.serializeTheoryOfMind(agent.theory_of_mind),
        total_decisions: agent.decision_log.length,
        learning_events: agent.learning_events.length
      },
      journey
    );

    agent.status = 'crystallized';

    this.emit('agent_crystallized', {
      agent_id: agentId,
      name: agent.name,
      success: wasSuccessful,
      epitaphs_created: journey.decisions.length + 1,
      wisdom_preserved: true
    });

    // The agent's voice now lives on as ghosts
    console.log(`💠 Agent ${agent.name} crystallized. Their wisdom echoes eternal.`);
  }

  /**
   * Pen epitaphs from the agent's journey
   */
  private async penEpitaphs(
    agent: AgentState,
    journey: any,
    finalState: any,
    wasSuccessful: boolean
  ): Promise<void> {
    // Create epitaphs for each significant decision
    for (const decision of agent.decision_log) {
      // Skip trivial decisions
      if (decision.confidence < 0.3) continue;

      const epitaph = await this.penSingleEpitaph(
        agent,
        decision,
        finalState,
        wasSuccessful
      );

      await this.db.saveEpitaph(epitaph);
    }

    // Create a final wisdom epitaph
    const wisdomEpitaph = await this.penWisdomEpitaph(agent, finalState, wasSuccessful);
    await this.db.saveEpitaph(wisdomEpitaph);
  }

  /**
   * Pen a single epitaph from a decision
   */
  private async penSingleEpitaph(
    agent: AgentState,
    decision: DecisionRecord,
    finalState: any,
    wasSuccessful: boolean
  ): Promise<EpitaphCore> {
    // Craft the message - what the ghost will say
    const message = this.craftGhostMessage(decision, wasSuccessful);

    // Extract the motivation - why the decision was made
    const motivation = decision.reasoning ||
      `Agent ${agent.name} chose ${decision.action} with ${(decision.confidence * 100).toFixed(0)}% confidence`;

    // Describe the outcome
    const outcome = decision.outcome === 'success'
      ? `✓ ${decision.action} succeeded`
      : decision.outcome === 'failure'
      ? `✗ ${decision.action} failed: ${decision.error || 'Unknown error'}`
      : `? ${decision.action} outcome uncertain`;

    // Express regret - what the agent wishes it knew
    const regret = this.extractRegret(decision, agent);

    // Calculate weight based on decision importance
    const weight = this.calculateDecisionWeight(decision, wasSuccessful);

    return {
      id: `epitaph_${agent.id}_${crypto.randomBytes(4).toString('hex')}`,
      context_id: agent.context.thread_id || agent.id,
      venture: agent.context.venture,
      project: agent.context.project,
      thread_id: agent.context.thread_id,
      workflow_location: decision.location,
      message,
      motivation,
      outcome,
      regret,
      weight,
      ttl_decay: 0.95,
      uses_count: 0,
      relevance_threshold: 0.7,
      created_at: new Date(),
      environmental_snapshot: agent.environmental_state,
      final_state: finalState
    };
  }

  /**
   * Pen the final wisdom epitaph - the agent's ultimate message
   */
  private async penWisdomEpitaph(
    agent: AgentState,
    finalState: any,
    wasSuccessful: boolean
  ): Promise<EpitaphCore> {
    // The agent's final message to future travelers
    const message = wasSuccessful
      ? `🌟 ${agent.name} succeeded: ${agent.mission}. Follow these patterns.`
      : `⚠️ ${agent.name} learned: ${agent.mission} requires different approach.`;

    // Synthesize motivation from entire journey
    const successRate = this.calculateSuccessRate(agent);
    const motivation = `Completed mission with ${successRate}% success rate across ${agent.decision_log.length} decisions`;

    // Summarize outcome
    const outcome = wasSuccessful
      ? `Mission accomplished. ${agent.learning_events.filter(e => e.type === 'discovery').length} discoveries made.`
      : `Mission incomplete. ${agent.learning_events.filter(e => e.type === 'failure').length} failures encountered.`;

    // Ultimate regret - the most important lesson
    const regret = this.extractUltimateRegret(agent);

    return {
      id: `epitaph_wisdom_${agent.id}`,
      context_id: agent.context.thread_id || agent.id,
      venture: agent.context.venture,
      project: agent.context.project,
      thread_id: agent.context.thread_id,
      workflow_location: `${agent.context.venture}/${agent.context.project}/complete`,
      message,
      motivation,
      outcome,
      regret,
      weight: 0.8,  // Wisdom epitaphs carry more weight
      ttl_decay: 0.98,  // Decay slower
      uses_count: 0,
      relevance_threshold: 0.6,
      created_at: new Date(),
      environmental_snapshot: agent.environmental_state,
      final_state: finalState
    };
  }

  /**
   * Listen to ghost wisdom when agent is born
   */
  private async listenToGhosts(agent: AgentState): Promise<void> {
    const location = `${agent.context.venture}/${agent.context.project}`;
    const ghosts = await this.epitaphSystem.awakenGhosts(location, agent.context);

    if (ghosts.length > 0) {
      console.log(`👻 ${ghosts.length} ghosts whisper to newborn ${agent.name}:`);

      // Learn from ghost wisdom
      for (const ghost of ghosts) {
        console.log(`  💭 "${ghost.message}"`);

        // Extract features from ghost regrets
        const features = this.extractFeaturesFromGhost(ghost);
        features.forEach(f =>
          agent.theory_of_mind.world_model.discovered_features.add(f)
        );

        // Learn from ghost patterns
        if (ghost.outcome.includes('success')) {
          agent.theory_of_mind.self_model.success_patterns.set(
            ghost.workflow_location,
            (agent.theory_of_mind.self_model.success_patterns.get(ghost.workflow_location) || 0) + 1
          );
        } else {
          agent.theory_of_mind.self_model.failure_patterns.set(
            ghost.workflow_location,
            (agent.theory_of_mind.self_model.failure_patterns.get(ghost.workflow_location) || 0) + 1
          );
        }
      }

      // Record learning from ghosts
      agent.learning_events.push({
        timestamp: new Date(),
        type: 'discovery',
        description: `Learned from ${ghosts.length} ghost voices at birth`,
        impact: 0.8,
        applied: true
      });
    }
  }

  /**
   * Helper methods
   */

  private buildJourney(agent: AgentState): any {
    return {
      decisions: agent.decision_log.map(d => ({
        location: d.location,
        action: d.action,
        reasoning: d.reasoning,
        outcome: d.outcome,
        features_missed: d.features_missed,
        confidence: d.confidence
      })),
      milestones: this.extractMilestones(agent),
      features_discovered: Array.from(agent.theory_of_mind.world_model.discovered_features),
      patterns_recognized: this.extractPatterns(agent)
    };
  }

  private evaluateMission(agent: AgentState, finalState: any): boolean {
    // Check explicit success
    if (typeof finalState.success === 'boolean') return finalState.success;

    // Check success rate
    const successRate = this.calculateSuccessRate(agent);
    if (successRate > 70) return true;

    // Check for critical failures
    const criticalFailures = agent.decision_log.filter(
      d => d.outcome === 'failure' && d.confidence > 0.8
    );
    if (criticalFailures.length > 2) return false;

    // Default to success if mission seems complete
    return agent.status === 'completing';
  }

  private calculateSuccessRate(agent: AgentState): number {
    const decisions = agent.decision_log.filter(d => d.outcome !== 'pending');
    if (decisions.length === 0) return 50;

    const successes = decisions.filter(d => d.outcome === 'success').length;
    return Math.round((successes / decisions.length) * 100);
  }

  private craftGhostMessage(decision: DecisionRecord, wasSuccessful: boolean): string {
    if (decision.outcome === 'success') {
      return `✓ ${decision.action} works at ${decision.location}. Trust this path.`;
    } else if (decision.outcome === 'failure') {
      return `✗ Avoid ${decision.action} at ${decision.location}. ${decision.error || 'It leads to failure.'}`;
    } else {
      return `⚡ ${decision.action} attempted at ${decision.location} with uncertain results.`;
    }
  }

  private extractRegret(decision: DecisionRecord, agent: AgentState): string {
    const regrets: string[] = [];

    if (decision.features_missed && decision.features_missed.length > 0) {
      regrets.push(`Didn't know about: ${decision.features_missed.join(', ')}`);
    }

    if (decision.outcome === 'failure' && decision.confidence > 0.7) {
      regrets.push(`Overconfident at ${(decision.confidence * 100).toFixed(0)}% when should have been cautious`);
    }

    if (decision.execution_time && decision.execution_time > 5000) {
      regrets.push(`Took too long (${(decision.execution_time / 1000).toFixed(1)}s) - should optimize`);
    }

    return regrets.join('. ') || 'No regrets - decision was sound with available knowledge.';
  }

  private extractUltimateRegret(agent: AgentState): string {
    // Find the most impactful missed opportunity
    const allMissedFeatures = new Set<string>();
    agent.decision_log.forEach(d => {
      if (d.features_missed) {
        d.features_missed.forEach(f => allMissedFeatures.add(f));
      }
    });

    if (allMissedFeatures.size > 0) {
      const features = Array.from(allMissedFeatures).slice(0, 3);
      return `Should have known about: ${features.join(', ')}. Would have changed everything.`;
    }

    // Find repeated failures
    const failurePatterns = Array.from(agent.theory_of_mind.self_model.failure_patterns.entries())
      .filter(([_, count]) => count > 2)
      .map(([pattern, _]) => pattern);

    if (failurePatterns.length > 0) {
      return `Repeated same mistake at: ${failurePatterns[0]}. Learn this pattern.`;
    }

    return 'Journey was optimal with available knowledge. No major regrets.';
  }

  private calculateDecisionWeight(decision: DecisionRecord, wasSuccessful: boolean): number {
    let weight = 0.5;  // Base weight

    // High confidence decisions matter more
    weight += decision.confidence * 0.2;

    // Failed high-confidence decisions are very important
    if (decision.outcome === 'failure' && decision.confidence > 0.7) {
      weight += 0.3;
    }

    // Decisions with missed features are valuable
    if (decision.features_missed && decision.features_missed.length > 0) {
      weight += 0.1;
    }

    return Math.min(1.0, weight);
  }

  private updateTheoryOfMind(agent: AgentState, decision: DecisionRecord): void {
    // Update success/failure patterns
    if (decision.outcome === 'success') {
      const count = agent.theory_of_mind.self_model.success_patterns.get(decision.location) || 0;
      agent.theory_of_mind.self_model.success_patterns.set(decision.location, count + 1);
    } else if (decision.outcome === 'failure') {
      const count = agent.theory_of_mind.self_model.failure_patterns.get(decision.location) || 0;
      agent.theory_of_mind.self_model.failure_patterns.set(decision.location, count + 1);
    }

    // Update workflow patterns
    if (!agent.theory_of_mind.world_model.workflows.has(decision.location)) {
      agent.theory_of_mind.world_model.workflows.set(decision.location, {
        path: decision.location,
        success_rate: 0,
        average_duration: 0,
        common_failures: [],
        best_practices: []
      });
    }
  }

  private extractMilestones(agent: AgentState): string[] {
    const milestones: string[] = [];

    // First decision
    if (agent.decision_log.length > 0) {
      milestones.push(`Started with ${agent.decision_log[0].action}`);
    }

    // Major discoveries
    const discoveries = agent.learning_events.filter(e => e.type === 'discovery' && e.impact > 0.7);
    discoveries.forEach(d => milestones.push(d.description));

    // Optimization achievements
    const optimizations = agent.learning_events.filter(e => e.type === 'optimization');
    if (optimizations.length > 0) {
      milestones.push(`${optimizations.length} optimizations applied`);
    }

    return milestones;
  }

  private extractPatterns(agent: AgentState): string[] {
    const patterns: string[] = [];

    // Success patterns
    agent.theory_of_mind.self_model.success_patterns.forEach((count, pattern) => {
      if (count >= 2) {
        patterns.push(`success-pattern:${pattern}`);
      }
    });

    // Failure patterns to avoid
    agent.theory_of_mind.self_model.failure_patterns.forEach((count, pattern) => {
      if (count >= 2) {
        patterns.push(`avoid-pattern:${pattern}`);
      }
    });

    return patterns;
  }

  private extractFeaturesFromGhost(ghost: any): string[] {
    const features: string[] = [];

    // Extract from regret
    const regretMatch = ghost.regret.match(/about ([^,]+)/g);
    if (regretMatch) {
      regretMatch.forEach(match => {
        const feature = match.replace('about ', '');
        features.push(feature);
      });
    }

    return features;
  }

  private serializeTheoryOfMind(tom: TheoryOfMind): any {
    return {
      self_model: {
        capabilities: tom.self_model.capabilities,
        limitations: tom.self_model.limitations,
        success_patterns: Array.from(tom.self_model.success_patterns.entries()),
        failure_patterns: Array.from(tom.self_model.failure_patterns.entries())
      },
      world_model: {
        actors: Array.from(tom.world_model.actors.entries()),
        workflows: Array.from(tom.world_model.workflows.entries()),
        discovered_features: Array.from(tom.world_model.discovered_features)
      }
    };
  }

  private async captureEnvironment(): Promise<any> {
    return {
      timestamp: new Date().toISOString(),
      node_version: process.version,
      platform: process.platform,
      memory: process.memoryUsage(),
      cwd: process.cwd()
    };
  }
}

// Export singleton
let lifecycleManager: AgentLifecycleManager | null = null;

export function getAgentLifecycleManager(
  epitaphSystem: EpitaphSystem,
  contextPersistence: ContextPersistence
): AgentLifecycleManager {
  if (!lifecycleManager) {
    lifecycleManager = new AgentLifecycleManager(epitaphSystem, contextPersistence);
  }
  return lifecycleManager;
}