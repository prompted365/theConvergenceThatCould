/**
 * Event Correlator
 *
 * Finds relationships and correlations between events across streams
 * Identifies patterns, causal relationships, and grouped activities
 */

import { EventEmitter } from 'events';
import { MergedEvent } from './EventMerger.js';
import { ExtractedEntity } from '../correlate/types.js';

export interface CorrelationGroup {
  id: string;
  events: MergedEvent[];
  correlationType: CorrelationType;
  confidence: number;  // 0-1
  summary: string;
  sharedEntities: ExtractedEntity[];
  sharedParticipants: string[];
  sharedArtifacts: string[];
  timeSpan: {
    start: Date;
    end: Date;
    durationMinutes: number;
  };
}

export type CorrelationType =
  | 'temporal'       // Events happened close in time
  | 'causal'         // One event likely caused another
  | 'contextual'     // Same venture/project/people
  | 'sequential'     // Part of same workflow
  | 'topical';       // About same topic

export interface CorrelationConfig {
  windowMinutes: number;
  minConfidence: number;
  requireSharedEntities: boolean;
}

export class EventCorrelator extends EventEmitter {
  private config: CorrelationConfig;
  private correlationGroups: Map<string, CorrelationGroup> = new Map();
  private eventToGroups: Map<string, Set<string>> = new Map();  // event ID -> group IDs

  constructor(config?: Partial<CorrelationConfig>) {
    super();

    this.config = {
      windowMinutes: config?.windowMinutes || 15,
      minConfidence: config?.minConfidence || 0.5,
      requireSharedEntities: config?.requireSharedEntities !== false
    };
  }

  /**
   * Find correlations for a specific event
   */
  async findCorrelations(event: MergedEvent): Promise<CorrelationGroup | null> {
    // Check if event already belongs to a correlation group
    const existingGroups = this.eventToGroups.get(event.id);
    if (existingGroups && existingGroups.size > 0) {
      const groupId = Array.from(existingGroups)[0];
      return this.correlationGroups.get(groupId) || null;
    }

    return null;
  }

  /**
   * Correlate a set of events
   * Returns correlation groups found
   */
  async correlateEvents(events: MergedEvent[]): Promise<CorrelationGroup[]> {
    if (events.length < 2) return [];

    // Sort by timestamp
    const sorted = [...events].sort((a, b) =>
      a.timestamp.getTime() - b.timestamp.getTime()
    );

    const newGroups: CorrelationGroup[] = [];
    const processed = new Set<string>();

    for (let i = 0; i < sorted.length; i++) {
      const event = sorted[i];
      if (processed.has(event.id)) continue;

      // Find related events
      const related = this.findRelatedEvents(event, sorted.slice(i + 1));

      if (related.length > 0) {
        const allEvents = [event, ...related];
        const group = this.createCorrelationGroup(allEvents);

        if (group.confidence >= this.config.minConfidence) {
          // Store group
          this.correlationGroups.set(group.id, group);

          // Index events to group
          allEvents.forEach(e => {
            if (!this.eventToGroups.has(e.id)) {
              this.eventToGroups.set(e.id, new Set());
            }
            this.eventToGroups.get(e.id)!.add(group.id);
            processed.add(e.id);
          });

          newGroups.push(group);
          this.emit('correlation-found', group);
        }
      }
    }

    return newGroups;
  }

  /**
   * Get all correlation groups
   */
  getCorrelationGroups(): CorrelationGroup[] {
    return Array.from(this.correlationGroups.values());
  }

  /**
   * Get correlation groups for a time range
   */
  getCorrelationGroupsInRange(
    startTime: Date,
    endTime: Date
  ): CorrelationGroup[] {
    return Array.from(this.correlationGroups.values()).filter(group =>
      group.timeSpan.start >= startTime && group.timeSpan.end <= endTime
    );
  }

  /**
   * Clear all correlations
   */
  clear(): void {
    this.correlationGroups.clear();
    this.eventToGroups.clear();
  }

  // === Private Helper Methods ===

  /**
   * Find events related to a given event
   */
  private findRelatedEvents(
    event: MergedEvent,
    candidates: MergedEvent[]
  ): MergedEvent[] {
    const related: MergedEvent[] = [];
    const windowMs = this.config.windowMinutes * 60 * 1000;

    for (const candidate of candidates) {
      // Check time proximity
      const timeDiff = candidate.timestamp.getTime() - event.timestamp.getTime();
      if (timeDiff > windowMs) {
        break;  // Candidates are sorted, no need to check further
      }

      // Calculate correlation score
      const score = this.calculateCorrelationScore(event, candidate);

      if (score >= this.config.minConfidence) {
        related.push(candidate);
      }
    }

    return related;
  }

