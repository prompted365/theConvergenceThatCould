/**
 * PersonNode - Individual person entity in relationship graph
 *
 * Represents a person with metadata about their interactions,
 * roles, and relationship patterns across ventures.
 */

import { Venture } from '../context/ContextPersistence.js';

export interface PersonMetadata {
  email?: string;
  role?: string;
  company?: string;
  timezone?: string;
  preferred_contact?: 'email' | 'slack' | 'meeting';

  // Extracted context
  expertise_areas?: string[];
  current_projects?: string[];
  mentioned_in_context?: string[];  // Meeting IDs or context IDs
}

export interface PersonVentureContext {
  venture: Venture;
  role?: string;
  first_interaction: string;  // ISO timestamp
  last_interaction: string;   // ISO timestamp
  interaction_count: number;

  // Relationship type
  relationship_type: PersonRelationshipType;

  // Influence metrics
  decision_maker: boolean;
  influencer: boolean;
  stakeholder: boolean;

  // Communication patterns
  avg_response_time_hours?: number;
  preferred_meeting_times?: string[];  // e.g., ["morning", "afternoon"]
  communication_frequency: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'rare';
}

export type PersonRelationshipType =
  | 'co-owner'       // Direct business partner
  | 'client'         // Paying customer
  | 'vendor'         // Service provider
  | 'team-member'    // Employee or contractor
  | 'advisor'        // Provides guidance
  | 'investor'       // Financial backer
  | 'partner'        // Business partner
  | 'prospect'       // Potential client
  | 'colleague'      // Peer relationship
  | 'unknown';       // Not yet classified

export interface PersonNode {
  id: string;  // Unique identifier (email or normalized name)
  name: string;
  metadata: PersonMetadata;

  // Venture-specific contexts
  venture_contexts: Map<Venture, PersonVentureContext>;

  // Global metrics (across all ventures)
  global_metrics: {
    total_interactions: number;
    total_meetings: number;
    total_decisions_influenced: number;
    first_seen: string;
    last_seen: string;
    ventures_involved: Set<Venture>;
  };

  // Communication patterns
  communication_stats: {
    total_messages: number;
    avg_message_length: number;
    sentiment_positive: number;   // 0-1 scale
    sentiment_neutral: number;
    sentiment_negative: number;
    most_discussed_topics: Array<{ topic: string; count: number }>;
  };

  // Relationship strength indicators
  relationship_strength: {
    trust_score: number;           // 0-1 based on commitment follow-through
    engagement_score: number;      // 0-1 based on interaction frequency
    influence_score: number;       // 0-1 based on decision-making involvement
  };

  created_at: string;
  updated_at: string;
}

/**
 * Create a new PersonNode
 */
export function createPersonNode(
  id: string,
  name: string,
  metadata: Partial<PersonMetadata> = {}
): PersonNode {
  const now = new Date().toISOString();

  return {
    id,
    name,
    metadata: {
      ...metadata,
      expertise_areas: metadata.expertise_areas || [],
      current_projects: metadata.current_projects || [],
      mentioned_in_context: metadata.mentioned_in_context || []
    },
    venture_contexts: new Map(),
    global_metrics: {
      total_interactions: 0,
      total_meetings: 0,
      total_decisions_influenced: 0,
      first_seen: now,
      last_seen: now,
      ventures_involved: new Set()
    },
    communication_stats: {
      total_messages: 0,
      avg_message_length: 0,
      sentiment_positive: 0.33,
      sentiment_neutral: 0.34,
      sentiment_negative: 0.33,
      most_discussed_topics: []
    },
    relationship_strength: {
      trust_score: 0.5,
      engagement_score: 0.5,
      influence_score: 0.5
    },
    created_at: now,
    updated_at: now
  };
}

/**
 * Update person's venture context
 */
export function updateVentureContext(
  person: PersonNode,
  venture: Venture,
  updates: Partial<PersonVentureContext>
): PersonNode {
  const existing = person.venture_contexts.get(venture);
  const now = new Date().toISOString();

  const context: PersonVentureContext = existing
    ? { ...existing, ...updates, last_interaction: now }
    : {
        venture,
        first_interaction: now,
        last_interaction: now,
        interaction_count: 0,
        relationship_type: 'unknown',
        decision_maker: false,
        influencer: false,
        stakeholder: false,
        communication_frequency: 'rare',
        ...updates
      };

  person.venture_contexts.set(venture, context);
  person.global_metrics.ventures_involved.add(venture);
  person.global_metrics.last_seen = now;
  person.updated_at = now;

  return person;
}

/**
 * Calculate overall influence score for a person
 */
export function calculateInfluenceScore(person: PersonNode): number {
  const ventureScores: number[] = [];

  for (const context of person.venture_contexts.values()) {
    let score = 0;

    // Base score from role
    if (context.decision_maker) score += 0.4;
    if (context.influencer) score += 0.3;
    if (context.stakeholder) score += 0.2;

    // Interaction frequency bonus
    if (context.communication_frequency === 'daily') score += 0.1;
    else if (context.communication_frequency === 'weekly') score += 0.075;
    else if (context.communication_frequency === 'monthly') score += 0.05;

    // Interaction count bonus (diminishing returns)
    const interactionBonus = Math.min(0.2, context.interaction_count * 0.01);
    score += interactionBonus;

    ventureScores.push(Math.min(1, score));
  }

  // Return average influence across ventures
  return ventureScores.length > 0
    ? ventureScores.reduce((a, b) => a + b, 0) / ventureScores.length
    : 0;
}

