/**
 * Tag Hierarchy Manager
 *
 * Manages hierarchical tag structures and relationships
 * Supports parent-child relationships, inheritance, and validation
 */

import { EventEmitter } from 'events';
import { Tag, TagType, TagHierarchyNode, TagHierarchyRule } from './types.js';

export class TagHierarchy extends EventEmitter {
  private tagIndex: Map<string, Tag> = new Map();
  private hierarchy: Map<string, TagHierarchyNode> = new Map();
  private rules: TagHierarchyRule[] = [];
  private roots: Set<string> = new Set();

  constructor() {
    super();
    this.initializeRules();
  }

  /**
   * Add a tag to the hierarchy
   */
  addTag(tag: Tag, parentId?: string): TagHierarchyNode {
    // Store tag
    this.tagIndex.set(tag.id, tag);

    // Create hierarchy node
    const parent = parentId ? this.hierarchy.get(parentId) : undefined;
    const depth = parent ? parent.depth + 1 : 0;
    const path = parent ? [...parent.path, tag.id] : [tag.id];

    const node: TagHierarchyNode = {
      tag,
      parent,
      children: [],
      depth,
      path
    };

    this.hierarchy.set(tag.id, node);

    // Update parent
    if (parent) {
      parent.children.push(node);
      tag.parent_tag = parentId;
    } else {
      this.roots.add(tag.id);
    }

    this.emit('tag-added', { tag, parent: parentId });

    return node;
  }

  /**
   * Move a tag to a new parent
   */
  moveTag(tagId: string, newParentId?: string): boolean {
    const node = this.hierarchy.get(tagId);
    if (!node) return false;

    // Remove from old parent
    if (node.parent) {
      const oldParent = node.parent;
      oldParent.children = oldParent.children.filter((c) => c.tag.id !== tagId);
    } else {
      this.roots.delete(tagId);
    }

    // Add to new parent
    if (newParentId) {
      const newParent = this.hierarchy.get(newParentId);
      if (!newParent) return false;

      // Validate the move
      if (!this.validateParentChild(newParent.tag.type, node.tag.type)) {
        console.warn(`[TagHierarchy] Invalid parent-child relationship`);
        return false;
      }

      // Check for circular reference
      if (this.wouldCreateCycle(tagId, newParentId)) {
        console.warn(`[TagHierarchy] Move would create circular reference`);
        return false;
      }

      node.parent = newParent;
      newParent.children.push(node);
      node.tag.parent_tag = newParentId;

      // Update depth and path
      this.updateNodeDepthAndPath(node);
    } else {
      node.parent = undefined;
      node.tag.parent_tag = undefined;
      this.roots.add(tagId);
      node.depth = 0;
      node.path = [tagId];
    }

    this.emit('tag-moved', { tagId, newParentId });

    return true;
  }

  /**
   * Get all children of a tag (recursive)
   */
  getDescendants(tagId: string, maxDepth?: number): TagHierarchyNode[] {
    const node = this.hierarchy.get(tagId);
    if (!node) return [];

    const descendants: TagHierarchyNode[] = [];
    const queue: Array<{ node: TagHierarchyNode; depth: number }> = [{ node, depth: 0 }];

    while (queue.length > 0) {
      const { node: current, depth } = queue.shift()!;

      if (depth > 0) {
        descendants.push(current);
      }

      if (maxDepth === undefined || depth < maxDepth) {
        current.children.forEach((child) => {
          queue.push({ node: child, depth: depth + 1 });
        });
      }
    }

    return descendants;
  }

  /**
   * Get all ancestors of a tag
   */
  getAncestors(tagId: string): TagHierarchyNode[] {
    const node = this.hierarchy.get(tagId);
    if (!node) return [];

    const ancestors: TagHierarchyNode[] = [];
    let current = node.parent;

    while (current) {
      ancestors.push(current);
      current = current.parent;
    }

    return ancestors;
  }

  /**
   * Get root tags (tags with no parent)
   */
  getRoots(): TagHierarchyNode[] {
    return Array.from(this.roots).map((id) => this.hierarchy.get(id)!).filter(Boolean);
  }

  /**
   * Get siblings of a tag
   */
  getSiblings(tagId: string): TagHierarchyNode[] {
    const node = this.hierarchy.get(tagId);
    if (!node) return [];

    if (node.parent) {
      return node.parent.children.filter((c) => c.tag.id !== tagId);
    } else {
      // Root siblings
      return this.getRoots().filter((r) => r.tag.id !== tagId);
    }
  }

