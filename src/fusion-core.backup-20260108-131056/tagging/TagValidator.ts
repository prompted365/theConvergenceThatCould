/**
 * Tag Validator
 *
 * Validates and cleans tags to ensure quality and consistency
 * Prevents duplicate tags, validates hierarchy, and enforces rules
 */

import { EventEmitter } from 'events';
import { Tag, TagType, TagCategory, TagValidationRule } from './types.js';

export class TagValidator extends EventEmitter {
  private existingTags: Map<string, Tag> = new Map();
  private nameIndex: Map<string, Set<string>> = new Map(); // lowercase name -> tag IDs

  constructor() {
    super();
  }

  /**
   * Validate a tag before creation/update
   */
  validateTag(tag: Tag, strictMode = false): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // 1. Validate name
    const nameValidation = this.validateName(tag.name, strictMode);
    if (!nameValidation.valid) {
      errors.push(...nameValidation.errors);
    }
    warnings.push(...nameValidation.warnings);

    // 2. Check for duplicates
    const dupeCheck = this.checkDuplicate(tag);
    if (dupeCheck.isDuplicate) {
      if (strictMode) {
        errors.push(`Duplicate tag: "${tag.name}" already exists as ${dupeCheck.existingId}`);
      } else {
        warnings.push(`Similar tag exists: "${tag.name}"`);
      }
    }

    // 3. Validate type and category alignment
    const typeValidation = this.validateTypeCategory(tag.type, tag.category);
    if (!typeValidation.valid) {
      errors.push(typeValidation.error!);
    }

    // 4. Validate confidence
    if (tag.confidence < 0 || tag.confidence > 1) {
      errors.push(`Confidence must be between 0 and 1, got ${tag.confidence}`);
    }

    // 5. Validate metadata rules
    if (tag.metadata?.validation_rules) {
      const rulesValidation = this.validateAgainstRules(tag, tag.metadata.validation_rules);
      errors.push(...rulesValidation.errors);
      warnings.push(...rulesValidation.warnings);
    }

    // 6. Validate parent-child relationship
    if (tag.parent_tag) {
      const parentValidation = this.validateParentChild(tag);
      if (!parentValidation.valid) {
        errors.push(parentValidation.error!);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      canAutoFix: this.canAutoFix(errors)
    };
  }

  /**
   * Clean and normalize a tag
   */
  cleanTag(tag: Tag): Tag {
    const cleaned = { ...tag };

    // Normalize name
    cleaned.name = this.normalizeName(tag.name);

    // Ensure confidence is in range
    cleaned.confidence = Math.max(0, Math.min(1, tag.confidence));

    // Remove empty metadata fields
    if (cleaned.metadata) {
      if (cleaned.metadata.aliases) {
        cleaned.metadata.aliases = cleaned.metadata.aliases.filter((a) => a.trim().length > 0);
      }
      if (cleaned.metadata.related_tags) {
        cleaned.metadata.related_tags = cleaned.metadata.related_tags.filter((t) => t.trim().length > 0);
      }
    }

    return cleaned;
  }

  /**
   * Register existing tags for duplicate checking
   */
  registerTags(tags: Tag[]): void {
    tags.forEach((tag) => {
      this.existingTags.set(tag.id, tag);

      const nameLower = tag.name.toLowerCase();
      if (!this.nameIndex.has(nameLower)) {
        this.nameIndex.set(nameLower, new Set());
      }
      this.nameIndex.get(nameLower)!.add(tag.id);

      // Index aliases
      tag.metadata?.aliases?.forEach((alias) => {
        const aliasLower = alias.toLowerCase();
        if (!this.nameIndex.has(aliasLower)) {
          this.nameIndex.set(aliasLower, new Set());
        }
        this.nameIndex.get(aliasLower)!.add(tag.id);
      });
    });
  }

  /**
   * Find duplicate or similar tags
   */
  findSimilarTags(tagName: string, threshold = 0.8): Tag[] {
    const similar: Tag[] = [];
    const nameLower = tagName.toLowerCase();

    // Exact match
    const exactIds = this.nameIndex.get(nameLower);
    if (exactIds) {
      exactIds.forEach((id) => {
        const tag = this.existingTags.get(id);
        if (tag) similar.push(tag);
      });
    }

    // Fuzzy match
    this.existingTags.forEach((tag) => {
      if (similar.some((t) => t.id === tag.id)) return; // Already added

      const similarity = this.calculateSimilarity(nameLower, tag.name.toLowerCase());
      if (similarity >= threshold) {
        similar.push(tag);
      }
    });

    return similar;
  }

  /**
   * Validate batch of tags
   */
  validateBatch(tags: Tag[], strictMode = false): {
    valid: Tag[];
    invalid: Array<{ tag: Tag; result: ValidationResult }>;
    fixable: Tag[];
  } {
    const valid: Tag[] = [];
    const invalid: Array<{ tag: Tag; result: ValidationResult }> = [];
    const fixable: Tag[] = [];

    tags.forEach((tag) => {
      const result = this.validateTag(tag, strictMode);

      if (result.valid) {
        valid.push(tag);
      } else {
        invalid.push({ tag, result });
        if (result.canAutoFix) {
          fixable.push(tag);
        }
      }
    });

    return { valid, invalid, fixable };
  }

  /**
   * Auto-fix common tag issues
   */
  autoFix(tag: Tag): Tag {
    let fixed = this.cleanTag(tag);

    // Fix common name issues
    fixed.name = this.normalizeName(fixed.name);

    // Fix confidence
    if (fixed.confidence < 0) fixed.confidence = 0;
    if (fixed.confidence > 1) fixed.confidence = 1;

    // Remove circular parent reference
    if (fixed.parent_tag === fixed.id) {
      fixed.parent_tag = undefined;
    }

    return fixed;
  }

