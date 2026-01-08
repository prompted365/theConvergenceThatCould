/**
 * Tag Suggester
 *
 * ML-based tag suggestions with learning from user behavior
 * Suggests tags based on:
 * - Similar content patterns
 * - Historical tagging patterns
 * - Context similarity
 * - User corrections
 */

import { EventEmitter } from 'events';
import {
  Tag,
  TagSuggestion,
  TagSuggestionBasis,
  TagCorrection,
  TagPattern
} from './types.js';
import { ContextScope, ContextualSignal } from '../context/ContextPersistence.js';
import { StreamSignal } from '../correlate/types.js';

export class TagSuggester extends EventEmitter {
  private corrections: TagCorrection[] = [];
  private patterns: Map<string, TagPattern> = new Map();
  private suggestionHistory: Map<string, SuggestionHistoryEntry> = new Map();
  private contentSimilarityCache: Map<string, Map<string, number>> = new Map();

  constructor() {
    super();
  }

  /**
   * Generate tag suggestions for a signal
   */
  async generateSuggestions(
    signal: ContextualSignal | StreamSignal,
    currentTags: Tag[],
    availableTags: Tag[]
  ): Promise<TagSuggestion[]> {
    const suggestions: TagSuggestion[] = [];

    // 1. Suggest based on similar content
    const contentBased = await this.suggestFromSimilarContent(signal, availableTags, currentTags);
    suggestions.push(...contentBased);

    // 2. Suggest based on context patterns
    const contextBased = await this.suggestFromContext(signal, availableTags, currentTags);
    suggestions.push(...contextBased);

    // 3. Suggest based on learned patterns
    const patternBased = await this.suggestFromPatterns(signal, availableTags, currentTags);
    suggestions.push(...patternBased);

    // 4. Suggest based on user history
    const historyBased = await this.suggestFromHistory(signal, availableTags, currentTags);
    suggestions.push(...historyBased);

    // Deduplicate and sort by confidence
    const deduped = this.dedupeSuggestions(suggestions);
    const sorted = deduped.sort((a, b) => b.confidence - a.confidence);

    // Take top 5 suggestions
    return sorted.slice(0, 5);
  }

  /**
   * Learn from user corrections
   */
  async learnFromCorrection(correction: TagCorrection): Promise<void> {
    this.corrections.push(correction);

    // Detect patterns from corrections
    await this.detectPatternsFromCorrections();

    this.emit('correction-learned', { correction });
  }

  /**
   * Get suggestion statistics
   */
  getStatistics(): {
    total_suggestions: number;
    accepted: number;
    rejected: number;
    acceptance_rate: number;
    learned_patterns: number;
  } {
    let accepted = 0;
    let rejected = 0;

    this.suggestionHistory.forEach((entry) => {
      if (entry.accepted) accepted++;
      if (entry.rejected) rejected++;
    });

    const total = accepted + rejected;
    const acceptance_rate = total > 0 ? accepted / total : 0;

    return {
      total_suggestions: this.suggestionHistory.size,
      accepted,
      rejected,
      acceptance_rate,
      learned_patterns: this.patterns.size
    };
  }

  /**
   * Record suggestion acceptance/rejection
   */
  recordSuggestionFeedback(
    signalId: string,
    tagId: string,
    accepted: boolean
  ): void {
    const key = `${signalId}:${tagId}`;
    const entry = this.suggestionHistory.get(key) || {
      signal_id: signalId,
      tag_id: tagId,
      timestamp: new Date(),
      accepted: false,
      rejected: false
    };

    if (accepted) {
      entry.accepted = true;
    } else {
      entry.rejected = true;
    }

    this.suggestionHistory.set(key, entry);

    this.emit('suggestion-feedback', { signalId, tagId, accepted });
  }

  /**
   * Get most accurate patterns
   */
  getBestPatterns(minAccuracy = 0.7): TagPattern[] {
    return Array.from(this.patterns.values())
      .filter((p) => p.accuracy >= minAccuracy)
      .sort((a, b) => b.accuracy - a.accuracy);
  }

  // === Private Methods ===

  private async suggestFromSimilarContent(
    signal: ContextualSignal | StreamSignal,
    availableTags: Tag[],
    currentTags: Tag[]
  ): Promise<TagSuggestion[]> {
    const suggestions: TagSuggestion[] = [];
    const content = this.getContent(signal);
    if (!content) return suggestions;

    // Find tags used on similar content
    // This is simplified - production would use embeddings or TF-IDF
    const currentTagIds = new Set(currentTags.map((t) => t.id));

    for (const tag of availableTags) {
      if (currentTagIds.has(tag.id)) continue;

      // Calculate simple similarity based on keywords
      const similarity = this.calculateContentSimilarity(content, tag);

      if (similarity > 0.6) {
        suggestions.push({
          tag,
          confidence: similarity,
          reasoning: `Similar content pattern detected`,
          based_on: [
            {
              type: 'similar_content',
              evidence: `Content similarity: ${Math.round(similarity * 100)}%`,
              weight: 1.0
            }
          ]
        });
      }
    }

    return suggestions;
  }

