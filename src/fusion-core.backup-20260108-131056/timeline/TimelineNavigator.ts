/**
 * Timeline Navigator
 *
 * Provides instant navigation commands for timeline:
 * - Jump to specific date/time
 * - Find next/previous decision, blocker, or context switch
 * - Navigate to correlated events
 * - Time-based search and filtering
 */

import { UnifiedTimeline } from './UnifiedTimeline.js';
import { MergedEvent } from './EventMerger.js';
import { ContextScope } from '../context/ContextPersistence.js';

export interface NavigationResult {
  event: MergedEvent | null;
  context: NavigationContext;
  nearbyEvents: MergedEvent[];  // Events within 5 minutes
  suggestions: NavigationSuggestion[];
}

export interface NavigationContext {
  currentTime: Date;
  timelinePosition: number;  // 0-1, position in timeline
  contextScope?: ContextScope;
  previousEvent?: MergedEvent;
  nextEvent?: MergedEvent;
}

export interface NavigationSuggestion {
  label: string;
  description: string;
  action: () => Promise<NavigationResult>;
}

export class TimelineNavigator {
  private timeline: UnifiedTimeline;
  private navigationHistory: NavigationResult[] = [];
  private currentPosition = 0;

  constructor(timeline: UnifiedTimeline) {
    this.timeline = timeline;
  }

  /**
   * Navigate to specific time
   * Returns event at that time or nearest event
   */
  async navigateToTime(targetTime: Date): Promise<NavigationResult> {
    const events = await this.timeline.query({
      startTime: new Date(targetTime.getTime() - 5 * 60 * 1000),  // 5 min before
      endTime: new Date(targetTime.getTime() + 5 * 60 * 1000)     // 5 min after
    });

    // Find closest event
    let closestEvent: MergedEvent | null = null;
    let minDiff = Infinity;

    for (const event of events) {
      const diff = Math.abs(event.timestamp.getTime() - targetTime.getTime());
      if (diff < minDiff) {
        minDiff = diff;
        closestEvent = event;
      }
    }

    const result = await this.buildNavigationResult(closestEvent, targetTime);
    this.addToHistory(result);

    return result;
  }

  /**
   * Navigate to next event of specific type
   */
  async navigateToNextEvent(
    eventType: 'decision' | 'blocker' | 'commitment' | 'context_switch',
    from?: Date
  ): Promise<NavigationResult> {
    const startTime = from || new Date();

    // Get all events after the start time
    const events = await this.timeline.query({
      startTime,
      limit: 1000  // Reasonable limit
    });

    // Filter by event type
    let targetEvent: MergedEvent | null = null;

    for (const event of events) {
      if (event.timestamp <= startTime) continue;

      switch (eventType) {
        case 'decision':
          if (event.importance.isDecision || event.eventType === 'decision_made') {
            targetEvent = event;
          }
          break;
        case 'blocker':
          if (event.importance.isBlocker || event.eventType === 'blocker_identified') {
            targetEvent = event;
          }
          break;
        case 'commitment':
          if (event.importance.isCommitment || event.eventType === 'commitment_made') {
            targetEvent = event;
          }
          break;
        case 'context_switch':
          if (event.eventType === 'context_switch') {
            targetEvent = event;
          }
          break;
      }

      if (targetEvent) break;
    }

    const result = await this.buildNavigationResult(
      targetEvent,
      targetEvent?.timestamp || startTime
    );
    this.addToHistory(result);

    return result;
  }

  /**
   * Navigate to previous event of specific type
   */
  async navigateToPreviousEvent(
    eventType: 'decision' | 'blocker' | 'commitment' | 'context_switch',
    from?: Date
  ): Promise<NavigationResult> {
    const endTime = from || new Date();

    // Get all events before the end time
    const events = await this.timeline.query({
      endTime,
      limit: 1000
    });

    // Filter by event type (search backwards)
    let targetEvent: MergedEvent | null = null;

    for (let i = events.length - 1; i >= 0; i--) {
      const event = events[i];
      if (event.timestamp >= endTime) continue;

      switch (eventType) {
        case 'decision':
          if (event.importance.isDecision || event.eventType === 'decision_made') {
            targetEvent = event;
          }
          break;
        case 'blocker':
          if (event.importance.isBlocker || event.eventType === 'blocker_identified') {
            targetEvent = event;
          }
          break;
        case 'commitment':
          if (event.importance.isCommitment || event.eventType === 'commitment_made') {
            targetEvent = event;
          }
          break;
        case 'context_switch':
          if (event.eventType === 'context_switch') {
            targetEvent = event;
          }
          break;
      }

      if (targetEvent) break;
    }

    const result = await this.buildNavigationResult(
      targetEvent,
      targetEvent?.timestamp || endTime
    );
    this.addToHistory(result);

    return result;
  }

  /**
   * Navigate to correlated events
   */
  async navigateToCorrelated(eventId: string): Promise<NavigationResult> {
    const correlationGroup = await this.timeline.findCorrelatedEvents(eventId);

    if (!correlationGroup || correlationGroup.events.length === 0) {
      return this.buildNavigationResult(null, new Date());
    }

    // Use the first event in the correlation group
    const targetEvent = correlationGroup.events[0];

    const result = await this.buildNavigationResult(
      targetEvent,
      targetEvent.timestamp
    );

    // Add all correlated events to nearby events
    result.nearbyEvents = correlationGroup.events;

    this.addToHistory(result);

    return result;
  }

