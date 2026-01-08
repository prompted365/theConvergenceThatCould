/**
 * Timeline Visualization
 *
 * Text-based timeline visualization (NO DASHBOARDS)
 * ASCII timeline, hierarchical text view, and indented event trees
 */

import { MergedEvent } from './EventMerger.js';
import { CorrelationGroup } from './EventCorrelator.js';
import { ContextSwitch } from './ContextualView.js';
import { TimelineStats } from './UnifiedTimeline.js';

export interface VisualizationOptions {
  format: 'ascii' | 'hierarchical' | 'flat' | 'clustered';
  width?: number;
  showSources?: boolean;
  showCorrelations?: boolean;
  showImportance?: boolean;
  highlightDecisions?: boolean;
  highlightBlockers?: boolean;
  timeFormat?: 'relative' | 'absolute';
  groupBy?: 'hour' | 'day' | 'context';
}

export class TimelineVisualization {
  /**
   * Render timeline as ASCII art
   */
  static renderAsciiTimeline(
    events: MergedEvent[],
    options: VisualizationOptions = { format: 'ascii' }
  ): string {
    if (events.length === 0) {
      return 'No events in timeline';
    }

    const width = options.width || 80;
    const lines: string[] = [];

    // Header
    lines.push('='.repeat(width));
    lines.push('TIMELINE'.padStart(width / 2 + 4));
    lines.push('='.repeat(width));
    lines.push('');

    // Group by time
    const grouped = this.groupEventsByTime(events, options.groupBy || 'hour');

    for (const [timeKey, groupEvents] of grouped.entries()) {
      // Time marker
      lines.push(`\n${'▼'.repeat(3)} ${timeKey} ${'▼'.repeat(3)}`);
      lines.push('');

      for (const event of groupEvents) {
        lines.push(this.renderEventAscii(event, options));
      }
    }

    lines.push('');
    lines.push('='.repeat(width));

    return lines.join('\n');
  }

  /**
   * Render timeline as hierarchical text
   */
  static renderHierarchical(
    events: MergedEvent[],
    correlations: CorrelationGroup[],
    options: VisualizationOptions = { format: 'hierarchical' }
  ): string {
    const lines: string[] = [];

    lines.push('HIERARCHICAL TIMELINE VIEW');
    lines.push('=' .repeat(60));
    lines.push('');

    // Build correlation map
    const eventToCorrelation = new Map<string, CorrelationGroup>();
    correlations.forEach(group => {
      group.events.forEach(event => {
        eventToCorrelation.set(event.id, group);
      });
    });

    const processed = new Set<string>();

    for (const event of events) {
      if (processed.has(event.id)) continue;

      const correlation = eventToCorrelation.get(event.id);

      if (correlation && options.showCorrelations) {
        // Render correlation group
        lines.push(this.renderCorrelationGroup(correlation, options));
        correlation.events.forEach(e => processed.add(e.id));
      } else {
        // Render standalone event
        lines.push(this.renderEventHierarchical(event, 0, options));
        processed.add(event.id);
      }

      lines.push('');
    }

    return lines.join('\n');
  }

  /**
   * Render timeline as flat list
   */
  static renderFlat(
    events: MergedEvent[],
    options: VisualizationOptions = { format: 'flat' }
  ): string {
    const lines: string[] = [];

    lines.push('TIMELINE EVENTS');
    lines.push('-'.repeat(80));
    lines.push('');

    for (const event of events) {
      lines.push(this.renderEventFlat(event, options));
    }

    return lines.join('\n');
  }

