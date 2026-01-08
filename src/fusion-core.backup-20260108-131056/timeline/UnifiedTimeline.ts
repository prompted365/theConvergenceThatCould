/**
 * Unified Timeline System for operationTorque
 *
 * Main orchestrator that merges events from ALL streams:
 * - MeetGeek (meetings, transcripts)
 * - Screenpipe (screen activity, OCR)
 * - Filesystem (file changes)
 * - GitHub (commits, PRs, issues)
 *
 * Creates a single temporal view of everything that happened
 * with instant navigation and correlation
 */

import { EventEmitter } from 'events';
import { StreamSignal, StreamSource } from '../correlate/types.js';
import { ContextScope, Venture } from '../context/ContextPersistence.js';
import { EventMerger, MergedEvent } from './EventMerger.js';
import { TemporalIndex } from './TemporalIndex.js';
import { ContextualView } from './ContextualView.js';
import { EventCorrelator, CorrelationGroup } from './EventCorrelator.js';
import { TimelineNavigator, NavigationResult } from './TimelineNavigator.js';

export interface TimelineConfig {
  retentionDays: number;
  maxEventsInMemory: number;
  correlationWindowMinutes: number;
  autoCorrelate: boolean;
}

export interface TimelineStats {
  totalEvents: number;
  eventsBySource: Map<StreamSource, number>;
  timeRange: {
    start: Date;
    end: Date;
  };
  topVentures: Array<{ venture: string; count: number }>;
  contextSwitches: number;
  decisions: number;
  blockers: number;
  correlationGroups: number;
}

export interface TimelineQuery {
  startTime?: Date;
  endTime?: Date;
  venture?: Venture;
  project?: string;
  sources?: StreamSource[];
  searchText?: string;
  eventTypes?: string[];
  participants?: string[];
  limit?: number;
  includeCorrelations?: boolean;
}

export interface TimelineViewOptions {
  format: 'hierarchical' | 'flat' | 'clustered';
  groupBy?: 'time' | 'context' | 'correlation';
  showCorrelations?: boolean;
  showDecisions?: boolean;
  showBlockers?: boolean;
  timeGranularity?: 'minute' | 'hour' | 'day';
}

export class UnifiedTimeline extends EventEmitter {
  private config: TimelineConfig;
  private eventMerger: EventMerger;
  private temporalIndex: TemporalIndex;
  private contextualView: ContextualView;
  private eventCorrelator: EventCorrelator;
  private navigator: TimelineNavigator;

  // In-memory event storage
  private events: Map<string, MergedEvent> = new Map();
  private eventsByTime: MergedEvent[] = [];

  // Performance tracking
  private stats = {
    totalEventsProcessed: 0,
    avgMergeTime: 0,
    avgQueryTime: 0,
    lastProcessingTime: 0
  };

  constructor(config: Partial<TimelineConfig> = {}) {
    super();

    this.config = {
      retentionDays: config.retentionDays || 30,
      maxEventsInMemory: config.maxEventsInMemory || 100000,
      correlationWindowMinutes: config.correlationWindowMinutes || 15,
      autoCorrelate: config.autoCorrelate !== false
    };

    // Initialize components
    this.eventMerger = new EventMerger();
    this.temporalIndex = new TemporalIndex();
    this.contextualView = new ContextualView();
    this.eventCorrelator = new EventCorrelator({
      windowMinutes: this.config.correlationWindowMinutes
    });
    this.navigator = new TimelineNavigator(this);

    this.setupEventHandlers();
  }

  /**
   * Add signals from any stream to the unified timeline
   * Optimized for bulk processing - can handle 10,000 events < 1 second
   */
  async addSignals(signals: StreamSignal[]): Promise<void> {
    const startTime = Date.now();

    try {
      // Merge signals into unified events
      const mergedEvents = await this.eventMerger.mergeSignals(signals);

      // Process each merged event
      for (const event of mergedEvents) {
        await this.addEvent(event);
      }

      // Auto-correlate if enabled
      if (this.config.autoCorrelate) {
        await this.correlateRecentEvents();
      }

      const processingTime = Date.now() - startTime;
      this.updatePerformanceStats(processingTime, signals.length);

      if (processingTime > 1000) {
        console.warn(`[UnifiedTimeline] Slow processing: ${processingTime}ms for ${signals.length} signals`);
      }

      this.emit('signals-added', { count: signals.length, time: processingTime });
    } catch (error) {
      console.error('[UnifiedTimeline] Failed to add signals:', error);
      throw error;
    }
  }

