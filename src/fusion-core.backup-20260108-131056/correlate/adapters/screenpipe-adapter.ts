/**
 * Screenpipe Stream Adapter - COMPLETE IMPLEMENTATION
 *
 * Converts Screenpipe screen activity into unified StreamSignals
 * Handles: screen captures, OCR text, application usage, window tracking
 *
 * Features:
 * - Real-time OCR text parsing
 * - Temporal timeline construction
 * - Automatic context detection (venture/project)
 * - Entity extraction (people, decisions, blockers)
 * - Compressed 30-day storage
 * - Sub-second search across full history
 */

import { StreamAdapter, StreamSignal, StreamHealth, ExtractedEntity } from '../types.js';
import { promises as fs } from 'fs';
import path from 'path';
import crypto from 'crypto';
import { ScreenpipeParser, OCRFrame } from '../../screenpipe/ScreenpipeParser.js';
import { TimelineBuilder, TimelineQuery } from '../../screenpipe/TimelineBuilder.js';
import { ContextDetector } from '../../screenpipe/ContextDetector.js';
import { EntityExtractor } from '../../screenpipe/EntityExtractor.js';
import { CompressedStorage } from '../../screenpipe/CompressedStorage.js';
import { EventEmitter } from 'events';

export interface ScreenpipeEvent {
  timestamp: string;
  type: 'screen_capture' | 'window_change' | 'application_focus' | 'text_detected';
  application?: string;
  window_title?: string;
  ocr_text?: string;
  screenshot_path?: string;
  metadata?: any;
}

export class ScreenpipeAdapter extends EventEmitter implements StreamAdapter {
  readonly source = 'screenpipe' as const;
  private _isHealthy = false;
  private lastFetch?: Date;
  private errorCount = 0;
  private screenpipeDataPath: string;

  // Processing components
  private parser: ScreenpipeParser;
  private timelineBuilder: TimelineBuilder;
  private contextDetector: ContextDetector;
  private entityExtractor: EntityExtractor;
  private storage: CompressedStorage;

  // Performance tracking
  private processingStats = {
    totalProcessed: 0,
    avgProcessingTime: 0,
    lastProcessingTime: 0
  };

  constructor(screenpipeDataPath = path.join(process.cwd(), 'data', 'screenpipe')) {
    super();
    this.screenpipeDataPath = screenpipeDataPath;

    // Initialize processing components
    this.parser = new ScreenpipeParser();
    this.timelineBuilder = new TimelineBuilder();
    this.contextDetector = new ContextDetector();
    this.entityExtractor = new EntityExtractor();
    this.storage = new CompressedStorage({
      basePath: path.join(screenpipeDataPath, 'timeline'),
      retentionDays: 30,
      compressionThresholdHours: 24
    });
  }

  get isHealthy(): boolean {
    return this._isHealthy;
  }

  async initialize(): Promise<void> {
    try {
      // Ensure data directory exists
      await fs.mkdir(this.screenpipeDataPath, { recursive: true });

      // Check if we can read from the directory
      await fs.access(this.screenpipeDataPath);

      // Initialize storage
      await this.storage.initialize();

      // Load existing timeline from storage
      await this.loadExistingTimeline();

      this._isHealthy = true;
      console.log('[ScreenpipeAdapter] Initialized successfully');
      this.emit('initialized');
    } catch (error) {
      this._isHealthy = false;
      this.errorCount++;
      console.error('[ScreenpipeAdapter] Initialization failed:', error);
      throw error;
    }
  }

  async fetchSignals(since?: Date, limit = 100): Promise<StreamSignal[]> {
    try {
      const startTime = Date.now();

      // Load and process events
      const events = await this.loadScreenpipeEvents(since, limit);

      // Process each event through the full pipeline
      const signals: StreamSignal[] = [];
      for (const event of events) {
        const signal = await this.processEvent(event);
        if (signal) {
          signals.push(signal);
        }
      }

      this.lastFetch = new Date();
      this.errorCount = 0;
      this._isHealthy = true;

      // Update performance stats
      const processingTime = Date.now() - startTime;
      this.updatePerformanceStats(processingTime);

      return signals;
    } catch (error) {
      this.errorCount++;
      this._isHealthy = false;
      console.error('[ScreenpipeAdapter] Failed to fetch signals:', error);
      throw error;
    }
  }

