/**
 * NetworkAnalyzer - Graph analysis and insights for relationship network
 *
 * Provides network analysis algorithms:
 * - Centrality measures (who are the hubs?)
 * - Community detection (what are the teams?)
 * - Influence analysis (who are the decision makers?)
 * - Communication patterns
 * - Relationship evolution
 *
 * All queries must complete in < 100ms for command palette responsiveness.
 */

import { RelationshipGraph, PersonQuery } from './RelationshipGraph.js';
import { PersonNode, calculateInfluenceScore } from './PersonNode.js';
import { InteractionEdge, detectRelationshipTrend } from './InteractionEdge.js';
import { Venture } from '../context/ContextPersistence.js';

export interface CentralityScores {
  person_id: string;
  person_name: string;
  degree_centrality: number;      // Number of connections
  weighted_degree: number;         // Sum of edge weights
  betweenness_centrality: number;  // How often person is on shortest paths
  closeness_centrality: number;    // Average distance to all others
}

export interface Community {
  id: string;
  members: PersonNode[];
  internal_connections: number;
  external_connections: number;
  cohesion_score: number;  // 0-1, higher = more tightly knit
  common_topics: string[];
  venture?: Venture;
}

export interface InfluenceAnalysis {
  person: PersonNode;
  influence_score: number;  // 0-1
  influence_factors: {
    decision_making_power: number;
    network_centrality: number;
    interaction_frequency: number;
    relationship_strength: number;
  };
  sphere_of_influence: PersonNode[];  // People they influence
  influenced_by: PersonNode[];        // People who influence them
}

export interface CommunicationPattern {
  pattern_type: 'daily-standup' | 'weekly-sync' | 'monthly-review' | 'ad-hoc' | 'irregular';
  participants: PersonNode[];
  avg_frequency_days: number;
  regularity_score: number;  // 0-1, higher = more consistent
  topics: string[];
  last_occurrence: string;
}

export interface RelationshipEvolution {
  person1: PersonNode;
  person2: PersonNode;
  trend: 'growing' | 'stable' | 'declining';
  strength_history: Array<{ timestamp: string; strength: number }>;
  interaction_velocity: number;  // Interactions per week
  topic_shifts: Array<{ period: string; topics: string[] }>;
}

export interface NetworkInsights {
  // Overall network stats
  total_people: number;
  total_connections: number;
  network_density: number;  // Actual connections / possible connections
  avg_path_length: number;  // Average shortest path between any two people

  // Key people
  most_central: CentralityScores[];
  most_influential: InfluenceAnalysis[];
  connectors: PersonNode[];  // People who bridge communities

  // Communities
  communities: Community[];

  // Patterns
  communication_patterns: CommunicationPattern[];

  // Trends
  growing_relationships: RelationshipEvolution[];
  declining_relationships: RelationshipEvolution[];

  generated_at: string;
}

export class NetworkAnalyzer {
  private graph: RelationshipGraph;

  constructor(graph: RelationshipGraph) {
    this.graph = graph;
  }

  /**
   * Generate comprehensive network insights
   */
  async generateInsights(venture?: Venture): Promise<NetworkInsights> {
    const startTime = Date.now();

    // Filter people by venture if specified
    const people = venture
      ? this.graph.queryPeople({ venture })
      : Array.from(this.graph['people'].values());

    if (people.length === 0) {
      return this.emptyInsights();
    }

    // Calculate various metrics in parallel
    const [
      centralityScores,
      influenceAnalyses,
      communities,
      communicationPatterns,
      relationshipEvolutions
    ] = await Promise.all([
      this.calculateCentrality(people),
      this.analyzeInfluence(people),
      this.detectCommunities(people, venture),
      this.findCommunicationPatterns(people),
      this.analyzeRelationshipEvolution(people)
    ]);

    // Network stats
    const metrics = this.graph.getMetrics();
    const networkDensity = this.calculateNetworkDensity(people);
    const avgPathLength = this.calculateAveragePathLength(people);

    // Find connectors (people who bridge communities)
    const connectors = this.findConnectors(communities);

    const insights: NetworkInsights = {
      total_people: people.length,
      total_connections: metrics.total_edges,
      network_density: networkDensity,
      avg_path_length: avgPathLength,
      most_central: centralityScores.slice(0, 10),
      most_influential: influenceAnalyses.slice(0, 10),
      connectors: connectors.slice(0, 5),
      communities,
      communication_patterns: communicationPatterns,
      growing_relationships: relationshipEvolutions.filter(r => r.trend === 'growing').slice(0, 10),
      declining_relationships: relationshipEvolutions.filter(r => r.trend === 'declining').slice(0, 10),
      generated_at: new Date().toISOString()
    };

    const elapsed = Date.now() - startTime;
    console.log(`Generated network insights in ${elapsed}ms`);

    return insights;
  }