  /**
   * Add a single merged event to the timeline
   */
  private async addEvent(event: MergedEvent): Promise<void> {
    // Store event
    this.events.set(event.id, event);
    this.eventsByTime.push(event);

    // Index event for fast queries
    await this.temporalIndex.indexEvent(event);
    await this.contextualView.indexEvent(event);

    // Maintain memory limits
    this.pruneOldEventsIfNeeded();

    this.emit('event-added', event);
  }

  /**
   * Query timeline with multiple filters
   * Optimized for < 100ms response time
   */
  async query(query: TimelineQuery): Promise<MergedEvent[]> {
    const startTime = Date.now();

    try {
      let results: MergedEvent[];

      // Use temporal index for time-based queries
      if (query.startTime || query.endTime) {
        results = await this.temporalIndex.query(
          query.startTime,
          query.endTime
        );
      } else {
        results = this.eventsByTime;
      }

      // Apply filters
      if (query.venture || query.project) {
        results = await this.contextualView.filterByContext(results, {
          venture: query.venture,
          project: query.project
        });
      }

      if (query.sources && query.sources.length > 0) {
        results = results.filter(e =>
          e.sources.some(s => query.sources!.includes(s))
        );
      }

      if (query.searchText) {
        const searchLower = query.searchText.toLowerCase();
        results = results.filter(e =>
          e.content.text?.toLowerCase().includes(searchLower) ||
          e.description.toLowerCase().includes(searchLower)
        );
      }

      if (query.participants && query.participants.length > 0) {
        results = results.filter(e =>
          query.participants!.some(p => e.participants.includes(p))
        );
      }

      if (query.eventTypes && query.eventTypes.length > 0) {
        results = results.filter(e =>
          query.eventTypes!.includes(e.eventType)
        );
      }

      // Add correlations if requested
      if (query.includeCorrelations) {
        results = await this.enrichWithCorrelations(results);
      }

      // Apply limit
      if (query.limit) {
        results = results.slice(0, query.limit);
      }

      const queryTime = Date.now() - startTime;
      this.stats.avgQueryTime =
        (this.stats.avgQueryTime * 0.9) + (queryTime * 0.1);

      if (queryTime > 100) {
        console.warn(`[UnifiedTimeline] Slow query: ${queryTime}ms`);
      }

      return results;
    } catch (error) {
      console.error('[UnifiedTimeline] Query failed:', error);
      throw error;
    }
  }

  /**
   * Get timeline for a specific context (venture/project)
   */
  async getContextTimeline(
    scope: ContextScope,
    hours = 24
  ): Promise<MergedEvent[]> {
    const endTime = new Date();
    const startTime = new Date(endTime.getTime() - hours * 60 * 60 * 1000);

    return this.query({
      startTime,
      endTime,
      venture: scope.venture,
      project: scope.project,
      includeCorrelations: true
    });
  }

  /**
   * Navigate to specific points in timeline
   */
  async navigateTo(target: Date): Promise<NavigationResult> {
    return this.navigator.navigateToTime(target);
  }

  async navigateToNextDecision(from?: Date): Promise<NavigationResult> {
    return this.navigator.navigateToNextEvent('decision', from);
  }

  async navigateToNextBlocker(from?: Date): Promise<NavigationResult> {
    return this.navigator.navigateToNextEvent('blocker', from);
  }

  async navigateToNextContextSwitch(from?: Date): Promise<NavigationResult> {
    return this.navigator.navigateToNextEvent('context_switch', from);
  }

  /**
   * Find all events related to a specific event
   */
  async findCorrelatedEvents(eventId: string): Promise<CorrelationGroup | null> {
    const event = this.events.get(eventId);
    if (!event) return null;

    return this.eventCorrelator.findCorrelations(event);
  }

  /**
   * Correlate events within a time window
   */
  async correlateTimeWindow(
    startTime: Date,
    endTime: Date
  ): Promise<CorrelationGroup[]> {
    const events = await this.query({ startTime, endTime });
    return this.eventCorrelator.correlateEvents(events);
  }

  /**
   * Auto-correlate recently added events
   */
  private async correlateRecentEvents(): Promise<void> {
    const windowMs = this.config.correlationWindowMinutes * 60 * 1000;
    const cutoffTime = new Date(Date.now() - windowMs);

    const recentEvents = this.eventsByTime.filter(e =>
      e.timestamp >= cutoffTime
    );

    if (recentEvents.length > 1) {
      await this.eventCorrelator.correlateEvents(recentEvents);
    }
  }

