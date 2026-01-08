/**
 * InteractionEdge - Connection between two people in the relationship graph
 *
 * Tracks interactions, communication patterns, and relationship dynamics
 * between individuals across meetings and contexts.
 */

import { Venture } from '../context/ContextPersistence.js';

export interface InteractionContext {
  meeting_id?: string;
  timestamp: string;
  venture?: Venture;
  topics: string[];
  interaction_type: InteractionType;
  sentiment?: 'positive' | 'neutral' | 'negative';
  decisions_made?: string[];
  action_items?: string[];
}

export type InteractionType =
  | 'meeting'          // Face-to-face or virtual meeting
  | 'email'            // Email exchange
  | 'slack'            // Slack message
  | 'document'         // Shared document or file
  | 'code-review'      // Code review interaction
  | 'mention'          // One person mentioned the other
  | 'collaboration';   // General collaboration

export interface CommunicationPattern {
  total_interactions: number;
  by_type: Map<InteractionType, number>;
  by_venture: Map<Venture, number>;

  // Temporal patterns
  first_interaction: string;
  last_interaction: string;
  interaction_frequency: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'rare';
  avg_time_between_interactions_hours: number;

  // Content patterns
  common_topics: Array<{ topic: string; count: number }>;
  shared_projects: string[];

  // Sentiment analysis
  sentiment_distribution: {
    positive: number;   // 0-1
    neutral: number;
    negative: number;
  };
}

export interface RelationshipStrength {
  // Computed strength score (0-1)
  overall_strength: number;

  // Components of strength
  interaction_frequency_score: number;  // How often they interact
  topic_diversity_score: number;        // Range of topics discussed
  collaboration_depth_score: number;    // Depth of collaboration
  temporal_consistency_score: number;   // Consistency over time
  reciprocity_score: number;           // Balance of communication

  // Relationship quality indicators
  trust_indicators: {
    commitments_made_together: number;
    commitments_kept_together: number;
    shared_decisions: number;
  };
}

export interface InteractionEdge {
  // Edge identifiers
  id: string;  // Composite key: person1_id:person2_id (alphabetically sorted)
  person1_id: string;
  person2_id: string;

  // Interaction history
  interactions: InteractionContext[];
  communication_pattern: CommunicationPattern;

  // Relationship dynamics
  relationship_strength: RelationshipStrength;

  // Role-based connection
  connection_type?: 'reports-to' | 'collaborates-with' | 'advises' | 'manages' | 'peers';

  // Weighted edge for graph algorithms
  weight: number;  // 0-1, derived from relationship_strength

  // Metadata
  created_at: string;
  updated_at: string;
}

/**
 * Create a unique edge ID from two person IDs
 */
export function createEdgeId(person1_id: string, person2_id: string): string {
  // Always sort alphabetically to ensure consistency
  const [id1, id2] = [person1_id, person2_id].sort();
  return `${id1}:${id2}`;
}

/**
 * Create a new interaction edge
 */
export function createInteractionEdge(
  person1_id: string,
  person2_id: string
): InteractionEdge {
  const now = new Date().toISOString();
  const id = createEdgeId(person1_id, person2_id);

  return {
    id,
    person1_id,
    person2_id,
    interactions: [],
    communication_pattern: {
      total_interactions: 0,
      by_type: new Map(),
      by_venture: new Map(),
      first_interaction: now,
      last_interaction: now,
      interaction_frequency: 'rare',
      avg_time_between_interactions_hours: 0,
      common_topics: [],
      shared_projects: [],
      sentiment_distribution: {
        positive: 0.33,
        neutral: 0.34,
        negative: 0.33
      }
    },
    relationship_strength: {
      overall_strength: 0,
      interaction_frequency_score: 0,
      topic_diversity_score: 0,
      collaboration_depth_score: 0,
      temporal_consistency_score: 0,
      reciprocity_score: 0.5,  // Assume balanced initially
      trust_indicators: {
        commitments_made_together: 0,
        commitments_kept_together: 0,
        shared_decisions: 0
      }
    },
    weight: 0,
    created_at: now,
    updated_at: now
  };
}

