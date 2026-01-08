/**
 * StakeholderTracker - Track and manage key stakeholders per venture
 *
 * Maintains curated lists of important people for each venture:
 * - Decision makers
 * - Key influencers
 * - Active contributors
 * - At-risk relationships
 *
 * Provides quick command-palette access to stakeholder information.
 */

import { RelationshipGraph } from './RelationshipGraph.js';
import { NetworkAnalyzer, InfluenceAnalysis } from './NetworkAnalyzer.js';
import { PersonNode, PersonVentureContext } from './PersonNode.js';
import { Venture } from '../context/ContextPersistence.js';

export interface StakeholderProfile {
  person: PersonNode;
  venture: Venture;
  venture_context: PersonVentureContext;

  // Importance metrics
  importance_score: number;  // 0-1, composite score
  role_importance: number;   // Based on relationship type
  activity_score: number;    // Based on recent interactions
  influence_score: number;   // Based on network analysis

  // Status indicators
  status: 'active' | 'inactive' | 'at-risk' | 'churned';
  last_interaction_days_ago: number;
  interaction_trend: 'increasing' | 'stable' | 'decreasing';

  // Quick facts
  key_contributions: string[];
  primary_topics: string[];
  next_action?: string;
}

export interface VentureStakeholders {
  venture: Venture;

  // Categorized stakeholders
  decision_makers: StakeholderProfile[];
  influencers: StakeholderProfile[];
  active_contributors: StakeholderProfile[];
  at_risk: StakeholderProfile[];
  all_stakeholders: StakeholderProfile[];

  // Summary stats
  total_stakeholders: number;
  active_count: number;
  at_risk_count: number;
  avg_relationship_strength: number;

  // Trends
  new_stakeholders_30d: number;
  churned_stakeholders_30d: number;

  generated_at: string;
}

export interface StakeholderAlert {
  type: 'at-risk' | 'churned' | 'new' | 'milestone';
  stakeholder: StakeholderProfile;
  message: string;
  urgency: 'high' | 'medium' | 'low';
  suggested_action?: string;
  created_at: string;
}

export class StakeholderTracker {
  private graph: RelationshipGraph;
  private analyzer: NetworkAnalyzer;

  constructor(graph: RelationshipGraph) {
    this.graph = graph;
    this.analyzer = new NetworkAnalyzer(graph);
  }

  /**
   * Get all stakeholders for a venture
   */
  async getVentureStakeholders(venture: Venture): Promise<VentureStakeholders> {
    const startTime = Date.now();

    // Get all people involved in this venture
    const people = this.graph.queryPeople({ venture });

    if (people.length === 0) {
      return this.emptyVentureStakeholders(venture);
    }

    // Create stakeholder profiles
    const profiles = await Promise.all(
      people.map(person => this.createStakeholderProfile(person, venture))
    );

    // Sort by importance
    profiles.sort((a, b) => b.importance_score - a.importance_score);

    // Categorize
    const decisionMakers = profiles.filter(p => p.venture_context.decision_maker);
    const influencers = profiles.filter(p => p.venture_context.influencer);
    const activeContributors = profiles.filter(p => p.status === 'active' && p.activity_score > 0.5);
    const atRisk = profiles.filter(p => p.status === 'at-risk');

    // Calculate stats
    const activeCount = profiles.filter(p => p.status === 'active').length;
    const atRiskCount = atRisk.length;
    const avgStrength = profiles.reduce((sum, p) => sum + p.person.relationship_strength.overall_strength, 0) / profiles.length;

    // Calculate trends
    const newStakeholders30d = this.countNewStakeholders(profiles, 30);
    const churnedStakeholders30d = profiles.filter(p => p.status === 'churned').length;

    const elapsed = Date.now() - startTime;
    console.log(`Generated stakeholder analysis for ${venture} in ${elapsed}ms`);

    return {
      venture,
      decision_makers: decisionMakers,
      influencers,
      active_contributors: activeContributors,
      at_risk: atRisk,
      all_stakeholders: profiles,
      total_stakeholders: profiles.length,
      active_count: activeCount,
      at_risk_count: atRiskCount,
      avg_relationship_strength: avgStrength,
      new_stakeholders_30d: newStakeholders30d,
      churned_stakeholders_30d: churnedStakeholders30d,
      generated_at: new Date().toISOString()
    };
  }