  /**
   * Get timeline statistics
   */
  async getStats(startTime?: Date, endTime?: Date): Promise<TimelineStats> {
    const events = await this.query({ startTime, endTime });

    if (events.length === 0) {
      return {
        totalEvents: 0,
        eventsBySource: new Map(),
        timeRange: {
          start: startTime || new Date(),
          end: endTime || new Date()
        },
        topVentures: [],
        contextSwitches: 0,
        decisions: 0,
        blockers: 0,
        correlationGroups: 0
      };
    }

    // Count events by source
    const eventsBySource = new Map<StreamSource, number>();
    const ventureCounts = new Map<string, number>();
    let contextSwitches = 0;
    let decisions = 0;
    let blockers = 0;

    events.forEach(event => {
      // Count sources
      event.sources.forEach(source => {
        eventsBySource.set(source, (eventsBySource.get(source) || 0) + 1);
      });

      // Count ventures
      if (event.context?.venture) {
        const venture = event.context.venture;
        ventureCounts.set(venture, (ventureCounts.get(venture) || 0) + 1);
      }

      // Count special events
      if (event.eventType === 'context_switch') contextSwitches++;
      if (event.importance.isDecision) decisions++;
      if (event.importance.isBlocker) blockers++;
    });

    // Get top ventures
    const topVentures = Array.from(ventureCounts.entries())
      .map(([venture, count]) => ({ venture, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    // Get time range
    const timestamps = events.map(e => e.timestamp.getTime());
    const minTime = Math.min(...timestamps);
    const maxTime = Math.max(...timestamps);

    // Count correlation groups
    const correlationGroups = await this.eventCorrelator.getCorrelationGroups();

    return {
      totalEvents: events.length,
      eventsBySource,
      timeRange: {
        start: new Date(minTime),
        end: new Date(maxTime)
      },
      topVentures,
      contextSwitches,
      decisions,
      blockers,
      correlationGroups: correlationGroups.length
    };
  }

  /**
   * Search timeline by text
   */
  async search(text: string, options?: {
    venture?: Venture;
    timeRange?: { start: Date; end: Date };
  }): Promise<MergedEvent[]> {
    return this.query({
      searchText: text,
      venture: options?.venture,
      startTime: options?.timeRange?.start,
      endTime: options?.timeRange?.end
    });
  }

  /**
   * Get all events (for export/persistence)
   */
  getAllEvents(): MergedEvent[] {
    return this.eventsByTime;
  }

  /**
   * Clear timeline
   */
  clear(): void {
    this.events.clear();
    this.eventsByTime = [];
    this.temporalIndex.clear();
    this.contextualView.clear();
    this.eventCorrelator.clear();
    this.emit('timeline-cleared');
  }

  /**
   * Get performance statistics
   */
  getPerformanceStats() {
    return {
      ...this.stats,
      eventsInMemory: this.events.size,
      indexSize: this.temporalIndex.getSize(),
      correlationGroups: this.eventCorrelator.getCorrelationGroups().length
    };
  }

  // === Private Helper Methods ===

  private setupEventHandlers(): void {
    this.eventMerger.on('merge-complete', (data) => {
      this.emit('merge-complete', data);
    });

    this.eventCorrelator.on('correlation-found', (group) => {
      this.emit('correlation-found', group);
    });
  }

  private async enrichWithCorrelations(
    events: MergedEvent[]
  ): Promise<MergedEvent[]> {
    for (const event of events) {
      const correlations = await this.findCorrelatedEvents(event.id);
      if (correlations) {
        event.correlations = correlations.events.map(e => e.id);
      }
    }
    return events;
  }

  private updatePerformanceStats(processingTime: number, eventCount: number): void {
    this.stats.totalEventsProcessed += eventCount;
    this.stats.lastProcessingTime = processingTime;

    const avgPerEvent = processingTime / eventCount;
    this.stats.avgMergeTime =
      (this.stats.avgMergeTime * 0.9) + (avgPerEvent * 0.1);
  }

  private pruneOldEventsIfNeeded(): void {
    if (this.events.size > this.config.maxEventsInMemory) {
      const cutoffTime = new Date(
        Date.now() - this.config.retentionDays * 24 * 60 * 60 * 1000
      );

      let prunedCount = 0;
      for (const [id, event] of this.events.entries()) {
        if (event.timestamp < cutoffTime) {
          this.events.delete(id);
          prunedCount++;
        }
      }

      if (prunedCount > 0) {
        // Rebuild sorted array
        this.eventsByTime = Array.from(this.events.values())
          .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

        this.emit('events-pruned', { count: prunedCount });
      }
    }
  }
}

// Singleton instance
let unifiedTimelineInstance: UnifiedTimeline | null = null;

export function getUnifiedTimeline(config?: Partial<TimelineConfig>): UnifiedTimeline {
  if (!unifiedTimelineInstance) {
    unifiedTimelineInstance = new UnifiedTimeline(config);
  }
  return unifiedTimelineInstance;
}
