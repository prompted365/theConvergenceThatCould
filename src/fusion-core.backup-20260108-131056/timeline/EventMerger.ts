/**
 * Event Merger
 *
 * Merges events from different streams (MeetGeek, Screenpipe, Filesystem, GitHub)
 * into unified timeline events with importance scoring and deduplication
 */

import { EventEmitter } from 'events';
import { StreamSignal, StreamSource, ExtractedEntity } from '../correlate/types.js';
import { ContextScope } from '../context/ContextPersistence.js';
import crypto from 'crypto';

export interface MergedEvent {
  id: string;
  timestamp: Date;
  sources: StreamSource[];  // Which streams contributed to this event
  sourceIds: Map<StreamSource, string>;  // Original signal IDs
  eventType: string;
  description: string;

  // Merged content
  content: {
    text?: string;
    entities: ExtractedEntity[];
    keywords: string[];
    sentiment?: 'positive' | 'negative' | 'neutral';
  };

  // Context
  context?: ContextScope;
  participants: string[];
  artifacts: string[];
  location?: string;

  // Temporal info
  duration?: number;  // seconds
  startTime?: Date;
  endTime?: Date;

  // Importance scoring
  importance: {
    score: number;  // 0-100
    isDecision: boolean;
    isBlocker: boolean;
    isCommitment: boolean;
    isMilestone: boolean;
  };

  // Correlations
  correlations: string[];  // Related event IDs
}

export interface MergeStrategy {
  deduplicateByTime: boolean;  // Merge events within time window
  timeWindowSeconds: number;   // How close events must be to merge
  mergeByContent: boolean;     // Merge based on content similarity
  contentSimilarityThreshold: number;  // 0-1
}

export class EventMerger extends EventEmitter {
  private strategy: MergeStrategy;

  constructor(strategy?: Partial<MergeStrategy>) {
    super();

    this.strategy = {
      deduplicateByTime: strategy?.deduplicateByTime !== false,
      timeWindowSeconds: strategy?.timeWindowSeconds || 60,
      mergeByContent: strategy?.mergeByContent !== false,
      contentSimilarityThreshold: strategy?.contentSimilarityThreshold || 0.7
    };
  }

  /**
   * Merge multiple signals into unified events
   * Handles deduplication and merging of related signals
   */
  async mergeSignals(signals: StreamSignal[]): Promise<MergedEvent[]> {
    if (signals.length === 0) return [];

    const startTime = Date.now();

    // Sort by timestamp
    const sorted = [...signals].sort((a, b) =>
      a.timestamp.getTime() - b.timestamp.getTime()
    );

    const merged: MergedEvent[] = [];
    const processed = new Set<string>();

    for (const signal of sorted) {
      if (processed.has(signal.id)) continue;

      // Convert signal to merged event
      const event = this.signalToMergedEvent(signal);

      // Try to merge with existing events
      if (this.strategy.deduplicateByTime) {
        const mergeTarget = this.findMergeCandidate(event, merged);
        if (mergeTarget) {
          this.mergeEvents(mergeTarget, event, signal);
          processed.add(signal.id);
          continue;
        }
      }

      merged.push(event);
      processed.add(signal.id);
    }

    const processingTime = Date.now() - startTime;
    this.emit('merge-complete', {
      inputSignals: signals.length,
      outputEvents: merged.length,
      processingTime
    });

    return merged;
  }

  /**
   * Merge a single signal into an existing event
   */
  async mergeSignalIntoEvent(
    event: MergedEvent,
    signal: StreamSignal
  ): Promise<MergedEvent> {
    this.mergeEvents(event, this.signalToMergedEvent(signal), signal);
    return event;
  }

  /**
   * Convert a stream signal to a merged event
   */
  private signalToMergedEvent(signal: StreamSignal): MergedEvent {
    const eventType = this.determineEventType(signal);
    const description = this.generateDescription(signal, eventType);
    const importance = this.scoreImportance(signal);

    return {
      id: this.generateEventId(signal),
      timestamp: signal.timestamp,
      sources: [signal.source],
      sourceIds: new Map([[signal.source, signal.id]]),
      eventType,
      description,
      content: {
        text: signal.content.text,
        entities: signal.content.entities || [],
        keywords: signal.content.keywords || [],
        sentiment: signal.content.sentiment
      },
      context: signal.context.scope,
      participants: signal.context.participants || [],
      artifacts: signal.context.artifacts || [],
      location: signal.context.location,
      duration: signal.temporal.duration_seconds,
      startTime: signal.temporal.start_time,
      endTime: signal.temporal.end_time,
      importance,
      correlations: signal.correlation_hints.related_signals || []
    };
  }

