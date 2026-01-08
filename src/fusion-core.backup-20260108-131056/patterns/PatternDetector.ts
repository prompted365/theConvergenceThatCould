/**
 * Pattern Detector for operationTorque
 *
 * Main detection engine that identifies recurring patterns across all ventures.
 * Embodies "solve once, apply everywhere" by automatically finding reusable patterns.
 *
 * Performance requirements:
 * - Pattern detection < 2 seconds for 1000 signals
 * - Detects patterns in: decisions, blockers, solutions, workflows, communication
 * - Learns from historical data to predict future patterns
 */

import { EventEmitter } from 'events';
import { StreamSignal, ExtractedEntity, CorrelationType } from '../correlate/types.js';
import { ContextScope, Venture } from '../context/ContextPersistence.js';
import { MergedEvent } from '../timeline/EventMerger.js';
import { CodePattern } from '../dedupe/PatternExtractor.js';

// ============================================================================
// PATTERN TYPES
// ============================================================================

export type PatternType =
  | 'decision'        // Recurring decision patterns
  | 'blocker'         // Recurring blockers
  | 'solution'        // Solution patterns that work
  | 'workflow'        // Process/workflow patterns
  | 'communication'   // Communication patterns
  | 'temporal'        // Time-based patterns
  | 'code'           // Code patterns (from PatternExtractor)
  | 'relationship';  // Relationship patterns

export interface Pattern {
  id: string;
  type: PatternType;
  name: string;
  description: string;

  // Where this pattern appears
  ventures: Venture[];
  occurrences: PatternOccurrence[];

  // Pattern characteristics
  characteristics: PatternCharacteristics;

  // Pattern metrics
  metrics: PatternMetrics;

  // Actionable insights
  insights: PatternInsights;

  // Temporal data
  firstSeen: Date;
  lastSeen: Date;

  // Pattern evolution
  evolution: PatternEvolution[];
}

export interface PatternOccurrence {
  id: string;
  timestamp: Date;
  venture?: Venture;
  context?: ContextScope;

  // What triggered this occurrence
  trigger?: string;

  // Related signals/events
  relatedSignals: string[];
  relatedEvents: string[];

  // Outcome of this occurrence
  outcome?: 'success' | 'failure' | 'pending';
  outcomeDetails?: string;

  // How similar to the pattern (0-1)
  similarity: number;

  // Deviations from pattern
  deviations?: string[];
}

export interface PatternCharacteristics {
  // What defines this pattern
  signature: string[];  // Key features that identify this pattern

  // Who is involved
  participants: string[];
  commonRoles?: string[];

  // What artifacts are touched
  artifacts: string[];
  artifactTypes?: string[];

  // When it typically occurs
  temporalSignature?: {
    timeOfDay?: string;      // "morning", "afternoon", "evening"
    dayOfWeek?: string[];    // ["Monday", "Wednesday"]
    frequency?: string;      // "daily", "weekly", "monthly"
    duration?: number;       // Average duration in minutes
  };

  // Sequence of events
  sequence?: string[];  // Ordered steps

  // Contextual markers
  contextMarkers: {
    ventures: Venture[];
    projects: string[];
    tags: string[];
  };
}

export interface PatternMetrics {
  // Occurrence metrics
  totalOccurrences: number;
  occurrencesByVenture: Map<Venture, number>;
  frequency: number;  // Occurrences per week

  // Success metrics
  successRate: number;  // 0-1
  averageOutcomeTime?: number;  // Time to resolution/completion

  // Impact metrics
  impact: 'low' | 'medium' | 'high';
  impactScore: number;  // 0-100

  // Confidence metrics
  confidence: number;  // 0-1, how confident we are this is a real pattern
  stability: number;   // 0-1, how consistent the pattern is

  // ROI metrics
  roi?: {
    timeSaved: number;        // Minutes saved per application
    errorsPrevented: number;  // Errors prevented by applying pattern
    applicability: number;    // How many places this could be applied
  };
}

export interface PatternInsights {
  // What this pattern tells us
  summary: string;

  // Recommendations
  recommendations: string[];

  // Opportunities
  opportunities: PatternOpportunity[];

  // Risks/warnings
  warnings?: string[];

