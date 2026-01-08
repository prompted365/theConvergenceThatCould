/**
 * Contextual Tagger
 *
 * Context-aware tagging that uses multiple signals to determine
 * venture/project/stakeholder context with high confidence
 *
 * Uses:
 * - ContextDetector for screen-based context detection
 * - EntityExtractor for entity-based context
 * - Historical patterns for learned context
 * - Correlation signals for cross-stream context
 */

import { EventEmitter } from 'events';
import {
  Tag,
  TagType,
  ContextualTaggingConfig,
  ContextualTaggingResult,
  ContextTaggingReasoning,
  TagSignal
} from './types.js';
import { ContextScope, Venture } from '../context/ContextPersistence.js';
import { ContextDetector, ContextDetectionResult } from '../screenpipe/ContextDetector.js';
import { EntityExtractor, EntityExtractionResult } from '../screenpipe/EntityExtractor.js';
import { StreamSignal } from '../correlate/types.js';

export class ContextualTagger extends EventEmitter {
  private config: ContextualTaggingConfig;
  private contextDetector: ContextDetector;
  private entityExtractor: EntityExtractor;
  private contextHistory: Map<string, ContextHistoryEntry> = new Map();

  constructor(config?: Partial<ContextualTaggingConfig>) {
    super();
    this.config = this.mergeConfig(config);
    this.contextDetector = new ContextDetector();
    this.entityExtractor = new EntityExtractor();
  }

  /**
   * Detect context from a signal and generate contextual tags
   */
  async detectContextualTags(
    signal: StreamSignal,
    existingTags?: Tag[]
  ): Promise<ContextualTaggingResult> {
    const reasoning: ContextTaggingReasoning = {
      venture_signals: [],
      project_signals: [],
      stakeholder_signals: [],
      entity_signals: [],
      confidence_breakdown: new Map()
    };

    // 1. Detect context from screen/content
    const contextDetection = await this.detectFromContent(signal);
    if (contextDetection) {
      reasoning.venture_signals.push(...this.extractVentureSignals(contextDetection));
      reasoning.project_signals.push(...this.extractProjectSignals(contextDetection));
    }

    // 2. Extract entities for additional context
    const entities = await this.extractEntitiesFromSignal(signal);
    if (entities) {
      reasoning.entity_signals.push(...this.extractEntitySignals(entities));
      reasoning.stakeholder_signals.push(...this.extractStakeholderSignals(entities));
      reasoning.project_signals.push(...this.extractProjectSignalsFromEntities(entities));
    }

    // 3. Use historical context
    const historical = this.getHistoricalContext(signal);
    if (historical) {
      this.mergeHistoricalContext(reasoning, historical);
    }

    // 4. Derive primary context
    const primaryContext = this.derivePrimaryContext(reasoning);
    const contextConfidence = this.calculateContextConfidence(reasoning);

    // 5. Generate suggested tags based on context
    const suggestedTags = await this.generateContextualTags(primaryContext, reasoning);

    // 6. Get inherited tags (from parent context)
    const inheritedTags = this.getInheritedTags(primaryContext, existingTags);

    // 7. Auto-assign high-confidence tags
    const autoAssignedTags = suggestedTags.filter(
      (t) => t.confidence >= this.config.min_confidence_threshold
    );

    // Update history
    if (primaryContext) {
      this.updateContextHistory(signal, primaryContext, contextConfidence);
    }

    return {
      primary_context: primaryContext,
      context_confidence: contextConfidence,
      suggested_tags: suggestedTags,
      inherited_tags: inheritedTags,
      auto_assigned_tags: autoAssignedTags,
      reasoning
    };
  }

  /**
   * Detect context switches (when user moves between ventures/projects)
   */
  async detectContextSwitch(
    previousContext: ContextScope | undefined,
    currentSignal: StreamSignal
  ): Promise<{
    switched: boolean;
    confidence: number;
    from?: ContextScope;
    to?: ContextScope;
  }> {
    const currentResult = await this.detectContextualTags(currentSignal);

    if (!previousContext || !currentResult.primary_context) {
      return {
        switched: false,
        confidence: 0
      };
    }

    // Use ContextDetector's switch detection
    const contextDetection = await this.detectFromContent(currentSignal);
    if (contextDetection) {
      const switched = await this.contextDetector.detectContextSwitch(
        previousContext,
        contextDetection
      );

      return {
        switched,
        confidence: contextDetection.confidence,
        from: previousContext,
        to: contextDetection.context
      };
    }

    return {
      switched: false,
      confidence: 0
    };
  }

  /**
   * Get the current active context based on recent signals
   */
  getCurrentContext(): ContextScope | undefined {
    return this.contextDetector.getCurrentContext();
  }