  // === Private Methods ===

  private validateName(name: string, strictMode: boolean): {
    valid: boolean;
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Check length
    if (name.length === 0) {
      errors.push('Tag name cannot be empty');
    }

    if (name.length > 100) {
      if (strictMode) {
        errors.push('Tag name too long (max 100 characters)');
      } else {
        warnings.push('Tag name is very long');
      }
    }

    // Check for invalid characters
    const invalidChars = /[<>{}[\]\\]/g;
    if (invalidChars.test(name)) {
      errors.push('Tag name contains invalid characters: < > { } [ ] \\');
    }

    // Check for excessive whitespace
    if (name.trim() !== name) {
      warnings.push('Tag name has leading/trailing whitespace');
    }

    if (/\s{2,}/.test(name)) {
      warnings.push('Tag name has multiple consecutive spaces');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }

  private checkDuplicate(tag: Tag): { isDuplicate: boolean; existingId?: string } {
    const nameLower = tag.name.toLowerCase();
    const existingIds = this.nameIndex.get(nameLower);

    if (existingIds && existingIds.size > 0) {
      // Check if it's a different tag
      for (const id of existingIds) {
        if (id !== tag.id) {
          return { isDuplicate: true, existingId: id };
        }
      }
    }

    return { isDuplicate: false };
  }

  private validateTypeCategory(
    type: TagType,
    category: TagCategory
  ): { valid: boolean; error?: string } {
    // Define valid type-category combinations
    const validCombinations: Record<TagType, TagCategory[]> = {
      venture: ['context'],
      project: ['context'],
      stakeholder: ['people', 'context'],
      entity: ['people', 'technical', 'business', 'custom'],
      topic: ['business', 'technical', 'custom'],
      decision: ['business'],
      blocker: ['technical', 'business'],
      commitment: ['business'],
      custom: ['custom', 'business', 'technical', 'people']
    };

    const allowedCategories = validCombinations[type];
    if (!allowedCategories.includes(category)) {
      return {
        valid: false,
        error: `Invalid category "${category}" for type "${type}". Allowed: ${allowedCategories.join(', ')}`
      };
    }

    return { valid: true };
  }

  private validateAgainstRules(
    tag: Tag,
    rules: TagValidationRule[]
  ): { errors: string[]; warnings: string[] } {
    const errors: string[] = [];
    const warnings: string[] = [];

    for (const rule of rules) {
      switch (rule.type) {
        case 'regex':
          if (rule.rule instanceof RegExp) {
            if (!rule.rule.test(tag.name)) {
              errors.push(rule.message || `Tag name does not match pattern: ${rule.rule}`);
            }
          }
          break;

        case 'length':
          const [min, max] = (rule.rule as string).split('-').map(Number);
          if (tag.name.length < min || tag.name.length > max) {
            errors.push(rule.message || `Tag name length must be between ${min} and ${max}`);
          }
          break;

        case 'format':
          // Custom format validation
          break;

        case 'custom':
          // Would execute custom validation function
          break;
      }
    }

    return { errors, warnings };
  }

  private validateParentChild(tag: Tag): { valid: boolean; error?: string } {
    if (!tag.parent_tag) return { valid: true };

    // Check if parent exists
    const parent = this.existingTags.get(tag.parent_tag);
    if (!parent) {
      return {
        valid: false,
        error: `Parent tag ${tag.parent_tag} does not exist`
      };
    }

    // Check for circular reference
    if (this.wouldCreateCycle(tag.id, tag.parent_tag)) {
      return {
        valid: false,
        error: 'Would create circular parent-child reference'
      };
    }

    return { valid: true };
  }

  private wouldCreateCycle(tagId: string, parentId: string, visited = new Set<string>()): boolean {
    if (visited.has(parentId)) return true;
    if (tagId === parentId) return true;

    visited.add(parentId);

    const parent = this.existingTags.get(parentId);
    if (parent && parent.parent_tag) {
      return this.wouldCreateCycle(tagId, parent.parent_tag, visited);
    }

    return false;
  }

  private canAutoFix(errors: string[]): boolean {
    const fixableErrors = [
      'Tag name has leading/trailing whitespace',
      'Tag name has multiple consecutive spaces',
      'Confidence must be between 0 and 1'
    ];

    return errors.every((error) => fixableErrors.some((fixable) => error.includes(fixable)));
  }

  private normalizeName(name: string): string {
    return name
      .trim()
      .replace(/\s+/g, ' ') // Replace multiple spaces with single space
      .replace(/[<>{}[\]\\]/g, ''); // Remove invalid characters
  }

  private calculateSimilarity(str1: string, str2: string): number {
    // Simple Levenshtein distance-based similarity
    const longer = str1.length > str2.length ? str1 : str2;
    const shorter = str1.length > str2.length ? str2 : str1;

    if (longer.length === 0) return 1.0;

    const distance = this.levenshteinDistance(longer, shorter);
    return (longer.length - distance) / longer.length;
  }

  private levenshteinDistance(str1: string, str2: string): number {
    const matrix: number[][] = [];

    for (let i = 0; i <= str2.length; i++) {
      matrix[i] = [i];
    }

    for (let j = 0; j <= str1.length; j++) {
      matrix[0][j] = j;
    }

    for (let i = 1; i <= str2.length; i++) {
      for (let j = 1; j <= str1.length; j++) {
        if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j] + 1
          );
        }
      }
    }

    return matrix[str2.length][str1.length];
  }
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  canAutoFix: boolean;
}