  /**
   * Merge two events together
   */
  private mergeEvents(
    target: MergedEvent,
    source: MergedEvent,
    originalSignal: StreamSignal
  ): void {
    // Add source
    if (!target.sources.includes(source.sources[0])) {
      target.sources.push(source.sources[0]);
    }

    // Merge source IDs
    source.sourceIds.forEach((id, src) => {
      target.sourceIds.set(src, id);
    });

    // Merge content
    if (source.content.text) {
      if (target.content.text) {
        target.content.text += '\n\n' + source.content.text;
      } else {
        target.content.text = source.content.text;
      }
    }

    // Merge entities (deduplicate)
    const existingEntities = new Set(
      target.content.entities.map(e => `${e.type}:${e.value}`)
    );
    source.content.entities.forEach(entity => {
      const key = `${entity.type}:${entity.value}`;
      if (!existingEntities.has(key)) {
        target.content.entities.push(entity);
        existingEntities.add(key);
      }
    });

    // Merge keywords (deduplicate)
    const existingKeywords = new Set(target.content.keywords);
    source.content.keywords.forEach(keyword => {
      if (!existingKeywords.has(keyword)) {
        target.content.keywords.push(keyword);
        existingKeywords.add(keyword);
      }
    });

    // Merge participants
    const existingParticipants = new Set(target.participants);
    source.participants.forEach(p => {
      if (!existingParticipants.has(p)) {
        target.participants.push(p);
        existingParticipants.add(p);
      }
    });

    // Merge artifacts
    const existingArtifacts = new Set(target.artifacts);
    source.artifacts.forEach(a => {
      if (!existingArtifacts.has(a)) {
        target.artifacts.push(a);
        existingArtifacts.add(a);
      }
    });

    // Update importance (take max)
    if (source.importance.score > target.importance.score) {
      target.importance.score = source.importance.score;
    }
    target.importance.isDecision = target.importance.isDecision || source.importance.isDecision;
    target.importance.isBlocker = target.importance.isBlocker || source.importance.isBlocker;
    target.importance.isCommitment = target.importance.isCommitment || source.importance.isCommitment;
    target.importance.isMilestone = target.importance.isMilestone || source.importance.isMilestone;

    // Update description if needed
    if (target.sources.length > 1) {
      target.description = this.generateMergedDescription(target);
    }

    this.emit('events-merged', { target: target.id, source: source.id });
  }

  /**
   * Find a candidate event to merge with
   */
  private findMergeCandidate(
    event: MergedEvent,
    candidates: MergedEvent[]
  ): MergedEvent | null {
    const timeWindow = this.strategy.timeWindowSeconds * 1000;

    for (const candidate of candidates.reverse()) {  // Start from most recent
      // Check time proximity
      const timeDiff = Math.abs(
        event.timestamp.getTime() - candidate.timestamp.getTime()
      );

      if (timeDiff > timeWindow) {
        continue;  // Too far apart
      }

      // Check if they share context
      if (event.context?.venture && candidate.context?.venture) {
        if (event.context.venture !== candidate.context.venture) {
          continue;  // Different ventures
        }
      }

      // Check content similarity if enabled
      if (this.strategy.mergeByContent) {
        const similarity = this.calculateContentSimilarity(event, candidate);
        if (similarity >= this.strategy.contentSimilarityThreshold) {
          return candidate;
        }
      } else {
        // Just time-based merging
        return candidate;
      }
    }

    return null;
  }

