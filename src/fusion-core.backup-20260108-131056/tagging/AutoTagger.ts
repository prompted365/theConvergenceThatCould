/**
 * Auto-Tagging Engine for operationTorque
 *
 * Main tagging engine that automatically tags signals with appropriate context
 * Uses multiple signals to determine context with high confidence
 * Learns from user corrections and improves over time
 *
 * Performance targets:
 * - Tag assignment < 50ms per signal
 * - Batch tagging 100 signals < 1 second
 * - Tag suggestion < 100ms
 * - Support 10,000+ unique tags
 */

import { EventEmitter } from 'events';
import crypto from 'crypto';
import {
  Tag,
  TagType,
  TagCategory,
  TagSource,
  TaggingResult,
  TagAssignment,
  TagSignal,
  TagCorrection,
  TagPattern,
  AutoTaggerConfig,
  BatchTaggingRequest,
  BatchTaggingResult,
  TagQuery,
  TagQueryResult,
  TagStatistics,
  TagEvent
} from './types.js';
import { ContextScope, ContextualSignal } from '../context/ContextPersistence.js';
import { StreamSignal, ExtractedEntity } from '../correlate/types.js';

export class AutoTagger extends EventEmitter {
  private config: AutoTaggerConfig;
  private tagRegistry: Map<string, Tag> = new Map();
  private tagsByName: Map<string, string> = new Map();  // name -> tag ID
  private signalTags: Map<string, Set<string>> = new Map();  // signal ID -> tag IDs
  private tagAssignments: Map<string, TagAssignment[]> = new Map();  // signal ID -> assignments
  private corrections: TagCorrection[] = [];
  private patterns: Map<string, TagPattern> = new Map();
  private tagCache: Map<string, TaggingResult> = new Map();
  private statistics: TagStatistics;

  constructor(config?: Partial<AutoTaggerConfig>) {
    super();
    this.config = this.mergeConfig(config);
    this.statistics = this.initializeStatistics();
    this.loadBuiltInTags();
  }

  /**
   * Tag a signal automatically
   * Main entry point for tagging
   */
  async tagSignal(
    signal: ContextualSignal | StreamSignal,
    contextHint?: ContextScope
  ): Promise<TaggingResult> {
    const startTime = Date.now();
    const signalId = signal.id;

    // Check cache first
    if (this.config.performance.enable_caching) {
      const cached = this.tagCache.get(signalId);
      if (cached) {
        return cached;
      }
    }

    try {
      // Extract all tagging signals
      const tagSignals = await this.extractTagSignals(signal, contextHint);

      // Calculate tag scores
      const tagScores = this.calculateTagScores(tagSignals);

      // Select top tags above confidence threshold
      const assignments = this.selectTags(tagScores, tagSignals);

      // Apply learned patterns
      if (this.config.learning.enabled && this.config.learning.auto_apply_learned_patterns) {
        const learnedTags = this.applyLearnedPatterns(signal, tagSignals);
        assignments.push(...learnedTags);
      }

      // Detect context from tags
      const contextDetected = this.detectContextFromTags(assignments);

      // Generate suggestions
      const suggestions = this.config.contextual.enable_suggestions
        ? await this.generateSuggestions(signal, assignments, tagSignals)
        : undefined;

      const processingTime = Date.now() - startTime;

      const result: TaggingResult = {
        signal_id: signalId,
        tags: assignments,
        confidence: this.calculateOverallConfidence(assignments),
        processing_time_ms: processingTime,
        suggestions,
        context_detected: contextDetected
      };

      // Store assignments
      this.signalTags.set(signalId, new Set(assignments.map(a => a.tag.id)));
      this.tagAssignments.set(signalId, assignments);

      // Update statistics
      this.updateStatistics(result);

      // Cache result
      if (this.config.performance.enable_caching) {
        this.tagCache.set(signalId, result);
      }

      // Emit event
      this.emit('signal-tagged', { signal_id: signalId, tags: assignments.length });

      // Performance check
      if (processingTime > this.config.performance.max_processing_time_ms) {
        console.warn(`[AutoTagger] Slow tagging: ${processingTime}ms for signal ${signalId}`);
      }

      return result;
    } catch (error) {
      console.error(`[AutoTagger] Failed to tag signal ${signalId}:`, error);
      throw error;
    }
  }