/**
 * Add an interaction to the edge
 */
export function addInteraction(
  edge: InteractionEdge,
  interaction: InteractionContext
): InteractionEdge {
  edge.interactions.push(interaction);
  edge.communication_pattern.total_interactions++;

  // Update by_type map
  const typeCount = edge.communication_pattern.by_type.get(interaction.interaction_type) || 0;
  edge.communication_pattern.by_type.set(interaction.interaction_type, typeCount + 1);

  // Update by_venture map
  if (interaction.venture) {
    const ventureCount = edge.communication_pattern.by_venture.get(interaction.venture) || 0;
    edge.communication_pattern.by_venture.set(interaction.venture, ventureCount + 1);
  }

  // Update temporal data
  edge.communication_pattern.last_interaction = interaction.timestamp;
  if (interaction.timestamp < edge.communication_pattern.first_interaction) {
    edge.communication_pattern.first_interaction = interaction.timestamp;
  }

  // Update topics
  updateCommonTopics(edge, interaction.topics);

  // Update sentiment
  if (interaction.sentiment) {
    updateSentiment(edge, interaction.sentiment);
  }

  // Update trust indicators
  if (interaction.decisions_made && interaction.decisions_made.length > 0) {
    edge.relationship_strength.trust_indicators.shared_decisions += interaction.decisions_made.length;
  }

  // Recalculate metrics
  recalculateMetrics(edge);

  edge.updated_at = new Date().toISOString();

  return edge;
}

/**
 * Update common topics based on new interaction
 */
