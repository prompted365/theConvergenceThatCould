/**
 * Auto-Tagging System Types
 *
 * Comprehensive type definitions for intelligent automatic tagging
 * with multi-signal context detection, ML-based suggestions, and learning
 */

import { ContextScope, Venture } from '../context/ContextPersistence.js';
import { ExtractedEntity } from '../correlate/types.js';

// ============================================================================
// TAG CORE TYPES
// ============================================================================

export interface Tag {
  id: string;
  name: string;
  type: TagType;
  category: TagCategory;
  confidence: number;  // 0-1, how confident we are in this tag
  source: TagSource;
  metadata?: TagMetadata;
  created_at: Date;
  last_used?: Date;
  usage_count: number;
  parent_tag?: string;  // For hierarchical tags
  children?: string[];  // Child tag IDs
}

export type TagType =
  | 'venture'
  | 'project'
  | 'stakeholder'
  | 'entity'
  | 'topic'
  | 'decision'
  | 'blocker'
  | 'commitment'
  | 'custom';

export type TagCategory =
  | 'context'      // Venture/project/stakeholder context
  | 'people'       // Person-related tags
  | 'technical'    // Technical/code-related
  | 'business'     // Business decisions/strategy
  | 'temporal'     // Time-based tags
  | 'relationship' // Relationship/network tags
  | 'pattern'      // Detected patterns
  | 'custom';      // User-defined

export type TagSource =
  | 'auto'         // Automatically detected
  | 'suggested'    // ML-suggested
  | 'manual'       // User-created
  | 'learned'      // Learned from corrections
  | 'inherited';   // Inherited from parent context

export interface TagMetadata {
  description?: string;
  color?: string;
  icon?: string;
  aliases?: string[];
  related_tags?: string[];
  validation_rules?: TagValidationRule[];
}

export interface TagValidationRule {
  type: 'regex' | 'length' | 'format' | 'custom';
  rule: string | RegExp;
  message?: string;
}

// ============================================================================
// TAGGING RESULTS
// ============================================================================

export interface TaggingResult {
  signal_id: string;
  tags: TagAssignment[];
  confidence: number;  // Overall confidence in tagging
  processing_time_ms: number;
  suggestions?: TagSuggestion[];
  context_detected?: ContextScope;
}

export interface TagAssignment {
  tag: Tag;
  confidence: number;
  reasoning: string;
  signals: TagSignal[];  // What led to this tag assignment
  can_override: boolean; // Whether user can override this
}

export interface TagSignal {
  type: TagSignalType;
  value: string;
  confidence: number;
  weight: number;
}

export type TagSignalType =
  | 'keyword_match'
  | 'entity_extracted'
  | 'context_detected'
  | 'pattern_match'
  | 'historical'
  | 'correlation'
  | 'ml_prediction';

// ============================================================================
// TAG SUGGESTIONS
// ============================================================================

export interface TagSuggestion {
  tag: Tag;
  confidence: number;
  reasoning: string;
  based_on: TagSuggestionBasis[];
  accept_action?: () => Promise<void>;
  reject_action?: () => Promise<void>;
}

export interface TagSuggestionBasis {
  type: 'similar_content' | 'same_context' | 'frequent_pattern' | 'user_history';
  evidence: string;
  weight: number;
}

// ============================================================================
// LEARNING & TRAINING
// ============================================================================

export interface TagCorrection {
  signal_id: string;
  timestamp: Date;
  action: 'added' | 'removed' | 'modified';
  original_tags: string[];
  corrected_tags: string[];
  context?: ContextScope;
  user_feedback?: string;
}

export interface TagPattern {
  pattern_id: string;
  description: string;
  trigger_conditions: TagTriggerCondition[];
  resulting_tags: string[];
  confidence: number;
  occurrences: number;
  last_seen: Date;
  accuracy: number;  // How often this pattern is correct
}

export interface TagTriggerCondition {
  type: 'content' | 'entity' | 'context' | 'temporal' | 'relationship';
  matcher: string | RegExp;
  weight: number;
}

// ============================================================================
// TAG HIERARCHY
// ============================================================================

