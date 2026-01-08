/**
 * Multi-Stream Correlation Engine
 *
 * Parallel processing of signals from multiple sources
 * Correlates events across time, context, and content
 *
 * Architecture:
 * - Each stream adapter runs independently in parallel
 * - Signals are normalized into unified StreamSignal format
 * - Correlation happens in memory for speed
 * - Results persisted to ContextPersistence layer
 */

import {
  StreamAdapter,
  StreamSignal,
  CorrelationResult,
  CorrelationType,
  CorrelationConfig,
  UnifiedTimeline,
  TimelineEvent,
  EventType,
  TemporalOverlap,
  EntityMatch,
  ContextAlignment,
  DetectedPattern,
  PatternType
} from './types.js';
import { ContextPersistence, ContextScope } from '../context/ContextPersistence.js';
import { EventEmitter } from 'events';

export class CorrelationEngine extends EventEmitter {
  private adapters: Map<string, StreamAdapter> = new Map();
  private contextPersistence: ContextPersistence;
  private config: CorrelationConfig;
  private signalCache: Map<string, StreamSignal> = new Map();
  private correlationCache: Map<string, CorrelationResult> = new Map();
  private isRunning = false;

  constructor(
    contextPersistence: ContextPersistence,
    config?: Partial<CorrelationConfig>
  ) {
    super();
    this.contextPersistence = contextPersistence;
    this.config = this.mergeConfig(config);
  }

  /**
   * Register a stream adapter
   */
  async registerAdapter(adapter: StreamAdapter): Promise<void> {
    await adapter.initialize();
    this.adapters.set(adapter.source, adapter);
    this.emit('adapter-registered', { source: adapter.source });
    console.log(`[CorrelationEngine] Registered adapter: ${adapter.source}`);
  }

  /**
   * Start the correlation engine
   * Begins fetching and correlating signals from all adapters
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      console.warn('[CorrelationEngine] Already running');
      return;
    }

    this.isRunning = true;
    this.emit('engine-started');
    console.log('[CorrelationEngine] Starting correlation engine');

    // Initial fetch from all adapters
    await this.fetchAllSignals();

    // Set up periodic refresh
    this.schedulePeriodicRefresh();
  }

  /**
   * Stop the correlation engine
   */
  async stop(): Promise<void> {
    this.isRunning = false;
    this.emit('engine-stopped');
    console.log('[CorrelationEngine] Stopping correlation engine');

    // Cleanup all adapters
    for (const adapter of this.adapters.values()) {
      await adapter.cleanup();
    }
  }

  /**
   * Fetch signals from all adapters in parallel
   */
  async fetchAllSignals(since?: Date): Promise<Map<string, StreamSignal[]>> {
    const results = new Map<string, StreamSignal[]>();

    if (this.config.performance.parallel_streams) {
      // Parallel fetch
      const promises = Array.from(this.adapters.values()).map(async adapter => {
        try {
          const signals = await adapter.fetchSignals(since);
          results.set(adapter.source, signals);

          // Cache signals
          signals.forEach(signal => {
            this.signalCache.set(signal.id, signal);
          });

          this.emit('signals-fetched', {
            source: adapter.source,
            count: signals.length
          });

          return { source: adapter.source, signals };
        } catch (error) {
          console.error(`[CorrelationEngine] Failed to fetch from ${adapter.source}:`, error);
          this.emit('adapter-error', { source: adapter.source, error });
          return { source: adapter.source, signals: [] };
        }
      });

      await Promise.all(promises);
    } else {
      // Sequential fetch
      for (const adapter of this.adapters.values()) {
        try {
          const signals = await adapter.fetchSignals(since);
          results.set(adapter.source, signals);

          signals.forEach(signal => {
            this.signalCache.set(signal.id, signal);
          });

          this.emit('signals-fetched', {
            source: adapter.source,
            count: signals.length
          });
        } catch (error) {
          console.error(`[CorrelationEngine] Failed to fetch from ${adapter.source}:`, error);
          this.emit('adapter-error', { source: adapter.source, error });
        }
      }
    }

    return results;
  }