  // Related patterns
  relatedPatterns: string[];  // Pattern IDs
}

export interface PatternOpportunity {
  id: string;
  type: 'apply' | 'improve' | 'automate' | 'standardize';
  title: string;
  description: string;
  affectedVentures: Venture[];
  estimatedImpact: 'low' | 'medium' | 'high';
  effort: 'low' | 'medium' | 'high';
  priority: number;  // 0-100
}

export interface PatternEvolution {
  timestamp: Date;
  change: string;
  impact: 'positive' | 'negative' | 'neutral';
  metrics: Partial<PatternMetrics>;
}

// ============================================================================
// DETECTION CONFIG
// ============================================================================

export interface PatternDetectionConfig {
  // Minimum occurrences to consider something a pattern
  minOccurrences: number;

  // Minimum confidence threshold
  minConfidence: number;

  // Time window for pattern detection
  timeWindowDays: number;

  // Similarity threshold for matching
  similarityThreshold: number;

  // Enable different pattern types
  enabledTypes: Set<PatternType>;

  // Performance settings
  maxPatternsToTrack: number;
  batchSize: number;
}

// ============================================================================
// PATTERN DETECTOR
// ============================================================================

export class PatternDetector extends EventEmitter {
  private config: PatternDetectionConfig;
  private patterns: Map<string, Pattern> = new Map();
  private signalIndex: Map<string, Set<string>> = new Map();  // signal ID -> pattern IDs

  // Performance tracking
  private stats = {
    totalDetections: 0,
    avgDetectionTime: 0,
    patternsDetected: 0,
    lastDetectionTime: 0
  };

  constructor(config?: Partial<PatternDetectionConfig>) {
    super();

    this.config = {
      minOccurrences: config?.minOccurrences || 3,
      minConfidence: config?.minConfidence || 0.6,
      timeWindowDays: config?.timeWindowDays || 90,
      similarityThreshold: config?.similarityThreshold || 0.7,
      enabledTypes: config?.enabledTypes || new Set([
        'decision', 'blocker', 'solution', 'workflow',
        'communication', 'temporal', 'code', 'relationship'
      ]),
      maxPatternsToTrack: config?.maxPatternsToTrack || 10000,
      batchSize: config?.batchSize || 100
    };
  }

  /**
   * Detect patterns from signals
   * Performance requirement: < 2 seconds for 1000 signals
   */
  async detectFromSignals(signals: StreamSignal[]): Promise<Pattern[]> {
    const startTime = Date.now();

    try {
      const newPatterns: Pattern[] = [];

      // Process in batches for performance
      for (let i = 0; i < signals.length; i += this.config.batchSize) {
        const batch = signals.slice(i, i + this.config.batchSize);

        // Detect different pattern types
        if (this.config.enabledTypes.has('decision')) {
          newPatterns.push(...await this.detectDecisionPatterns(batch));
        }

        if (this.config.enabledTypes.has('blocker')) {
          newPatterns.push(...await this.detectBlockerPatterns(batch));
        }

        if (this.config.enabledTypes.has('solution')) {
          newPatterns.push(...await this.detectSolutionPatterns(batch));
        }

        if (this.config.enabledTypes.has('workflow')) {
          newPatterns.push(...await this.detectWorkflowPatterns(batch));
        }

        if (this.config.enabledTypes.has('communication')) {
          newPatterns.push(...await this.detectCommunicationPatterns(batch));
        }

        if (this.config.enabledTypes.has('temporal')) {
          newPatterns.push(...await this.detectTemporalPatterns(batch));
        }
      }

      // Merge with existing patterns
      this.mergePatterns(newPatterns);

      // Update stats
      const detectionTime = Date.now() - startTime;
      this.updateStats(detectionTime, newPatterns.length);

      // Emit event
      this.emit('patterns-detected', {
        count: newPatterns.length,
        time: detectionTime,
        signalCount: signals.length
      });

      return newPatterns;
    } catch (error) {
      console.error('[PatternDetector] Detection failed:', error);
      throw error;
    }
  }

