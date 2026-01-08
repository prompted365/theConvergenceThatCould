/**
 * Context Persistence Layer for operationTorque
 *
 * Context-centric architecture where ventures/projects/stakeholders are primary
 * Agents are ephemeral workers that serve contexts
 *
 * No dashboards. Just raw contextual intelligence.
 */

import { promises as fs } from 'fs';
import path from 'path';
import crypto from 'crypto';

// Supported ventures across the ecosystem
export type Venture = 'sunlink' | 'voicelens' | 'integraite' | 'eesystem' | 'forge' | 'prompted' | 'ubiquity';

// Context scope defines WHERE this data belongs
export interface ContextScope {
  venture?: Venture;
  project?: string;           // Specific project within venture
  stakeholder?: string;        // Person/entity involved
  thread_id?: string;          // Conversation/work thread
  parent_context?: string;     // Parent context ID for inheritance
  temporal_marker?: string;    // When this context was active
}

// Memory pools inspired by Ubiquity but practical for now
export interface ContextMemory {
  immediate: Map<string, any>;     // Current session
  working: Map<string, any>;       // Last 24 hours
  contextual: Map<string, any>;    // Project lifetime
  pattern: Map<string, any>;       // Discovered patterns
  relationships: Map<string, any>; // Stakeholder connections
}

// Signal with full context awareness
export interface ContextualSignal {
  id: string;
  scope: ContextScope;
  timestamp: string;
  source: 'meetgeek' | 'screenpipe' | 'filesystem' | 'github' | 'slack' | 'manual';
  content: any;
  correlations?: string[];  // Related signal IDs
  extracted_entities?: {
    people?: string[];
    projects?: string[];
    decisions?: string[];
    blockers?: string[];
    commitments?: string[];
  };
}

export class ContextPersistence {
  private basePath: string;
  private contextCache: Map<string, ContextMemory>;
  private scopeIndex: Map<string, ContextScope[]>;  // Quick lookup

  constructor(basePath = path.join(process.cwd(), 'contexts')) {
    this.basePath = basePath;
    this.contextCache = new Map();
    this.scopeIndex = new Map();
    this.ensureDirectories();
  }

  private async ensureDirectories(): Promise<void> {
    const dirs = [
      this.basePath,
      path.join(this.basePath, 'ventures'),
      path.join(this.basePath, 'stakeholders'),
      path.join(this.basePath, 'projects'),
      path.join(this.basePath, 'threads'),
      path.join(this.basePath, 'patterns'),
      path.join(this.basePath, 'relationships')
    ];

    for (const dir of dirs) {
      await fs.mkdir(dir, { recursive: true });
    }
  }

  /**
   * Generate unique context ID from scope
   */
  private generateContextId(scope: ContextScope): string {
    const components = [
      scope.venture || 'global',
      scope.project || 'default',
      scope.stakeholder || 'system',
      scope.thread_id || 'main'
    ];
    return crypto.createHash('sha256')
      .update(components.join(':'))
      .digest('hex')
      .substring(0, 16);
  }

  /**
   * Get or create context memory for a scope
   */
  async getContext(scope: ContextScope): Promise<ContextMemory> {
    const contextId = this.generateContextId(scope);

    // Check cache first
    if (this.contextCache.has(contextId)) {
      return this.contextCache.get(contextId)!;
    }

    // Load from disk or create new
    const contextPath = this.getContextPath(scope);
    let memory: ContextMemory;

    try {
      const data = await fs.readFile(contextPath, 'utf-8');
      const stored = JSON.parse(data);
      memory = {
        immediate: new Map(stored.immediate || []),
        working: new Map(stored.working || []),
        contextual: new Map(stored.contextual || []),
        pattern: new Map(stored.pattern || []),
        relationships: new Map(stored.relationships || [])
      };
    } catch {
      // New context
      memory = {
        immediate: new Map(),
        working: new Map(),
        contextual: new Map(),
        pattern: new Map(),
        relationships: new Map()
      };
    }

    // Inherit from parent if specified
    if (scope.parent_context) {
      await this.inheritFromParent(memory, scope.parent_context);
    }

    this.contextCache.set(contextId, memory);
    this.indexScope(contextId, scope);

    return memory;
  }

  /**
   * Persist a signal with full context
   */
  async persistSignal(signal: ContextualSignal, scope: ContextScope): Promise<void> {
    const context = await this.getContext(scope);
    const signalId = signal.id;

    // Store in appropriate memory pool based on signal type
    context.immediate.set(signalId, signal);

    // Also store in working memory
    context.working.set(signalId, {
      ...signal,
      persisted_at: new Date().toISOString()
    });

    // Extract patterns if present
    if (signal.extracted_entities) {
      await this.updatePatterns(context, signal.extracted_entities);
    }

    // Update relationships
    if (signal.extracted_entities?.people) {
      await this.updateRelationships(context, signal.extracted_entities.people, scope);
    }

    // Save to disk
    await this.saveContext(scope, context);

    // Index for search
    await this.indexSignal(signal);
  }

