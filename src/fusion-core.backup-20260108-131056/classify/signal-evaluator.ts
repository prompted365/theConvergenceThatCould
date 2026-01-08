import { SignalEvaluation, MissionAlignment, RawSignal } from "../types/fusion-core.js";
import { ContentVectorClassifier } from "./content-vectors.js";
import { getActorGraph } from "../anchors/actor-graph.js";
import { getPatternAnchors } from "../anchors/pattern-anchors.js";
import {
    OPERATION_TORQUE_ANCHORS,
    calculateMissionDistance,
    identifyRelevantAnchors,
} from "../anchors/mission-anchors.js";

/**
 * Signal Evaluator Engine
 *
 * The fusion core. Brings together:
 * - Mission anchors (fixed objectives)
 * - Actor authority (who matters, based on history)
 * - Content vectors (binary classification)
 * - Pattern matching (self-calibrating)
 *
 * Output: Grounded measurement, not floating score
 */

export class SignalEvaluator {
    private contentClassifier: ContentVectorClassifier;

    constructor() {
        this.contentClassifier = new ContentVectorClassifier();
    }

    /**
     * Evaluate a raw signal against all anchors
     * Returns grounded measurement of signal relevance and action requirements
     */
    async evaluate(rawSignal: RawSignal): Promise<SignalEvaluation> {
        // 1. Extract content from raw signal
        const content = this.extractContent(rawSignal);
        const participants = rawSignal.participants;

        // 2. Get content vectors (binary classification)
        const contentVectors = await this.contentClassifier.extractVectors(
            content,
            participants,
            rawSignal.metadata
        );

        // 3. Get actor information
        const actorGraph = await getActorGraph();
        const primaryActor = participants[0]
            ? actorGraph.getOrCreateActor(participants[0])
            : null;

        const actorAuthority = {
            known_actor: !!primaryActor && !primaryActor.relationship_to_mission.unknown,
            primary_actor: primaryActor,
            historical_reliability: primaryActor
                ? actorGraph.getReliabilityScore(primaryActor.id)
                : 0,
            domain_authority: primaryActor?.authority_domains || [],
            relationship_strength: primaryActor
                ? actorGraph.getRelationshipStrength(primaryActor.id)
                : 0,
        };

        // 4. Calculate mission alignment
        const missionAlignment = this.calculateMissionAlignment(
            content,
            participants,
            contentVectors
        );

        // 5. Find matching patterns
        const patternAnchors = await getPatternAnchors();
        const patternMatches = this.findPatternMatches(
            content,
            contentVectors,
            patternAnchors
        );

        // 6. Determine verification state
        const verificationState = this.contentClassifier.determineVerification(contentVectors);

        // 7. Decide action requirements
        const { requires_action, action_urgency, action_type, reasoning } =
            this.determineActionRequirements(
                contentVectors,
                missionAlignment,
                actorAuthority,
                patternMatches
            );

        return {
            mission_alignment: missionAlignment,
            actor_authority: actorAuthority,
            content_vectors: contentVectors,
            verification_state: verificationState,
            pattern_matches: patternMatches,
            requires_action,
            action_urgency,
            action_type,
            reasoning,
        };
    }

    /**
     * Extract text content from raw signal
     */
    private extractContent(rawSignal: RawSignal): string {
        // Handle different source types
        switch (rawSignal.source) {
            case "meetgeek":
                // Combine title, summary, transcript if available
                const data = rawSignal.raw_data;
                return [
                    data.title || "",
                    data.summary || "",
                    data.transcript || "",
                ].filter(Boolean).join("\n");

            case "email":
                return rawSignal.raw_data.body || "";

            case "slack":
                return rawSignal.raw_data.text || "";

            default:
                return JSON.stringify(rawSignal.raw_data);
        }
    }

    /**
     * Calculate mission alignment
     */
    private calculateMissionAlignment(
        content: string,
        participants: string[],
        contentVectors: any
    ): MissionAlignment {
        const relevantAnchors = identifyRelevantAnchors(content, participants);

        // Calculate distance to each mission phase
        const distances = {
            governance: calculateMissionDistance(
                content,
                OPERATION_TORQUE_ANCHORS.governance_indicators.patterns,
                participants.length > 0
            ),
            enterprise: calculateMissionDistance(
                content,
                OPERATION_TORQUE_ANCHORS.enterprise_consolidation.patterns,
                participants.length > 0
            ),
            defense: calculateMissionDistance(
                content,
                OPERATION_TORQUE_ANCHORS.defense_actions.patterns,
                participants.length > 0
            ),
            business: calculateMissionDistance(
                content,
                OPERATION_TORQUE_ANCHORS.business_foundation.patterns,
                participants.length > 0
            ),
        };

        // Determine phase impacts
        const phaseImpact = [];

        if (distances.governance <= 3) {
            const impact = contentVectors.contains_blocker ? "blocks" : "advances";
            phaseImpact.push({
                phase: "governance",
                impact_type: impact as "advances" | "blocks" | "neutral",
                magnitude: 10 - distances.governance,
            });
        }

        if (distances.enterprise <= 3) {
            const impact = contentVectors.contains_blocker ? "blocks" : "advances";
            phaseImpact.push({
                phase: "enterprise",
                impact_type: impact as "advances" | "blocks" | "neutral",
                magnitude: 10 - distances.enterprise,
            });
        }

        if (distances.defense <= 3) {
            const impact = contentVectors.contains_threat ? "blocks" : "advances";
            phaseImpact.push({
                phase: "defense",
                impact_type: impact as "advances" | "blocks" | "neutral",
                magnitude: 10 - distances.defense,
            });
        }

        return {
            relevant_anchors: relevantAnchors,
            distance_from_target: distances,
            phase_impact: phaseImpact,
        };
    }

