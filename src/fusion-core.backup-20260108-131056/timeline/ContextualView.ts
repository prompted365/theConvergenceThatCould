/**
 * Contextual View
 *
 * Filters and organizes timeline events by context (venture/project)
 * Provides fast context-aware queries and context switch detection
 */

import { MergedEvent } from './EventMerger.js';
import { ContextScope, Venture } from '../context/ContextPersistence.js';

interface ContextIndex {
  venture?: Map<Venture, Set<string>>;  // venture -> event IDs
  project?: Map<string, Set<string>>;   // project -> event IDs
  stakeholder?: Map<string, Set<string>>;  // person -> event IDs
}

export interface ContextSwitch {
  timestamp: Date;
  fromContext?: ContextScope;
  toContext?: ContextScope;
  eventId: string;
  reason: string;
}

export class ContextualView {
  private index: ContextIndex = {
    venture: new Map(),
    project: new Map(),
    stakeholder: new Map()
  };

  private eventContexts: Map<string, ContextScope | undefined> = new Map();
  private contextSwitches: ContextSwitch[] = [];
  private lastContext?: ContextScope;

  /**
   * Index an event by its context
   */
  async indexEvent(event: MergedEvent): Promise<void> {
    const context = event.context;
    this.eventContexts.set(event.id, context);

    // Index by venture
    if (context?.venture) {
      if (!this.index.venture!.has(context.venture)) {
        this.index.venture!.set(context.venture, new Set());
      }
      this.index.venture!.get(context.venture)!.add(event.id);
    }

    // Index by project
    if (context?.project) {
      if (!this.index.project!.has(context.project)) {
        this.index.project!.set(context.project, new Set());
      }
      this.index.project!.get(context.project)!.add(event.id);
    }

    // Index by stakeholders (participants)
    event.participants.forEach(person => {
      if (!this.index.stakeholder!.has(person)) {
        this.index.stakeholder!.set(person, new Set());
      }
      this.index.stakeholder!.get(person)!.add(event.id);
    });

    // Detect context switch
    if (this.isContextSwitch(context, this.lastContext)) {
      this.contextSwitches.push({
        timestamp: event.timestamp,
        fromContext: this.lastContext,
        toContext: context,
        eventId: event.id,
        reason: this.getContextSwitchReason(context, this.lastContext)
      });
    }

    this.lastContext = context;
  }

  /**
   * Filter events by context
   */
  async filterByContext(
    events: MergedEvent[],
    scope: Partial<ContextScope>
  ): Promise<MergedEvent[]> {
    // Fast path: if no filters, return all
    if (!scope.venture && !scope.project && !scope.stakeholder) {
      return events;
    }

    return events.filter(event => {
      const context = event.context;

      // Check venture
      if (scope.venture && context?.venture !== scope.venture) {
        return false;
      }

      // Check project
      if (scope.project && context?.project !== scope.project) {
        return false;
      }

      // Check stakeholder (participant)
      if (scope.stakeholder) {
        if (!event.participants.includes(scope.stakeholder)) {
          return false;
        }
      }

      return true;
    });
  }

  /**
   * Get all events for a venture
   */
  async getVentureEvents(venture: Venture): Promise<string[]> {
    const eventIds = this.index.venture?.get(venture);
    return eventIds ? Array.from(eventIds) : [];
  }

  /**
   * Get all events for a project
   */
  async getProjectEvents(project: string): Promise<string[]> {
    const eventIds = this.index.project?.get(project);
    return eventIds ? Array.from(eventIds) : [];
  }

  /**
   * Get all events involving a stakeholder
   */
  async getStakeholderEvents(person: string): Promise<string[]> {
    const eventIds = this.index.stakeholder?.get(person);
    return eventIds ? Array.from(eventIds) : [];
  }

  /**
   * Get all ventures in timeline
   */
  getVentures(): Venture[] {
    return Array.from(this.index.venture?.keys() || []);
  }

  /**
   * Get all projects in timeline
   */
  getProjects(): string[] {
    return Array.from(this.index.project?.keys() || []);
  }

  /**
   * Get all stakeholders in timeline
   */
  getStakeholders(): string[] {
    return Array.from(this.index.stakeholder?.keys() || []);
  }

