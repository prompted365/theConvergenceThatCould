/**
 * Multi-Stream Correlation Engine Types
 *
 * Unified type system for correlating signals across:
 * - MeetGeek (meetings, transcripts)
 * - Screenpipe (screen activity, OCR)
 * - Filesystem (file changes, edits)
 * - GitHub (commits, PRs, issues)
 */

import { ContextScope, ContextualSignal } from '../context/ContextPersistence.js';

// ============================================================================
// STREAM SOURCES
// ============================================================================

export type StreamSource = 'meetgeek' | 'screenpipe' | 'filesystem' | 'github' | 'eesystem-podcast';

export interface StreamMetadata {
  source: StreamSource;
  sourceId: string;
  confidence: number;  // 0-1, how confident we are in the data quality
  processing_version: string;
  raw_payload?: any;  // Original data for debugging
}

// ============================================================================
// UNIFIED STREAM SIGNAL
// ============================================================================

export interface StreamSignal {
  id: string;
  timestamp: Date;
  source: StreamSource;
  metadata: StreamMetadata;

  // Content extraction
  content: {
    text?: string;
    entities?: ExtractedEntity[];
    keywords?: string[];
    sentiment?: 'positive' | 'negative' | 'neutral';
  };

  // Context linking
  context: {
    scope?: ContextScope;
    participants?: string[];  // People involved
    artifacts?: string[];     // Files, repos, documents touched
    location?: string;        // File path, URL, etc
  };

  // Temporal information
  temporal: {
    duration_seconds?: number;
    start_time?: Date;
    end_time?: Date;
    timezone?: string;
  };

  // Correlation hints
  correlation_hints: {
    related_signals?: string[];  // Signal IDs
    project_markers?: string[];  // Project names, repo names
    thread_markers?: string[];   // Meeting IDs, PR numbers, etc
  };
}

export interface ExtractedEntity {
  type: 'person' | 'project' | 'file' | 'url' | 'decision' | 'blocker' | 'commitment';
  value: string;
  confidence: number;
  context?: string;  // Surrounding text
}

// ============================================================================
// STREAM ADAPTER INTERFACE
// ============================================================================

export interface StreamAdapter {
  readonly source: StreamSource;
  readonly isHealthy: boolean;

  /**
   * Initialize the adapter (connect to API, setup watchers, etc)
   */
  initialize(): Promise<void>;

  /**
   * Fetch signals from the stream
   * @param since - Fetch signals since this timestamp
   * @param limit - Maximum number of signals to fetch
   */
  fetchSignals(since?: Date, limit?: number): Promise<StreamSignal[]>;

  /**
   * Stream signals in real-time (if supported)
   * Returns an async iterator for continuous streaming
   */
  streamSignals?(): AsyncIterableIterator<StreamSignal>;

  /**
   * Get adapter health status
   */
  getHealth(): Promise<StreamHealth>;

  /**
   * Cleanup resources
   */
  cleanup(): Promise<void>;
}

export interface StreamHealth {
  source: StreamSource;
  status: 'healthy' | 'degraded' | 'down';
  lastSuccessfulFetch?: Date;
  errorCount: number;
  latency_ms?: number;
  message?: string;
}

// ============================================================================
// CORRELATION RESULTS
// ============================================================================

export interface CorrelationResult {
  id: string;
  timestamp: Date;

  // The correlated signals
  signals: StreamSignal[];

  // Correlation metrics
  correlation_type: CorrelationType;
  confidence: number;  // 0-1, how confident we are in this correlation

  // What connects these signals
  correlation_factors: {
    temporal_overlap?: TemporalOverlap;
    entity_matches?: EntityMatch[];
    content_similarity?: number;
    context_alignment?: ContextAlignment;
  };

  // Insights derived from correlation
  insights: {
    summary: string;
    key_entities: ExtractedEntity[];
    timeline: TimelineEvent[];
    recommendations?: string[];
  };
}

export type CorrelationType =
  | 'temporal'      // Happened at same time
  | 'causal'        // One caused the other
  | 'contextual'    // Share same context (project, people)
  | 'sequential'    // Part of same sequence of events
  | 'topical';      // About same topic

export interface TemporalOverlap {
  overlap_seconds: number;
  signals_by_time: Array<{ signal_id: string; timestamp: Date }>;
}

export interface EntityMatch {
  entity: ExtractedEntity;
  signal_ids: string[];  // Which signals mention this entity
  first_mention: Date;
  last_mention: Date;
}

export interface ContextAlignment {
  shared_scope?: ContextScope;
  shared_participants: string[];
  shared_artifacts: string[];
  alignment_score: number;  // 0-1
}

// ============================================================================
// UNIFIED TIMELINE
// ============================================================================

export interface TimelineEvent {
  timestamp: Date;
  source: StreamSource;
  signal_id: string;
  event_type: EventType;
  description: string;
  participants: string[];
  artifacts: string[];
  correlations: string[];  // IDs of correlated events
}

export type EventType =
  | 'meeting_started'
  | 'meeting_ended'
  | 'file_modified'
  | 'file_created'
  | 'commit_pushed'
  | 'pr_opened'
  | 'pr_merged'
  | 'issue_created'
  | 'screen_activity'
  | 'decision_made'
  | 'blocker_identified';

export interface UnifiedTimeline {
  scope: ContextScope;
  start_time: Date;
  end_time: Date;
  events: TimelineEvent[];
  correlations: CorrelationResult[];

  // Timeline statistics
  stats: {
    total_events: number;
    events_by_source: Map<StreamSource, number>;
    events_by_type: Map<EventType, number>;
    correlation_count: number;
    participants: Set<string>;
    artifacts: Set<string>;
  };
}

// ============================================================================
// CORRELATION ENGINE CONFIG
// ============================================================================

export interface CorrelationConfig {
  // Temporal correlation settings
  temporal: {
    max_time_gap_minutes: number;  // Max gap to consider events related
    timezone: string;
  };

  // Entity matching settings
  entity_matching: {
    min_confidence: number;  // Min confidence to consider entity match
    fuzzy_match_threshold: number;  // For name variations
  };

  // Content similarity settings
  content: {
    min_similarity_score: number;  // Min score to consider content similar
    use_embeddings: boolean;  // Use AI embeddings vs simple text matching
  };

  // Performance settings
  performance: {
    parallel_streams: boolean;  // Process streams in parallel
    batch_size: number;  // Signals per batch
    cache_ttl_minutes: number;  // How long to cache results
  };

  // Stream priorities (which streams to prioritize)
  stream_weights: Map<StreamSource, number>;
}

// ============================================================================
// PATTERN DETECTION
// ============================================================================

export interface DetectedPattern {
  id: string;
  pattern_type: PatternType;
  description: string;
  occurrences: PatternOccurrence[];
  confidence: number;
  first_seen: Date;
  last_seen: Date;

  // What makes this a pattern
  defining_characteristics: {
    temporal_pattern?: string;  // "Every Monday 9am"
    entity_pattern?: string;    // "Always involves person X"
    sequence_pattern?: string;  // "Meeting -> Code change -> PR"
  };
}

export type PatternType =
  | 'recurring_meeting'
  | 'work_session'
  | 'deployment_cycle'
  | 'collaboration_burst'
  | 'context_switch';

export interface PatternOccurrence {
  timestamp: Date;
  signals: string[];  // Signal IDs
  deviation?: string;  // How this occurrence differs from pattern
}