  /**
   * Correlate all signals in cache
   */
  async correlateAllSignals(): Promise<CorrelationResult[]> {
    const signals = Array.from(this.signalCache.values());
    const correlations: CorrelationResult[] = [];

    console.log(`[CorrelationEngine] Correlating ${signals.length} signals`);

    // Temporal correlation
    const temporalCorrelations = this.findTemporalCorrelations(signals);
    correlations.push(...temporalCorrelations);

    // Contextual correlation
    const contextualCorrelations = this.findContextualCorrelations(signals);
    correlations.push(...contextualCorrelations);

    // Sequential correlation
    const sequentialCorrelations = this.findSequentialCorrelations(signals);
    correlations.push(...sequentialCorrelations);

    // Cache correlations
    correlations.forEach(corr => {
      this.correlationCache.set(corr.id, corr);
    });

    this.emit('correlations-completed', { count: correlations.length });

    return correlations;
  }

  /**
   * Find signals that happened at approximately the same time
   */
  private findTemporalCorrelations(signals: StreamSignal[]): CorrelationResult[] {
    const correlations: CorrelationResult[] = [];
    const maxGapMs = this.config.temporal.max_time_gap_minutes * 60 * 1000;

    // Sort by timestamp
    const sorted = [...signals].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

    // Sliding window to find temporal clusters
    for (let i = 0; i < sorted.length; i++) {
      const cluster: StreamSignal[] = [sorted[i]];
      const baseTime = sorted[i].timestamp.getTime();

      // Look ahead for signals within time window
      for (let j = i + 1; j < sorted.length; j++) {
        const timeDiff = sorted[j].timestamp.getTime() - baseTime;

        if (timeDiff <= maxGapMs) {
          cluster.push(sorted[j]);
        } else {
          break;  // No more signals in window
        }
      }

      // If we found a cluster (2+ signals), create correlation
      if (cluster.length >= 2) {
        const correlation = this.createTemporalCorrelation(cluster);
        correlations.push(correlation);

        // Skip ahead to avoid duplicate clusters
        i += cluster.length - 1;
      }
    }

    return correlations;
  }

  /**
   * Find signals that share common context (people, projects, artifacts)
   */
  private findContextualCorrelations(signals: StreamSignal[]): CorrelationResult[] {
    const correlations: CorrelationResult[] = [];

    // Group by project markers
    const byProject = new Map<string, StreamSignal[]>();

    signals.forEach(signal => {
      signal.correlation_hints.project_markers?.forEach(project => {
        if (!byProject.has(project)) {
          byProject.set(project, []);
        }
        byProject.get(project)!.push(signal);
      });
    });

    // Create correlations for each project with 2+ signals
    for (const [project, projectSignals] of byProject.entries()) {
      if (projectSignals.length >= 2) {
        const correlation = this.createContextualCorrelation(projectSignals, project);
        correlations.push(correlation);
      }
    }

    // Group by participants
    const byParticipant = new Map<string, StreamSignal[]>();

    signals.forEach(signal => {
      signal.context.participants?.forEach(person => {
        if (!byParticipant.has(person)) {
          byParticipant.set(person, []);
        }
        byParticipant.get(person)!.push(signal);
      });
    });

    // Create correlations for each person with 3+ signals
    for (const [person, personSignals] of byParticipant.entries()) {
      if (personSignals.length >= 3) {
        const correlation = this.createContextualCorrelation(personSignals, `person:${person}`);
        correlations.push(correlation);
      }
    }

    return correlations;
  }

  /**
   * Find signals that form a sequence (meeting -> code change -> PR)
   */
  private findSequentialCorrelations(signals: StreamSignal[]): CorrelationResult[] {
    const correlations: CorrelationResult[] = [];

    // Define common sequences
    const sequences: Array<{
      pattern: string[];
      name: string;
      maxGapHours: number;
    }> = [
      {
        pattern: ['meetgeek', 'filesystem', 'github'],
        name: 'Meeting to Implementation',
        maxGapHours: 24
      },
      {
        pattern: ['filesystem', 'github'],
        name: 'Development to Commit',
        maxGapHours: 2
      },
      {
        pattern: ['screenpipe', 'filesystem'],
        name: 'Screen Work to File Change',
        maxGapHours: 1
      }
    ];

    // For each sequence pattern
    for (const seq of sequences) {
      const matches = this.findSequenceMatches(signals, seq.pattern, seq.maxGapHours);

      matches.forEach(matchedSignals => {
        if (matchedSignals.length === seq.pattern.length) {
          const correlation = this.createSequentialCorrelation(matchedSignals, seq.name);
          correlations.push(correlation);
        }
      });
    }

    return correlations;
  }