  /**
   * Navigate to next context switch
   */
  async navigateToNextContextSwitch(from?: Date): Promise<NavigationResult> {
    return this.navigateToNextEvent('context_switch', from);
  }

  /**
   * Navigate to previous context switch
   */
  async navigateToPreviousContextSwitch(from?: Date): Promise<NavigationResult> {
    return this.navigateToPreviousEvent('context_switch', from);
  }

  /**
   * Navigate backward in history
   */
  async navigateBack(): Promise<NavigationResult | null> {
    if (this.currentPosition <= 0) {
      return null;
    }

    this.currentPosition--;
    return this.navigationHistory[this.currentPosition];
  }

  /**
   * Navigate forward in history
   */
  async navigateForward(): Promise<NavigationResult | null> {
    if (this.currentPosition >= this.navigationHistory.length - 1) {
      return null;
    }

    this.currentPosition++;
    return this.navigationHistory[this.currentPosition];
  }

  /**
   * Get navigation history
   */
  getHistory(): NavigationResult[] {
    return this.navigationHistory;
  }

  /**
   * Clear navigation history
   */
  clearHistory(): void {
    this.navigationHistory = [];
    this.currentPosition = 0;
  }

  // === Private Helper Methods ===

  /**
   * Build complete navigation result
   */
  private async buildNavigationResult(
    event: MergedEvent | null,
    currentTime: Date
  ): Promise<NavigationResult> {
    // Get nearby events (within 5 minutes)
    const nearbyEvents = event ? await this.getNearbyEvents(event) : [];

    // Get previous and next events
    const previousEvent = await this.timeline['temporalIndex'].findPreviousEvent(currentTime);
    const nextEvent = await this.timeline['temporalIndex'].findNextEvent(currentTime);

    // Calculate timeline position
    const timeRange = this.timeline['temporalIndex'].getTimeRange();
    let timelinePosition = 0.5;

    if (timeRange) {
      const totalDuration = timeRange.end.getTime() - timeRange.start.getTime();
      const currentPosition = currentTime.getTime() - timeRange.start.getTime();
      timelinePosition = totalDuration > 0 ? currentPosition / totalDuration : 0.5;
    }

    // Build suggestions
    const suggestions = await this.buildSuggestions(event, currentTime);

    return {
      event,
      context: {
        currentTime,
        timelinePosition,
        contextScope: event?.context,
        previousEvent: previousEvent || undefined,
        nextEvent: nextEvent || undefined
      },
      nearbyEvents,
      suggestions
    };
  }

  /**
   * Get events near a target event
   */
  private async getNearbyEvents(event: MergedEvent): Promise<MergedEvent[]> {
    const windowMs = 5 * 60 * 1000;  // 5 minutes

    const events = await this.timeline.query({
      startTime: new Date(event.timestamp.getTime() - windowMs),
      endTime: new Date(event.timestamp.getTime() + windowMs)
    });

    // Exclude the target event itself
    return events.filter(e => e.id !== event.id);
  }

  /**
   * Build navigation suggestions
   */
  private async buildSuggestions(
    event: MergedEvent | null,
    currentTime: Date
  ): Promise<NavigationSuggestion[]> {
    const suggestions: NavigationSuggestion[] = [];

    // Suggest next decision
    suggestions.push({
      label: 'Next Decision',
      description: 'Jump to next decision point',
      action: async () => this.navigateToNextEvent('decision', currentTime)
    });

    // Suggest next blocker
    suggestions.push({
      label: 'Next Blocker',
      description: 'Jump to next identified blocker',
      action: async () => this.navigateToNextEvent('blocker', currentTime)
    });

    // Suggest next context switch
    suggestions.push({
      label: 'Next Context Switch',
      description: 'Jump to next venture/project change',
      action: async () => this.navigateToNextContextSwitch(currentTime)
    });

    // If we have an event with correlations, suggest viewing them
    if (event && event.correlations.length > 0) {
      suggestions.push({
        label: 'View Correlated Events',
        description: `View ${event.correlations.length} related events`,
        action: async () => this.navigateToCorrelated(event.id)
      });
    }

    // If we have context, suggest viewing context timeline
    if (event?.context?.venture) {
      suggestions.push({
        label: `View ${event.context.venture} Timeline`,
        description: 'See all events in this venture',
        action: async () => {
          const contextEvents = await this.timeline.getContextTimeline(event.context!);
          return this.buildNavigationResult(
            contextEvents[0] || null,
            currentTime
          );
        }
      });
    }

    return suggestions;
  }

  /**
   * Add result to navigation history
   */
  private addToHistory(result: NavigationResult): void {
    // Truncate history if we're not at the end
    if (this.currentPosition < this.navigationHistory.length - 1) {
      this.navigationHistory = this.navigationHistory.slice(0, this.currentPosition + 1);
    }

    this.navigationHistory.push(result);
    this.currentPosition = this.navigationHistory.length - 1;

    // Limit history size
    const maxHistory = 50;
    if (this.navigationHistory.length > maxHistory) {
      this.navigationHistory = this.navigationHistory.slice(-maxHistory);
      this.currentPosition = this.navigationHistory.length - 1;
    }
  }
}
