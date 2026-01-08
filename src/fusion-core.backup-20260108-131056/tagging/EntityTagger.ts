/**
 * Entity Tagger
 *
 * Specialized tagging based on extracted entities
 * Automatically tags signals with people, decisions, blockers, commitments
 */

import { EventEmitter } from 'events';
import { Tag, TagType, TagCategory } from './types.js';
import { EntityExtractor, EntityExtractionResult } from '../screenpipe/EntityExtractor.js';
import { ExtractedEntity } from '../correlate/types.js';

export class EntityTagger extends EventEmitter {
  private entityExtractor: EntityExtractor;
  private entityTagCache: Map<string, Tag> = new Map();

  constructor() {
    super();
    this.entityExtractor = new EntityExtractor();
  }

  /**
   * Extract entities from text and create tags
   */
  async tagFromEntities(text: string, context?: string): Promise<{
    tags: Tag[];
    entities: EntityExtractionResult;
  }> {
    // Extract entities
    const entities = await this.entityExtractor.extractEntities(text, context);

    // Convert entities to tags
    const tags: Tag[] = [];

    // People tags
    for (const person of entities.people) {
      const tag = await this.createPersonTag(person.name, person.confidence);
      tags.push(tag);
    }

    // Decision tags
    for (const decision of entities.decisions) {
      const tag = await this.createDecisionTag(decision.text, decision.confidence);
      tags.push(tag);
    }

    // Blocker tags
    for (const blocker of entities.blockers) {
      const tag = await this.createBlockerTag(blocker.description, blocker.confidence, blocker.severity);
      tags.push(tag);
    }

    // Commitment tags
    for (const commitment of entities.commitments) {
      const tag = await this.createCommitmentTag(commitment.description, commitment.confidence);
      tags.push(tag);
    }

    // Project tags
    for (const project of entities.projects) {
      const tag = await this.createProjectTag(project.name, project.confidence, project.type);
      tags.push(tag);
    }

    this.emit('entities-tagged', { count: tags.length, entities });

    return { tags, entities };
  }

  /**
   * Tag from pre-extracted entities
   */
  async tagFromExtractedEntities(entities: ExtractedEntity[]): Promise<Tag[]> {
    const tags: Tag[] = [];

    for (const entity of entities) {
      const cacheKey = `${entity.type}:${entity.value}`;

      // Check cache
      if (this.entityTagCache.has(cacheKey)) {
        tags.push(this.entityTagCache.get(cacheKey)!);
        continue;
      }

      // Create tag based on entity type
      let tag: Tag;

      switch (entity.type) {
        case 'person':
          tag = await this.createPersonTag(entity.value, entity.confidence);
          break;
        case 'project':
          tag = await this.createProjectTag(entity.value, entity.confidence, 'general');
          break;
        case 'decision':
          tag = await this.createDecisionTag(entity.value, entity.confidence);
          break;
        case 'blocker':
          tag = await this.createBlockerTag(entity.value, entity.confidence, 'medium');
          break;
        case 'commitment':
          tag = await this.createCommitmentTag(entity.value, entity.confidence);
          break;
        default:
          continue;
      }

      this.entityTagCache.set(cacheKey, tag);
      tags.push(tag);
    }

    return tags;
  }

  /**
   * Get all unique people tags
   */
  getPeopleTags(): Tag[] {
    return Array.from(this.entityTagCache.values()).filter((t) => t.type === 'stakeholder');
  }

  /**
   * Get all decision tags
   */
  getDecisionTags(): Tag[] {
    return Array.from(this.entityTagCache.values()).filter((t) => t.type === 'decision');
  }

  /**
   * Get all blocker tags
   */
  getBlockerTags(): Tag[] {
    return Array.from(this.entityTagCache.values()).filter((t) => t.type === 'blocker');
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.entityTagCache.clear();
  }

  // === Private Methods ===

  private async createPersonTag(name: string, confidence: number): Promise<Tag> {
    return {
      id: this.generateTagId(`person_${name}`),
      name,
      type: 'stakeholder',
      category: 'people',
      confidence,
      source: 'auto',
      metadata: {
        description: `Person: ${name}`,
        icon: '👤'
      },
      created_at: new Date(),
      usage_count: 0
    };
  }

  private async createDecisionTag(text: string, confidence: number): Promise<Tag> {
    // Create a short name from decision text
    const name = this.truncateText(text, 50);

    return {
      id: this.generateTagId(`decision_${text}`),
      name,
      type: 'decision',
      category: 'business',
      confidence,
      source: 'auto',
      metadata: {
        description: text,
        icon: '✅'
      },
      created_at: new Date(),
      usage_count: 0
    };
  }

  private async createBlockerTag(
    description: string,
    confidence: number,
    severity: string
  ): Promise<Tag> {
    const name = this.truncateText(description, 50);

    return {
      id: this.generateTagId(`blocker_${description}`),
      name,
      type: 'blocker',
      category: 'technical',
      confidence,
      source: 'auto',
      metadata: {
        description,
        icon: severity === 'critical' ? '🚨' : '⚠️',
        color: this.getSeverityColor(severity)
      },
      created_at: new Date(),
      usage_count: 0
    };
  }

  private async createCommitmentTag(description: string, confidence: number): Promise<Tag> {
    const name = this.truncateText(description, 50);

    return {
      id: this.generateTagId(`commitment_${description}`),
      name,
      type: 'commitment',
      category: 'business',
      confidence,
      source: 'auto',
      metadata: {
        description,
        icon: '🤝'
      },
      created_at: new Date(),
      usage_count: 0
    };
  }

  private async createProjectTag(
    name: string,
    confidence: number,
    projectType: string
  ): Promise<Tag> {
    return {
      id: this.generateTagId(`project_${name}`),
      name,
      type: 'project',
      category: 'context',
      confidence,
      source: 'auto',
      metadata: {
        description: `Project: ${name} (${projectType})`,
        icon: '📁'
      },
      created_at: new Date(),
      usage_count: 0
    };
  }

  private truncateText(text: string, maxLength: number): string {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength - 3) + '...';
  }

  private getSeverityColor(severity: string): string {
    const colors: Record<string, string> = {
      critical: '#ff0000',
      high: '#ff6600',
      medium: '#ffcc00',
      low: '#00cc00'
    };
    return colors[severity] || '#999999';
  }

  private generateTagId(base: string): string {
    const crypto = require('crypto');
    return crypto.createHash('sha256').update(base).digest('hex').substring(0, 12);
  }
}