  private findSequenceMatches(
    signals: StreamSignal[],
    pattern: string[],
    maxGapHours: number
  ): StreamSignal[][] {
    const matches: StreamSignal[][] = [];
    const sorted = [...signals].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
    const maxGapMs = maxGapHours * 60 * 60 * 1000;

    for (let i = 0; i < sorted.length; i++) {
      if (sorted[i].source !== pattern[0]) continue;

      const sequence: StreamSignal[] = [sorted[i]];
      let patternIndex = 1;
      let lastTime = sorted[i].timestamp.getTime();

      // Try to complete the sequence
      for (let j = i + 1; j < sorted.length && patternIndex < pattern.length; j++) {
        const timeDiff = sorted[j].timestamp.getTime() - lastTime;

        if (timeDiff > maxGapMs) break;  // Gap too large

        if (sorted[j].source === pattern[patternIndex]) {
          sequence.push(sorted[j]);
          lastTime = sorted[j].timestamp.getTime();
          patternIndex++;
        }
      }

      if (sequence.length === pattern.length) {
        matches.push(sequence);
      }
    }

    return matches;
  }

  /**
   * Build a unified timeline from all signals
   */
  async buildTimeline(scope: ContextScope, startTime: Date, endTime: Date): Promise<UnifiedTimeline> {
    const signals = Array.from(this.signalCache.values())
      .filter(s => s.timestamp >= startTime && s.timestamp <= endTime);

    const events = signals.map(signal => this.signalToTimelineEvent(signal));

    // Get correlations for this time range
    const correlations = Array.from(this.correlationCache.values())
      .filter(c => c.timestamp >= startTime && c.timestamp <= endTime);

    // Calculate stats
    const stats = {
      total_events: events.length,
      events_by_source: new Map<string, number>(),
      events_by_type: new Map<EventType, number>(),
      correlation_count: correlations.length,
      participants: new Set<string>(),
      artifacts: new Set<string>()
    };

    events.forEach(event => {
      stats.events_by_source.set(
        event.source,
        (stats.events_by_source.get(event.source) || 0) + 1
      );

      stats.events_by_type.set(
        event.event_type,
        (stats.events_by_type.get(event.event_type) || 0) + 1
      );

      event.participants.forEach(p => stats.participants.add(p));
      event.artifacts.forEach(a => stats.artifacts.add(a));
    });

    return {
      scope,
      start_time: startTime,
      end_time: endTime,
      events,
      correlations,
      stats
    };
  }

  /**
   * Detect recurring patterns in the signal stream
   */
  async detectPatterns(): Promise<DetectedPattern[]> {
    const patterns: DetectedPattern[] = [];

    // Detect recurring meetings
    const meetingPatterns = this.detectRecurringMeetings();
    patterns.push(...meetingPatterns);

    // Detect work sessions (screen + filesystem activity)
    const workSessions = this.detectWorkSessions();
    patterns.push(...workSessions);

    // Detect deployment cycles (filesystem + github)
    const deploymentCycles = this.detectDeploymentCycles();
    patterns.push(...deploymentCycles);

    return patterns;
  }

  /**
   * Get correlation results for a specific signal
   */
  getCorrelationsForSignal(signalId: string): CorrelationResult[] {
    return Array.from(this.correlationCache.values())
      .filter(corr => corr.signals.some(s => s.id === signalId));
  }

  /**
   * Get health status of all adapters
   */
  async getHealthStatus(): Promise<Map<string, any>> {
    const status = new Map();

    for (const adapter of this.adapters.values()) {
      const health = await adapter.getHealth();
      status.set(adapter.source, health);
    }

    status.set('engine', {
      isRunning: this.isRunning,
      signalsCached: this.signalCache.size,
      correlationsCached: this.correlationCache.size
    });

    return status;
  }

