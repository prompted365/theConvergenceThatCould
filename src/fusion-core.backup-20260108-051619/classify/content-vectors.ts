import { ContentVectors, VerificationState } from "../types/fusion-core.js";
import { OPERATION_TORQUE_ANCHORS } from "../anchors/mission-anchors.js";

/**
 * Content Vector Classifier
 *
 * Binary classification against concrete questions.
 * No floating scores - just: "Does this contain X? Yes/No + details"
 *
 * TODO: Integrate with LLM for semantic extraction (structured outputs)
 * For now: Rule-based extraction with clear patterns
 */

export class ContentVectorClassifier {
    /**
     * Extract content vectors from raw signal content
     */
    async extractVectors(
        content: string,
        participants: string[],
        metadata?: any
    ): Promise<ContentVectors> {
        const lowerContent = content.toLowerCase();

        const vectors: ContentVectors = {
            contains_commitment: this.detectCommitment(lowerContent),
            contains_blocker: this.detectBlocker(lowerContent),
            contains_resource: this.detectResource(lowerContent),
            contains_threat: this.detectThreat(lowerContent),
            contains_timeline: this.detectTimeline(lowerContent),
            contains_new_actor: this.detectNewActor(lowerContent, participants),
            contains_contradiction: false, // Requires context - set externally
        };

        // Extract details for each detected vector
        if (vectors.contains_commitment) {
            vectors.commitment_details = this.extractCommitmentDetails(content, participants);
        }

        if (vectors.contains_blocker) {
            vectors.blocker_details = this.extractBlockerDetails(content);
        }

        if (vectors.contains_resource) {
            vectors.resource_details = this.extractResourceDetails(content, participants);
        }

        if (vectors.contains_threat) {
            vectors.threat_details = this.extractThreatDetails(content);
        }

        if (vectors.contains_timeline) {
            vectors.timeline_details = this.extractTimelineDetails(content);
        }

        if (vectors.contains_new_actor) {
            vectors.new_actor_details = this.extractNewActorDetails(content, participants);
        }

        return vectors;
    }

    /**
     * Detect commitment patterns
     */
    private detectCommitment(content: string): boolean {
        const commitmentPatterns = [
            /i will/i,
            /we will/i,
            /i'll/i,
            /we'll/i,
            /i commit/i,
            /we commit/i,
            /i promise/i,
            /i can deliver/i,
            /we can deliver/i,
            /by \w+ (i|we) will/i,
            /going to (provide|deliver|send|complete)/i,
        ];

        return commitmentPatterns.some(pattern => pattern.test(content));
    }

    private extractCommitmentDetails(content: string, participants: string[]) {
        // Extract the actor (first participant for now)
        const actor = participants[0] || "unknown";

        // Extract action (simple regex)
        const actionMatch = content.match(/(?:will|going to|commit to) (.+?)(?:\.|by|before)/i);
        const action = actionMatch ? actionMatch[1].trim() : "unspecified action";

        // Extract deadline
        const deadlineMatch = content.match(/by (\w+ \d+|\w+day|next \w+|end of \w+)/i);
        const deadline = deadlineMatch ? deadlineMatch[1] : undefined;

        // Verifiable if specific action + deadline
        const verifiable = !!deadlineMatch && action !== "unspecified action";

        return {
            actor,
            action,
            deadline,
            verifiable,
        };
    }

    /**
     * Detect blocker patterns
     */
    private detectBlocker(content: string): boolean {
        const blockerPatterns = [
            /blocker/i,
            /blocked by/i,
            /obstacle/i,
            /can't (move forward|proceed|continue) (until|because)/i,
            /waiting (on|for)/i,
            /dependency on/i,
            /stuck (on|because)/i,
            /issue with/i,
            /problem (is|with)/i,
            /challenge (is|with)/i,
        ];

        return blockerPatterns.some(pattern => pattern.test(content));
    }

    private extractBlockerDetails(content: string) {
        // Determine severity based on language intensity
        let severity: "critical" | "high" | "medium" | "low" = "medium";

        if (/critical|urgent|immediately|can't proceed/i.test(content)) {
            severity = "critical";
        } else if (/important|soon|blocker/i.test(content)) {
            severity = "high";
        } else if (/minor|small|slight/i.test(content)) {
            severity = "low";
        }

        // Extract type
        const typeMatch = content.match(/(?:blocker|issue|problem) (is|with) (.+?)(?:\.|,|$)/i);
        const type = typeMatch ? typeMatch[2].trim() : "unspecified";

        // Determine affected phase (check against mission anchors)
        let affected_phase = "unknown";
        Object.entries(OPERATION_TORQUE_ANCHORS).forEach(([key, anchor]) => {
            if (anchor.patterns.some((p: string) => content.toLowerCase().includes(p.toLowerCase()))) {
                affected_phase = anchor.phase;
            }
        });

        return {
            type,
            severity,
            affected_phase,
        };
    }

    /**
     * Detect resource offers
     */
    private detectResource(content: string): boolean {
        const resourcePatterns = [
            /can provide/i,
            /will fund/i,
            /budget (of|for)/i,
            /access to/i,
            /\$[\d,]+/,
            /invest(ment)? (of|in)/i,
            /allocate/i,
            /resource(s)? available/i,
            /can connect you (to|with)/i,
            /introduction to/i,
        ];

        return resourcePatterns.some(pattern => pattern.test(content));
    }