  /**
   * Get stakeholder alerts for a venture
   */
  async getStakeholderAlerts(venture: Venture): Promise<StakeholderAlert[]> {
    const stakeholders = await this.getVentureStakeholders(venture);
    const alerts: StakeholderAlert[] = [];

    // At-risk stakeholders
    for (const profile of stakeholders.at_risk) {
      alerts.push({
        type: 'at-risk',
        stakeholder: profile,
        message: `${profile.person.name} hasn't interacted in ${profile.last_interaction_days_ago} days`,
        urgency: profile.importance_score > 0.7 ? 'high' : 'medium',
        suggested_action: `Reach out to ${profile.person.name} about ${profile.primary_topics[0] || 'recent developments'}`,
        created_at: new Date().toISOString()
      });
    }

    // New stakeholders
    const newStakeholders = stakeholders.all_stakeholders.filter(p =>
      this.daysSince(p.venture_context.first_interaction) < 7
    );

    for (const profile of newStakeholders) {
      alerts.push({
        type: 'new',
        stakeholder: profile,
        message: `New stakeholder: ${profile.person.name}`,
        urgency: 'low',
        suggested_action: `Build relationship with ${profile.person.name}`,
        created_at: new Date().toISOString()
      });
    }

    // Churned stakeholders
    const churned = stakeholders.all_stakeholders.filter(p => p.status === 'churned');
    for (const profile of churned) {
      if (profile.importance_score > 0.5) {
        alerts.push({
          type: 'churned',
          stakeholder: profile,
          message: `Important stakeholder ${profile.person.name} has churned`,
          urgency: 'high',
          suggested_action: `Review relationship with ${profile.person.name}`,
          created_at: new Date().toISOString()
        });
      }
    }

    return alerts.sort((a, b) => {
      const urgencyOrder = { high: 3, medium: 2, low: 1 };
      return urgencyOrder[b.urgency] - urgencyOrder[a.urgency];
    });
  }

  /**
   * Find key stakeholder for specific role/topic
   */
  async findStakeholderFor(
    venture: Venture,
    query: {
      role?: string;
      topic?: string;
      expertise?: string;
    }
  ): Promise<StakeholderProfile | null> {
    const stakeholders = await this.getVentureStakeholders(venture);

    let matches = stakeholders.all_stakeholders;

    // Filter by role
    if (query.role) {
      matches = matches.filter(p =>
        p.venture_context.role?.toLowerCase().includes(query.role!.toLowerCase())
      );
    }

    // Filter by topic
    if (query.topic) {
      matches = matches.filter(p =>
        p.primary_topics.some(t => t.toLowerCase().includes(query.topic!.toLowerCase()))
      );
    }

    // Filter by expertise
    if (query.expertise) {
      matches = matches.filter(p =>
        p.person.metadata.expertise_areas?.some(e =>
          e.toLowerCase().includes(query.expertise!.toLowerCase())
        )
      );
    }

    // Return highest importance match
    return matches.length > 0 ? matches[0] : null;
  }

  /**
   * Track relationship health with specific person
   */
  async trackRelationshipHealth(
    personId: string,
    venture?: Venture
  ): Promise<{
    health_score: number;
    status: 'healthy' | 'declining' | 'critical';
    recommendations: string[];
  }> {
    const person = this.graph.getPerson(personId);
    if (!person) {
      throw new Error(`Person not found: ${personId}`);
    }

    const profile = venture
      ? await this.createStakeholderProfile(person, venture)
      : null;

    const healthScore = profile
      ? (profile.importance_score + profile.activity_score + person.relationship_strength.overall_strength) / 3
      : person.relationship_strength.overall_strength;

    let status: 'healthy' | 'declining' | 'critical';
    if (healthScore > 0.7) status = 'healthy';
    else if (healthScore > 0.4) status = 'declining';
    else status = 'critical';

    const recommendations: string[] = [];

    if (profile) {
      if (profile.last_interaction_days_ago > 30) {
        recommendations.push(`Schedule meeting - no contact in ${profile.last_interaction_days_ago} days`);
      }
      if (profile.interaction_trend === 'decreasing') {
        recommendations.push('Increase engagement frequency');
      }
      if (profile.primary_topics.length > 0) {
        recommendations.push(`Discuss ${profile.primary_topics[0]}`);
      }
    }

    if (person.relationship_strength.trust_score < 0.5) {
      recommendations.push('Focus on building trust through commitment follow-through');
    }

    return {
      health_score: healthScore,
      status,
      recommendations
    };
  }

  /**
   * Get stakeholder summary for command palette
   */
  async getStakeholderSummary(venture: Venture): Promise<string> {
    const stakeholders = await this.getVentureStakeholders(venture);

    const summary = [
      `${stakeholders.total_stakeholders} stakeholders`,
      `${stakeholders.decision_makers.length} decision makers`,
      `${stakeholders.active_count} active`,
      `${stakeholders.at_risk_count} at-risk`
    ];

    if (stakeholders.at_risk_count > 0) {
      summary.push(`⚠️ ${stakeholders.at_risk_count} need attention`);
    }

    return summary.join(' | ');
  }

  // === Private Helper Methods ===