  /**
   * Calculate correlation score between two events
   */
  private calculateCorrelationScore(
    event1: MergedEvent,
    event2: MergedEvent
  ): number {
    let score = 0;
    let maxScore = 0;

    // Temporal proximity (0-30 points)
    maxScore += 30;
    const timeDiff = Math.abs(
      event2.timestamp.getTime() - event1.timestamp.getTime()
    );
    const windowMs = this.config.windowMinutes * 60 * 1000;
    const temporalScore = Math.max(0, 30 * (1 - timeDiff / windowMs));
    score += temporalScore;

    // Context alignment (0-25 points)
    maxScore += 25;
    if (event1.context && event2.context) {
      if (event1.context.venture === event2.context.venture) {
        score += 15;
      }
      if (event1.context.project === event2.context.project) {
        score += 10;
      }
    }

    // Shared participants (0-20 points)
    maxScore += 20;
    const sharedParticipants = this.findSharedItems(
      event1.participants,
      event2.participants
    );
    if (sharedParticipants.length > 0) {
      score += Math.min(20, sharedParticipants.length * 10);
    }

    // Shared entities (0-15 points)
    maxScore += 15;
    const sharedEntities = this.findSharedEntities(
      event1.content.entities,
      event2.content.entities
    );
    if (sharedEntities.length > 0) {
      score += Math.min(15, sharedEntities.length * 5);
    }

    // Shared artifacts (0-10 points)
    maxScore += 10;
    const sharedArtifacts = this.findSharedItems(
      event1.artifacts,
      event2.artifacts
    );
    if (sharedArtifacts.length > 0) {
      score += Math.min(10, sharedArtifacts.length * 5);
    }

    // Normalize to 0-1
    return score / maxScore;
  }

  /**
   * Create a correlation group from events
   */
  private createCorrelationGroup(events: MergedEvent[]): CorrelationGroup {
    // Calculate shared data
    const sharedEntities = this.findCommonEntities(events);
    const sharedParticipants = this.findCommonParticipants(events);
    const sharedArtifacts = this.findCommonArtifacts(events);

    // Determine correlation type
    const correlationType = this.determineCorrelationType(events);

    // Calculate average confidence
    const totalScore = events.reduce((sum, e1, i) => {
      for (let j = i + 1; j < events.length; j++) {
        sum += this.calculateCorrelationScore(e1, events[j]);
      }
      return sum;
    }, 0);
    const pairCount = (events.length * (events.length - 1)) / 2;
    const confidence = pairCount > 0 ? totalScore / pairCount : 0;

    // Calculate time span
    const timestamps = events.map(e => e.timestamp.getTime());
    const start = new Date(Math.min(...timestamps));
    const end = new Date(Math.max(...timestamps));
    const durationMinutes = (end.getTime() - start.getTime()) / (1000 * 60);

    // Generate summary
    const summary = this.generateCorrelationSummary(
      events,
      correlationType,
      sharedEntities,
      sharedParticipants
    );

    const groupId = this.generateGroupId(events);

    return {
      id: groupId,
      events,
      correlationType,
      confidence,
      summary,
      sharedEntities,
      sharedParticipants,
      sharedArtifacts,
      timeSpan: {
        start,
        end,
        durationMinutes
      }
    };
  }

  /**
   * Determine the type of correlation
   */
  private determineCorrelationType(events: MergedEvent[]): CorrelationType {
    // Check for sequential patterns
    if (this.isSequentialPattern(events)) {
      return 'sequential';
    }

    // Check for causal relationships
    if (this.isCausalPattern(events)) {
      return 'causal';
    }

    // Check for contextual grouping
    const contexts = events.filter(e => e.context).map(e => e.context!);
    if (contexts.length > 0) {
      const firstVenture = contexts[0].venture;
      if (contexts.every(c => c.venture === firstVenture)) {
        return 'contextual';
      }
    }

    // Check for topical similarity
    if (this.hasTopicalSimilarity(events)) {
      return 'topical';
    }

    // Default to temporal
    return 'temporal';
  }