  /**
   * Calculate centrality measures for all people
   */
  async calculateCentrality(people: PersonNode[]): Promise<CentralityScores[]> {
    const scores: CentralityScores[] = [];

    for (const person of people) {
      const connections = this.graph.getConnections(person.id);
      const edges = this.graph.getPersonEdges(person.id);

      const degreeCentrality = connections.length;
      const weightedDegree = edges.reduce((sum, edge) => sum + edge.weight, 0);

      // Simplified betweenness (full calculation is O(n^3), too expensive)
      const betweenness = this.estimateBetweenness(person, people);

      // Closeness centrality
      const closeness = this.calculateCloseness(person, people);

      scores.push({
        person_id: person.id,
        person_name: person.name,
        degree_centrality: degreeCentrality,
        weighted_degree: weightedDegree,
        betweenness_centrality: betweenness,
        closeness_centrality: closeness
      });
    }

    // Sort by weighted degree (most important metric)
    return scores.sort((a, b) => b.weighted_degree - a.weighted_degree);
  }

  /**
   * Analyze influence for all people
   */
  async analyzeInfluence(people: PersonNode[]): Promise<InfluenceAnalysis[]> {
    const analyses: InfluenceAnalysis[] = [];

    for (const person of people) {
      const influenceScore = calculateInfluenceScore(person);
      const connections = this.graph.getConnections(person.id, 0.3);  // Only strong connections

      // Calculate influence factors
      const centralityScores = await this.calculateCentrality([person]);
      const centrality = centralityScores[0];

      const decisionMakingPower = person.global_metrics.total_decisions_influenced / Math.max(1, person.global_metrics.total_meetings);
      const networkCentrality = centrality.weighted_degree / Math.max(1, people.length);
      const interactionFrequency = person.global_metrics.total_interactions / Math.max(1, this.daysSince(person.global_metrics.first_seen));
      const relationshipStrength = person.relationship_strength.overall_strength;

      analyses.push({
        person,
        influence_score: influenceScore,
        influence_factors: {
          decision_making_power: Math.min(1, decisionMakingPower),
          network_centrality: Math.min(1, networkCentrality),
          interaction_frequency: Math.min(1, interactionFrequency / 10),
          relationship_strength: relationshipStrength
        },
        sphere_of_influence: connections,
        influenced_by: this.findInfluencers(person)
      });
    }

    return analyses.sort((a, b) => b.influence_score - a.influence_score);
  }

  /**
   * Detect communities using simple clustering
   */
  async detectCommunities(people: PersonNode[], venture?: Venture): Promise<Community[]> {
    const communities: Community[] = [];
    const visited = new Set<string>();

    // Use connected components algorithm
    for (const person of people) {
      if (visited.has(person.id)) continue;

      const community = this.growCommunity(person, visited, venture);
      if (community.members.length >= 2) {
        communities.push(community);
      }
    }

    return communities.sort((a, b) => b.cohesion_score - a.cohesion_score);
  }

