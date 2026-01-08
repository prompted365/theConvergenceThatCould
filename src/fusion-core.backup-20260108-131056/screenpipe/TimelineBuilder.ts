/**
 * Timeline Builder for Screenpipe
 *
 * Constructs temporal timeline from OCR events
 * Creates searchable, correlated timeline of screen activity
 * Optimized for fast search across 30 days of history
 */

import { ParsedOCRContent, OCRFrame } from './ScreenpipeParser.js';
import { ExtractedEntity } from '../correlate/types.js';
import { ContextScope } from '../context/ContextPersistence.js';

export interface TimelineEvent {
  id: string;
  timestamp: Date;
  type: TimelineEventType;
  application?: string;
  window_title?: string;
  content: ParsedOCRContent;
  context?: ContextScope;
  screenshot_path?: string;
  duration_ms?: number;  // How long this content was visible
  correlations: string[];  // Related event IDs
}

export type TimelineEventType =
  | 'window_focus'
  | 'text_change'
  | 'context_switch'
  | 'code_edit'
  | 'browser_navigation'
  | 'meeting_view'
  | 'document_view';

export interface TimelineQuery {
  start_time?: Date;
  end_time?: Date;
  venture?: string;
  project?: string;
  search_text?: string;
  entity_types?: string[];
  applications?: string[];
  limit?: number;
}

export interface TimelineStats {
  total_events: number;
  time_range: {
    start: Date;
    end: Date;
  };
  top_applications: Array<{ app: string; count: number }>;
  top_projects: Array<{ project: string; count: number }>;
  context_switches: number;
  active_hours: number;
}

export class TimelineBuilder {
  private events: Map<string, TimelineEvent> = new Map();
  private eventsByTime: TimelineEvent[] = [];
  private lastEvent?: TimelineEvent;
  private eventIdCounter = 0;

  /**
   * Add OCR frame to timeline
   */
  async addFrame(frame: OCRFrame, parsedContent: ParsedOCRContent): Promise<TimelineEvent> {
    // Determine event type
    const eventType = this.determineEventType(frame, parsedContent);

    // Generate unique ID
    const eventId = this.generateEventId(frame.timestamp);

    // Create timeline event
    const event: TimelineEvent = {
      id: eventId,
      timestamp: frame.timestamp,
      type: eventType,
      application: frame.application,
      window_title: frame.window_title,
      content: parsedContent,
      screenshot_path: frame.screenshot_path,
      correlations: []
    };

    // Calculate duration if we have a previous event
    if (this.lastEvent && frame.application === this.lastEvent.application) {
      const timeDiff = frame.timestamp.getTime() - this.lastEvent.timestamp.getTime();
      if (timeDiff < 60000) {  // Less than 1 minute
        this.lastEvent.duration_ms = timeDiff;
      }
    }

    // Detect context switches
    if (this.isContextSwitch(event, this.lastEvent)) {
      event.type = 'context_switch';
      // Update context based on detected venture/project
      event.context = this.detectContext(parsedContent);
    }

    // Find correlations with recent events
    event.correlations = this.findCorrelations(event);

    // Store event
    this.events.set(eventId, event);
    this.eventsByTime.push(event);
    this.lastEvent = event;

    // Maintain sorted order (binary insert for efficiency)
    this.maintainSortedOrder();

    return event;
  }

  /**
   * Query timeline events
   */
  async query(query: TimelineQuery): Promise<TimelineEvent[]> {
    const startTime = Date.now();
    let results = Array.from(this.events.values());

    // Filter by time range
    if (query.start_time) {
      results = results.filter(e => e.timestamp >= query.start_time!);
    }
    if (query.end_time) {
      results = results.filter(e => e.timestamp <= query.end_time!);
    }

    // Filter by venture/project
    if (query.venture) {
      results = results.filter(e =>
        e.context?.venture === query.venture ||
        e.content.entities.some(ent =>
          ent.type === 'project' && ent.value === query.venture
        )
      );
    }

    if (query.project) {
      results = results.filter(e =>
        e.context?.project === query.project ||
        e.content.entities.some(ent =>
          ent.type === 'project' && ent.value === query.project
        )
      );
    }

    // Filter by application
    if (query.applications && query.applications.length > 0) {
      results = results.filter(e =>
        e.application && query.applications!.includes(e.application)
      );
    }

    // Text search (optimized)
    if (query.search_text) {
      const searchLower = query.search_text.toLowerCase();
      results = results.filter(e => {
        return (
          e.content.cleaned_text.toLowerCase().includes(searchLower) ||
          e.window_title?.toLowerCase().includes(searchLower) ||
          e.content.keywords.some(k => k.includes(searchLower))
        );
      });
    }

    // Filter by entity types
    if (query.entity_types && query.entity_types.length > 0) {
      results = results.filter(e =>
        e.content.entities.some(ent =>
          query.entity_types!.includes(ent.type)
        )
      );
    }

    // Sort by timestamp (descending)
    results.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    // Apply limit
    if (query.limit) {
      results = results.slice(0, query.limit);
    }

    const queryTime = Date.now() - startTime;
    if (queryTime > 1000) {
      console.warn(`[TimelineBuilder] Slow query: ${queryTime}ms`);
    }

    return results;
  }