  private async suggestFromContext(
    signal: ContextualSignal | StreamSignal,
    availableTags: Tag[],
    currentTags: Tag[]
  ): Promise<TagSuggestion[]> {
    const suggestions: TagSuggestion[] = [];
    const context = this.getContext(signal);
    if (!context) return suggestions;

    const currentTagIds = new Set(currentTags.map((t) => t.id));

    for (const tag of availableTags) {
      if (currentTagIds.has(tag.id)) continue;

      // Check if tag aligns with context
      const alignment = this.checkContextAlignment(tag, context);

      if (alignment.aligned) {
        suggestions.push({
          tag,
          confidence: alignment.confidence,
          reasoning: alignment.reason,
          based_on: [
            {
              type: 'same_context',
              evidence: alignment.evidence,
              weight: 1.2
            }
          ]
        });
      }
    }

    return suggestions;
  }

  private async suggestFromPatterns(
    signal: ContextualSignal | StreamSignal,
    availableTags: Tag[],
    currentTags: Tag[]
  ): Promise<TagSuggestion[]> {
    const suggestions: TagSuggestion[] = [];
    const content = this.getContent(signal);
    if (!content) return suggestions;

    const currentTagIds = new Set(currentTags.map((t) => t.id));

    for (const pattern of this.patterns.values()) {
      // Check if pattern matches signal
      if (!this.patternMatchesSignal(pattern, signal)) continue;

      // Suggest tags from pattern
      for (const tagId of pattern.resulting_tags) {
        if (currentTagIds.has(tagId)) continue;

        const tag = availableTags.find((t) => t.id === tagId);
        if (!tag) continue;

        suggestions.push({
          tag,
          confidence: pattern.confidence * pattern.accuracy,
          reasoning: `Learned pattern: ${pattern.description}`,
          based_on: [
            {
              type: 'frequent_pattern',
              evidence: `Pattern accuracy: ${Math.round(pattern.accuracy * 100)}%, occurrences: ${pattern.occurrences}`,
              weight: 1.3
            }
          ]
        });
      }
    }

    return suggestions;
  }

  private async suggestFromHistory(
    signal: ContextualSignal | StreamSignal,
    availableTags: Tag[],
    currentTags: Tag[]
  ): Promise<TagSuggestion[]> {
    const suggestions: TagSuggestion[] = [];
    const context = this.getContext(signal);
    if (!context) return suggestions;

    // Find tags frequently used in similar contexts
    const tagUsageInContext = new Map<string, number>();

    this.corrections.forEach((correction) => {
      if (this.contextsMatch(correction.context, context)) {
        correction.corrected_tags.forEach((tagId) => {
          tagUsageInContext.set(tagId, (tagUsageInContext.get(tagId) || 0) + 1);
        });
      }
    });

    const currentTagIds = new Set(currentTags.map((t) => t.id));

    for (const [tagId, count] of tagUsageInContext.entries()) {
      if (currentTagIds.has(tagId)) continue;

      const tag = availableTags.find((t) => t.id === tagId);
      if (!tag) continue;

      const confidence = Math.min(count / 10, 0.9); // Cap at 0.9

      suggestions.push({
        tag,
        confidence,
        reasoning: `Frequently used in similar contexts`,
        based_on: [
          {
            type: 'user_history',
            evidence: `Used ${count} times in similar contexts`,
            weight: 1.1
          }
        ]
      });
    }

    return suggestions;
  }

  private async detectPatternsFromCorrections(): Promise<void> {
    // Group corrections by context
    const contextGroups = new Map<string, TagCorrection[]>();

    this.corrections.forEach((correction) => {
      const contextKey = this.getContextKey(correction.context);
      if (!contextGroups.has(contextKey)) {
        contextGroups.set(contextKey, []);
      }
      contextGroups.get(contextKey)!.push(correction);
    });

    // Detect patterns in each context group
    for (const [contextKey, corrections] of contextGroups.entries()) {
      if (corrections.length < 3) continue; // Need at least 3 samples

      // Find frequently added tags
      const tagFreq = new Map<string, number>();
      corrections.forEach((c) => {
        c.corrected_tags.forEach((tagId) => {
          if (!c.original_tags.includes(tagId)) {
            // Tag was added
            tagFreq.set(tagId, (tagFreq.get(tagId) || 0) + 1);
          }
        });
      });

      // Create patterns for frequently added tags
      for (const [tagId, freq] of tagFreq.entries()) {
        const accuracy = freq / corrections.length;

        if (accuracy >= 0.5) {
          // Pattern is significant
          const patternId = `pattern_${contextKey}_${tagId}`;

          const pattern: TagPattern = {
            pattern_id: patternId,
            description: `Auto-add ${tagId} in ${contextKey} context`,
            trigger_conditions: [
              {
                type: 'context',
                matcher: contextKey,
                weight: 1.0
              }
            ],
            resulting_tags: [tagId],
            confidence: 0.8,
            occurrences: freq,
            last_seen: new Date(),
            accuracy
          };

          this.patterns.set(patternId, pattern);
        }
      }
    }
  }

