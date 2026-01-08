import { ActorNode, ActorGraph, Action } from "../types/fusion-core.js";
import { promises as fs } from "fs";
import path from "path";

/**
 * Actor Authority Graph
 *
 * Tracks who matters based on what they've DONE, not what they've SAID.
 * Reliability ratio prevents Flounder scoring: past behavior predicts future relevance.
 */

const ACTOR_GRAPH_PATH = path.join(process.cwd(), "src/fusion-core/logs/actor-graph.json");

export class ActorAuthorityGraph {
    private graph: ActorGraph;

    constructor() {
        this.graph = {
            nodes: new Map<string, ActorNode>(),
            relationships: new Map<string, string[]>(),
        };
    }

    /**
     * Load actor graph from persistent storage
     */
    async load(): Promise<void> {
        try {
            const data = await fs.readFile(ACTOR_GRAPH_PATH, "utf-8");
            const parsed = JSON.parse(data);

            // Reconstruct Maps from serialized data
            this.graph.nodes = new Map(Object.entries(parsed.nodes || {}));
            this.graph.relationships = new Map(Object.entries(parsed.relationships || {}));
        } catch (error) {
            // File doesn't exist yet - start fresh
            console.log("Actor graph not found, initializing new graph");
        }
    }

    /**
     * Save actor graph to persistent storage
     */
    async save(): Promise<void> {
        const serialized = {
            nodes: Object.fromEntries(this.graph.nodes),
            relationships: Object.fromEntries(this.graph.relationships),
        };

        await fs.mkdir(path.dirname(ACTOR_GRAPH_PATH), { recursive: true });
        await fs.writeFile(ACTOR_GRAPH_PATH, JSON.stringify(serialized, null, 2));
    }

    /**
     * Get or create actor node
     */
    getOrCreateActor(actorId: string, name?: string): ActorNode {
        let actor = this.graph.nodes.get(actorId);

        if (!actor) {
            actor = {
                id: actorId,
                name: name || actorId,
                authority_domains: [],
                historical_actions: [],
                relationship_to_mission: {
                    co_owner: false,
                    stakeholder: false,
                    blocker: false,
                    unknown: true,
                },
                signal_history: {
                    commitments_made: 0,
                    commitments_kept: 0,
                    commitments_broken: 0,
                    reliability_ratio: 0,
                    avg_response_time_hours: 0,
                    last_interaction: new Date().toISOString(),
                },
                first_seen: new Date().toISOString(),
                metadata: {},
            };

            this.graph.nodes.set(actorId, actor);
        }

        return actor;
    }

    /**
     * Record an action by an actor
     */
    recordAction(actorId: string, action: Action): void {
        const actor = this.getOrCreateActor(actorId);

        actor.historical_actions.push(action);
        actor.signal_history.last_interaction = action.timestamp;

        // Update signal history based on action type
        if (action.type === "commitment") {
            actor.signal_history.commitments_made++;
        }

        if (action.type === "delivery" && action.commitment_id) {
            if (action.outcome === "kept") {
                actor.signal_history.commitments_kept++;
            } else if (action.outcome === "broken") {
                actor.signal_history.commitments_broken++;
            }
        }

        // Recalculate reliability ratio
        if (actor.signal_history.commitments_made > 0) {
            actor.signal_history.reliability_ratio =
                actor.signal_history.commitments_kept /
                actor.signal_history.commitments_made;
        }

        this.graph.nodes.set(actorId, actor);
    }

    /**
     * Update actor's authority domains
     */
    updateAuthorityDomains(actorId: string, domains: string[]): void {
        const actor = this.getOrCreateActor(actorId);

        domains.forEach(domain => {
            if (!actor.authority_domains.includes(domain)) {
                actor.authority_domains.push(domain);
            }
        });

        this.graph.nodes.set(actorId, actor);
    }

    /**
     * Set actor's relationship to mission
     */
    setMissionRelationship(
        actorId: string,
        relationship: "co_owner" | "stakeholder" | "blocker"
    ): void {
        const actor = this.getOrCreateActor(actorId);

        actor.relationship_to_mission.unknown = false;
        actor.relationship_to_mission[relationship] = true;

        this.graph.nodes.set(actorId, actor);
    }