  // === Private Helper Methods ===

  private mergeConfig(partial?: Partial<CorrelationConfig>): CorrelationConfig {
    return {
      temporal: {
        max_time_gap_minutes: 15,
        timezone: 'UTC',
        ...partial?.temporal
      },
      entity_matching: {
        min_confidence: 0.7,
        fuzzy_match_threshold: 0.8,
        ...partial?.entity_matching
      },
      content: {
        min_similarity_score: 0.6,
        use_embeddings: false,
        ...partial?.content
      },
      performance: {
        parallel_streams: true,
        batch_size: 50,
        cache_ttl_minutes: 60,
        ...partial?.performance
      },
      stream_weights: new Map([
        ['meetgeek', 1.0],
        ['github', 0.9],
        ['filesystem', 0.8],
        ['screenpipe', 0.7]
      ])
    };
  }

  private createTemporalCorrelation(signals: StreamSignal[]): CorrelationResult {
    const sortedSignals = [...signals].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
    const firstTime = sortedSignals[0].timestamp;
    const lastTime = sortedSignals[sortedSignals.length - 1].timestamp;
    const overlapSeconds = (lastTime.getTime() - firstTime.getTime()) / 1000;

    const entityMatches = this.findEntityMatches(signals);

    return {
      id: this.generateCorrelationId(signals),
      timestamp: new Date(),
      signals,
      correlation_type: 'temporal',
      confidence: 0.8,
      correlation_factors: {
        temporal_overlap: {
          overlap_seconds: overlapSeconds,
          signals_by_time: sortedSignals.map(s => ({
            signal_id: s.id,
            timestamp: s.timestamp
          }))
        },
        entity_matches: entityMatches
      },
      insights: {
        summary: `${signals.length} events occurred within ${Math.round(overlapSeconds / 60)} minutes`,
        key_entities: this.extractKeyEntities(signals),
        timeline: sortedSignals.map(s => this.signalToTimelineEvent(s)),
        recommendations: []
      }
    };
  }