    /**
     * Find matching patterns with confidence scores
     */
    private findPatternMatches(
        content: string,
        contentVectors: any,
        patternAnchors: any
    ): Array<{ pattern_id: string; confidence: number; predicted_outcome: string }> {
        const matches = [];

        if (contentVectors.contains_commitment) {
            const pattern = patternAnchors.export().get("timeline_commitment");
            if (pattern) {
                matches.push({
                    pattern_id: "timeline_commitment",
                    confidence: pattern.current_weight,
                    predicted_outcome: contentVectors.commitment_details?.verifiable
                        ? "commitment_will_be_kept"
                        : "commitment_uncertain",
                });
            }
        }

        if (contentVectors.contains_resource) {
            const pattern = patternAnchors.export().get("resource_promise");
            if (pattern) {
                matches.push({
                    pattern_id: "resource_promise",
                    confidence: pattern.current_weight,
                    predicted_outcome: "resource_will_materialize",
                });
            }
        }

        if (contentVectors.contains_blocker) {
            const pattern = patternAnchors.export().get("blocker_identified");
            if (pattern) {
                matches.push({
                    pattern_id: "blocker_identified",
                    confidence: pattern.current_weight,
                    predicted_outcome: `blocker_severity_${contentVectors.blocker_details?.severity}`,
                });
            }
        }

        if (contentVectors.contains_threat) {
            const pattern = patternAnchors.export().get("threat_signal");
            if (pattern) {
                matches.push({
                    pattern_id: "threat_signal",
                    confidence: pattern.current_weight,
                    predicted_outcome: `threat_${contentVectors.threat_details?.urgency}`,
                });
            }
        }

        return matches;
    }

    /**
     * Determine if signal requires action and what type
     */
    private determineActionRequirements(
        contentVectors: any,
        missionAlignment: MissionAlignment,
        actorAuthority: any,
        patternMatches: any[]
    ): {
        requires_action: boolean;
        action_urgency: "immediate" | "daily" | "weekly" | "archive";
        action_type?: "alert" | "digest" | "verify" | "track";
        reasoning: string;
    } {
        const reasons: string[] = [];

        // Immediate action required if:
        // 1. Threat detected
        if (contentVectors.contains_threat) {
            const urgency = contentVectors.threat_details?.urgency;
            if (urgency === "immediate") {
                reasons.push(`Immediate threat detected: ${contentVectors.threat_details?.type}`);
                return {
                    requires_action: true,
                    action_urgency: "immediate",
                    action_type: "alert",
                    reasoning: reasons.join("; "),
                };
            }
        }

        // 2. Critical blocker
        if (contentVectors.contains_blocker) {
            const severity = contentVectors.blocker_details?.severity;
            if (severity === "critical") {
                reasons.push(`Critical blocker: ${contentVectors.blocker_details?.type}`);
                return {
                    requires_action: true,
                    action_urgency: "immediate",
                    action_type: "alert",
                    reasoning: reasons.join("; "),
                };
            }
        }

        // 3. High-reliability actor commitment with deadline
        if (contentVectors.contains_commitment) {
            const reliable = actorAuthority.historical_reliability > 0.7;
            const hasDeadline = contentVectors.commitment_details?.deadline;

            if (reliable && hasDeadline) {
                reasons.push(
                    `Reliable actor commitment: ${actorAuthority.primary_actor?.name || "unknown"} - ${contentVectors.commitment_details?.action}`
                );
                return {
                    requires_action: true,
                    action_urgency: "daily",
                    action_type: "verify",
                    reasoning: reasons.join("; "),
                };
            }
        }

        // 4. Very close to governance objective (distance <= 1)
        if (missionAlignment.distance_from_target.governance <= 1) {
            reasons.push("Direct governance alignment - Year 4 priority");
            return {
                requires_action: true,
                action_urgency: "daily",
                action_type: "digest",
                reasoning: reasons.join("; "),
            };
        }

        // 5. Resource offer from known actor
        if (contentVectors.contains_resource && actorAuthority.known_actor) {
            reasons.push(
                `Resource offer: ${contentVectors.resource_details?.type} from ${actorAuthority.primary_actor?.name}`
            );
            return {
                requires_action: true,
                action_urgency: "daily",
                action_type: "verify",
                reasoning: reasons.join("; "),
            };
        }

        // Weekly review if:
        // - Any mission alignment (distance <= 5)
        // - Known actor
        const anyAlignment = Object.values(missionAlignment.distance_from_target).some(
            d => d <= 5
        );

        if (anyAlignment && actorAuthority.known_actor) {
            reasons.push("Mission-aligned signal from known actor");
            return {
                requires_action: true,
                action_urgency: "weekly",
                action_type: "digest",
                reasoning: reasons.join("; "),
            };
        }

        // Otherwise: archive (noise)
        reasons.push("No mission alignment or action triggers detected");
        return {
            requires_action: false,
            action_urgency: "archive",
            reasoning: reasons.join("; "),
        };
    }
}