  /**
   * Process a single OCR event through the full pipeline
   * Optimized for < 100ms processing time
   */
  async processEvent(event: ScreenpipeEvent): Promise<StreamSignal | null> {
    const startTime = Date.now();

    try {
      // Convert to OCR frame
      const frame: OCRFrame = {
        timestamp: new Date(event.timestamp),
        application: event.application,
        window_title: event.window_title,
        ocr_text: event.ocr_text || '',
        screenshot_path: event.screenshot_path
      };

      // Parse OCR content
      const parsedContent = await this.parser.parseFrame(frame);

      // Detect context
      const contextDetection = await this.contextDetector.detectContext(
        parsedContent,
        event.application,
        event.window_title
      );

      // Add to timeline
      const timelineEvent = await this.timelineBuilder.addFrame(frame, parsedContent);
      timelineEvent.context = contextDetection.context;

      // Store in compressed storage (async, non-blocking)
      this.storage.storeEvents([timelineEvent]).catch(err =>
        console.error('[ScreenpipeAdapter] Storage error:', err)
      );

      // Convert to StreamSignal
      const signal = await this.convertToStreamSignal(
        event,
        parsedContent,
        contextDetection,
        timelineEvent
      );

      const processingTime = Date.now() - startTime;
      if (processingTime > 100) {
        console.warn(`[ScreenpipeAdapter] Slow event processing: ${processingTime}ms`);
      }

      // Emit processed event
      this.emit('event-processed', { signal, processingTime });

      return signal;
    } catch (error) {
      console.error('[ScreenpipeAdapter] Failed to process event:', error);
      return null;
    }
  }

  /**
   * Search timeline history
   */
  async searchTimeline(query: TimelineQuery) {
    return this.timelineBuilder.query(query);
  }

  /**
   * Search by text across full history
   */
  async searchByText(text: string, startTime?: Date, endTime?: Date) {
    return this.storage.search({
      text,
      startTime,
      endTime
    });
  }

  /**
   * Find when specific content appeared on screen
   */
  async findContentAppearance(searchText: string) {
    return this.timelineBuilder.findContentAppearance(searchText, { all: true });
  }

  /**
   * Get timeline for current context
   */
  async getContextTimeline(venture?: string, hours = 24) {
    const endTime = new Date();
    const startTime = new Date(endTime.getTime() - hours * 60 * 60 * 1000);

    return this.storage.search({
      venture,
      startTime,
      endTime
    });
  }

  /**
   * Get storage statistics
   */
  async getStorageStats() {
    return this.storage.getStats();
  }

  /**
   * Correlate screen activity with other signals
   */
  async correlateWithMeetings(meetingTime: Date, windowMinutes = 30) {
    const startTime = new Date(meetingTime.getTime() - windowMinutes * 60 * 1000);
    const endTime = new Date(meetingTime.getTime() + windowMinutes * 60 * 1000);

    return this.timelineBuilder.query({
      start_time: startTime,
      end_time: endTime
    });
  }

  async getHealth(): Promise<StreamHealth> {
    return {
      source: this.source,
      status: this._isHealthy ? 'healthy' : 'down',
      lastSuccessfulFetch: this.lastFetch,
      errorCount: this.errorCount,
      message: this._isHealthy
        ? `Reading from ${this.screenpipeDataPath}`
        : 'Failed to access Screenpipe data'
    };
  }

  async cleanup(): Promise<void> {
    // Persist timeline to storage
    const events = this.timelineBuilder.getAllEvents();
    if (events.length > 0) {
      await this.storage.storeEvents(events);
    }

    // Prune old data
    await this.storage.pruneOldData();
    await this.contextDetector.pruneHistory();

    console.log('[ScreenpipeAdapter] Cleanup complete');
  }

  // === Private Helpers ===

  /**
   * Load existing timeline from storage on startup
   */
  private async loadExistingTimeline(): Promise<void> {
    try {
      const endTime = new Date();
      const startTime = new Date(endTime.getTime() - 7 * 24 * 60 * 60 * 1000);  // Last 7 days

      const events = await this.storage.loadEvents(startTime, endTime);
      if (events.length > 0) {
        await this.timelineBuilder.loadEvents(events);
        console.log(`[ScreenpipeAdapter] Loaded ${events.length} events from storage`);
      }
    } catch (error) {
      console.error('[ScreenpipeAdapter] Failed to load existing timeline:', error);
    }
  }