  /**
   * Calculate content similarity between two events
   */
  private calculateContentSimilarity(
    event1: MergedEvent,
    event2: MergedEvent
  ): number {
    // Simple Jaccard similarity on keywords
    const keywords1 = new Set(event1.content.keywords);
    const keywords2 = new Set(event2.content.keywords);

    if (keywords1.size === 0 && keywords2.size === 0) {
      return 0;
    }

    const intersection = new Set(
      [...keywords1].filter(k => keywords2.has(k))
    );

    const union = new Set([...keywords1, ...keywords2]);

    return intersection.size / union.size;
  }

  /**
   * Determine event type from signal
   */
  private determineEventType(signal: StreamSignal): string {
    const { source } = signal;

    // Check for special entities
    const hasDecision = signal.content.entities?.some(e => e.type === 'decision');
    const hasBlocker = signal.content.entities?.some(e => e.type === 'blocker');
    const hasCommitment = signal.content.entities?.some(e => e.type === 'commitment');

    if (hasDecision) return 'decision_made';
    if (hasBlocker) return 'blocker_identified';
    if (hasCommitment) return 'commitment_made';

    // Source-specific types
    switch (source) {
      case 'meetgeek':
        return 'meeting';
      case 'screenpipe':
        return 'screen_activity';
      case 'filesystem':
        return 'file_change';
      case 'github':
        return 'code_activity';
      default:
        return 'unknown';
    }
  }

  /**
   * Generate human-readable description
   */
  private generateDescription(signal: StreamSignal, eventType: string): string {
    const { source, content, context } = signal;

    switch (source) {
      case 'meetgeek':
        return `Meeting: ${context.location || 'Unknown'}`;

      case 'screenpipe':
        const app = context.location || 'Unknown app';
        return `Activity in ${app}`;

      case 'filesystem':
        const file = context.artifacts?.[0] || 'file';
        const fileName = file.split('/').pop() || file;
        return `Changed ${fileName}`;

      case 'github':
        if (context.artifacts?.[0]?.startsWith('PR')) {
          return `Pull request: ${context.artifacts[0]}`;
        } else if (context.artifacts?.[0]?.startsWith('Issue')) {
          return `Issue: ${context.artifacts[0]}`;
        }
        return `Code commit`;

      default:
        return eventType.replace(/_/g, ' ');
    }
  }

  /**
   * Generate description for merged event
   */
  private generateMergedDescription(event: MergedEvent): string {
    const sourcesStr = event.sources.join(', ');
    return `${event.eventType.replace(/_/g, ' ')} (${sourcesStr})`;
  }

  /**
   * Score event importance
   */
  private scoreImportance(signal: StreamSignal): MergedEvent['importance'] {
    let score = 50;  // Base score

    const entities = signal.content.entities || [];

    // Check for important entity types
    const isDecision = entities.some(e => e.type === 'decision');
    const isBlocker = entities.some(e => e.type === 'blocker');
    const isCommitment = entities.some(e => e.type === 'commitment');

    if (isDecision) score += 30;
    if (isBlocker) score += 25;
    if (isCommitment) score += 20;

    // Multiple participants = more important
    const participantCount = signal.context.participants?.length || 0;
    score += Math.min(participantCount * 5, 20);

    // Multiple entities = more important
    score += Math.min(entities.length * 2, 10);

    // Certain sources are more important
    switch (signal.source) {
      case 'meetgeek':
        score += 15;  // Meetings are important
        break;
      case 'github':
        if (signal.content.text?.includes('merge') || signal.content.text?.includes('release')) {
          score += 20;  // Merges and releases are critical
        } else {
          score += 10;
        }
        break;
    }

    // Check for milestone keywords
    const milestoneKeywords = ['launch', 'release', 'deploy', 'milestone', 'complete'];
    const isMilestone = milestoneKeywords.some(keyword =>
      signal.content.text?.toLowerCase().includes(keyword) ||
      signal.content.keywords?.some(k => k.includes(keyword))
    );

    if (isMilestone) {
      score += 25;
    }

    return {
      score: Math.min(Math.max(score, 0), 100),
      isDecision,
      isBlocker,
      isCommitment,
      isMilestone
    };
  }

  /**
   * Generate unique event ID
   */
  private generateEventId(signal: StreamSignal): string {
    const data = `${signal.source}-${signal.id}-${signal.timestamp.getTime()}`;
    return crypto.createHash('sha256')
      .update(data)
      .digest('hex')
      .substring(0, 16);
  }
}