function updateCommonTopics(edge: InteractionEdge, newTopics: string[]): void {
  const topicMap = new Map<string, number>();

  // Load existing topics
  for (const { topic, count } of edge.communication_pattern.common_topics) {
    topicMap.set(topic, count);
  }

  // Add new topics
  for (const topic of newTopics) {
    const count = topicMap.get(topic) || 0;
    topicMap.set(topic, count + 1);
  }

  // Convert back to array and sort by count
  edge.communication_pattern.common_topics = Array.from(topicMap.entries())
    .map(([topic, count]) => ({ topic, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);  // Keep top 20 topics
}

/**
 * Update sentiment distribution
 */
function updateSentiment(
  edge: InteractionEdge,
  sentiment: 'positive' | 'neutral' | 'negative'
): void {
  const total = edge.communication_pattern.total_interactions;
  const dist = edge.communication_pattern.sentiment_distribution;

  // Incremental average update
  const alpha = 1 / total;  // Weight of new sample

  if (sentiment === 'positive') {
    dist.positive = dist.positive * (1 - alpha) + alpha;
    dist.neutral *= (1 - alpha);
    dist.negative *= (1 - alpha);
  } else if (sentiment === 'neutral') {
    dist.positive *= (1 - alpha);
    dist.neutral = dist.neutral * (1 - alpha) + alpha;
    dist.negative *= (1 - alpha);
  } else {
    dist.positive *= (1 - alpha);
    dist.neutral *= (1 - alpha);
    dist.negative = dist.negative * (1 - alpha) + alpha;
  }

  // Normalize to sum to 1
  const sum = dist.positive + dist.neutral + dist.negative;
  dist.positive /= sum;
  dist.neutral /= sum;
  dist.negative /= sum;
}

/**
 * Recalculate all metrics based on interaction history
 */
function recalculateMetrics(edge: InteractionEdge): void {
  const pattern = edge.communication_pattern;
  const strength = edge.relationship_strength;

  // Calculate interaction frequency score
  const totalInteractions = pattern.total_interactions;
  strength.interaction_frequency_score = Math.min(1, totalInteractions / 100);  // Cap at 100 interactions

  // Calculate average time between interactions
  if (totalInteractions > 1) {
    const firstTime = new Date(pattern.first_interaction).getTime();
    const lastTime = new Date(pattern.last_interaction).getTime();
    const totalHours = (lastTime - firstTime) / (1000 * 60 * 60);
    pattern.avg_time_between_interactions_hours = totalHours / (totalInteractions - 1);

    // Determine frequency category
    if (pattern.avg_time_between_interactions_hours < 24) {
      pattern.interaction_frequency = 'daily';
    } else if (pattern.avg_time_between_interactions_hours < 24 * 7) {
      pattern.interaction_frequency = 'weekly';
    } else if (pattern.avg_time_between_interactions_hours < 24 * 30) {
      pattern.interaction_frequency = 'monthly';
    } else if (pattern.avg_time_between_interactions_hours < 24 * 90) {
      pattern.interaction_frequency = 'quarterly';
    } else {
      pattern.interaction_frequency = 'rare';
    }
  }

  // Calculate topic diversity score
  const uniqueTopics = pattern.common_topics.length;
  strength.topic_diversity_score = Math.min(1, uniqueTopics / 10);  // Cap at 10 unique topics

  // Calculate collaboration depth score
  const typeVariety = pattern.by_type.size;
  const ventureVariety = pattern.by_venture.size;
  strength.collaboration_depth_score = Math.min(1, (typeVariety / 5 + ventureVariety / 3) / 2);

  // Calculate temporal consistency score
  const daysSinceFirst = (new Date().getTime() - new Date(pattern.first_interaction).getTime()) / (1000 * 60 * 60 * 24);
  const expectedInteractions = daysSinceFirst / (pattern.avg_time_between_interactions_hours / 24 || 1);
  const consistency = totalInteractions / Math.max(1, expectedInteractions);
  strength.temporal_consistency_score = Math.min(1, consistency);

  // Calculate overall strength
  strength.overall_strength = (
    strength.interaction_frequency_score * 0.3 +
    strength.topic_diversity_score * 0.2 +
    strength.collaboration_depth_score * 0.2 +
    strength.temporal_consistency_score * 0.15 +
    strength.reciprocity_score * 0.15
  );

  // Update edge weight
  edge.weight = strength.overall_strength;
}

/**
 * Calculate interaction frequency between two people
 */
export function calculateInteractionFrequency(
  edge: InteractionEdge,
  timeWindowDays: number = 30
): number {
  const cutoffTime = new Date(Date.now() - timeWindowDays * 24 * 60 * 60 * 1000);

  const recentInteractions = edge.interactions.filter(
    interaction => new Date(interaction.timestamp) > cutoffTime
  );

  return recentInteractions.length;
}

/**
 * Get shared topics between two people
 */
export function getSharedTopics(edge: InteractionEdge, minCount: number = 2): string[] {
  return edge.communication_pattern.common_topics
    .filter(({ count }) => count >= minCount)
    .map(({ topic }) => topic);
}

/**
 * Detect if relationship is growing, stable, or declining
 */
export function detectRelationshipTrend(edge: InteractionEdge): 'growing' | 'stable' | 'declining' {
  const recentInteractions = calculateInteractionFrequency(edge, 30);
  const previousInteractions = calculateInteractionFrequency(edge, 60) - recentInteractions;

  if (recentInteractions > previousInteractions * 1.2) {
    return 'growing';
  } else if (recentInteractions < previousInteractions * 0.8) {
    return 'declining';
  } else {
    return 'stable';
  }
}

/**
 * Get interaction type distribution
 */
export function getInteractionTypeDistribution(edge: InteractionEdge): Map<InteractionType, number> {
  const distribution = new Map<InteractionType, number>();
  const total = edge.communication_pattern.total_interactions;

  for (const [type, count] of edge.communication_pattern.by_type) {
    distribution.set(type, count / total);
  }

  return distribution;
}