  /**
   * Render timeline clustered by context
   */
  static renderClustered(
    events: MergedEvent[],
    options: VisualizationOptions = { format: 'clustered' }
  ): string {
    const lines: string[] = [];

    lines.push('TIMELINE BY CONTEXT');
    lines.push('='.repeat(80));
    lines.push('');

    // Group by context
    const byContext = new Map<string, MergedEvent[]>();

    events.forEach(event => {
      const key = this.getContextKey(event);
      if (!byContext.has(key)) {
        byContext.set(key, []);
      }
      byContext.get(key)!.push(event);
    });

    // Render each context group
    for (const [contextKey, contextEvents] of byContext.entries()) {
      lines.push(`\n### ${contextKey} ###`);
      lines.push(`${contextEvents.length} events`);
      lines.push('');

      for (const event of contextEvents) {
        lines.push(this.renderEventFlat(event, options));
      }
    }

    return lines.join('\n');
  }

  /**
   * Render stats summary
   */
  static renderStats(stats: TimelineStats): string {
    const lines: string[] = [];

    lines.push('TIMELINE STATISTICS');
    lines.push('='.repeat(60));
    lines.push('');

    lines.push(`Total Events: ${stats.totalEvents}`);
    lines.push('');

    lines.push('Events by Source:');
    stats.eventsBySource.forEach((count, source) => {
      const bar = '█'.repeat(Math.floor(count / 10));
      lines.push(`  ${source.padEnd(15)} ${count.toString().padStart(5)} ${bar}`);
    });
    lines.push('');

    lines.push(`Time Range: ${this.formatDate(stats.timeRange.start)} → ${this.formatDate(stats.timeRange.end)}`);
    lines.push('');

    if (stats.topVentures.length > 0) {
      lines.push('Top Ventures:');
      stats.topVentures.forEach(({ venture, count }) => {
        const bar = '▓'.repeat(Math.floor(count / 10));
        lines.push(`  ${venture.padEnd(15)} ${count.toString().padStart(5)} ${bar}`);
      });
      lines.push('');
    }

    lines.push(`Context Switches: ${stats.contextSwitches}`);
    lines.push(`Decisions Made: ${stats.decisions}`);
    lines.push(`Blockers Identified: ${stats.blockers}`);
    lines.push(`Correlation Groups: ${stats.correlationGroups}`);

    return lines.join('\n');
  }

  /**
   * Render context switches
   */
  static renderContextSwitches(switches: ContextSwitch[]): string {
    const lines: string[] = [];

    lines.push('CONTEXT SWITCHES');
    lines.push('='.repeat(60));
    lines.push('');

    for (const sw of switches) {
      const time = this.formatTime(sw.timestamp);
      const from = sw.fromContext?.venture || sw.fromContext?.project || 'none';
      const to = sw.toContext?.venture || sw.toContext?.project || 'none';

      lines.push(`${time}  ${from} → ${to}`);
      lines.push(`  Reason: ${sw.reason}`);
      lines.push('');
    }

    return lines.join('\n');
  }

  // === Private Rendering Methods ===

  private static renderEventAscii(
    event: MergedEvent,
    options: VisualizationOptions
  ): string {
    const parts: string[] = [];

    // Time
    const time = options.timeFormat === 'relative'
      ? this.formatRelativeTime(event.timestamp)
      : this.formatTime(event.timestamp);

    parts.push(`  ${time}`);

    // Importance indicator
    if (options.showImportance) {
      const indicator = this.getImportanceIndicator(event);
      parts.push(` ${indicator}`);
    }

    // Description
    parts.push(` ${event.description}`);

    // Sources
    if (options.showSources) {
      const sources = event.sources.join(',');
      parts.push(` [${sources}]`);
    }

    let line = parts.join('');

    // Highlight special events
    if (options.highlightDecisions && event.importance.isDecision) {
      line = `>>> ${line}`;
    } else if (options.highlightBlockers && event.importance.isBlocker) {
      line = `!!! ${line}`;
    } else {
      line = `    ${line}`;
    }

    return line;
  }