  private createContextualCorrelation(signals: StreamSignal[], context: string): CorrelationResult {
    const entityMatches = this.findEntityMatches(signals);
    const contextAlignment = this.calculateContextAlignment(signals);

    return {
      id: this.generateCorrelationId(signals),
      timestamp: new Date(),
      signals,
      correlation_type: 'contextual',
      confidence: contextAlignment.alignment_score,
      correlation_factors: {
        entity_matches: entityMatches,
        context_alignment: contextAlignment
      },
      insights: {
        summary: `${signals.length} events related to ${context}`,
        key_entities: this.extractKeyEntities(signals),
        timeline: signals
          .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())
          .map(s => this.signalToTimelineEvent(s)),
        recommendations: []
      }
    };
  }

  private createSequentialCorrelation(signals: StreamSignal[], sequenceName: string): CorrelationResult {
    return {
      id: this.generateCorrelationId(signals),
      timestamp: new Date(),
      signals,
      correlation_type: 'sequential',
      confidence: 0.85,
      correlation_factors: {
        entity_matches: this.findEntityMatches(signals)
      },
      insights: {
        summary: `Sequential pattern detected: ${sequenceName}`,
        key_entities: this.extractKeyEntities(signals),
        timeline: signals.map(s => this.signalToTimelineEvent(s)),
        recommendations: [`Pattern: ${sequenceName} completed`]
      }
    };
  }

  private findEntityMatches(signals: StreamSignal[]): EntityMatch[] {
    const entityMap = new Map<string, Set<string>>();

    // Collect all entities
    signals.forEach(signal => {
      signal.content.entities?.forEach(entity => {
        const key = `${entity.type}:${entity.value}`;
        if (!entityMap.has(key)) {
          entityMap.set(key, new Set());
        }
        entityMap.get(key)!.add(signal.id);
      });
    });

    // Create matches for entities appearing in 2+ signals
    const matches: EntityMatch[] = [];

    for (const [key, signalIds] of entityMap.entries()) {
      if (signalIds.size >= 2) {
        const [type, value] = key.split(':');
        const matchingSignals = signals.filter(s => signalIds.has(s.id));

        matches.push({
          entity: {
            type: type as any,
            value,
            confidence: 0.8
          },
          signal_ids: Array.from(signalIds),
          first_mention: new Date(Math.min(...matchingSignals.map(s => s.timestamp.getTime()))),
          last_mention: new Date(Math.max(...matchingSignals.map(s => s.timestamp.getTime())))
        });
      }
    }

    return matches;
  }

  private calculateContextAlignment(signals: StreamSignal[]): ContextAlignment {
    const allParticipants = new Set<string>();
    const allArtifacts = new Set<string>();

    signals.forEach(signal => {
      signal.context.participants?.forEach(p => allParticipants.add(p));
      signal.context.artifacts?.forEach(a => allArtifacts.add(a));
    });

    // Find shared participants/artifacts
    const shared_participants: string[] = [];
    const shared_artifacts: string[] = [];

    allParticipants.forEach(person => {
      const count = signals.filter(s => s.context.participants?.includes(person)).length;
      if (count >= 2) {
        shared_participants.push(person);
      }
    });

    allArtifacts.forEach(artifact => {
      const count = signals.filter(s => s.context.artifacts?.includes(artifact)).length;
      if (count >= 2) {
        shared_artifacts.push(artifact);
      }
    });

    const alignment_score = (shared_participants.length + shared_artifacts.length) / (signals.length * 2);

    return {
      shared_participants,
      shared_artifacts,
      alignment_score: Math.min(alignment_score, 1.0)
    };
  }

  private extractKeyEntities(signals: StreamSignal[]): any[] {
    const entityFreq = new Map<string, number>();

    signals.forEach(signal => {
      signal.content.entities?.forEach(entity => {
        const key = `${entity.type}:${entity.value}`;
        entityFreq.set(key, (entityFreq.get(key) || 0) + 1);
      });
    });

    return Array.from(entityFreq.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([key]) => {
        const [type, value] = key.split(':');
        return { type, value };
      });
  }

  private signalToTimelineEvent(signal: StreamSignal): TimelineEvent {
    return {
      timestamp: signal.timestamp,
      source: signal.source,
      signal_id: signal.id,
      event_type: this.inferEventType(signal),
      description: signal.content.text?.substring(0, 100) || 'No description',
      participants: signal.context.participants || [],
      artifacts: signal.context.artifacts || [],
      correlations: this.getCorrelationsForSignal(signal.id).map(c => c.id)
    };
  }

  private inferEventType(signal: StreamSignal): EventType {
    // Simple heuristic to infer event type from signal
    switch (signal.source) {
      case 'meetgeek':
        return 'meeting_started';
      case 'github':
        if (signal.metadata.sourceId?.includes('pr')) return 'pr_opened';
        if (signal.metadata.sourceId?.includes('issue')) return 'issue_created';
        return 'commit_pushed';
      case 'filesystem':
        const type = signal.metadata.raw_payload?.type;
        if (type === 'created') return 'file_created';
        return 'file_modified';
      case 'screenpipe':
        return 'screen_activity';
      default:
        return 'screen_activity';
    }
  }

  private detectRecurringMeetings(): DetectedPattern[] {
    // Stub - would analyze meeting signals for recurring patterns
    return [];
  }

  private detectWorkSessions(): DetectedPattern[] {
    // Stub - would look for screen + filesystem activity clusters
    return [];
  }

  private detectDeploymentCycles(): DetectedPattern[] {
    // Stub - would look for filesystem -> github sequences
    return [];
  }

  private generateCorrelationId(signals: StreamSignal[]): string {
    const ids = signals.map(s => s.id).sort().join('-');
    const crypto = require('crypto');
    return crypto.createHash('sha256').update(ids).digest('hex').substring(0, 16);
  }

  private schedulePeriodicRefresh(): void {
    if (!this.isRunning) return;

    setTimeout(async () => {
      const lastFetch = new Date(Date.now() - 5 * 60 * 1000);  // Last 5 minutes
      await this.fetchAllSignals(lastFetch);
      await this.correlateAllSignals();

      this.schedulePeriodicRefresh();
    }, 5 * 60 * 1000);  // Every 5 minutes
  }
}