  /**
   * Batch tag multiple signals in parallel
   */
  async batchTag(request: BatchTaggingRequest): Promise<BatchTaggingResult> {
    const startTime = Date.now();
    const { signal_ids, mode, context_hint, max_parallel = 10 } = request;

    const results = new Map<string, TaggingResult>();
    const errors = new Map<string, Error>();

    // Process in batches for performance
    const batchSize = max_parallel;
    for (let i = 0; i < signal_ids.length; i += batchSize) {
      const batch = signal_ids.slice(i, i + batchSize);

      await Promise.allSettled(
        batch.map(async (signalId) => {
          try {
            // This is a simplified version - in production, you'd fetch the actual signal
            const signal: ContextualSignal = {
              id: signalId,
              scope: context_hint || {},
              timestamp: new Date().toISOString(),
              source: 'manual',
              content: {}
            };

            if (mode === 'revalidate') {
              this.tagCache.delete(signalId);
            }

            const result = await this.tagSignal(signal, context_hint);
            results.set(signalId, result);
          } catch (error) {
            errors.set(signalId, error as Error);
          }
        })
      );
    }

    const processingTime = Date.now() - startTime;
    const successful = results.size;
    const failed = errors.size;

    const avgConfidence =
      Array.from(results.values()).reduce((sum, r) => sum + r.confidence, 0) / successful || 0;

    return {
      total: signal_ids.length,
      processed: successful + failed,
      successful,
      failed,
      results,
      errors,
      processing_time_ms: processingTime,
      average_confidence: avgConfidence
    };
  }

  /**
   * Create a new tag
   */
  async createTag(
    name: string,
    type: TagType,
    category: TagCategory,
    source: TagSource = 'manual',
    metadata?: Tag['metadata']
  ): Promise<Tag> {
    // Check if tag already exists
    const existingId = this.tagsByName.get(name.toLowerCase());
    if (existingId) {
      return this.tagRegistry.get(existingId)!;
    }

    const tag: Tag = {
      id: this.generateTagId(name),
      name,
      type,
      category,
      confidence: source === 'manual' ? 1.0 : 0.8,
      source,
      metadata,
      created_at: new Date(),
      usage_count: 0
    };

    this.tagRegistry.set(tag.id, tag);
    this.tagsByName.set(name.toLowerCase(), tag.id);

    this.emit('tag-created', { tag });

    return tag;
  }

  /**
   * Record a tag correction (for learning)
   */
  async correctTags(
    signalId: string,
    originalTags: string[],
    correctedTags: string[],
    context?: ContextScope,
    feedback?: string
  ): Promise<void> {
    const correction: TagCorrection = {
      signal_id: signalId,
      timestamp: new Date(),
      action: 'modified',
      original_tags: originalTags,
      corrected_tags: correctedTags,
      context,
      user_feedback: feedback
    };

    this.corrections.push(correction);

    // Learn from correction if enabled
    if (this.config.learning.enabled) {
      await this.learnFromCorrection(correction);
    }

    // Update statistics
    this.statistics.correction_rate =
      this.corrections.length / (this.statistics.total_assignments || 1);

    this.emit('tags-corrected', { signal_id: signalId, correction });
  }

  /**
   * Query tags
   */
  async queryTags(query: TagQuery): Promise<TagQueryResult> {
    const startTime = Date.now();
    let tags = Array.from(this.tagRegistry.values());

    // Apply filters
    if (query.text) {
      const searchText = query.text.toLowerCase();
      tags = tags.filter(
        (t) =>
          t.name.toLowerCase().includes(searchText) ||
          t.metadata?.description?.toLowerCase().includes(searchText) ||
          t.metadata?.aliases?.some((a) => a.toLowerCase().includes(searchText))
      );
    }

    if (query.types) {
      tags = tags.filter((t) => query.types!.includes(t.type));
    }

    if (query.categories) {
      tags = tags.filter((t) => query.categories!.includes(t.category));
    }

    if (query.sources) {
      tags = tags.filter((t) => query.sources!.includes(t.source));
    }

    if (query.min_confidence !== undefined) {
      tags = tags.filter((t) => t.confidence >= query.min_confidence!);
    }

    if (query.created_after) {
      tags = tags.filter((t) => t.created_at >= query.created_after!);
    }

    if (query.created_before) {
      tags = tags.filter((t) => t.created_at <= query.created_before!);
    }

    if (query.used_by_signal) {
      const signalTagIds = this.signalTags.get(query.used_by_signal);
      if (signalTagIds) {
        tags = tags.filter((t) => signalTagIds.has(t.id));
      } else {
        tags = [];
      }
    }

    // Apply limit
    if (query.limit) {
      tags = tags.slice(0, query.limit);
    }

    const processingTime = Date.now() - startTime;

    return {
      tags,
      total: tags.length,
      query,
      processing_time_ms: processingTime
    };
  }