  /**
   * Validate if a tag is appropriate for a given context
   */
  validateTagForContext(tag: Tag, context: ContextScope): {
    valid: boolean;
    confidence: number;
    reasoning: string;
  } {
    let confidence = 0;
    const reasons: string[] = [];

    // Venture tags must match venture
    if (tag.type === 'venture') {
      if (context.venture && tag.name === context.venture) {
        confidence = 1.0;
        reasons.push('Venture tag matches context venture');
      } else {
        return {
          valid: false,
          confidence: 0,
          reasoning: 'Venture tag does not match context'
        };
      }
    }

    // Project tags should align with venture
    if (tag.type === 'project' && context.venture) {
      // Check if project belongs to venture (simplified)
      confidence = 0.7;
      reasons.push('Project tag in venture context');
    }

    // Stakeholder tags are generally valid
    if (tag.type === 'stakeholder') {
      confidence = 0.8;
      reasons.push('Stakeholder tag is context-aware');
    }

    return {
      valid: confidence > 0.5,
      confidence,
      reasoning: reasons.join(', ')
    };
  }

  // === Private Methods ===

  private mergeConfig(partial?: Partial<ContextualTaggingConfig>): ContextualTaggingConfig {
    return {
      venture_weight: 1.5,
      project_weight: 1.3,
      stakeholder_weight: 1.2,
      entity_weight: 1.0,
      historical_weight: 0.8,
      min_confidence_threshold: 0.6,
      max_tags_per_signal: 10,
      enable_learning: true,
      enable_suggestions: true,
      ...partial
    };
  }

  private async detectFromContent(signal: StreamSignal): Promise<ContextDetectionResult | undefined> {
    const content = signal.content.text;
    if (!content) return undefined;

    // Convert StreamSignal to format expected by ContextDetector
    const parsedContent = {
      cleaned_text: content,
      entities: signal.content.entities || [],
      timestamp: signal.timestamp,
      confidence: signal.metadata.confidence
    };

    return await this.contextDetector.detectContext(parsedContent);
  }

  private async extractEntitiesFromSignal(signal: StreamSignal): Promise<EntityExtractionResult | undefined> {
    const content = signal.content.text;
    if (!content) return undefined;

    return await this.entityExtractor.extractEntities(content);
  }

  private extractVentureSignals(detection: ContextDetectionResult): string[] {
    return detection.signals
      .filter((s) => s.type === 'venture_keyword' || s.type === 'url')
      .map((s) => s.value);
  }

  private extractProjectSignals(detection: ContextDetectionResult): string[] {
    return detection.signals
      .filter((s) => s.type === 'file_path' || s.type === 'window_title')
      .map((s) => s.value);
  }

  private extractEntitySignals(entities: EntityExtractionResult): string[] {
    const signals: string[] = [];

    entities.people.forEach((p) => signals.push(`person:${p.name}`));
    entities.projects.forEach((p) => signals.push(`project:${p.name}`));
    entities.decisions.forEach((d) => signals.push(`decision:${d.text.substring(0, 50)}`));
    entities.blockers.forEach((b) => signals.push(`blocker:${b.description.substring(0, 50)}`));

    return signals;
  }

  private extractStakeholderSignals(entities: EntityExtractionResult): string[] {
    return entities.people.map((p) => p.name);
  }

  private extractProjectSignalsFromEntities(entities: EntityExtractionResult): string[] {
    return entities.projects.map((p) => p.name);
  }

  private getHistoricalContext(signal: StreamSignal): ContextScope | undefined {
    // Look for recent context in similar signals
    const key = this.getSignalKey(signal);
    const history = this.contextHistory.get(key);

    if (history) {
      const ageMinutes = (Date.now() - history.last_seen.getTime()) / (1000 * 60);

      // Only use recent history (within 1 hour)
      if (ageMinutes < 60) {
        return history.context;
      }
    }

    return undefined;
  }

  private mergeHistoricalContext(
    reasoning: ContextTaggingReasoning,
    historical: ContextScope
  ): void {
    if (historical.venture) {
      reasoning.venture_signals.push(`historical:${historical.venture}`);
    }
    if (historical.project) {
      reasoning.project_signals.push(`historical:${historical.project}`);
    }
    if (historical.stakeholder) {
      reasoning.stakeholder_signals.push(`historical:${historical.stakeholder}`);
    }
  }

  private derivePrimaryContext(reasoning: ContextTaggingReasoning): ContextScope | undefined {
    const context: ContextScope = {};

    // Derive venture from signals
    if (reasoning.venture_signals.length > 0) {
      const ventures = this.extractVenturesFromSignals(reasoning.venture_signals);
      const topVenture = this.getMostFrequent(ventures);
      if (topVenture) {
        context.venture = topVenture as Venture;
        reasoning.confidence_breakdown.set('venture', ventures.length / reasoning.venture_signals.length);
      }
    }

    // Derive project from signals
    if (reasoning.project_signals.length > 0) {
      const projects = this.extractProjectsFromSignals(reasoning.project_signals);
      const topProject = this.getMostFrequent(projects);
      if (topProject) {
        context.project = topProject;
        reasoning.confidence_breakdown.set('project', projects.length / reasoning.project_signals.length);
      }
    }

    // Derive stakeholder from signals
    if (reasoning.stakeholder_signals.length > 0) {
      const stakeholders = reasoning.stakeholder_signals;
      const topStakeholder = this.getMostFrequent(stakeholders);
      if (topStakeholder) {
        context.stakeholder = topStakeholder;
        reasoning.confidence_breakdown.set('stakeholder', 1.0 / stakeholders.length);
      }
    }

    return Object.keys(context).length > 0 ? context : undefined;
  }