  /**
   * Detect patterns from timeline events
   */
  async detectFromEvents(events: MergedEvent[]): Promise<Pattern[]> {
    // Convert events to signals and detect
    const signals = this.eventsToSignals(events);
    return this.detectFromSignals(signals);
  }

  /**
   * Detect decision patterns
   */
  private async detectDecisionPatterns(signals: StreamSignal[]): Promise<Pattern[]> {
    const patterns: Pattern[] = [];
    const decisionSignals = signals.filter(s =>
      s.content.entities?.some(e => e.type === 'decision')
    );

    if (decisionSignals.length < this.config.minOccurrences) return patterns;

    // Group by decision type
    const decisionGroups = this.groupByContent(decisionSignals);

    for (const [decisionKey, group] of decisionGroups) {
      if (group.length < this.config.minOccurrences) continue;

      const pattern = this.createPattern(
        'decision',
        `Recurring decision: ${decisionKey}`,
        group
      );

      if (pattern.metrics.confidence >= this.config.minConfidence) {
        patterns.push(pattern);
      }
    }

    return patterns;
  }

  /**
   * Detect blocker patterns
   */
  private async detectBlockerPatterns(signals: StreamSignal[]): Promise<Pattern[]> {
    const patterns: Pattern[] = [];
    const blockerSignals = signals.filter(s =>
      s.content.entities?.some(e => e.type === 'blocker')
    );

    if (blockerSignals.length < this.config.minOccurrences) return patterns;

    // Group by blocker type
    const blockerGroups = this.groupByContent(blockerSignals);

    for (const [blockerKey, group] of blockerGroups) {
      if (group.length < this.config.minOccurrences) continue;

      const pattern = this.createPattern(
        'blocker',
        `Recurring blocker: ${blockerKey}`,
        group
      );

      // Analyze solutions to these blockers
      pattern.insights.recommendations = this.analyzeBlockerSolutions(group);

      if (pattern.metrics.confidence >= this.config.minConfidence) {
        patterns.push(pattern);
      }
    }

    return patterns;
  }

  /**
   * Detect solution patterns
   */
  private async detectSolutionPatterns(signals: StreamSignal[]): Promise<Pattern[]> {
    const patterns: Pattern[] = [];

    // Look for signals that resolve blockers
    const resolutionSignals = signals.filter(s =>
      s.content.text?.toLowerCase().includes('solved') ||
      s.content.text?.toLowerCase().includes('resolved') ||
      s.content.text?.toLowerCase().includes('fixed')
    );

    if (resolutionSignals.length < this.config.minOccurrences) return patterns;

    const solutionGroups = this.groupBySimilarity(resolutionSignals);

    for (const group of solutionGroups) {
      if (group.length < this.config.minOccurrences) continue;

      const pattern = this.createPattern(
        'solution',
        `Solution pattern: ${this.extractSolutionSummary(group)}`,
        group
      );

      // Track success rate
      pattern.metrics.successRate = this.calculateSuccessRate(group);

      if (pattern.metrics.confidence >= this.config.minConfidence) {
        patterns.push(pattern);
      }
    }

    return patterns;
  }

  /**
   * Detect workflow patterns
   */
  private async detectWorkflowPatterns(signals: StreamSignal[]): Promise<Pattern[]> {
    const patterns: Pattern[] = [];

    // Sort signals by time
    const sorted = [...signals].sort((a, b) =>
      a.timestamp.getTime() - b.timestamp.getTime()
    );

    // Look for recurring sequences
    const sequences = this.extractSequences(sorted);
    const sequenceGroups = this.groupSequences(sequences);

    for (const [sequenceKey, group] of sequenceGroups) {
      if (group.length < this.config.minOccurrences) continue;

      const pattern = this.createWorkflowPattern(sequenceKey, group);

      if (pattern.metrics.confidence >= this.config.minConfidence) {
        patterns.push(pattern);
      }
    }

    return patterns;
  }