  /**
   * Get tags for a specific signal
   */
  getTagsForSignal(signalId: string): Tag[] {
    const assignments = this.tagAssignments.get(signalId);
    return assignments ? assignments.map((a) => a.tag) : [];
  }

  /**
   * Get statistics
   */
  getStatistics(): TagStatistics {
    return { ...this.statistics };
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.tagCache.clear();
    this.emit('cache-cleared');
  }

  // === Private Methods ===

  private mergeConfig(partial?: Partial<AutoTaggerConfig>): AutoTaggerConfig {
    return {
      contextual: {
        venture_weight: 1.5,
        project_weight: 1.3,
        stakeholder_weight: 1.2,
        entity_weight: 1.0,
        historical_weight: 0.8,
        min_confidence_threshold: 0.6,
        max_tags_per_signal: 10,
        enable_learning: true,
        enable_suggestions: true,
        ...partial?.contextual
      },
      performance: {
        max_processing_time_ms: 50,
        enable_caching: true,
        cache_ttl_minutes: 60,
        batch_size: 100,
        ...partial?.performance
      },
      entity_extraction: {
        min_confidence: 0.7,
        extract_people: true,
        extract_projects: true,
        extract_decisions: true,
        extract_blockers: true,
        extract_commitments: true,
        ...partial?.entity_extraction
      },
      learning: {
        enabled: true,
        min_correction_count: 3,
        pattern_detection_window_days: 30,
        auto_apply_learned_patterns: true,
        ...partial?.learning
      },
      validation: {
        enabled: true,
        strict_mode: false,
        validate_duplicates: true,
        validate_hierarchy: true,
        ...partial?.validation
      }
    };
  }

  private async extractTagSignals(
    signal: ContextualSignal | StreamSignal,
    contextHint?: ContextScope
  ): Promise<TagSignal[]> {
    const signals: TagSignal[] = [];

    // Extract from context scope
    const scope = 'scope' in signal ? signal.scope : contextHint;
    if (scope) {
      if (scope.venture) {
        signals.push({
          type: 'context_detected',
          value: `venture:${scope.venture}`,
          confidence: 0.9,
          weight: this.config.contextual.venture_weight
        });
      }

      if (scope.project) {
        signals.push({
          type: 'context_detected',
          value: `project:${scope.project}`,
          confidence: 0.85,
          weight: this.config.contextual.project_weight
        });
      }

      if (scope.stakeholder) {
        signals.push({
          type: 'context_detected',
          value: `stakeholder:${scope.stakeholder}`,
          confidence: 0.8,
          weight: this.config.contextual.stakeholder_weight
        });
      }
    }

    // Extract from entities
    const entities = this.getEntities(signal);
    for (const entity of entities) {
      if (entity.confidence >= this.config.entity_extraction.min_confidence) {
        signals.push({
          type: 'entity_extracted',
          value: `${entity.type}:${entity.value}`,
          confidence: entity.confidence,
          weight: this.config.contextual.entity_weight
        });
      }
    }

    // Extract from content
    const content = this.getContent(signal);
    if (content) {
      const keywords = this.extractKeywords(content);
      keywords.forEach((keyword) => {
        signals.push({
          type: 'keyword_match',
          value: keyword,
          confidence: 0.7,
          weight: 1.0
        });
      });
    }

    return signals;
  }