/**
 * Infer relationship type from interaction patterns
 */
export function inferRelationshipType(
  interactionCount: number,
  topics: string[],
  role?: string
): PersonRelationshipType {
  // Check role first
  if (role) {
    const roleLower = role.toLowerCase();
    if (roleLower.includes('ceo') || roleLower.includes('founder') || roleLower.includes('owner')) {
      return 'co-owner';
    }
    if (roleLower.includes('client') || roleLower.includes('customer')) {
      return 'client';
    }
    if (roleLower.includes('vendor') || roleLower.includes('supplier')) {
      return 'vendor';
    }
    if (roleLower.includes('advisor') || roleLower.includes('consultant')) {
      return 'advisor';
    }
    if (roleLower.includes('investor')) {
      return 'investor';
    }
  }

  // Infer from topics
  const topicsStr = topics.join(' ').toLowerCase();
  if (topicsStr.includes('investment') || topicsStr.includes('funding')) {
    return 'investor';
  }
  if (topicsStr.includes('contract') || topicsStr.includes('sale') || topicsStr.includes('proposal')) {
    return 'client';
  }
  if (topicsStr.includes('service') || topicsStr.includes('vendor')) {
    return 'vendor';
  }

  // High interaction count suggests team member or partner
  if (interactionCount > 20) {
    return 'team-member';
  }
  if (interactionCount > 10) {
    return 'partner';
  }

  return 'colleague';
}

/**
 * Merge two person nodes (deduplication)
 */
export function mergePersonNodes(
  primary: PersonNode,
  secondary: PersonNode
): PersonNode {
  // Merge metadata
  primary.metadata = {
    ...secondary.metadata,
    ...primary.metadata,  // Primary takes precedence
    expertise_areas: [
      ...(primary.metadata.expertise_areas || []),
      ...(secondary.metadata.expertise_areas || [])
    ].filter((v, i, a) => a.indexOf(v) === i),
    current_projects: [
      ...(primary.metadata.current_projects || []),
      ...(secondary.metadata.current_projects || [])
    ].filter((v, i, a) => a.indexOf(v) === i),
    mentioned_in_context: [
      ...(primary.metadata.mentioned_in_context || []),
      ...(secondary.metadata.mentioned_in_context || [])
    ].filter((v, i, a) => a.indexOf(v) === i)
  };

  // Merge venture contexts
  for (const [venture, context] of secondary.venture_contexts) {
    const existing = primary.venture_contexts.get(venture);
    if (existing) {
      existing.interaction_count += context.interaction_count;
      existing.first_interaction = existing.first_interaction < context.first_interaction
        ? existing.first_interaction
        : context.first_interaction;
      existing.last_interaction = existing.last_interaction > context.last_interaction
        ? existing.last_interaction
        : context.last_interaction;
    } else {
      primary.venture_contexts.set(venture, context);
    }
  }

  // Merge global metrics
  primary.global_metrics.total_interactions += secondary.global_metrics.total_interactions;
  primary.global_metrics.total_meetings += secondary.global_metrics.total_meetings;
  primary.global_metrics.total_decisions_influenced += secondary.global_metrics.total_decisions_influenced;
  primary.global_metrics.first_seen = primary.global_metrics.first_seen < secondary.global_metrics.first_seen
    ? primary.global_metrics.first_seen
    : secondary.global_metrics.first_seen;
  primary.global_metrics.last_seen = primary.global_metrics.last_seen > secondary.global_metrics.last_seen
    ? primary.global_metrics.last_seen
    : secondary.global_metrics.last_seen;

  for (const venture of secondary.global_metrics.ventures_involved) {
    primary.global_metrics.ventures_involved.add(venture);
  }

  // Merge communication stats
  primary.communication_stats.total_messages += secondary.communication_stats.total_messages;

  // Average sentiment scores
  const totalMessages = primary.communication_stats.total_messages + secondary.communication_stats.total_messages;
  if (totalMessages > 0) {
    primary.communication_stats.sentiment_positive =
      (primary.communication_stats.sentiment_positive * primary.communication_stats.total_messages +
       secondary.communication_stats.sentiment_positive * secondary.communication_stats.total_messages) / totalMessages;
    primary.communication_stats.sentiment_neutral =
      (primary.communication_stats.sentiment_neutral * primary.communication_stats.total_messages +
       secondary.communication_stats.sentiment_neutral * secondary.communication_stats.total_messages) / totalMessages;
    primary.communication_stats.sentiment_negative =
      (primary.communication_stats.sentiment_negative * primary.communication_stats.total_messages +
       secondary.communication_stats.sentiment_negative * secondary.communication_stats.total_messages) / totalMessages;
  }

  primary.updated_at = new Date().toISOString();

  return primary;
}