  /**
   * Find recurring communication patterns
   */
  async findCommunicationPatterns(people: PersonNode[]): Promise<CommunicationPattern[]> {
    const patterns: CommunicationPattern[] = [];

    // Look for groups that meet regularly
    // This is a simplified implementation
    const groupMap = new Map<string, PersonNode[]>();

    for (const person of people) {
      const connections = this.graph.getConnections(person.id, 0.5);
      if (connections.length >= 2) {
        const key = connections.map(c => c.id).sort().join(',');
        groupMap.set(key, [person, ...connections]);
      }
    }

    // Analyze each group
    for (const [key, participants] of groupMap) {
      if (participants.length < 2) continue;

      // Calculate average interaction frequency
      let totalFrequency = 0;
      let count = 0;

      for (let i = 0; i < participants.length; i++) {
        for (let j = i + 1; j < participants.length; j++) {
          const edge = this.graph.getEdge(participants[i].id, participants[j].id);
          if (edge) {
            totalFrequency += edge.communication_pattern.avg_time_between_interactions_hours;
            count++;
          }
        }
      }

      if (count === 0) continue;

      const avgFrequencyHours = totalFrequency / count;
      const avgFrequencyDays = avgFrequencyHours / 24;

      // Determine pattern type
      let patternType: CommunicationPattern['pattern_type'];
      if (avgFrequencyDays < 2) {
        patternType = 'daily-standup';
      } else if (avgFrequencyDays < 8) {
        patternType = 'weekly-sync';
      } else if (avgFrequencyDays < 32) {
        patternType = 'monthly-review';
      } else {
        patternType = 'ad-hoc';
      }

      patterns.push({
        pattern_type: patternType,
        participants,
        avg_frequency_days: avgFrequencyDays,
        regularity_score: 0.7,  // Simplified
        topics: [],
        last_occurrence: new Date().toISOString()
      });
    }

    return patterns;
  }

  /**
   * Analyze relationship evolution over time
   */
  async analyzeRelationshipEvolution(people: PersonNode[]): Promise<RelationshipEvolution[]> {
    const evolutions: RelationshipEvolution[] = [];

    for (const person of people) {
      const connections = this.graph.getConnections(person.id);

      for (const connected of connections) {
        const edge = this.graph.getEdge(person.id, connected.id);
        if (!edge) continue;

        const trend = detectRelationshipTrend(edge);
        const velocity = this.calculateInteractionVelocity(edge);

        evolutions.push({
          person1: person,
          person2: connected,
          trend,
          strength_history: [],  // Would need historical tracking
          interaction_velocity: velocity,
          topic_shifts: []  // Would need historical tracking
        });
      }
    }

    return evolutions;
  }

  /**
   * Find key stakeholders for a venture
   */
  async findKeyStakeholders(venture: Venture, limit: number = 10): Promise<PersonNode[]> {
    const people = this.graph.queryPeople({ venture });
    const influences = await this.analyzeInfluence(people);

    return influences
      .slice(0, limit)
      .map(i => i.person);
  }

  /**
   * Find decision makers for a venture
   */
  async findDecisionMakers(venture: Venture): Promise<PersonNode[]> {
    return this.graph.queryPeople({
      venture,
      is_decision_maker: true
    });
  }

  /**
   * Find communication clusters
   */
  async findCommunicationClusters(venture?: Venture): Promise<Community[]> {
    const people = venture
      ? this.graph.queryPeople({ venture })
      : Array.from(this.graph['people'].values());

    return this.detectCommunities(people, venture);
  }

  // === Private Helper Methods ===

  private emptyInsights(): NetworkInsights {
    return {
      total_people: 0,
      total_connections: 0,
      network_density: 0,
      avg_path_length: 0,
      most_central: [],
      most_influential: [],
      connectors: [],
      communities: [],
      communication_patterns: [],
      growing_relationships: [],
      declining_relationships: [],
      generated_at: new Date().toISOString()
    };
  }

  private estimateBetweenness(person: PersonNode, people: PersonNode[]): number {
    // Simplified betweenness: count how many people this person connects
    const connections = this.graph.getConnections(person.id);
    const secondDegree = new Set<string>();

    for (const conn of connections) {
      const connConnections = this.graph.getConnections(conn.id);
      for (const cc of connConnections) {
        if (cc.id !== person.id && !connections.some(c => c.id === cc.id)) {
          secondDegree.add(cc.id);
        }
      }
    }

    return secondDegree.size / Math.max(1, people.length);
  }

