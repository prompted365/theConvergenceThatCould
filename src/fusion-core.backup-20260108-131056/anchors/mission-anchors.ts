import { MissionAnchors, MissionAnchor } from "../types/fusion-core.js";

/**
 * operationTorque Mission Anchors
 *
 * Year 4/4: Business → Enterprise → Governance
 * Mission: Defend meaning against careless and malicious actors
 *
 * These are FIXED reference points. All signals measured against these objectives.
 */

export const OPERATION_TORQUE_ANCHORS: MissionAnchors = {
    // PRIMARY FOCUS: Year 4 - Governance Layer
    governance_indicators: {
        id: "governance",
        phase: "governance",
        patterns: [
            "policy discussion",
            "regulatory engagement",
            "institutional partnership",
            "public sector interface",
            "legislative action",
            "compliance framework",
            "governance model",
            "policy influence",
            "regulatory compliance",
            "government stakeholder",
            "public-private partnership",
            "policy recommendation",
            "regulatory submission",
            "governance structure",
            "institutional authority",
        ],
        actors: [], // Will be populated as governance actors are identified
        proof_required: true,
        weight: 10, // Highest weight - current year focus
    },

    // SUPPORTING: Enterprise Consolidation
    enterprise_consolidation: {
        id: "enterprise",
        phase: "enterprise",
        patterns: [
            "multi-stakeholder coordination",
            "infrastructure scaling",
            "process formalization",
            "enterprise agreement",
            "organizational integration",
            "cross-functional team",
            "enterprise architecture",
            "scalability plan",
            "operational excellence",
            "enterprise resource",
            "strategic partnership",
            "organizational change",
            "enterprise deployment",
            "corporate stakeholder",
            "institutional adoption",
        ],
        actors: [],
        proof_required: true,
        weight: 7, // Important but secondary to governance
    },

    // CRITICAL: Defense of Meaning
    defense_actions: {
        id: "defense",
        phase: "defense",
        patterns: [
            "counter malicious actor",
            "meaning preservation",
            "narrative integrity",
            "platform independence",
            "narrative control",
            "misinformation defense",
            "semantic attack",
            "manipulation detection",
            "truth preservation",
            "meaning corruption",
            "careless actor",
            "intentional distortion",
            "semantic defense",
            "counter-narrative",
            "meaning protection",
            "information integrity",
        ],
        actors: [],
        proof_required: true,
        weight: 10, // Critical - core mission
    },

    // FOUNDATION: Business Layer
    business_foundation: {
        id: "business",
        phase: "business",
        patterns: [
            "revenue generation",
            "business model",
            "customer acquisition",
            "market validation",
            "product-market fit",
            "go-to-market",
            "sales pipeline",
            "customer success",
            "business development",
            "commercial agreement",
            "pricing strategy",
            "revenue stream",
            "business partnership",
            "market opportunity",
            "competitive advantage",
        ],
        actors: [],
        proof_required: true,
        weight: 5, // Foundation laid, lower priority in Year 4
    },
};

/**
 * Calculate distance from current signal to mission anchor
 * Lower number = closer to objective
 * @returns number of "steps" away from anchor (0 = direct match)
 */
export function calculateMissionDistance(
    content: string,
    patterns: string[],
    actorMatch: boolean
): number {
    const lowerContent = content.toLowerCase();

    // Direct pattern match = 0 distance
    const directMatch = patterns.some(pattern =>
        lowerContent.includes(pattern.toLowerCase())
    );

    if (directMatch && actorMatch) return 0;
    if (directMatch) return 1;

    // Semantic proximity (simple keyword matching for now)
    // TODO: Use embeddings for semantic distance
    const relatedKeywords = patterns.flatMap(p => p.split(' '));
    const matchCount = relatedKeywords.filter(keyword =>
        lowerContent.includes(keyword.toLowerCase())
    ).length;

    if (matchCount >= 3 && actorMatch) return 2;
    if (matchCount >= 3) return 3;
    if (matchCount >= 1) return 5;

    return 10; // No relevance detected
}

/**
 * Determine which mission phases this content impacts
 */
export function identifyRelevantAnchors(
    content: string,
    actors: string[],
    actorGraph?: Map<string, any>
): string[] {
    const relevant: string[] = [];

    Object.entries(OPERATION_TORQUE_ANCHORS).forEach(([key, anchor]) => {
        const distance = calculateMissionDistance(
            content,
            anchor.patterns,
            actors.length > 0
        );

        // Threshold: distance <= 5 considered relevant
        if (distance <= 5) {
            relevant.push(anchor.id);
        }
    });

    return relevant;
}

/**
 * Calculate overall mission alignment strength
 * Returns weighted score based on phase priorities
 */
export function calculateMissionAlignmentScore(distances: {
    governance: number;
    enterprise: number;
    defense: number;
    business: number;
}): number {
    const weights = {
        governance: OPERATION_TORQUE_ANCHORS.governance_indicators.weight,
        enterprise: OPERATION_TORQUE_ANCHORS.enterprise_consolidation.weight,
        defense: OPERATION_TORQUE_ANCHORS.defense_actions.weight,
        business: OPERATION_TORQUE_ANCHORS.business_foundation.weight,
    };

    // Invert distances (closer = higher score) and weight
    const governanceScore = (10 - distances.governance) * weights.governance;
    const enterpriseScore = (10 - distances.enterprise) * weights.enterprise;
    const defenseScore = (10 - distances.defense) * weights.defense;
    const businessScore = (10 - distances.business) * weights.business;

    const totalWeight = weights.governance + weights.enterprise + weights.defense + weights.business;

    return (governanceScore + enterpriseScore + defenseScore + businessScore) / totalWeight;
}

/**
 * Update mission anchors with newly identified actors
 */
export function updateAnchorActors(
    anchorId: string,
    actorId: string
): void {
    const anchor = Object.values(OPERATION_TORQUE_ANCHORS).find(
        a => a.id === anchorId
    );

    if (anchor && anchor.actors && !anchor.actors.includes(actorId)) {
        anchor.actors.push(actorId);
    }
}
