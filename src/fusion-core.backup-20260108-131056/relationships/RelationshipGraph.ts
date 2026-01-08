/**
 * RelationshipGraph - Main graph structure for tracking relationships
 *
 * Core data structure that manages people and their interactions across
 * all ventures and contexts. Optimized for fast queries and incremental updates.
 *
 * Performance targets:
 * - Build from 100 meetings: < 5 seconds
 * - Query relationships: < 100ms
 * - Incremental updates: < 50ms
 */

import { PersonNode, createPersonNode, updateVentureContext, mergePersonNodes } from './PersonNode.js';
import {
  InteractionEdge,
  createInteractionEdge,
  addInteraction,
  createEdgeId,
  InteractionContext
} from './InteractionEdge.js';
import { Venture } from '../context/ContextPersistence.js';
import { promises as fs } from 'fs';
import path from 'path';

export interface GraphMetrics {
  total_people: number;
  total_edges: number;
  total_interactions: number;
  ventures_tracked: number;
  avg_connections_per_person: number;
  most_connected_people: Array<{ person_id: string; connection_count: number }>;
  last_updated: string;
}

export interface PersonQuery {
  venture?: Venture;
  relationship_type?: string;
  min_interaction_count?: number;
  is_decision_maker?: boolean;
  is_influencer?: boolean;
}

export interface NetworkQuery {
  person_id: string;
  max_depth?: number;  // Degrees of separation
  venture?: Venture;
  min_edge_weight?: number;
}

export class RelationshipGraph {
  // Core graph structures
  private people: Map<string, PersonNode>;
  private edges: Map<string, InteractionEdge>;

  // Indexes for fast queries
  private personsByVenture: Map<Venture, Set<string>>;
  private edgesByPerson: Map<string, Set<string>>;  // person_id -> edge_ids
  private personsByEmail: Map<string, string>;      // email -> person_id

  // Persistence
  private persistencePath: string;
  private isDirty: boolean = false;
  private autoSaveInterval?: NodeJS.Timeout;

  constructor(persistencePath: string = path.join(process.cwd(), 'contexts', 'relationships')) {
    this.people = new Map();
    this.edges = new Map();
    this.personsByVenture = new Map();
    this.edgesByPerson = new Map();
    this.personsByEmail = new Map();
    this.persistencePath = persistencePath;
  }

  /**
   * Initialize the graph (load from disk if exists)
   */
  async initialize(): Promise<void> {
    await this.ensureDirectories();
    await this.load();

    // Auto-save every 5 minutes if dirty
    this.autoSaveInterval = setInterval(() => {
      if (this.isDirty) {
        this.save().catch(err => console.error('Auto-save failed:', err));
      }
    }, 5 * 60 * 1000);
  }

  /**
   * Shutdown the graph (save and cleanup)
   */
  async shutdown(): Promise<void> {
    if (this.autoSaveInterval) {
      clearInterval(this.autoSaveInterval);
    }
    await this.save();
  }

  /**
   * Add or update a person in the graph
   */
  addPerson(person: PersonNode): void {
    const existing = this.people.get(person.id);

    if (existing) {
      // Merge if person already exists
      const merged = mergePersonNodes(existing, person);
      this.people.set(person.id, merged);
    } else {
      this.people.set(person.id, person);

      // Update email index
      if (person.metadata.email) {
        this.personsByEmail.set(person.metadata.email.toLowerCase(), person.id);
      }
    }

    // Update venture indexes
    for (const venture of person.global_metrics.ventures_involved) {
      let ventureSet = this.personsByVenture.get(venture);
      if (!ventureSet) {
        ventureSet = new Set();
        this.personsByVenture.set(venture, ventureSet);
      }
      ventureSet.add(person.id);
    }

    this.isDirty = true;
  }

  /**
   * Get a person by ID
   */
  getPerson(personId: string): PersonNode | undefined {
    return this.people.get(personId);
  }

  /**
   * Get a person by email
   */
  getPersonByEmail(email: string): PersonNode | undefined {
    const personId = this.personsByEmail.get(email.toLowerCase());
    return personId ? this.people.get(personId) : undefined;
  }

  /**
   * Find or create a person by name/email
   */
  findOrCreatePerson(name: string, email?: string): PersonNode {
    // Try to find by email first
    if (email) {
      const existing = this.getPersonByEmail(email);
      if (existing) return existing;
    }

    // Try to find by normalized name
    const normalizedName = this.normalizeName(name);
    const personId = email ? email.toLowerCase() : normalizedName;

    let person = this.people.get(personId);
    if (!person) {
      person = createPersonNode(personId, name, { email });
      this.addPerson(person);
    }

    return person;
  }