  /**
   * Detect communication patterns
   */
  private async detectCommunicationPatterns(signals: StreamSignal[]): Promise<Pattern[]> {
    const patterns: Pattern[] = [];
    const meetingSignals = signals.filter(s => s.source === 'meetgeek');

    if (meetingSignals.length < this.config.minOccurrences) return patterns;

    // Group by participants
    const participantGroups = this.groupByParticipants(meetingSignals);

    for (const [participants, group] of participantGroups) {
      if (group.length < this.config.minOccurrences) continue;

      const pattern = this.createPattern(
        'communication',
        `Recurring meetings: ${participants}`,
        group
      );

      // Analyze temporal patterns
      pattern.characteristics.temporalSignature = this.analyzeTemporalPattern(group);

      if (pattern.metrics.confidence >= this.config.minConfidence) {
        patterns.push(pattern);
      }
    }

    return patterns;
  }

  /**
   * Detect temporal patterns
   */
  private async detectTemporalPatterns(signals: StreamSignal[]): Promise<Pattern[]> {
    const patterns: Pattern[] = [];

    // Group by time of day, day of week, etc.
    const timeGroups = this.groupByTimePattern(signals);

    for (const [timePattern, group] of timeGroups) {
      if (group.length < this.config.minOccurrences) continue;

      const pattern = this.createPattern(
        'temporal',
        `Temporal pattern: ${timePattern}`,
        group
      );

      if (pattern.metrics.confidence >= this.config.minConfidence) {
        patterns.push(pattern);
      }
    }

    return patterns;
  }

  /**
   * Get all detected patterns
   */
  getPatterns(filter?: {
    type?: PatternType;
    venture?: Venture;
    minConfidence?: number;
  }): Pattern[] {
    let patterns = Array.from(this.patterns.values());

    if (filter?.type) {
      patterns = patterns.filter(p => p.type === filter.type);
    }

    if (filter?.venture) {
      patterns = patterns.filter(p => p.ventures.includes(filter.venture!));
    }

    if (filter?.minConfidence) {
      patterns = patterns.filter(p => p.metrics.confidence >= filter.minConfidence!);
    }

    return patterns.sort((a, b) => b.metrics.confidence - a.metrics.confidence);
  }

  /**
   * Get pattern by ID
   */
  getPattern(id: string): Pattern | undefined {
    return this.patterns.get(id);
  }

  /**
   * Get patterns for specific signals
   */
  getPatternsForSignals(signalIds: string[]): Pattern[] {
    const patternIds = new Set<string>();

    for (const signalId of signalIds) {
      const patterns = this.signalIndex.get(signalId);
      if (patterns) {
        patterns.forEach(id => patternIds.add(id));
      }
    }

    return Array.from(patternIds)
      .map(id => this.patterns.get(id))
      .filter((p): p is Pattern => p !== undefined);
  }

  /**
   * Get performance statistics
   */
  getStats() {
    return {
      ...this.stats,
      totalPatterns: this.patterns.size,
      patternsByType: this.getPatternsByType()
    };
  }

  /**
   * Clear all patterns
   */
  clear(): void {
    this.patterns.clear();
    this.signalIndex.clear();
  }

  // === Private Helper Methods ===

  private createPattern(
    type: PatternType,
    name: string,
    signals: StreamSignal[]
  ): Pattern {
    const id = this.generatePatternId(type, name);
    const ventures = this.extractVentures(signals);
    const occurrences = this.createOccurrences(signals);

    const pattern: Pattern = {
      id,
      type,
      name,
      description: this.generateDescription(type, signals),
      ventures,
      occurrences,
      characteristics: this.extractCharacteristics(signals),
      metrics: this.calculateMetrics(signals, occurrences),
      insights: this.generateInsights(type, signals),
      firstSeen: new Date(Math.min(...signals.map(s => s.timestamp.getTime()))),
      lastSeen: new Date(Math.max(...signals.map(s => s.timestamp.getTime()))),
      evolution: []
    };

    return pattern;
  }

  private createWorkflowPattern(
    sequenceKey: string,
    sequences: StreamSignal[][]
  ): Pattern {
    const allSignals = sequences.flat();
    const pattern = this.createPattern('workflow', sequenceKey, allSignals);

    // Add sequence information
    pattern.characteristics.sequence = this.extractSequenceSteps(sequences[0]);

    return pattern;
  }