  private dedupeSuggestions(suggestions: TagSuggestion[]): TagSuggestion[] {
    const seen = new Map<string, TagSuggestion>();

    suggestions.forEach((suggestion) => {
      const existing = seen.get(suggestion.tag.id);
      if (!existing || suggestion.confidence > existing.confidence) {
        seen.set(suggestion.tag.id, suggestion);
      }
    });

    return Array.from(seen.values());
  }

  private calculateContentSimilarity(content: string, tag: Tag): number {
    // Simple keyword-based similarity
    // Production would use embeddings or proper NLP
    const contentLower = content.toLowerCase();
    const tagName = tag.name.toLowerCase();

    let score = 0;

    // Exact match
    if (contentLower.includes(tagName)) {
      score += 0.8;
    }

    // Partial match
    const tagWords = tagName.split(/\s+/);
    const matchedWords = tagWords.filter((w) => contentLower.includes(w));
    score += (matchedWords.length / tagWords.length) * 0.5;

    // Check aliases
    if (tag.metadata?.aliases) {
      const aliasMatches = tag.metadata.aliases.filter((a) => contentLower.includes(a.toLowerCase()));
      score += (aliasMatches.length / tag.metadata.aliases.length) * 0.3;
    }

    return Math.min(score, 1.0);
  }

  private checkContextAlignment(
    tag: Tag,
    context: ContextScope
  ): { aligned: boolean; confidence: number; reason: string; evidence: string } {
    // Venture tags must match venture
    if (tag.type === 'venture') {
      if (context.venture && tag.name === context.venture) {
        return {
          aligned: true,
          confidence: 0.95,
          reason: 'Venture tag matches context',
          evidence: `Tag "${tag.name}" matches venture "${context.venture}"`
        };
      }
      return { aligned: false, confidence: 0, reason: '', evidence: '' };
    }

    // Project tags should align
    if (tag.type === 'project' && context.project) {
      if (tag.name === context.project) {
        return {
          aligned: true,
          confidence: 0.9,
          reason: 'Project tag matches context',
          evidence: `Tag "${tag.name}" matches project "${context.project}"`
        };
      }
    }

    // Stakeholder tags
    if (tag.type === 'stakeholder' && context.stakeholder) {
      if (tag.name === context.stakeholder) {
        return {
          aligned: true,
          confidence: 0.85,
          reason: 'Stakeholder tag matches context',
          evidence: `Tag "${tag.name}" matches stakeholder "${context.stakeholder}"`
        };
      }
    }

    return { aligned: false, confidence: 0, reason: '', evidence: '' };
  }

  private patternMatchesSignal(
    pattern: TagPattern,
    signal: ContextualSignal | StreamSignal
  ): boolean {
    // Check if pattern's trigger conditions match signal
    const content = this.getContent(signal);
    const context = this.getContext(signal);

    for (const condition of pattern.trigger_conditions) {
      if (condition.type === 'content' && content) {
        if (typeof condition.matcher === 'string') {
          if (content.toLowerCase().includes(condition.matcher.toLowerCase())) {
            return true;
          }
        } else if (condition.matcher instanceof RegExp) {
          if (condition.matcher.test(content)) {
            return true;
          }
        }
      }

      if (condition.type === 'context' && context) {
        const contextKey = this.getContextKey(context);
        if (contextKey === condition.matcher) {
          return true;
        }
      }
    }

    return false;
  }

  private contextsMatch(ctx1?: ContextScope, ctx2?: ContextScope): boolean {
    if (!ctx1 || !ctx2) return false;

    return (
      ctx1.venture === ctx2.venture &&
      ctx1.project === ctx2.project &&
      ctx1.stakeholder === ctx2.stakeholder
    );
  }

  private getContextKey(context?: ContextScope): string {
    if (!context) return 'global';

    return [context.venture || 'no-venture', context.project || 'no-project', context.stakeholder || 'no-stakeholder'].join(':');
  }

  private getContent(signal: ContextualSignal | StreamSignal): string | undefined {
    if ('content' in signal) {
      if (typeof signal.content === 'string') {
        return signal.content;
      }
      if (typeof signal.content === 'object' && 'text' in signal.content) {
        return (signal.content as any).text;
      }
    }
    return undefined;
  }

  private getContext(signal: ContextualSignal | StreamSignal): ContextScope | undefined {
    if ('scope' in signal) {
      return signal.scope;
    }
    if ('context' in signal && 'scope' in signal.context) {
      return (signal.context as any).scope;
    }
    return undefined;
  }
}

interface SuggestionHistoryEntry {
  signal_id: string;
  tag_id: string;
  timestamp: Date;
  accepted: boolean;
  rejected: boolean;
}