  /**
   * Add an interaction between two people
   */
  addInteraction(
    person1: PersonNode | string,
    person2: PersonNode | string,
    interaction: InteractionContext
  ): void {
    const person1_id = typeof person1 === 'string' ? person1 : person1.id;
    const person2_id = typeof person2 === 'string' ? person2 : person2.id;

    // Create edge ID
    const edgeId = createEdgeId(person1_id, person2_id);

    // Get or create edge
    let edge = this.edges.get(edgeId);
    if (!edge) {
      edge = createInteractionEdge(person1_id, person2_id);
      this.edges.set(edgeId, edge);

      // Update edge indexes
      this.addEdgeToIndex(person1_id, edgeId);
      this.addEdgeToIndex(person2_id, edgeId);
    }

    // Add interaction to edge
    addInteraction(edge, interaction);

    // Update person metrics
    const p1 = this.people.get(person1_id);
    const p2 = this.people.get(person2_id);

    if (p1) {
      p1.global_metrics.total_interactions++;
      if (interaction.interaction_type === 'meeting') {
        p1.global_metrics.total_meetings++;
      }
      p1.global_metrics.last_seen = interaction.timestamp;

      if (interaction.venture) {
        updateVentureContext(p1, interaction.venture, {
          interaction_count: (p1.venture_contexts.get(interaction.venture)?.interaction_count || 0) + 1
        });
      }
    }

    if (p2) {
      p2.global_metrics.total_interactions++;
      if (interaction.interaction_type === 'meeting') {
        p2.global_metrics.total_meetings++;
      }
      p2.global_metrics.last_seen = interaction.timestamp;

      if (interaction.venture) {
        updateVentureContext(p2, interaction.venture, {
          interaction_count: (p2.venture_contexts.get(interaction.venture)?.interaction_count || 0) + 1
        });
      }
    }

    this.isDirty = true;
  }

  /**
   * Get an edge between two people
   */
  getEdge(person1_id: string, person2_id: string): InteractionEdge | undefined {
    const edgeId = createEdgeId(person1_id, person2_id);
    return this.edges.get(edgeId);
  }

  /**
   * Get all edges for a person
   */
  getPersonEdges(personId: string): InteractionEdge[] {
    const edgeIds = this.edgesByPerson.get(personId) || new Set();
    return Array.from(edgeIds)
      .map(edgeId => this.edges.get(edgeId))
      .filter((edge): edge is InteractionEdge => edge !== undefined);
  }

  /**
   * Get all connections for a person
   */
  getConnections(personId: string, minWeight: number = 0): PersonNode[] {
    const edges = this.getPersonEdges(personId);

    return edges
      .filter(edge => edge.weight >= minWeight)
      .map(edge => {
        const connectedId = edge.person1_id === personId ? edge.person2_id : edge.person1_id;
        return this.people.get(connectedId);
      })
      .filter((person): person is PersonNode => person !== undefined)
      .sort((a, b) => {
        const edgeA = this.getEdge(personId, a.id);
        const edgeB = this.getEdge(personId, b.id);
        return (edgeB?.weight || 0) - (edgeA?.weight || 0);
      });
  }

  /**
   * Query people with filters
   */
  queryPeople(query: PersonQuery): PersonNode[] {
    let results = Array.from(this.people.values());

    // Filter by venture
    if (query.venture) {
      const ventureSet = this.personsByVenture.get(query.venture);
      if (!ventureSet) return [];
      results = results.filter(p => ventureSet.has(p.id));
    }

    // Filter by relationship type
    if (query.relationship_type) {
      results = results.filter(p => {
        for (const context of p.venture_contexts.values()) {
          if (context.relationship_type === query.relationship_type) {
            return true;
          }
        }
        return false;
      });
    }

    // Filter by interaction count
    if (query.min_interaction_count !== undefined) {
      results = results.filter(p => p.global_metrics.total_interactions >= query.min_interaction_count);
    }

    // Filter by decision maker
    if (query.is_decision_maker) {
      results = results.filter(p => {
        for (const context of p.venture_contexts.values()) {
          if (context.decision_maker) return true;
        }
        return false;
      });
    }

    // Filter by influencer
    if (query.is_influencer) {
      results = results.filter(p => {
        for (const context of p.venture_contexts.values()) {
          if (context.influencer) return true;
        }
        return false;
      });
    }

    return results;
  }

  /**
   * Find network around a person (BFS)
   */
  findNetwork(query: NetworkQuery): Map<string, { person: PersonNode; depth: number; path: string[] }> {
    const maxDepth = query.max_depth || 2;
    const minWeight = query.min_edge_weight || 0;

    const visited = new Map<string, { person: PersonNode; depth: number; path: string[] }>();
    const queue: Array<{ personId: string; depth: number; path: string[] }> = [
      { personId: query.person_id, depth: 0, path: [query.person_id] }
    ];

    while (queue.length > 0) {
      const { personId, depth, path } = queue.shift()!;

      // Skip if already visited or beyond max depth
      if (visited.has(personId) || depth > maxDepth) continue;

      const person = this.people.get(personId);
      if (!person) continue;

      // Add to visited
      visited.set(personId, { person, depth, path });

      // Don't expand beyond max depth
      if (depth >= maxDepth) continue;

      // Get connections
      const connections = this.getConnections(personId, minWeight);

      for (const connected of connections) {
        if (!visited.has(connected.id)) {
          // Filter by venture if specified
          if (query.venture && !connected.global_metrics.ventures_involved.has(query.venture)) {
            continue;
          }

          queue.push({
            personId: connected.id,
            depth: depth + 1,
            path: [...path, connected.id]
          });
        }
      }
    }

    return visited;
  }