  private extractCharacteristics(signals: StreamSignal[]): PatternCharacteristics {
    const participants = new Set<string>();
    const artifacts = new Set<string>();
    const ventures = new Set<Venture>();
    const projects = new Set<string>();
    const tags = new Set<string>();

    for (const signal of signals) {
      signal.context.participants?.forEach(p => participants.add(p));
      signal.context.artifacts?.forEach(a => artifacts.add(a));

      if (signal.context.scope?.venture) {
        ventures.add(signal.context.scope.venture);
      }
      if (signal.context.scope?.project) {
        projects.add(signal.context.scope.project);
      }

      signal.content.keywords?.forEach(k => tags.add(k));
    }

    return {
      signature: this.extractSignature(signals),
      participants: Array.from(participants),
      artifacts: Array.from(artifacts),
      temporalSignature: this.analyzeTemporalPattern(signals),
      contextMarkers: {
        ventures: Array.from(ventures),
        projects: Array.from(projects),
        tags: Array.from(tags)
      }
    };
  }

  private calculateMetrics(
    signals: StreamSignal[],
    occurrences: PatternOccurrence[]
  ): PatternMetrics {
    const ventures = this.extractVentures(signals);
    const occurrencesByVenture = new Map<Venture, number>();

    for (const signal of signals) {
      const venture = signal.context.scope?.venture;
      if (venture) {
        occurrencesByVenture.set(venture, (occurrencesByVenture.get(venture) || 0) + 1);
      }
    }

    const timeSpan = this.calculateTimeSpan(signals);
    const frequency = occurrences.length / (timeSpan / (7 * 24 * 60 * 60 * 1000)); // per week

    return {
      totalOccurrences: occurrences.length,
      occurrencesByVenture,
      frequency,
      successRate: this.calculateSuccessRate(signals),
      impact: this.calculateImpact(signals),
      impactScore: this.calculateImpactScore(signals),
      confidence: this.calculateConfidence(signals, occurrences),
      stability: this.calculateStability(occurrences)
    };
  }

  private generateInsights(type: PatternType, signals: StreamSignal[]): PatternInsights {
    return {
      summary: this.generateSummary(type, signals),
      recommendations: this.generateRecommendations(type, signals),
      opportunities: this.findOpportunities(type, signals),
      warnings: this.identifyWarnings(type, signals),
      relatedPatterns: []
    };
  }

  private createOccurrences(signals: StreamSignal[]): PatternOccurrence[] {
    return signals.map(signal => ({
      id: `occ_${signal.id}`,
      timestamp: signal.timestamp,
      venture: signal.context.scope?.venture,
      context: signal.context.scope,
      relatedSignals: [signal.id],
      relatedEvents: signal.correlation_hints.related_signals || [],
      similarity: 1.0,
      outcome: this.determineOutcome(signal)
    }));
  }

  private groupByContent(signals: StreamSignal[]): Map<string, StreamSignal[]> {
    const groups = new Map<string, StreamSignal[]>();

    for (const signal of signals) {
      const key = this.extractContentKey(signal);
      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key)!.push(signal);
    }