    private extractResourceDetails(content: string, participants: string[]) {
        const provider = participants[0] || "unknown";

        // Determine type
        let type: "funding" | "access" | "capability" | "connection" = "capability";

        if (/\$|fund|budget|invest/i.test(content)) {
            type = "funding";
        } else if (/access to|permission|credentials/i.test(content)) {
            type = "access";
        } else if (/connect|introduction|relationship/i.test(content)) {
            type = "connection";
        }

        // Extract amount (if funding)
        const amountMatch = content.match(/\$[\d,]+[kKmMbB]?/);
        const amount = amountMatch ? amountMatch[0] : undefined;

        return {
            type,
            amount,
            provider,
        };
    }

    /**
     * Detect threats to meaning/mission
     */
    private detectThreat(content: string): boolean {
        const threatPatterns = [
            /threat/i,
            /risk (of|to)/i,
            /attack/i,
            /malicious/i,
            /distort(ion)?/i,
            /manipulat(e|ion)/i,
            /corruption/i,
            /compromise/i,
            /undermine/i,
            /sabotage/i,
            /competitor (is|trying)/i,
        ];

        return threatPatterns.some(pattern => pattern.test(content));
    }

    private extractThreatDetails(content: string) {
        // Determine type
        let type: "malicious" | "careless" | "competitive" | "regulatory" = "careless";

        if (/malicious|attack|sabotage|intentional/i.test(content)) {
            type = "malicious";
        } else if (/competitor|competitive|market/i.test(content)) {
            type = "competitive";
        } else if (/regulatory|compliance|legal/i.test(content)) {
            type = "regulatory";
        }

        // Extract target
        const targetMatch = content.match(/threat to (.+?)(?:\.|,|$)/i);
        const target = targetMatch ? targetMatch[1].trim() : "mission integrity";

        // Determine urgency
        let urgency: "immediate" | "near_term" | "long_term" = "near_term";

        if (/immediately|now|urgent|critical/i.test(content)) {
            urgency = "immediate";
        } else if (/long[- ]term|eventual|future/i.test(content)) {
            urgency = "long_term";
        }

        return {
            type,
            target,
            urgency,
        };
    }

    /**
     * Detect timeline/deadline references
     */
    private detectTimeline(content: string): boolean {
        const timelinePatterns = [
            /by \w+day/i,
            /by (end of|next) \w+/i,
            /deadline (is|of)/i,
            /due (on|by)/i,
            /before \w+ \d+/i,
            /within \d+ (days|weeks|months)/i,
            /\w+ \d+, \d{4}/,
        ];

        return timelinePatterns.some(pattern => pattern.test(content));
    }

    private extractTimelineDetails(content: string) {
        // Extract deadline
        const deadlineMatch = content.match(
            /(?:by|before|deadline|due) (?:on |is )?(\w+day|\w+ \d+|\w+ \d+, \d{4}|end of \w+|next \w+)/i
        );
        const deadline = deadlineMatch ? deadlineMatch[1] : "unspecified";

        // Extract event
        const eventMatch = content.match(/(?:deadline|due) (?:for|on) (.+?)(?:\.|,|by)/i);
        const event = eventMatch ? eventMatch[1].trim() : "unspecified event";

        // Determine flexibility
        const flexibility: "hard" | "soft" =
            /must|required|critical|hard deadline/i.test(content) ? "hard" : "soft";

        return {
            deadline,
            event,
            flexibility,
        };
    }

    /**
     * Detect new actor introductions
     */
    private detectNewActor(content: string, knownParticipants: string[]): boolean {
        const newActorPatterns = [
            /introduce you to/i,
            /meet (with )?[\w\s]+/i,
            /connect with/i,
            /colleague [\w\s]+/i,
            /my friend [\w\s]+/i,
            /[\w\s]+ (will|can) help/i,
        ];

        return newActorPatterns.some(pattern => pattern.test(content));
    }

    private extractNewActorDetails(content: string, participants: string[]) {
        // Extract name (simple pattern)
        const nameMatch = content.match(/(?:introduce|meet|connect with|colleague) (?:you to )?([A-Z][\w\s]+?)(?:\.|,|who|from)/);
        const name = nameMatch ? nameMatch[1].trim() : "unnamed actor";

        const introduced_by = participants[0] || "unknown";

        // Extract context
        const contextMatch = content.match(/who (.+?)(?:\.|,|$)/i);
        const context = contextMatch ? contextMatch[1].trim() : "no context provided";

        return {
            name,
            introduced_by,
            context,
        };
    }

    /**
     * Determine verification state
     */
    determineVerification(vectors: ContentVectors): VerificationState {
        // Can verify if there's a commitment with deadline or a resource with amount
        const can_verify =
            (vectors.contains_commitment && vectors.commitment_details?.verifiable === true) ||
            (vectors.contains_resource && !!vectors.resource_details?.amount) ||
            (vectors.contains_timeline && vectors.timeline_details?.flexibility === "hard");

        let verification_method: string | null = null;
        let verification_deadline: string | undefined = undefined;

        if (can_verify) {
            if (vectors.contains_commitment && vectors.commitment_details?.deadline) {
                verification_method = "commitment_tracking";
                verification_deadline = vectors.commitment_details.deadline;
            } else if (vectors.contains_resource) {
                verification_method = "resource_confirmation";
            } else if (vectors.contains_timeline) {
                verification_method = "deadline_tracking";
                verification_deadline = vectors.timeline_details?.deadline;
            }
        }

        return {
            can_verify,
            verified: null, // Will be updated when verified
            verification_method,
            verification_deadline,
        };
    }
}