  private calculateTagScores(signals: TagSignal[]): Map<string, number> {
    const scores = new Map<string, number>();

    for (const signal of signals) {
      // Parse signal value (format: "type:value")
      const parts = signal.value.split(':');
      const tagName = parts.length > 1 ? parts[1] : signal.value;

      // Find matching tags
      const tagId = this.tagsByName.get(tagName.toLowerCase());
      if (tagId) {
        const currentScore = scores.get(tagId) || 0;
        const signalScore = signal.confidence * signal.weight;
        scores.set(tagId, currentScore + signalScore);
      }
    }

    return scores;
  }

  private selectTags(scores: Map<string, number>, signals: TagSignal[]): TagAssignment[] {
    const assignments: TagAssignment[] = [];

    // Convert scores to assignments
    const sortedTags = Array.from(scores.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, this.config.contextual.max_tags_per_signal);

    for (const [tagId, score] of sortedTags) {
      const tag = this.tagRegistry.get(tagId);
      if (!tag) continue;

      // Normalize confidence
      const confidence = Math.min(score / 2.0, 1.0);

      // Only include if above threshold
      if (confidence >= this.config.contextual.min_confidence_threshold) {
        const relevantSignals = signals.filter((s) => s.value.includes(tag.name));

        assignments.push({
          tag,
          confidence,
          reasoning: this.buildReasoning(tag, relevantSignals, confidence),
          signals: relevantSignals,
          can_override: true
        });

        // Update tag usage
        tag.usage_count++;
        tag.last_used = new Date();
      }
    }

    return assignments;
  }

  private applyLearnedPatterns(
    signal: ContextualSignal | StreamSignal,
    tagSignals: TagSignal[]
  ): TagAssignment[] {
    const assignments: TagAssignment[] = [];

    for (const pattern of this.patterns.values()) {
      if (this.patternMatches(pattern, signal, tagSignals)) {
        for (const tagId of pattern.resulting_tags) {
          const tag = this.tagRegistry.get(tagId);
          if (tag) {
            assignments.push({
              tag,
              confidence: pattern.confidence * pattern.accuracy,
              reasoning: `Learned pattern: ${pattern.description}`,
              signals: [],
              can_override: true
            });
          }
        }
      }
    }

    return assignments;
  }

  private patternMatches(
    pattern: TagPattern,
    signal: ContextualSignal | StreamSignal,
    tagSignals: TagSignal[]
  ): boolean {
    // Simple pattern matching - can be enhanced
    let matchedConditions = 0;

    for (const condition of pattern.trigger_conditions) {
      if (condition.type === 'content') {
        const content = this.getContent(signal);
        if (content && new RegExp(condition.matcher).test(content)) {
          matchedConditions++;
        }
      } else if (condition.type === 'entity') {
        const entities = this.getEntities(signal);
        if (entities.some((e) => e.value === condition.matcher)) {
          matchedConditions++;
        }
      }
    }

    // Pattern matches if majority of conditions match
    return matchedConditions >= pattern.trigger_conditions.length * 0.6;
  }

  private detectContextFromTags(assignments: TagAssignment[]): ContextScope | undefined {
    const scope: ContextScope = {};

    for (const assignment of assignments) {
      const tag = assignment.tag;

      if (tag.type === 'venture') {
        scope.venture = tag.name as any;
      } else if (tag.type === 'project') {
        scope.project = tag.name;
      } else if (tag.type === 'stakeholder') {
        scope.stakeholder = tag.name;
      }
    }

    return Object.keys(scope).length > 0 ? scope : undefined;
  }

  private async generateSuggestions(
    signal: ContextualSignal | StreamSignal,
    assignments: TagAssignment[],
    tagSignals: TagSignal[]
  ): Promise<any[]> {
    // Stub for suggestions - would use ML/patterns
    return [];
  }

  private calculateOverallConfidence(assignments: TagAssignment[]): number {
    if (assignments.length === 0) return 0;

    const sum = assignments.reduce((acc, a) => acc + a.confidence, 0);
    return sum / assignments.length;
  }

  private async learnFromCorrection(correction: TagCorrection): Promise<void> {
    // Check if we have enough corrections to learn a pattern
    const recentCorrections = this.corrections.filter(
      (c) =>
        new Date(c.timestamp).getTime() >
        Date.now() - this.config.learning.pattern_detection_window_days * 24 * 60 * 60 * 1000
    );

    if (recentCorrections.length >= this.config.learning.min_correction_count) {
      // Detect patterns in corrections
      // This is simplified - real implementation would use more sophisticated ML
      console.log(`[AutoTagger] Learning from ${recentCorrections.length} corrections`);
      this.statistics.learning_patterns++;
    }
  }