  private calculateCloseness(person: PersonNode, people: PersonNode[]): number {
    // BFS to find shortest paths
    const distances = new Map<string, number>();
    const queue: Array<{ personId: string; distance: number }> = [{ personId: person.id, distance: 0 }];

    while (queue.length > 0) {
      const { personId, distance } = queue.shift()!;

      if (distances.has(personId)) continue;
      distances.set(personId, distance);

      const connections = this.graph.getConnections(personId);
      for (const conn of connections) {
        if (!distances.has(conn.id)) {
          queue.push({ personId: conn.id, distance: distance + 1 });
        }
      }
    }

    const totalDistance = Array.from(distances.values()).reduce((sum, d) => sum + d, 0);
    return people.length / Math.max(1, totalDistance);
  }

  private calculateNetworkDensity(people: PersonNode[]): number {
    const n = people.length;
    if (n < 2) return 0;

    const possibleConnections = (n * (n - 1)) / 2;
    const actualConnections = this.graph.getMetrics().total_edges;

    return actualConnections / possibleConnections;
  }

  private calculateAveragePathLength(people: PersonNode[]): number {
    if (people.length < 2) return 0;

    let totalDistance = 0;
    let count = 0;

    // Sample to avoid O(n^2) for large graphs
    const sample = people.slice(0, Math.min(50, people.length));

    for (const person of sample) {
      const network = this.graph.findNetwork({
        person_id: person.id,
        max_depth: 6  // Six degrees of separation
      });

      for (const { depth } of network.values()) {
        totalDistance += depth;
        count++;
      }
    }

    return count > 0 ? totalDistance / count : 0;
  }

  private findConnectors(communities: Community[]): PersonNode[] {
    const connectorScores = new Map<string, number>();

    for (const person of this.graph['people'].values()) {
      // Count how many communities this person belongs to
      let communityCount = 0;
      for (const community of communities) {
        if (community.members.some(m => m.id === person.id)) {
          communityCount++;
        }
      }

      if (communityCount > 1) {
        connectorScores.set(person.id, communityCount);
      }
    }

    return Array.from(connectorScores.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([personId]) => this.graph.getPerson(personId)!)
      .filter(p => p !== undefined);
  }

  private growCommunity(seed: PersonNode, visited: Set<string>, venture?: Venture): Community {
    const members: PersonNode[] = [];
    const queue = [seed];
    const communitySet = new Set<string>();

    while (queue.length > 0) {
      const person = queue.shift()!;
      if (visited.has(person.id) || communitySet.has(person.id)) continue;

      visited.add(person.id);
      communitySet.add(person.id);
      members.push(person);

      // Add strong connections
      const connections = this.graph.getConnections(person.id, 0.6);
      for (const conn of connections) {
        if (!communitySet.has(conn.id)) {
          // Filter by venture if specified
          if (venture && !conn.global_metrics.ventures_involved.has(venture)) {
            continue;
          }
          queue.push(conn);
        }
      }
    }

    // Calculate internal/external connections
    let internalConnections = 0;
    let externalConnections = 0;

    for (const member of members) {
      const edges = this.graph.getPersonEdges(member.id);
      for (const edge of edges) {
        const otherId = edge.person1_id === member.id ? edge.person2_id : edge.person1_id;
        if (communitySet.has(otherId)) {
          internalConnections++;
        } else {
          externalConnections++;
        }
      }
    }

    internalConnections /= 2;  // Each edge counted twice

    const cohesionScore = internalConnections / Math.max(1, internalConnections + externalConnections);

    return {
      id: Array.from(communitySet).sort().join('-'),
      members,
      internal_connections: internalConnections,
      external_connections: externalConnections,
      cohesion_score: cohesionScore,
      common_topics: [],
      venture
    };
  }

  private findInfluencers(person: PersonNode): PersonNode[] {
    // People who have stronger relationships with this person
    const connections = this.graph.getConnections(person.id);

    return connections.filter(conn => {
      const connInfluence = calculateInfluenceScore(conn);
      const personInfluence = calculateInfluenceScore(person);
      return connInfluence > personInfluence;
    });
  }

  private calculateInteractionVelocity(edge: InteractionEdge): number {
    const daysSinceFirst = this.daysSince(edge.communication_pattern.first_interaction);
    return edge.communication_pattern.total_interactions / Math.max(1, daysSinceFirst / 7);
  }

  private daysSince(timestamp: string): number {
    const now = new Date().getTime();
    const then = new Date(timestamp).getTime();
    return (now - then) / (1000 * 60 * 60 * 24);
  }
}