  /**
   * Correlate signals across multiple contexts
   */
  async correlate(scopes: ContextScope[]): Promise<CrossContextInsights> {
    const memories = await Promise.all(
      scopes.map(scope => this.getContext(scope))
    );

    const insights: CrossContextInsights = {
      common_patterns: new Map(),
      shared_stakeholders: new Set(),
      cross_venture_dependencies: [],
      temporal_correlations: [],
      decision_chains: []
    };

    // Find common patterns
    for (let i = 0; i < memories.length - 1; i++) {
      for (let j = i + 1; j < memories.length; j++) {
        const patterns1 = Array.from(memories[i].pattern.keys());
        const patterns2 = Array.from(memories[j].pattern.keys());

        const common = patterns1.filter(p => patterns2.includes(p));
        common.forEach(p => {
          const count = insights.common_patterns.get(p) || 0;
          insights.common_patterns.set(p, count + 1);
        });
      }
    }

    // Find shared stakeholders
    memories.forEach(memory => {
      memory.relationships.forEach((rel, person) => {
        insights.shared_stakeholders.add(person);
      });
    });

    return insights;
  }

  /**
   * Quick command palette search across all contexts
   */
  async search(query: string, filters?: {
    venture?: Venture;
    timeRange?: { start: Date; end: Date };
    signalTypes?: string[];
  }): Promise<ContextualSignal[]> {
    // This will be called by the Raycast-style UI
    const results: ContextualSignal[] = [];

    // Search across all indexed signals
    // For now, simple implementation - will optimize with proper indexing
    for (const [contextId, scopes] of this.scopeIndex) {
      for (const scope of scopes) {
        if (filters?.venture && scope.venture !== filters.venture) continue;

        const context = await this.getContext(scope);

        // Search in working memory (last 24 hours is most relevant)
        context.working.forEach((signal) => {
          if (this.matchesQuery(signal, query)) {
            results.push(signal);
          }
        });
      }
    }

    return results.slice(0, 50); // Limit for command palette
  }

  /**
   * Get context summary for command palette display
   */
  async getContextSummary(scope: ContextScope): Promise<string> {
    const context = await this.getContext(scope);

    const summary = {
      venture: scope.venture || 'global',
      immediate_items: context.immediate.size,
      working_items: context.working.size,
      patterns: context.pattern.size,
      relationships: context.relationships.size
    };

    return `${summary.venture}: ${summary.working_items} active | ${summary.patterns} patterns | ${summary.relationships} people`;
  }

  // === Private Helper Methods ===

  private getContextPath(scope: ContextScope): string {
    if (scope.venture) {
      return path.join(this.basePath, 'ventures', scope.venture, 'context.json');
    } else if (scope.stakeholder) {
      return path.join(this.basePath, 'stakeholders', scope.stakeholder, 'context.json');
    } else if (scope.project) {
      return path.join(this.basePath, 'projects', scope.project, 'context.json');
    } else {
      return path.join(this.basePath, 'global', 'context.json');
    }
  }

  private async saveContext(scope: ContextScope, memory: ContextMemory): Promise<void> {
    const contextPath = this.getContextPath(scope);
    await fs.mkdir(path.dirname(contextPath), { recursive: true });

    const serializable = {
      immediate: Array.from(memory.immediate.entries()),
      working: Array.from(memory.working.entries()),
      contextual: Array.from(memory.contextual.entries()),
      pattern: Array.from(memory.pattern.entries()),
      relationships: Array.from(memory.relationships.entries()),
      saved_at: new Date().toISOString()
    };

    await fs.writeFile(contextPath, JSON.stringify(serializable, null, 2));
  }

  private async inheritFromParent(memory: ContextMemory, parentContextId: string): Promise<void> {
    // Load parent context and copy relevant patterns/relationships
    // Implementation depends on inheritance rules
  }

  private async updatePatterns(memory: ContextMemory, entities: any): Promise<void> {
    // Extract and store patterns from entities
    if (entities.decisions) {
      entities.decisions.forEach((d: string) => {
        const count = memory.pattern.get(`decision:${d}`) || 0;
        memory.pattern.set(`decision:${d}`, count + 1);
      });
    }

    if (entities.blockers) {
      entities.blockers.forEach((b: string) => {
        const count = memory.pattern.get(`blocker:${b}`) || 0;
        memory.pattern.set(`blocker:${b}`, count + 1);
      });
    }
  }

  private async updateRelationships(
    memory: ContextMemory,
    people: string[],
    scope: ContextScope
  ): Promise<void> {
    people.forEach(person => {
      const existing = memory.relationships.get(person) || {
        first_seen: new Date().toISOString(),
        interactions: 0,
        contexts: new Set()
      };

      existing.interactions++;
      existing.contexts.add(this.generateContextId(scope));
      memory.relationships.set(person, existing);
    });
  }

  private indexScope(contextId: string, scope: ContextScope): void {
    const scopes = this.scopeIndex.get(contextId) || [];
    scopes.push(scope);
    this.scopeIndex.set(contextId, scopes);
  }

  private async indexSignal(signal: ContextualSignal): Promise<void> {
    // Will implement proper full-text search indexing
    // For now, signals are searchable through context memory
  }

  private matchesQuery(signal: any, query: string): boolean {
    const searchable = JSON.stringify(signal).toLowerCase();
    return searchable.includes(query.toLowerCase());
  }
}

// Cross-context insights structure
export interface CrossContextInsights {
  common_patterns: Map<string, number>;
  shared_stakeholders: Set<string>;
  cross_venture_dependencies: Array<{
    from_venture: Venture;
    to_venture: Venture;
    dependency_type: string;
  }>;
  temporal_correlations: Array<{
    pattern: string;
    occurrences: Date[];
  }>;
  decision_chains: Array<{
    decision: string;
    impact_ventures: Venture[];
  }>;
}

// Singleton instance
let contextPersistenceInstance: ContextPersistence | null = null;

export function getContextPersistence(): ContextPersistence {
  if (!contextPersistenceInstance) {
    contextPersistenceInstance = new ContextPersistence();
  }
  return contextPersistenceInstance;
}