  private buildReasoning(tag: Tag, signals: TagSignal[], confidence: number): string {
    const reasons: string[] = [];

    const byType = new Map<string, number>();
    signals.forEach((s) => {
      byType.set(s.type, (byType.get(s.type) || 0) + 1);
    });

    for (const [type, count] of byType.entries()) {
      reasons.push(`${count} ${type.replace('_', ' ')} signal(s)`);
    }

    return `${tag.name} (${Math.round(confidence * 100)}%): ${reasons.join(', ')}`;
  }

  private getEntities(signal: ContextualSignal | StreamSignal): ExtractedEntity[] {
    if ('content' in signal && signal.content) {
      return (signal as StreamSignal).content.entities || [];
    }
    if ('extracted_entities' in signal && signal.extracted_entities) {
      // Convert to ExtractedEntity format
      const entities: ExtractedEntity[] = [];
      const extracted = (signal as ContextualSignal).extracted_entities!;

      extracted.people?.forEach((p) =>
        entities.push({ type: 'person', value: p, confidence: 0.8 })
      );
      extracted.projects?.forEach((p) =>
        entities.push({ type: 'project', value: p, confidence: 0.8 })
      );
      extracted.decisions?.forEach((d) =>
        entities.push({ type: 'decision', value: d, confidence: 0.8 })
      );
      extracted.blockers?.forEach((b) =>
        entities.push({ type: 'blocker', value: b, confidence: 0.8 })
      );
      extracted.commitments?.forEach((c) =>
        entities.push({ type: 'commitment', value: c, confidence: 0.8 })
      );

      return entities;
    }
    return [];
  }

  private getContent(signal: ContextualSignal | StreamSignal): string | undefined {
    if ('content' in signal && signal.content) {
      return (signal as StreamSignal).content.text;
    }
    if ('content' in signal && typeof signal.content === 'string') {
      return signal.content;
    }
    return undefined;
  }

  private extractKeywords(text: string): string[] {
    // Simple keyword extraction - would use NLP in production
    const words = text
      .toLowerCase()
      .split(/\W+/)
      .filter((w) => w.length > 3);

    // Remove common words
    const stopWords = new Set(['this', 'that', 'with', 'from', 'have', 'were', 'been']);
    return words.filter((w) => !stopWords.has(w)).slice(0, 10);
  }

  private updateStatistics(result: TaggingResult): void {
    this.statistics.total_assignments++;

    result.tags.forEach((assignment) => {
      const tag = assignment.tag;

      this.statistics.tags_by_type.set(
        tag.type,
        (this.statistics.tags_by_type.get(tag.type) || 0) + 1
      );

      this.statistics.tags_by_category.set(
        tag.category,
        (this.statistics.tags_by_category.get(tag.category) || 0) + 1
      );

      this.statistics.tags_by_source.set(
        tag.source,
        (this.statistics.tags_by_source.get(tag.source) || 0) + 1
      );
    });

    // Update average confidence
    const totalConfidence = this.statistics.average_confidence * (this.statistics.total_assignments - 1) + result.confidence;
    this.statistics.average_confidence = totalConfidence / this.statistics.total_assignments;
  }

  private initializeStatistics(): TagStatistics {
    return {
      total_tags: 0,
      tags_by_type: new Map(),
      tags_by_category: new Map(),
      tags_by_source: new Map(),
      most_used_tags: [],
      least_used_tags: [],
      average_confidence: 0,
      total_assignments: 0,
      correction_rate: 0,
      learning_patterns: 0
    };
  }

  private loadBuiltInTags(): void {
    // Load venture tags
    const ventures = ['sunlink', 'voicelens', 'eesystem', 'forge', 'ubiquity', 'integraite', 'prompted'];
    ventures.forEach((v) => {
      this.createTag(v, 'venture', 'context', 'auto');
    });

    // Update statistics
    this.statistics.total_tags = this.tagRegistry.size;
  }

  private generateTagId(name: string): string {
    return crypto.createHash('sha256').update(name.toLowerCase()).digest('hex').substring(0, 12);
  }
}