export interface TagHierarchyNode {
  tag: Tag;
  parent?: TagHierarchyNode;
  children: TagHierarchyNode[];
  depth: number;
  path: string[];  // Full path from root
}

export interface TagHierarchyRule {
  parent_type: TagType;
  allowed_children: TagType[];
  max_depth?: number;
  auto_inherit?: boolean;
}

// ============================================================================
// CONTEXTUAL TAGGING
// ============================================================================

export interface ContextualTaggingConfig {
  venture_weight: number;
  project_weight: number;
  stakeholder_weight: number;
  entity_weight: number;
  historical_weight: number;
  min_confidence_threshold: number;
  max_tags_per_signal: number;
  enable_learning: boolean;
  enable_suggestions: boolean;
}

export interface ContextualTaggingResult {
  primary_context?: ContextScope;
  context_confidence: number;
  suggested_tags: Tag[];
  inherited_tags: Tag[];
  auto_assigned_tags: Tag[];
  reasoning: ContextTaggingReasoning;
}

export interface ContextTaggingReasoning {
  venture_signals: string[];
  project_signals: string[];
  stakeholder_signals: string[];
  entity_signals: string[];
  confidence_breakdown: Map<string, number>;
}

// ============================================================================
// BATCH TAGGING
// ============================================================================

export interface BatchTaggingRequest {
  signal_ids: string[];
  mode: 'auto' | 'suggest_only' | 'revalidate';
  context_hint?: ContextScope;
  max_parallel?: number;
}

export interface BatchTaggingResult {
  total: number;
  processed: number;
  successful: number;
  failed: number;
  results: Map<string, TaggingResult>;
  errors: Map<string, Error>;
  processing_time_ms: number;
  average_confidence: number;
}

// ============================================================================
// TAG STATISTICS
// ============================================================================

export interface TagStatistics {
  total_tags: number;
  tags_by_type: Map<TagType, number>;
  tags_by_category: Map<TagCategory, number>;
  tags_by_source: Map<TagSource, number>;
  most_used_tags: Array<{ tag: Tag; count: number }>;
  least_used_tags: Array<{ tag: Tag; count: number }>;
  average_confidence: number;
  total_assignments: number;
  correction_rate: number;
  learning_patterns: number;
}

// ============================================================================
// AUTO-TAGGER CONFIGURATION
// ============================================================================

export interface AutoTaggerConfig {
  contextual: ContextualTaggingConfig;

  // Performance settings
  performance: {
    max_processing_time_ms: number;
    enable_caching: boolean;
    cache_ttl_minutes: number;
    batch_size: number;
  };

  // Entity extraction settings
  entity_extraction: {
    min_confidence: number;
    extract_people: boolean;
    extract_projects: boolean;
    extract_decisions: boolean;
    extract_blockers: boolean;
    extract_commitments: boolean;
  };

  // Learning settings
  learning: {
    enabled: boolean;
    min_correction_count: number;  // Min corrections before learning
    pattern_detection_window_days: number;
    auto_apply_learned_patterns: boolean;
  };

  // Validation settings
  validation: {
    enabled: boolean;
    strict_mode: boolean;
    validate_duplicates: boolean;
    validate_hierarchy: boolean;
  };
}

// ============================================================================
// TAG SEARCH & QUERY
// ============================================================================

export interface TagQuery {
  text?: string;
  types?: TagType[];
  categories?: TagCategory[];
  sources?: TagSource[];
  min_confidence?: number;
  context?: ContextScope;
  created_after?: Date;
  created_before?: Date;
  used_by_signal?: string;
  limit?: number;
}

export interface TagQueryResult {
  tags: Tag[];
  total: number;
  query: TagQuery;
  processing_time_ms: number;
}

// ============================================================================
// TAG EVENTS
// ============================================================================

export interface TagEvent {
  type: TagEventType;
  timestamp: Date;
  tag_id?: string;
  signal_id?: string;
  data?: any;
}

export type TagEventType =
  | 'tag_created'
  | 'tag_assigned'
  | 'tag_removed'
  | 'tag_corrected'
  | 'pattern_learned'
  | 'suggestion_accepted'
  | 'suggestion_rejected'
  | 'hierarchy_updated';