  /**
   * Check if events follow a sequential pattern
   */
  private isSequentialPattern(events: MergedEvent[]): boolean {
    // Look for workflow patterns: meeting -> code -> commit -> PR
    const types = events.map(e => e.eventType);

    const workflows = [
      ['meeting', 'code_activity', 'file_change'],
      ['decision_made', 'file_change', 'code_activity'],
      ['meeting', 'decision_made', 'commitment_made']
    ];

    return workflows.some(workflow =>
      workflow.every(step => types.includes(step))
    );
  }

  /**
   * Check if events have causal relationship
   */
  private isCausalPattern(events: MergedEvent[]): boolean {
    // Look for cause-effect patterns
    const hasDecision = events.some(e => e.importance.isDecision);
    const hasAction = events.some(e =>
      ['file_change', 'code_activity'].includes(e.eventType)
    );

    return hasDecision && hasAction;
  }

  /**
   * Check if events have topical similarity
   */
  private hasTopicalSimilarity(events: MergedEvent[]): boolean {
    const commonKeywords = this.findCommonKeywords(events);
    return commonKeywords.length >= 2;
  }

  /**
   * Find common entities across events
   */
  private findCommonEntities(events: MergedEvent[]): ExtractedEntity[] {
    if (events.length === 0) return [];

    const entityMaps = events.map(e =>
      new Map(e.content.entities.map(ent => [`${ent.type}:${ent.value}`, ent]))
    );

    const common: ExtractedEntity[] = [];
    const firstMap = entityMaps[0];

    for (const [key, entity] of firstMap) {
      if (entityMaps.every(map => map.has(key))) {
        common.push(entity);
      }
    }

    return common;
  }

  /**
   * Find common participants across events
   */
  private findCommonParticipants(events: MergedEvent[]): string[] {
    if (events.length === 0) return [];

    const participantSets = events.map(e => new Set(e.participants));
    const common: string[] = [];

    for (const participant of participantSets[0]) {
      if (participantSets.every(set => set.has(participant))) {
        common.push(participant);
      }
    }

    return common;
  }

  /**
   * Find common artifacts across events
   */
  private findCommonArtifacts(events: MergedEvent[]): string[] {
    if (events.length === 0) return [];

    const artifactSets = events.map(e => new Set(e.artifacts));
    const common: string[] = [];

    if (artifactSets[0]) {
      for (const artifact of artifactSets[0]) {
        if (artifactSets.every(set => set.has(artifact))) {
          common.push(artifact);
        }
      }
    }

    return common;
  }

  /**
   * Find common keywords across events
   */
  private findCommonKeywords(events: MergedEvent[]): string[] {
    if (events.length === 0) return [];

    const keywordSets = events.map(e => new Set(e.content.keywords));
    const common: string[] = [];

    for (const keyword of keywordSets[0]) {
      if (keywordSets.every(set => set.has(keyword))) {
        common.push(keyword);
      }
    }

    return common;
  }

  /**
   * Find shared items between two arrays
   */
  private findSharedItems(arr1: string[], arr2: string[]): string[] {
    const set1 = new Set(arr1);
    return arr2.filter(item => set1.has(item));
  }

  /**
   * Find shared entities between two arrays
   */
  private findSharedEntities(
    entities1: ExtractedEntity[],
    entities2: ExtractedEntity[]
  ): ExtractedEntity[] {
    const map1 = new Map(
      entities1.map(e => [`${e.type}:${e.value}`, e])
    );

    return entities2.filter(e2 =>
      map1.has(`${e2.type}:${e2.value}`)
    );
  }

  /**
   * Generate correlation summary
   */
  private generateCorrelationSummary(
    events: MergedEvent[],
    type: CorrelationType,
    sharedEntities: ExtractedEntity[],
    sharedParticipants: string[]
  ): string {
    const eventTypes = events.map(e => e.eventType);
    const sources = new Set(events.flatMap(e => e.sources));

    let summary = `${type} correlation: `;

    if (sharedParticipants.length > 0) {
      summary += `involving ${sharedParticipants.join(', ')} `;
    }

    summary += `across ${eventTypes.length} events `;
    summary += `(${Array.from(sources).join(', ')})`;

    if (sharedEntities.length > 0) {
      const entityValues = sharedEntities.map(e => e.value).slice(0, 3);
      summary += ` - ${entityValues.join(', ')}`;
    }

    return summary;
  }

  /**
   * Generate unique group ID
   */
  private generateGroupId(events: MergedEvent[]): string {
    const ids = events.map(e => e.id).sort().join('-');
    return `corr_${ids.substring(0, 16)}`;
  }
}