  private async createStakeholderProfile(
    person: PersonNode,
    venture: Venture
  ): Promise<StakeholderProfile> {
    const ventureContext = person.venture_contexts.get(venture);
    if (!ventureContext) {
      throw new Error(`Person ${person.id} has no context for venture ${venture}`);
    }

    // Calculate importance score
    const roleImportance = this.calculateRoleImportance(ventureContext);
    const activityScore = this.calculateActivityScore(ventureContext);
    const influenceScore = person.relationship_strength.influence_score;

    const importanceScore = (roleImportance * 0.4 + activityScore * 0.3 + influenceScore * 0.3);

    // Determine status
    const lastInteractionDaysAgo = this.daysSince(ventureContext.last_interaction);
    const status = this.determineStatus(lastInteractionDaysAgo, activityScore);

    // Determine trend
    const trend = this.determineInteractionTrend(ventureContext);

    // Extract key facts
    const primaryTopics = person.communication_stats.most_discussed_topics
      .slice(0, 3)
      .map(t => t.topic);

    return {
      person,
      venture,
      venture_context: ventureContext,
      importance_score: importanceScore,
      role_importance: roleImportance,
      activity_score: activityScore,
      influence_score: influenceScore,
      status,
      last_interaction_days_ago: lastInteractionDaysAgo,
      interaction_trend: trend,
      key_contributions: [],
      primary_topics: primaryTopics,
      next_action: this.suggestNextAction(person, ventureContext, lastInteractionDaysAgo)
    };
  }

  private calculateRoleImportance(context: PersonVentureContext): number {
    let score = 0;

    const roleWeights = {
      'co-owner': 1.0,
      'investor': 0.9,
      'client': 0.8,
      'advisor': 0.7,
      'team-member': 0.6,
      'partner': 0.7,
      'vendor': 0.4,
      'prospect': 0.5,
      'colleague': 0.4,
      'unknown': 0.3
    };

    score = roleWeights[context.relationship_type] || 0.3;

    if (context.decision_maker) score += 0.2;
    if (context.influencer) score += 0.1;
    if (context.stakeholder) score += 0.1;

    return Math.min(1, score);
  }

  private calculateActivityScore(context: PersonVentureContext): number {
    const daysSinceFirst = this.daysSince(context.first_interaction);
    const interactionsPerDay = context.interaction_count / Math.max(1, daysSinceFirst);

    // Normalize to 0-1 scale
    const score = Math.min(1, interactionsPerDay * 10);

    // Boost for recent activity
    const daysSinceLast = this.daysSince(context.last_interaction);
    const recencyBoost = Math.max(0, (30 - daysSinceLast) / 30) * 0.2;

    return Math.min(1, score + recencyBoost);
  }

  private determineStatus(
    daysSinceLastInteraction: number,
    activityScore: number
  ): 'active' | 'inactive' | 'at-risk' | 'churned' {
    if (daysSinceLastInteraction > 90) return 'churned';
    if (daysSinceLastInteraction > 60) return 'at-risk';
    if (daysSinceLastInteraction > 30) return 'inactive';
    return 'active';
  }

  private determineInteractionTrend(context: PersonVentureContext): 'increasing' | 'stable' | 'decreasing' {
    // Simplified - would need historical tracking for accurate trend
    const daysSinceFirst = this.daysSince(context.first_interaction);
    const daysSinceLast = this.daysSince(context.last_interaction);

    const avgDaysBetween = daysSinceFirst / Math.max(1, context.interaction_count);

    if (daysSinceLast < avgDaysBetween * 0.8) return 'increasing';
    if (daysSinceLast > avgDaysBetween * 1.5) return 'decreasing';
    return 'stable';
  }

  private suggestNextAction(
    person: PersonNode,
    context: PersonVentureContext,
    daysSinceLastInteraction: number
  ): string | undefined {
    if (daysSinceLastInteraction > 30) {
      return `Follow up with ${person.name}`;
    }

    if (context.decision_maker) {
      return `Update ${person.name} on key decisions`;
    }

    if (person.communication_stats.most_discussed_topics.length > 0) {
      const topic = person.communication_stats.most_discussed_topics[0].topic;
      return `Discuss ${topic} with ${person.name}`;
    }

    return undefined;
  }

  private countNewStakeholders(profiles: StakeholderProfile[], days: number): number {
    return profiles.filter(p =>
      this.daysSince(p.venture_context.first_interaction) <= days
    ).length;
  }

  private daysSince(timestamp: string): number {
    const now = new Date().getTime();
    const then = new Date(timestamp).getTime();
    return (now - then) / (1000 * 60 * 60 * 24);
  }

  private emptyVentureStakeholders(venture: Venture): VentureStakeholders {
    return {
      venture,
      decision_makers: [],
      influencers: [],
      active_contributors: [],
      at_risk: [],
      all_stakeholders: [],
      total_stakeholders: 0,
      active_count: 0,
      at_risk_count: 0,
      avg_relationship_strength: 0,
      new_stakeholders_30d: 0,
      churned_stakeholders_30d: 0,
      generated_at: new Date().toISOString()
    };
  }
}
