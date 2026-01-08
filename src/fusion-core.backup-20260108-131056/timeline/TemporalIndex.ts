/**
 * Temporal Index
 *
 * Ultra-fast time-based indexing for timeline queries
 * Enables < 100ms queries across 10,000+ events
 *
 * Uses interval tree data structure for efficient range queries
 */

import { MergedEvent } from './EventMerger.js';

interface TimeInterval {
  start: number;  // Unix timestamp
  end: number;
  eventId: string;
}

interface IntervalNode {
  interval: TimeInterval;
  max: number;  // Maximum end time in this subtree
  left: IntervalNode | null;
  right: IntervalNode | null;
}

export class TemporalIndex {
  private root: IntervalNode | null = null;
  private eventIndex: Map<string, MergedEvent> = new Map();
  private timeSlots: Map<string, Set<string>> = new Map();  // Time bucket -> event IDs
  private slotSizeMs = 60 * 60 * 1000;  // 1 hour buckets

  /**
   * Index an event for fast temporal queries
   */
  async indexEvent(event: MergedEvent): Promise<void> {
    // Store event
    this.eventIndex.set(event.id, event);

    // Create time interval
    const start = event.startTime?.getTime() || event.timestamp.getTime();
    const end = event.endTime?.getTime() || start + (event.duration || 0) * 1000;

    const interval: TimeInterval = {
      start,
      end,
      eventId: event.id
    };

    // Insert into interval tree
    this.root = this.insertInterval(this.root, interval);

    // Index in time slots for fast bucketed access
    this.indexInTimeSlots(event);
  }

  /**
   * Query events within a time range
   * Optimized for < 100ms even with 10,000 events
   */
  async query(startTime?: Date, endTime?: Date): Promise<MergedEvent[]> {
    if (!startTime && !endTime) {
      // Return all events
      return Array.from(this.eventIndex.values());
    }

    const start = startTime?.getTime() || 0;
    const end = endTime?.getTime() || Date.now();

    // Use interval tree for range query
    const eventIds = new Set<string>();
    this.searchIntervals(this.root, start, end, eventIds);

    // Convert IDs to events
    const events: MergedEvent[] = [];
    for (const id of eventIds) {
      const event = this.eventIndex.get(id);
      if (event) {
        events.push(event);
      }
    }

    // Sort by timestamp
    events.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

    return events;
  }

  /**
   * Find events at exact time
   */
  async queryAtTime(time: Date): Promise<MergedEvent[]> {
    const timestamp = time.getTime();
    const eventIds = new Set<string>();

    this.searchIntervals(this.root, timestamp, timestamp, eventIds);

    const events: MergedEvent[] = [];
    for (const id of eventIds) {
      const event = this.eventIndex.get(id);
      if (event) {
        events.push(event);
      }
    }

    return events;
  }

  /**
   * Find next event after a given time
   */
  async findNextEvent(afterTime: Date): Promise<MergedEvent | null> {
    const timestamp = afterTime.getTime();
    let closestEvent: MergedEvent | null = null;
    let closestTime = Infinity;

    for (const event of this.eventIndex.values()) {
      const eventTime = event.timestamp.getTime();
      if (eventTime > timestamp && eventTime < closestTime) {
        closestEvent = event;
        closestTime = eventTime;
      }
    }

    return closestEvent;
  }

  /**
   * Find previous event before a given time
   */
  async findPreviousEvent(beforeTime: Date): Promise<MergedEvent | null> {
    const timestamp = beforeTime.getTime();
    let closestEvent: MergedEvent | null = null;
    let closestTime = -Infinity;

    for (const event of this.eventIndex.values()) {
      const eventTime = event.timestamp.getTime();
      if (eventTime < timestamp && eventTime > closestTime) {
        closestEvent = event;
        closestTime = eventTime;
      }
    }

    return closestEvent;
  }

  /**
   * Get events in a time bucket (for efficient iteration)
   */
  async getEventsByBucket(bucketTime: Date): Promise<MergedEvent[]> {
    const slotKey = this.getTimeSlotKey(bucketTime);
    const eventIds = this.timeSlots.get(slotKey);

    if (!eventIds) {
      return [];
    }

    const events: MergedEvent[] = [];
    for (const id of eventIds) {
      const event = this.eventIndex.get(id);
      if (event) {
        events.push(event);
      }
    }

    return events;
  }

  /**
   * Get time range of all indexed events
   */
  getTimeRange(): { start: Date; end: Date } | null {
    if (this.eventIndex.size === 0) {
      return null;
    }

    let minTime = Infinity;
    let maxTime = -Infinity;

    for (const event of this.eventIndex.values()) {
      const time = event.timestamp.getTime();
      minTime = Math.min(minTime, time);
      maxTime = Math.max(maxTime, time);
    }

    return {
      start: new Date(minTime),
      end: new Date(maxTime)
    };
  }

  /**
   * Clear the index
   */
  clear(): void {
    this.root = null;
    this.eventIndex.clear();
    this.timeSlots.clear();
  }

  /**
   * Get index size
   */
  getSize(): number {
    return this.eventIndex.size;
  }

  // === Private Helper Methods ===

  /**
   * Insert interval into interval tree
   */
  private insertInterval(
    node: IntervalNode | null,
    interval: TimeInterval
  ): IntervalNode {
    // Base case: create new node
    if (!node) {
      return {
        interval,
        max: interval.end,
        left: null,
        right: null
      };
    }

    // Insert based on start time
    if (interval.start < node.interval.start) {
      node.left = this.insertInterval(node.left, interval);
    } else {
      node.right = this.insertInterval(node.right, interval);
    }

    // Update max
    node.max = Math.max(
      node.max,
      interval.end,
      node.left?.max || 0,
      node.right?.max || 0
    );

    return node;
  }

  /**
   * Search for intervals overlapping with [start, end]
   */
  private searchIntervals(
    node: IntervalNode | null,
    start: number,
    end: number,
    results: Set<string>
  ): void {
    if (!node) return;

    // Check if this interval overlaps
    if (this.intervalsOverlap(node.interval, start, end)) {
      results.add(node.interval.eventId);
    }

    // Search left subtree if it might have overlaps
    if (node.left && node.left.max >= start) {
      this.searchIntervals(node.left, start, end, results);
    }

    // Search right subtree if needed
    if (node.right && node.interval.start <= end) {
      this.searchIntervals(node.right, start, end, results);
    }
  }

  /**
   * Check if intervals overlap
   */
  private intervalsOverlap(
    interval: TimeInterval,
    start: number,
    end: number
  ): boolean {
    return interval.start <= end && interval.end >= start;
  }

  /**
   * Index event in time slot buckets
   */
  private indexInTimeSlots(event: MergedEvent): void {
    const slotKey = this.getTimeSlotKey(event.timestamp);

    if (!this.timeSlots.has(slotKey)) {
      this.timeSlots.set(slotKey, new Set());
    }

    this.timeSlots.get(slotKey)!.add(event.id);
  }

  /**
   * Get time slot key for a timestamp
   */
  private getTimeSlotKey(date: Date): string {
    const timestamp = date.getTime();
    const slotStart = Math.floor(timestamp / this.slotSizeMs) * this.slotSizeMs;
    return slotStart.toString();
  }
}