  /**
   * Get graph metrics
   */
  getMetrics(): GraphMetrics {
    const totalInteractions = Array.from(this.edges.values())
      .reduce((sum, edge) => sum + edge.communication_pattern.total_interactions, 0);

    // Calculate connections per person
    const connectionCounts = Array.from(this.people.keys()).map(personId => {
      const edges = this.edgesByPerson.get(personId) || new Set();
      return { person_id: personId, connection_count: edges.size };
    });

    const avgConnections = connectionCounts.length > 0
      ? connectionCounts.reduce((sum, { connection_count }) => sum + connection_count, 0) / connectionCounts.length
      : 0;

    const mostConnected = connectionCounts
      .sort((a, b) => b.connection_count - a.connection_count)
      .slice(0, 10);

    return {
      total_people: this.people.size,
      total_edges: this.edges.size,
      total_interactions: totalInteractions,
      ventures_tracked: this.personsByVenture.size,
      avg_connections_per_person: avgConnections,
      most_connected_people: mostConnected,
      last_updated: new Date().toISOString()
    };
  }

  /**
   * Clear all data
   */
  clear(): void {
    this.people.clear();
    this.edges.clear();
    this.personsByVenture.clear();
    this.edgesByPerson.clear();
    this.personsByEmail.clear();
    this.isDirty = true;
  }

  // === Private Helper Methods ===

  private addEdgeToIndex(personId: string, edgeId: string): void {
    let edgeSet = this.edgesByPerson.get(personId);
    if (!edgeSet) {
      edgeSet = new Set();
      this.edgesByPerson.set(personId, edgeSet);
    }
    edgeSet.add(edgeId);
  }

  private normalizeName(name: string): string {
    return name.toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  private async ensureDirectories(): Promise<void> {
    await fs.mkdir(this.persistencePath, { recursive: true });
  }

  /**
   * Save graph to disk
   */
  async save(): Promise<void> {
    const startTime = Date.now();

    // Serialize people
    const peopleData = Array.from(this.people.entries()).map(([id, person]) => ({
      id,
      person: {
        ...person,
        venture_contexts: Array.from(person.venture_contexts.entries()),
        global_metrics: {
          ...person.global_metrics,
          ventures_involved: Array.from(person.global_metrics.ventures_involved)
        }
      }
    }));

    // Serialize edges
    const edgesData = Array.from(this.edges.entries()).map(([id, edge]) => ({
      id,
      edge: {
        ...edge,
        communication_pattern: {
          ...edge.communication_pattern,
          by_type: Array.from(edge.communication_pattern.by_type.entries()),
          by_venture: Array.from(edge.communication_pattern.by_venture.entries())
        }
      }
    }));

    const data = {
      people: peopleData,
      edges: edgesData,
      saved_at: new Date().toISOString(),
      version: '1.0'
    };

    await fs.writeFile(
      path.join(this.persistencePath, 'graph.json'),
      JSON.stringify(data, null, 2)
    );

    this.isDirty = false;

    const elapsed = Date.now() - startTime;
    console.log(`Saved relationship graph in ${elapsed}ms`);
  }

  /**
   * Load graph from disk
   */
  async load(): Promise<void> {
    const filePath = path.join(this.persistencePath, 'graph.json');

    try {
      const data = await fs.readFile(filePath, 'utf-8');
      const parsed = JSON.parse(data);

      // Deserialize people
      for (const { id, person } of parsed.people) {
        const personNode: PersonNode = {
          ...person,
          venture_contexts: new Map(person.venture_contexts),
          global_metrics: {
            ...person.global_metrics,
            ventures_involved: new Set(person.global_metrics.ventures_involved)
          }
        };
        this.addPerson(personNode);
      }

      // Deserialize edges
      for (const { id, edge } of parsed.edges) {
        const edgeNode: InteractionEdge = {
          ...edge,
          communication_pattern: {
            ...edge.communication_pattern,
            by_type: new Map(edge.communication_pattern.by_type),
            by_venture: new Map(edge.communication_pattern.by_venture)
          }
        };
        this.edges.set(id, edgeNode);

        // Update indexes
        this.addEdgeToIndex(edgeNode.person1_id, id);
        this.addEdgeToIndex(edgeNode.person2_id, id);
      }

      console.log(`Loaded relationship graph: ${this.people.size} people, ${this.edges.size} edges`);
    } catch (error: any) {
      if (error.code !== 'ENOENT') {
        console.error('Failed to load relationship graph:', error);
      }
      // File doesn't exist, start fresh
    }
  }
}

// Singleton instance
let relationshipGraphInstance: RelationshipGraph | null = null;

export async function getRelationshipGraph(): Promise<RelationshipGraph> {
  if (!relationshipGraphInstance) {
    relationshipGraphInstance = new RelationshipGraph();
    await relationshipGraphInstance.initialize();
  }
  return relationshipGraphInstance;
}