  /**
   * Find when specific content appeared
   */
  async findContentAppearance(searchText: string, options?: {
    first?: boolean;
    last?: boolean;
    all?: boolean;
  }): Promise<TimelineEvent[]> {
    const query: TimelineQuery = {
      search_text: searchText
    };

    const results = await this.query(query);

    if (options?.first) {
      return results.slice(-1);  // Oldest (first appearance)
    } else if (options?.last) {
      return results.slice(0, 1);  // Newest (last appearance)
    }

    return results;
  }

  /**
   * Get timeline for current context
   */
  async getContextTimeline(context: ContextScope, hours = 24): Promise<TimelineEvent[]> {
    const endTime = new Date();
    const startTime = new Date(endTime.getTime() - hours * 60 * 60 * 1000);

    const query: TimelineQuery = {
      start_time: startTime,
      end_time: endTime,
      venture: context.venture,
      project: context.project
    };

    return this.query(query);
  }

  /**
   * Get statistics for timeline
   */
  async getStats(startTime?: Date, endTime?: Date): Promise<TimelineStats> {
    const events = await this.query({ start_time: startTime, end_time: endTime });

    if (events.length === 0) {
      return {
        total_events: 0,
        time_range: {
          start: startTime || new Date(),
          end: endTime || new Date()
        },
        top_applications: [],
        top_projects: [],
        context_switches: 0,
        active_hours: 0
      };
    }

    // Calculate statistics
    const appCounts = new Map<string, number>();
    const projectCounts = new Map<string, number>();
    let contextSwitches = 0;

    events.forEach(event => {
      // Count applications
      if (event.application) {
        appCounts.set(event.application, (appCounts.get(event.application) || 0) + 1);
      }

      // Count projects
      event.content.entities
        .filter(e => e.type === 'project')
        .forEach(e => {
          projectCounts.set(e.value, (projectCounts.get(e.value) || 0) + 1);
        });

      // Count context switches
      if (event.type === 'context_switch') {
        contextSwitches++;
      }
    });

    // Sort and get top items
    const top_applications = Array.from(appCounts.entries())
      .map(([app, count]) => ({ app, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    const top_projects = Array.from(projectCounts.entries())
      .map(([project, count]) => ({ project, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    // Calculate active hours
    const timestamps = events.map(e => e.timestamp.getTime());
    const minTime = Math.min(...timestamps);
    const maxTime = Math.max(...timestamps);
    const active_hours = (maxTime - minTime) / (1000 * 60 * 60);

    return {
      total_events: events.length,
      time_range: {
        start: new Date(minTime),
        end: new Date(maxTime)
      },
      top_applications,
      top_projects,
      context_switches,
      active_hours
    };
  }

  /**
   * Get all events (for persistence/export)
   */
  getAllEvents(): TimelineEvent[] {
    return this.eventsByTime;
  }

  /**
   * Clear events older than specified days
   */
  async pruneOldEvents(days = 30): Promise<number> {
    const cutoffTime = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    let removedCount = 0;

    for (const [id, event] of this.events.entries()) {
      if (event.timestamp < cutoffTime) {
        this.events.delete(id);
        removedCount++;
      }
    }

    // Rebuild sorted array
    this.eventsByTime = Array.from(this.events.values())
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

    return removedCount;
  }

  /**
   * Load events (for restoration from disk)
   */
  async loadEvents(events: TimelineEvent[]): Promise<void> {
    events.forEach(event => {
      this.events.set(event.id, event);
    });

    this.eventsByTime = Array.from(this.events.values())
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

    if (this.eventsByTime.length > 0) {
      this.lastEvent = this.eventsByTime[this.eventsByTime.length - 1];
    }
  }

  // === Private Helper Methods ===

  /**
   * Determine event type from frame and content
   */
  private determineEventType(frame: OCRFrame, content: ParsedOCRContent): TimelineEventType {
    // Code editing
    if (content.metadata.contains_code) {
      return 'code_edit';
    }

    // Browser navigation
    if (frame.application?.toLowerCase().includes('chrome') ||
        frame.application?.toLowerCase().includes('safari') ||
        frame.application?.toLowerCase().includes('firefox')) {
      if (content.metadata.contains_urls) {
        return 'browser_navigation';
      }
    }

    // Meeting view (Zoom, Teams, etc.)
    if (frame.application?.toLowerCase().includes('zoom') ||
        frame.application?.toLowerCase().includes('teams') ||
        frame.application?.toLowerCase().includes('meet')) {
      return 'meeting_view';
    }

    // Document view
    if (frame.application?.toLowerCase().includes('word') ||
        frame.application?.toLowerCase().includes('docs') ||
        frame.application?.toLowerCase().includes('preview')) {
      return 'document_view';
    }

    // Default to text change
    return 'text_change';
  }

  /**
   * Check if this is a context switch
   */
  private isContextSwitch(current: TimelineEvent, previous?: TimelineEvent): boolean {
    if (!previous) return false;

    // Different application
    if (current.application !== previous.application) {
      return true;
    }

    // Different project detected
    const currentProjects = current.content.entities
      .filter(e => e.type === 'project')
      .map(e => e.value);
    const previousProjects = previous.content.entities
      .filter(e => e.type === 'project')
      .map(e => e.value);

    if (currentProjects.length > 0 && previousProjects.length > 0) {
      const hasCommon = currentProjects.some(p => previousProjects.includes(p));
      if (!hasCommon) {
        return true;
      }
    }

    return false;
  }

  /**
   * Detect context from parsed content
   */
  private detectContext(content: ParsedOCRContent): ContextScope | undefined {
    // Find project entities
    const projects = content.entities.filter(e => e.type === 'project');

    if (projects.length === 0) {
      return undefined;
    }

    // Use the highest confidence project
    projects.sort((a, b) => b.confidence - a.confidence);
    const mainProject = projects[0];

    // Check if it's a venture
    const ventures = ['sunlink', 'voicelens', 'eesystem', 'forge', 'ubiquity', 'integraite', 'prompted'];
    const isVenture = ventures.includes(mainProject.value);

    if (isVenture) {
      return {
        venture: mainProject.value as any
      };
    }

    return {
      project: mainProject.value
    };
  }

  /**
   * Find correlations with recent events
   */
  private findCorrelations(event: TimelineEvent): string[] {
    const correlations: string[] = [];
    const lookbackMinutes = 15;
    const lookbackTime = new Date(event.timestamp.getTime() - lookbackMinutes * 60 * 1000);

    // Get recent events
    const recentEvents = this.eventsByTime.filter(e =>
      e.timestamp >= lookbackTime && e.timestamp < event.timestamp
    );

    for (const recent of recentEvents) {
      // Same application
      if (recent.application === event.application) {
        correlations.push(recent.id);
        continue;
      }

      // Shared entities
      const sharedEntities = event.content.entities.filter(e1 =>
        recent.content.entities.some(e2 =>
          e1.type === e2.type && e1.value === e2.value
        )
      );

      if (sharedEntities.length > 0) {
        correlations.push(recent.id);
      }
    }

    return correlations.slice(0, 5);  // Limit correlations
  }

  /**
   * Generate unique event ID
   */
  private generateEventId(timestamp: Date): string {
    return `scr_${timestamp.getTime()}_${this.eventIdCounter++}`;
  }

  /**
   * Maintain sorted order of events (optimized)
   */
  private maintainSortedOrder(): void {
    // Only re-sort if needed (events should mostly arrive in order)
    if (this.eventsByTime.length > 1) {
      const lastTwo = this.eventsByTime.slice(-2);
      if (lastTwo[0].timestamp.getTime() > lastTwo[1].timestamp.getTime()) {
        // Full sort needed
        this.eventsByTime.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
      }
    }
  }
}