  private static renderEventFlat(
    event: MergedEvent,
    options: VisualizationOptions
  ): string {
    const parts: string[] = [];

    const time = this.formatTime(event.timestamp);
    const importance = this.getImportanceIndicator(event);
    const sources = event.sources.join(',');

    parts.push(`[${time}] ${importance} ${event.description}`);

    if (options.showSources) {
      parts.push(`  Sources: ${sources}`);
    }

    if (event.participants.length > 0) {
      parts.push(`  People: ${event.participants.slice(0, 3).join(', ')}`);
    }

    if (event.context) {
      const ctx = event.context.venture || event.context.project || '';
      if (ctx) {
        parts.push(`  Context: ${ctx}`);
      }
    }

    return parts.join('\n');
  }

  private static renderEventHierarchical(
    event: MergedEvent,
    indent: number,
    options: VisualizationOptions
  ): string {
    const prefix = '  '.repeat(indent);
    const lines: string[] = [];

    const time = this.formatTime(event.timestamp);
    const importance = this.getImportanceIndicator(event);

    lines.push(`${prefix}${importance} ${event.description}`);
    lines.push(`${prefix}   Time: ${time}`);

    if (options.showSources) {
      lines.push(`${prefix}   Sources: ${event.sources.join(', ')}`);
    }

    if (event.participants.length > 0) {
      lines.push(`${prefix}   People: ${event.participants.slice(0, 3).join(', ')}`);
    }

    if (event.importance.isDecision) {
      lines.push(`${prefix}   ⚠ DECISION`);
    }

    if (event.importance.isBlocker) {
      lines.push(`${prefix}   🛑 BLOCKER`);
    }

    return lines.join('\n');
  }

  private static renderCorrelationGroup(
    group: CorrelationGroup,
    options: VisualizationOptions
  ): string {
    const lines: string[] = [];

    lines.push(`┌─ ${group.correlationType.toUpperCase()} CORRELATION ─┐`);
    lines.push(`│  ${group.summary}`);
    lines.push(`│  Confidence: ${(group.confidence * 100).toFixed(0)}%`);
    lines.push(`│  Duration: ${group.timeSpan.durationMinutes.toFixed(1)} minutes`);
    lines.push('│');

    for (const event of group.events) {
      const eventLines = this.renderEventHierarchical(event, 1, options).split('\n');
      eventLines.forEach(line => {
        lines.push(`│ ${line}`);
      });
    }

    lines.push('└' + '─'.repeat(60));

    return lines.join('\n');
  }

  // === Helper Methods ===

  private static getImportanceIndicator(event: MergedEvent): string {
    if (event.importance.isDecision) return '→';
    if (event.importance.isBlocker) return '✖';
    if (event.importance.isCommitment) return '✓';
    if (event.importance.isMilestone) return '★';

    const score = event.importance.score;
    if (score >= 80) return '●';
    if (score >= 60) return '◐';
    if (score >= 40) return '○';
    return '·';
  }

  private static formatTime(date: Date): string {
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
  }

  private static formatDate(date: Date): string {
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }

  private static formatRelativeTime(date: Date): string {
    const now = Date.now();
    const diff = now - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  }

  private static groupEventsByTime(
    events: MergedEvent[],
    granularity: 'hour' | 'day' | 'context'
  ): Map<string, MergedEvent[]> {
    const groups = new Map<string, MergedEvent[]>();

    events.forEach(event => {
      let key: string;

      if (granularity === 'hour') {
        const date = event.timestamp;
        key = `${date.toLocaleDateString()} ${date.getHours()}:00`;
      } else if (granularity === 'day') {
        key = event.timestamp.toLocaleDateString();
      } else {
        key = this.getContextKey(event);
      }

      if (!groups.has(key)) {
        groups.set(key, []);
      }

      groups.get(key)!.push(event);
    });

    return groups;
  }

  private static getContextKey(event: MergedEvent): string {
    if (event.context?.venture) {
      return event.context.venture;
    }
    if (event.context?.project) {
      return event.context.project;
    }
    return 'no-context';
  }
}