  /**
   * Get inherited tags for a tag (from ancestors)
   */
  getInheritedTags(tagId: string): Tag[] {
    const ancestors = this.getAncestors(tagId);
    return ancestors
      .map((a) => a.tag)
      .filter((t) => {
        // Check if this tag type should auto-inherit
        const rule = this.rules.find((r) => r.parent_type === t.type);
        return rule?.auto_inherit === true;
      });
  }

  /**
   * Get full path of a tag as string
   */
  getTagPath(tagId: string): string {
    const node = this.hierarchy.get(tagId);
    if (!node) return '';

    const pathTags = node.path.map((id) => this.tagIndex.get(id)?.name || '?');
    return pathTags.join(' > ');
  }

  /**
   * Search tags in hierarchy
   */
  search(query: string, searchDescendants = true): TagHierarchyNode[] {
    const results: TagHierarchyNode[] = [];
    const lowerQuery = query.toLowerCase();

    this.hierarchy.forEach((node) => {
      if (
        node.tag.name.toLowerCase().includes(lowerQuery) ||
        node.tag.metadata?.description?.toLowerCase().includes(lowerQuery)
      ) {
        results.push(node);

        // Include descendants if requested
        if (searchDescendants) {
          results.push(...this.getDescendants(node.tag.id));
        }
      }
    });

    return results;
  }

  /**
   * Validate tag hierarchy consistency
   */
  validate(): {
    valid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    // Check for orphaned nodes
    this.hierarchy.forEach((node, tagId) => {
      if (node.parent && !this.hierarchy.has(node.parent.tag.id)) {
        errors.push(`Orphaned node: ${tagId} references non-existent parent`);
      }
    });

    // Check for circular references
    this.hierarchy.forEach((node, tagId) => {
      if (this.hasCircularReference(tagId)) {
        errors.push(`Circular reference detected for tag: ${tagId}`);
      }
    });

    // Check hierarchy rules
    this.hierarchy.forEach((node) => {
      if (node.parent) {
        if (!this.validateParentChild(node.parent.tag.type, node.tag.type)) {
          errors.push(
            `Invalid hierarchy: ${node.parent.tag.type} cannot have ${node.tag.type} child`
          );
        }
      }
    });

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Export hierarchy as tree structure
   */
  exportTree(): any {
    const buildTree = (node: TagHierarchyNode): any => {
      return {
        tag: {
          id: node.tag.id,
          name: node.tag.name,
          type: node.tag.type,
          category: node.tag.category
        },
        depth: node.depth,
        path: this.getTagPath(node.tag.id),
        children: node.children.map(buildTree)
      };
    };

    return this.getRoots().map(buildTree);
  }

  // === Private Methods ===

  private initializeRules(): void {
    this.rules = [
      {
        parent_type: 'venture',
        allowed_children: ['project', 'stakeholder', 'topic'],
        max_depth: 3,
        auto_inherit: true
      },
      {
        parent_type: 'project',
        allowed_children: ['entity', 'topic', 'decision', 'blocker', 'commitment'],
        max_depth: 2,
        auto_inherit: true
      },
      {
        parent_type: 'stakeholder',
        allowed_children: ['entity', 'topic'],
        max_depth: 1,
        auto_inherit: false
      },
      {
        parent_type: 'topic',
        allowed_children: ['topic', 'entity'],
        max_depth: 2,
        auto_inherit: false
      }
    ];
  }

  private validateParentChild(parentType: TagType, childType: TagType): boolean {
    const rule = this.rules.find((r) => r.parent_type === parentType);
    if (!rule) return true; // No rule means allowed

    return rule.allowed_children.includes(childType);
  }

  private wouldCreateCycle(tagId: string, newParentId: string): boolean {
    // Check if newParent is a descendant of tag
    const descendants = this.getDescendants(tagId);
    return descendants.some((d) => d.tag.id === newParentId);
  }

  private hasCircularReference(tagId: string, visited = new Set<string>()): boolean {
    if (visited.has(tagId)) return true;

    visited.add(tagId);

    const node = this.hierarchy.get(tagId);
    if (!node || !node.parent) return false;

    return this.hasCircularReference(node.parent.tag.id, visited);
  }

  private updateNodeDepthAndPath(node: TagHierarchyNode): void {
    const parent = node.parent;
    node.depth = parent ? parent.depth + 1 : 0;
    node.path = parent ? [...parent.path, node.tag.id] : [node.tag.id];

    // Update children recursively
    node.children.forEach((child) => {
      this.updateNodeDepthAndPath(child);
    });
  }
}