  private extractVenturesFromSignals(signals: string[]): string[] {
    const ventures: string[] = [];
    const ventureList = ['sunlink', 'voicelens', 'eesystem', 'forge', 'ubiquity', 'integraite', 'prompted'];

    signals.forEach((signal) => {
      const lower = signal.toLowerCase();
      ventureList.forEach((v) => {
        if (lower.includes(v)) {
          ventures.push(v);
        }
      });
    });

    return ventures;
  }

  private extractProjectsFromSignals(signals: string[]): string[] {
    const projects: string[] = [];

    signals.forEach((signal) => {
      // Extract project name from signal (simplified)
      const parts = signal.split(':');
      if (parts.length > 1 && parts[0] === 'project') {
        projects.push(parts[1]);
      }
    });

    return projects;
  }

  private getMostFrequent<T>(items: T[]): T | undefined {
    if (items.length === 0) return undefined;

    const freq = new Map<T, number>();
    items.forEach((item) => {
      freq.set(item, (freq.get(item) || 0) + 1);
    });

    let maxCount = 0;
    let mostFrequent: T | undefined;

    freq.forEach((count, item) => {
      if (count > maxCount) {
        maxCount = count;
        mostFrequent = item;
      }
    });

    return mostFrequent;
  }

  private calculateContextConfidence(reasoning: ContextTaggingReasoning): number {
    const weights = {
      venture: this.config.venture_weight,
      project: this.config.project_weight,
      stakeholder: this.config.stakeholder_weight,
      entity: this.config.entity_weight
    };

    let totalWeight = 0;
    let weightedSum = 0;

    reasoning.confidence_breakdown.forEach((confidence, key) => {
      const weight = (weights as any)[key] || 1.0;
      weightedSum += confidence * weight;
      totalWeight += weight;
    });

    return totalWeight > 0 ? weightedSum / totalWeight : 0;
  }

  private async generateContextualTags(
    context: ContextScope | undefined,
    reasoning: ContextTaggingReasoning
  ): Promise<Tag[]> {
    if (!context) return [];

    const tags: Tag[] = [];

    // Generate venture tag
    if (context.venture) {
      tags.push({
        id: `tag_venture_${context.venture}`,
        name: context.venture,
        type: 'venture',
        category: 'context',
        confidence: reasoning.confidence_breakdown.get('venture') || 0.8,
        source: 'auto',
        created_at: new Date(),
        usage_count: 0
      });
    }

    // Generate project tag
    if (context.project) {
      tags.push({
        id: `tag_project_${context.project}`,
        name: context.project,
        type: 'project',
        category: 'context',
        confidence: reasoning.confidence_breakdown.get('project') || 0.7,
        source: 'auto',
        created_at: new Date(),
        usage_count: 0
      });
    }

    // Generate stakeholder tag
    if (context.stakeholder) {
      tags.push({
        id: `tag_stakeholder_${context.stakeholder}`,
        name: context.stakeholder,
        type: 'stakeholder',
        category: 'people',
        confidence: reasoning.confidence_breakdown.get('stakeholder') || 0.7,
        source: 'auto',
        created_at: new Date(),
        usage_count: 0
      });
    }

    return tags;
  }

  private getInheritedTags(context: ContextScope | undefined, existingTags?: Tag[]): Tag[] {
    if (!context || !existingTags) return [];

    // Inherit tags from parent venture
    return existingTags.filter((tag) => {
      if (tag.type === 'venture' && context.venture && tag.name === context.venture) {
        return true;
      }
      return false;
    });
  }

  private updateContextHistory(
    signal: StreamSignal,
    context: ContextScope,
    confidence: number
  ): void {
    const key = this.getSignalKey(signal);

    const existing = this.contextHistory.get(key);
    if (existing) {
      existing.count++;
      existing.last_seen = new Date();
      existing.confidence = Math.max(existing.confidence, confidence);
    } else {
      this.contextHistory.set(key, {
        context,
        count: 1,
        first_seen: new Date(),
        last_seen: new Date(),
        confidence
      });
    }
  }

  private getSignalKey(signal: StreamSignal): string {
    // Generate a key based on signal source and location
    if (signal.context.location) {
      return `${signal.source}:${signal.context.location}`;
    }
    return `${signal.source}:${signal.id}`;
  }
}

interface ContextHistoryEntry {
  context: ContextScope;
  count: number;
  first_seen: Date;
  last_seen: Date;
  confidence: number;
}