  /**
   * Get all context switches
   */
  getContextSwitches(
    startTime?: Date,
    endTime?: Date
  ): ContextSwitch[] {
    let switches = this.contextSwitches;

    if (startTime) {
      switches = switches.filter(s => s.timestamp >= startTime);
    }

    if (endTime) {
      switches = switches.filter(s => s.timestamp <= endTime);
    }

    return switches;
  }

  /**
   * Get context switch count
   */
  getContextSwitchCount(
    startTime?: Date,
    endTime?: Date
  ): number {
    return this.getContextSwitches(startTime, endTime).length;
  }

  /**
   * Get most active venture
   */
  getMostActiveVenture(): { venture: Venture; count: number } | null {
    if (!this.index.venture || this.index.venture.size === 0) {
      return null;
    }

    let maxVenture: Venture | null = null;
    let maxCount = 0;

    for (const [venture, events] of this.index.venture) {
      if (events.size > maxCount) {
        maxVenture = venture;
        maxCount = events.size;
      }
    }

    return maxVenture ? { venture: maxVenture, count: maxCount } : null;
  }

  /**
   * Get most active stakeholder
   */
  getMostActiveStakeholder(): { person: string; count: number } | null {
    if (!this.index.stakeholder || this.index.stakeholder.size === 0) {
      return null;
    }

    let maxPerson: string | null = null;
    let maxCount = 0;

    for (const [person, events] of this.index.stakeholder) {
      if (events.size > maxCount) {
        maxPerson = person;
        maxCount = events.size;
      }
    }

    return maxPerson ? { person: maxPerson, count: maxCount } : null;
  }

  /**
   * Get venture activity distribution
   */
  getVentureDistribution(): Map<Venture, number> {
    const distribution = new Map<Venture, number>();

    if (this.index.venture) {
      for (const [venture, events] of this.index.venture) {
        distribution.set(venture, events.size);
      }
    }

    return distribution;
  }

  /**
   * Get context timeline (events grouped by context)
   */
  async getContextTimeline(
    events: MergedEvent[]
  ): Promise<Map<string, MergedEvent[]>> {
    const timeline = new Map<string, MergedEvent[]>();

    events.forEach(event => {
      const contextKey = this.getContextKey(event.context);

      if (!timeline.has(contextKey)) {
        timeline.set(contextKey, []);
      }

      timeline.get(contextKey)!.push(event);
    });

    return timeline;
  }

  /**
   * Clear the index
   */
  clear(): void {
    this.index = {
      venture: new Map(),
      project: new Map(),
      stakeholder: new Map()
    };
    this.eventContexts.clear();
    this.contextSwitches = [];
    this.lastContext = undefined;
  }

  // === Private Helper Methods ===

  /**
   * Check if this represents a context switch
   */
  private isContextSwitch(
    current?: ContextScope,
    previous?: ContextScope
  ): boolean {
    if (!previous) return false;
    if (!current) return true;

    // Venture change
    if (current.venture !== previous.venture) {
      return true;
    }

    // Project change within same venture
    if (current.project !== previous.project) {
      return true;
    }

    return false;
  }

  /**
   * Get reason for context switch
   */
  private getContextSwitchReason(
    current?: ContextScope,
    previous?: ContextScope
  ): string {
    if (!previous) {
      return 'initial context';
    }

    if (!current) {
      return 'context cleared';
    }

    if (current.venture !== previous.venture) {
      return `venture change: ${previous.venture} -> ${current.venture}`;
    }

    if (current.project !== previous.project) {
      return `project change: ${previous.project || 'none'} -> ${current.project || 'none'}`;
    }

    return 'context switch';
  }

  /**
   * Get context key for grouping
   */
  private getContextKey(context?: ContextScope): string {
    if (!context) {
      return 'no-context';
    }

    const parts: string[] = [];

    if (context.venture) {
      parts.push(`v:${context.venture}`);
    }

    if (context.project) {
      parts.push(`p:${context.project}`);
    }

    if (context.stakeholder) {
      parts.push(`s:${context.stakeholder}`);
    }

    return parts.length > 0 ? parts.join('|') : 'no-context';
  }
}