  /**
   * Convert parsed content to StreamSignal
   */
  private async convertToStreamSignal(
    event: ScreenpipeEvent,
    parsedContent: any,
    contextDetection: any,
    timelineEvent: any
  ): Promise<StreamSignal> {
    const timestamp = new Date(event.timestamp);
    const text = parsedContent.cleaned_text || '';

    return {
      id: this.generateSignalId(event),
      timestamp,
      source: this.source,
      metadata: {
        source: this.source,
        sourceId: `${event.type}-${timestamp.getTime()}`,
        confidence: contextDetection.confidence,
        processing_version: '2.0.0',
        raw_payload: {
          ...event,
          parsing_stats: {
            word_count: parsedContent.metadata.word_count,
            contains_code: parsedContent.metadata.contains_code,
            contains_urls: parsedContent.metadata.contains_urls
          }
        }
      },
      content: {
        text,
        entities: parsedContent.entities,
        keywords: parsedContent.keywords,
        sentiment: 'neutral'
      },
      context: {
        scope: contextDetection.context,
        participants: parsedContent.entities
          .filter((e: any) => e.type === 'person')
          .map((e: any) => e.value),
        artifacts: [
          ...parsedContent.entities
            .filter((e: any) => e.type === 'file')
            .map((e: any) => e.value),
          ...(event.screenshot_path ? [event.screenshot_path] : [])
        ],
        location: event.application
      },
      temporal: {
        timezone: 'UTC',
        duration_seconds: timelineEvent.duration_ms ? timelineEvent.duration_ms / 1000 : undefined
      },
      correlation_hints: {
        project_markers: parsedContent.entities
          .filter((e: any) => e.type === 'project')
          .map((e: any) => e.value),
        thread_markers: event.window_title ? [event.window_title] : [],
        related_signals: timelineEvent.correlations
      }
    };
  }

  /**
   * Update performance statistics
   */
  private updatePerformanceStats(processingTime: number): void {
    this.processingStats.totalProcessed++;
    this.processingStats.lastProcessingTime = processingTime;
    this.processingStats.avgProcessingTime =
      (this.processingStats.avgProcessingTime * (this.processingStats.totalProcessed - 1) +
        processingTime) /
      this.processingStats.totalProcessed;
  }

  private async loadScreenpipeEvents(since?: Date, limit = 100): Promise<ScreenpipeEvent[]> {
    const events: ScreenpipeEvent[] = [];

    try {
      // Read event log file (assuming JSONL format)
      const logFile = path.join(this.screenpipeDataPath, 'events.jsonl');

      try {
        const content = await fs.readFile(logFile, 'utf-8');
        const lines = content.split('\n').filter(line => line.trim());

        for (const line of lines) {
          try {
            const event = JSON.parse(line) as ScreenpipeEvent;

            // Filter by date if specified
            if (since && new Date(event.timestamp) < since) {
              continue;
            }

            events.push(event);

            if (events.length >= limit) {
              break;
            }
          } catch (parseError) {
            console.warn('[ScreenpipeAdapter] Failed to parse event:', parseError);
          }
        }
      } catch (fileError) {
        // File doesn't exist yet - return empty array
        console.log('[ScreenpipeAdapter] No events file found, returning empty array');
      }

      return events;
    } catch (error) {
      console.error('[ScreenpipeAdapter] Failed to load events:', error);
      throw error;
    }
  }

  private generateSignalId(event: ScreenpipeEvent): string {
    const timestamp = new Date(event.timestamp).getTime();
    return crypto.createHash('sha256')
      .update(`screenpipe-${event.type}-${timestamp}`)
      .digest('hex')
      .substring(0, 16);
  }

  /**
   * Get current context (detected from recent screen activity)
   */
  getCurrentContext() {
    return this.contextDetector.getCurrentContext();
  }

  /**
   * Get processing performance stats
   */
  getProcessingStats() {
    return this.processingStats;
  }

  /**
   * Write a screenpipe event to the log file
   * This can be called by external screenpipe integration
   */
  async writeEvent(event: ScreenpipeEvent): Promise<void> {
    const logFile = path.join(this.screenpipeDataPath, 'events.jsonl');
    const line = JSON.stringify(event) + '\n';
    await fs.appendFile(logFile, line);
  }
}