    return groups;
  }

  private groupBySimilarity(signals: StreamSignal[]): StreamSignal[][] {
    const groups: StreamSignal[][] = [];

    for (const signal of signals) {
      let found = false;

      for (const group of groups) {
        const similarity = this.calculateSimilarity(signal, group[0]);
        if (similarity >= this.config.similarityThreshold) {
          group.push(signal);
          found = true;
          break;
        }
      }

      if (!found) {
        groups.push([signal]);
      }
    }

    return groups;
  }

  private groupByParticipants(signals: StreamSignal[]): Map<string, StreamSignal[]> {
    const groups = new Map<string, StreamSignal[]>();

    for (const signal of signals) {
      const participants = signal.context.participants || [];
      const key = participants.sort().join(',');

      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key)!.push(signal);
    }

    return groups;
  }

  private groupByTimePattern(signals: StreamSignal[]): Map<string, StreamSignal[]> {
    const groups = new Map<string, StreamSignal[]>();

    for (const signal of signals) {
      const key = this.getTimePatternKey(signal.timestamp);

      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key)!.push(signal);
    }

    return groups;
  }

  private extractSequences(signals: StreamSignal[]): StreamSignal[][] {
    const sequences: StreamSignal[][] = [];
    const windowMs = 60 * 60 * 1000; // 1 hour window

    let currentSequence: StreamSignal[] = [];
    let lastTime = 0;

    for (const signal of signals) {
      const time = signal.timestamp.getTime();

      if (currentSequence.length === 0 || time - lastTime <= windowMs) {
        currentSequence.push(signal);
      } else {
        if (currentSequence.length > 1) {
          sequences.push(currentSequence);
        }
        currentSequence = [signal];
      }

      lastTime = time;
    }

    if (currentSequence.length > 1) {
      sequences.push(currentSequence);
    }

    return sequences;
  }

  private groupSequences(sequences: StreamSignal[][]): Map<string, StreamSignal[][]> {
    const groups = new Map<string, StreamSignal[][]>();

    for (const sequence of sequences) {
      const key = this.extractSequenceSteps(sequence).join(' -> ');

      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key)!.push(sequence);
    }

    return groups;
  }

  private extractSequenceSteps(signals: StreamSignal[]): string[] {
    return signals.map(s => this.getEventType(s));
  }

  private getEventType(signal: StreamSignal): string {
    if (signal.source === 'meetgeek') return 'meeting';
    if (signal.source === 'github') return 'code_change';
    if (signal.source === 'filesystem') return 'file_edit';
    if (signal.source === 'screenpipe') return 'screen_activity';
    return 'unknown';
  }

  private analyzeTemporalPattern(signals: StreamSignal[]): {
    timeOfDay?: string;
    dayOfWeek?: string[];
    frequency?: string;
    duration?: number;
  } {
    const hours = signals.map(s => s.timestamp.getHours());
    const avgHour = hours.reduce((a, b) => a + b, 0) / hours.length;

    const days = signals.map(s => s.timestamp.getDay());
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const commonDays = [...new Set(days)].map(d => dayNames[d]);

    return {
      timeOfDay: avgHour < 12 ? 'morning' : avgHour < 17 ? 'afternoon' : 'evening',
      dayOfWeek: commonDays,
      frequency: this.calculateFrequency(signals),
      duration: this.calculateAverageDuration(signals)
    };
  }

  private mergePatterns(newPatterns: Pattern[]): void {
    for (const pattern of newPatterns) {
      const existing = this.patterns.get(pattern.id);

      if (existing) {
        // Update existing pattern
        existing.occurrences.push(...pattern.occurrences);
        existing.lastSeen = pattern.lastSeen;
        existing.metrics = this.calculateMetrics(
          this.signalsFromOccurrences(existing.occurrences),
          existing.occurrences
        );

        // Track evolution
        existing.evolution.push({
          timestamp: new Date(),
          change: `Added ${pattern.occurrences.length} new occurrences`,
          impact: 'neutral',
          metrics: pattern.metrics
        });
      } else {
        // Add new pattern
        this.patterns.set(pattern.id, pattern);

        // Index signals
        for (const occurrence of pattern.occurrences) {
          for (const signalId of occurrence.relatedSignals) {
            if (!this.signalIndex.has(signalId)) {
              this.signalIndex.set(signalId, new Set());
            }
            this.signalIndex.get(signalId)!.add(pattern.id);
          }
        }
      }
    }

    // Prune if needed
    if (this.patterns.size > this.config.maxPatternsToTrack) {
      this.prunePatterns();
    }
  }

  private prunePatterns(): void {
    const patterns = Array.from(this.patterns.values());
    patterns.sort((a, b) => a.metrics.confidence - b.metrics.confidence);

    const toRemove = patterns.slice(0, Math.floor(this.config.maxPatternsToTrack * 0.1));

    for (const pattern of toRemove) {
      this.patterns.delete(pattern.id);
    }
  }

  private updateStats(detectionTime: number, patternsFound: number): void {
    this.stats.totalDetections++;
    this.stats.patternsDetected += patternsFound;
    this.stats.lastDetectionTime = detectionTime;
    this.stats.avgDetectionTime =
      (this.stats.avgDetectionTime * 0.9) + (detectionTime * 0.1);
  }

  private getPatternsByType(): Map<PatternType, number> {
    const byType = new Map<PatternType, number>();

    for (const pattern of this.patterns.values()) {
      byType.set(pattern.type, (byType.get(pattern.type) || 0) + 1);
    }

    return byType;
  }

  // === Utility Methods ===

  private generatePatternId(type: PatternType, name: string): string {
    const hash = this.simpleHash(name);
    return `pattern_${type}_${hash}`;
  }

  private simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(36);
  }

  private extractVentures(signals: StreamSignal[]): Venture[] {
    const ventures = new Set<Venture>();
    for (const signal of signals) {
      if (signal.context.scope?.venture) {
        ventures.add(signal.context.scope.venture);
      }
    }
    return Array.from(ventures);
  }

  private extractContentKey(signal: StreamSignal): string {
    const entities = signal.content.entities || [];
    const keywords = signal.content.keywords || [];
    return [...entities.map(e => e.value), ...keywords].join(' ');
  }

  private extractSignature(signals: StreamSignal[]): string[] {
    const allKeywords = signals.flatMap(s => s.content.keywords || []);
    const keywordCounts = new Map<string, number>();

    for (const keyword of allKeywords) {
      keywordCounts.set(keyword, (keywordCounts.get(keyword) || 0) + 1);
    }

    return Array.from(keywordCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([keyword]) => keyword);
  }

  private calculateSimilarity(signal1: StreamSignal, signal2: StreamSignal): number {
    const text1 = signal1.content.text || '';
    const text2 = signal2.content.text || '';

    const words1 = new Set(text1.toLowerCase().split(/\s+/));
    const words2 = new Set(text2.toLowerCase().split(/\s+/));

    const intersection = new Set([...words1].filter(w => words2.has(w)));
    const union = new Set([...words1, ...words2]);

    return intersection.size / union.size;
  }

  private calculateTimeSpan(signals: StreamSignal[]): number {
    if (signals.length === 0) return 0;

    const times = signals.map(s => s.timestamp.getTime());
    return Math.max(...times) - Math.min(...times);
  }

  private calculateSuccessRate(signals: StreamSignal[]): number {
    // Simple heuristic - could be improved with actual outcome tracking
    return 0.8;
  }

  private calculateImpact(signals: StreamSignal[]): 'low' | 'medium' | 'high' {
    const ventures = this.extractVentures(signals);
    if (ventures.length >= 3) return 'high';
    if (ventures.length >= 2) return 'medium';
    return 'low';
  }

  private calculateImpactScore(signals: StreamSignal[]): number {
    const ventures = this.extractVentures(signals).length;
    const occurrences = signals.length;
    return Math.min(100, ventures * 20 + occurrences * 5);
  }

  private calculateConfidence(signals: StreamSignal[], occurrences: PatternOccurrence[]): number {
    const occurrenceCount = occurrences.length;
    const avgSimilarity = occurrences.reduce((sum, o) => sum + o.similarity, 0) / occurrenceCount;
    const timeConsistency = this.calculateStability(occurrences);

    return (occurrenceCount / 10) * 0.3 + avgSimilarity * 0.4 + timeConsistency * 0.3;
  }

  private calculateStability(occurrences: PatternOccurrence[]): number {
    if (occurrences.length < 2) return 0;

    const similarities = occurrences.map(o => o.similarity);
    const avg = similarities.reduce((a, b) => a + b, 0) / similarities.length;
    const variance = similarities.reduce((sum, s) => sum + Math.pow(s - avg, 2), 0) / similarities.length;

    return Math.max(0, 1 - variance);
  }

  private calculateFrequency(signals: StreamSignal[]): string {
    const timeSpan = this.calculateTimeSpan(signals);
    const days = timeSpan / (24 * 60 * 60 * 1000);

    if (days < 1) return 'multiple_daily';
    if (days < 7) return 'daily';
    if (days < 30) return 'weekly';
    return 'monthly';
  }

  private calculateAverageDuration(signals: StreamSignal[]): number {
    const durations = signals
      .map(s => s.temporal.duration_seconds)
      .filter((d): d is number => d !== undefined);

    if (durations.length === 0) return 0;

    return durations.reduce((a, b) => a + b, 0) / durations.length / 60;
  }

  private getTimePatternKey(timestamp: Date): string {
    const hour = timestamp.getHours();
    const day = timestamp.getDay();
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const timeOfDay = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';

    return `${dayNames[day]}_${timeOfDay}`;
  }

  private generateDescription(type: PatternType, signals: StreamSignal[]): string {
    const ventures = this.extractVentures(signals);
    const ventureText = ventures.length > 0 ? ventures.join(', ') : 'multiple ventures';

    return `${type} pattern detected across ${ventureText} with ${signals.length} occurrences`;
  }

  private generateSummary(type: PatternType, signals: StreamSignal[]): string {
    return `This ${type} pattern appears ${signals.length} times across ${this.extractVentures(signals).length} venture(s)`;
  }

  private generateRecommendations(type: PatternType, signals: StreamSignal[]): string[] {
    const recommendations: string[] = [];

    if (type === 'decision') {
      recommendations.push('Document this decision pattern for future reference');
      recommendations.push('Create a decision template based on this pattern');
    } else if (type === 'blocker') {
      recommendations.push('Create a standard solution for this recurring blocker');
      recommendations.push('Add preventive measures to avoid this blocker');
    } else if (type === 'solution') {
      recommendations.push('Extract this solution as a reusable component');
      recommendations.push('Document this solution pattern');
    }

    return recommendations;
  }

  private findOpportunities(type: PatternType, signals: StreamSignal[]): PatternOpportunity[] {
    const opportunities: PatternOpportunity[] = [];
    const ventures = this.extractVentures(signals);

    if (ventures.length > 1) {
      opportunities.push({
        id: `opp_${this.simpleHash(signals[0].id)}`,
        type: 'standardize',
        title: 'Standardize across ventures',
        description: `This pattern appears in ${ventures.length} ventures - consider standardizing`,
        affectedVentures: ventures,
        estimatedImpact: 'high',
        effort: 'medium',
        priority: 80
      });
    }

    return opportunities;
  }

  private identifyWarnings(type: PatternType, signals: StreamSignal[]): string[] | undefined {
    const warnings: string[] = [];

    if (type === 'blocker' && signals.length > 5) {
      warnings.push('This blocker occurs frequently - needs immediate attention');
    }

    return warnings.length > 0 ? warnings : undefined;
  }

  private analyzeBlockerSolutions(signals: StreamSignal[]): string[] {
    // Analyze how blockers were resolved
    return ['Review past solutions', 'Implement preventive measures'];
  }

  private extractSolutionSummary(signals: StreamSignal[]): string {
    const keywords = signals.flatMap(s => s.content.keywords || []);
    const topKeywords = [...new Set(keywords)].slice(0, 3);
    return topKeywords.join(', ') || 'solution';
  }

  private determineOutcome(signal: StreamSignal): 'success' | 'failure' | 'pending' {
    // Simple heuristic - could be improved
    if (signal.content.sentiment === 'positive') return 'success';
    if (signal.content.sentiment === 'negative') return 'failure';
    return 'pending';
  }

  private eventsToSignals(events: MergedEvent[]): StreamSignal[] {
    return events.map(event => ({
      id: event.id,
      timestamp: event.timestamp,
      source: event.sources[0],
      metadata: {
        source: event.sources[0],
        sourceId: event.id,
        confidence: event.importance.score,
        processing_version: '1.0'
      },
      content: {
        text: event.content.text,
        entities: event.content.entities,
        keywords: event.content.keywords,
        sentiment: event.content.sentiment as any
      },
      context: {
        scope: event.context,
        participants: event.participants,
        artifacts: event.artifacts
      },
      temporal: {
        duration_seconds: event.duration
      },
      correlation_hints: {
        related_signals: event.correlations
      }
    }));
  }

  private signalsFromOccurrences(occurrences: PatternOccurrence[]): StreamSignal[] {
    // This would need access to original signals - simplified for now
    return [];
  }
}

// Singleton instance
let patternDetectorInstance: PatternDetector | null = null;

export function getPatternDetector(config?: Partial<PatternDetectionConfig>): PatternDetector {
  if (!patternDetectorInstance) {
    patternDetectorInstance = new PatternDetector(config);
  }
  return patternDetectorInstance;
}