    /**
     * Create relationship between two actors
     */
    createRelationship(actorId1: string, actorId2: string): void {
        // Ensure both actors exist
        this.getOrCreateActor(actorId1);
        this.getOrCreateActor(actorId2);

        // Bidirectional relationship
        const rels1 = this.graph.relationships.get(actorId1) || [];
        const rels2 = this.graph.relationships.get(actorId2) || [];

        if (!rels1.includes(actorId2)) {
            rels1.push(actorId2);
        }
        if (!rels2.includes(actorId1)) {
            rels2.push(actorId1);
        }

        this.graph.relationships.set(actorId1, rels1);
        this.graph.relationships.set(actorId2, rels2);
    }

    /**
     * Get actor reliability score (0-1)
     * Based on commitment history
     */
    getReliabilityScore(actorId: string): number {
        const actor = this.graph.nodes.get(actorId);
        if (!actor) return 0;

        return actor.signal_history.reliability_ratio;
    }

    /**
     * Get actor authority in specific domains
     * Returns strength 0-1 based on:
     * - Presence in authority_domains
     * - Historical actions in that domain
     * - Reliability ratio
     */
    getAuthorityStrength(actorId: string, domain: string): number {
        const actor = this.graph.nodes.get(actorId);
        if (!actor) return 0;

        const hasDomain = actor.authority_domains.includes(domain);
        const domainActions = actor.historical_actions.filter(
            a => a.description.toLowerCase().includes(domain.toLowerCase())
        );

        const domainScore = hasDomain ? 0.5 : 0;
        const actionScore = Math.min(domainActions.length * 0.1, 0.3);
        const reliabilityScore = actor.signal_history.reliability_ratio * 0.2;

        return domainScore + actionScore + reliabilityScore;
    }

    /**
     * Calculate relationship strength between you and an actor
     * Based on:
     * - Frequency of interaction
     * - Recency of interaction
     * - Quality of outcomes
     */
    getRelationshipStrength(actorId: string): number {
        const actor = this.graph.nodes.get(actorId);
        if (!actor) return 0;

        const actionCount = actor.historical_actions.length;
        const frequencyScore = Math.min(actionCount * 0.1, 0.4);

        const lastInteraction = new Date(actor.signal_history.last_interaction);
        const daysSince = (Date.now() - lastInteraction.getTime()) / (1000 * 60 * 60 * 24);
        const recencyScore = daysSince < 7 ? 0.3 : daysSince < 30 ? 0.2 : daysSince < 90 ? 0.1 : 0;

        const reliabilityScore = actor.signal_history.reliability_ratio * 0.3;

        return frequencyScore + recencyScore + reliabilityScore;
    }

    /**
     * Find actors by domain authority
     */
    getActorsByDomain(domain: string): ActorNode[] {
        return Array.from(this.graph.nodes.values()).filter(actor =>
            actor.authority_domains.includes(domain)
        );
    }

    /**
     * Get all related actors for a given actor
     */
    getRelatedActors(actorId: string): ActorNode[] {
        const relatedIds = this.graph.relationships.get(actorId) || [];
        return relatedIds
            .map(id => this.graph.nodes.get(id))
            .filter((actor): actor is ActorNode => actor !== undefined);
    }

    /**
     * Get statistics about the actor graph
     */
    getStats(): {
        total_actors: number;
        co_owners: number;
        stakeholders: number;
        blockers: number;
        unknown: number;
        avg_reliability: number;
    } {
        const actors = Array.from(this.graph.nodes.values());

        return {
            total_actors: actors.length,
            co_owners: actors.filter(a => a.relationship_to_mission.co_owner).length,
            stakeholders: actors.filter(a => a.relationship_to_mission.stakeholder).length,
            blockers: actors.filter(a => a.relationship_to_mission.blocker).length,
            unknown: actors.filter(a => a.relationship_to_mission.unknown).length,
            avg_reliability:
                actors.reduce((sum, a) => sum + a.signal_history.reliability_ratio, 0) /
                    actors.length || 0,
        };
    }

    /**
     * Export graph for analysis
     */
    export(): ActorGraph {
        return {
            nodes: new Map(this.graph.nodes),
            relationships: new Map(this.graph.relationships),
        };
    }
}

// Singleton instance
let actorGraphInstance: ActorAuthorityGraph | null = null;

export async function getActorGraph(): Promise<ActorAuthorityGraph> {
    if (!actorGraphInstance) {
        actorGraphInstance = new ActorAuthorityGraph();
        await actorGraphInstance.load();
    }
    return actorGraphInstance;
}
