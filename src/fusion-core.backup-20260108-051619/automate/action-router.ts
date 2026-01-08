import { ActionableSignal, EnrichedSignal, SignalEvaluation } from "../types/fusion-core.js";
import { promises as fs } from "fs";
import * as path from "path";

/**
 * Action Router
 *
 * Routes signals to appropriate automation based on evaluation.
 * Triggers:
 * - Immediate alerts (critical threats, blockers)
 * - Daily digests (high-value signals)
 * - Weekly reviews (mission-aligned signals)
 * - Verification tracking (commitments to verify)
 */

const ACTIONABLE_LOGS_DIR = path.join(process.cwd(), "src/fusion-core/logs/actionable");

export class ActionRouter {
    constructor() {
        this.ensureDirectories();
    }

    /**
     * Ensure directories exist
     */
    private async ensureDirectories(): Promise<void> {
        await fs.mkdir(ACTIONABLE_LOGS_DIR, { recursive: true });
        await fs.mkdir(path.join(ACTIONABLE_LOGS_DIR, "immediate"), { recursive: true });
        await fs.mkdir(path.join(ACTIONABLE_LOGS_DIR, "daily"), { recursive: true });
        await fs.mkdir(path.join(ACTIONABLE_LOGS_DIR, "weekly"), { recursive: true });
        await fs.mkdir(path.join(ACTIONABLE_LOGS_DIR, "verify"), { recursive: true });
    }

    /**
     * Route enriched signal based on evaluation
     */
    async routeSignal(enrichedSignal: EnrichedSignal): Promise<ActionableSignal | null> {
        const evaluation = enrichedSignal.evaluation;

        if (!evaluation.requires_action) {
            // Archive - no action needed
            return null;
        }

        const actionable: ActionableSignal = {
            enriched_id: enrichedSignal.raw_id,
            action_type: this.mapToActionType(evaluation),
            trigger_reason: evaluation.reasoning,
            payload: this.buildPayload(enrichedSignal),
            created_at: new Date().toISOString(),
            resolved: false,
        };

        // Write to appropriate action queue
        await this.writeActionable(actionable);

        // Execute immediate actions if needed
        if (actionable.action_type === "immediate_alert") {
            await this.executeImmediateAlert(actionable);
        }

        return actionable;
    }

    /**
     * Map evaluation to action type
     */
    private mapToActionType(
        evaluation: SignalEvaluation
    ): "immediate_alert" | "daily_digest" | "weekly_review" | "verification_required" {
        if (evaluation.action_urgency === "immediate") {
            return "immediate_alert";
        }

        if (evaluation.action_type === "verify") {
            return "verification_required";
        }

        if (evaluation.action_urgency === "daily") {
            return "daily_digest";
        }

        return "weekly_review";
    }

    /**
     * Build action payload
     */
    private buildPayload(enrichedSignal: EnrichedSignal): any {
        const evaluation = enrichedSignal.evaluation;
        const rawSignal = enrichedSignal.raw_signal;

        const payload: any = {
            summary: this.generateSummary(enrichedSignal),
            details: {
                signal_id: rawSignal.id,
                source: rawSignal.source,
                timestamp: rawSignal.timestamp,
                participants: rawSignal.participants,
                mission_alignment: evaluation.mission_alignment,
                actor_info: evaluation.actor_authority.primary_actor
                    ? {
                          name: evaluation.actor_authority.primary_actor.name,
                          reliability: evaluation.actor_authority.historical_reliability,
                      }
                    : null,
            },
        };

        // Add specific details based on content vectors
        if (evaluation.content_vectors.contains_commitment) {
            payload.commitment = evaluation.content_vectors.commitment_details;
            payload.deadline = evaluation.content_vectors.commitment_details?.deadline;
        }

        if (evaluation.content_vectors.contains_threat) {
            payload.threat = evaluation.content_vectors.threat_details;
        }

        if (evaluation.content_vectors.contains_blocker) {
            payload.blocker = evaluation.content_vectors.blocker_details;
        }

        if (evaluation.content_vectors.contains_resource) {
            payload.resource = evaluation.content_vectors.resource_details;
        }

        // Add required response for actionable items
        if (evaluation.action_type === "alert") {
            payload.required_response = this.generateRequiredResponse(evaluation);
        }

        return payload;
    }

    /**
     * Generate human-readable summary
     */
    private generateSummary(enrichedSignal: EnrichedSignal): string {
        const evaluation = enrichedSignal.evaluation;
        const actors = enrichedSignal.raw_signal.participants.join(", ");

        const parts: string[] = [];

        // Actor info
        if (evaluation.actor_authority.primary_actor) {
            const actor = evaluation.actor_authority.primary_actor;
            const reliability = (evaluation.actor_authority.historical_reliability * 100).toFixed(0);
            parts.push(`${actor.name} (${reliability}% reliable)`);
        } else {
            parts.push(`Unknown actor: ${actors}`);
        }

        // Key content
        if (evaluation.content_vectors.contains_threat) {
            const threat = evaluation.content_vectors.threat_details;
            parts.push(`⚠️ THREAT: ${threat?.type} - ${threat?.target}`);
        }

        if (evaluation.content_vectors.contains_blocker) {
            const blocker = evaluation.content_vectors.blocker_details;
            parts.push(`🚧 BLOCKER: ${blocker?.severity} - ${blocker?.type}`);
        }

        if (evaluation.content_vectors.contains_commitment) {
            const commit = evaluation.content_vectors.commitment_details;
            parts.push(`✓ Commitment: ${commit?.action} ${commit?.deadline ? `by ${commit.deadline}` : ""}`);
        }

        if (evaluation.content_vectors.contains_resource) {
            const resource = evaluation.content_vectors.resource_details;
            parts.push(`💰 Resource: ${resource?.type} ${resource?.amount || ""}`);
        }

        // Mission alignment
        const closestPhase = this.getClosestMissionPhase(evaluation.mission_alignment.distance_from_target);
        if (closestPhase) {
            parts.push(`🎯 ${closestPhase.phase} (distance: ${closestPhase.distance})`);
        }

        return parts.join(" | ");
    }

    /**
     * Generate required response text
     */
    private generateRequiredResponse(evaluation: SignalEvaluation): string {
        if (evaluation.content_vectors.contains_threat) {
            return "Assess threat and determine defensive response";
        }

        if (evaluation.content_vectors.contains_blocker) {
            const severity = evaluation.content_vectors.blocker_details?.severity;
            if (severity === "critical") {
                return "Immediately address or escalate blocker";
            }
            return "Evaluate blocker and create resolution plan";
        }

        if (evaluation.content_vectors.contains_commitment) {
            return "Track commitment and set verification reminder";
        }

        return "Review and determine next action";
    }

    /**
     * Get closest mission phase
     */
    private getClosestMissionPhase(distances: any): { phase: string; distance: number } | null {
        const phases = Object.entries(distances) as [string, number][];
        const sorted = phases.sort((a, b) => a[1] - b[1]);

        if (sorted[0][1] <= 5) {
            return { phase: sorted[0][0], distance: sorted[0][1] };
        }

        return null;
    }

    /**
     * Write actionable signal to queue
     */
    private async writeActionable(actionable: ActionableSignal): Promise<void> {
        const queueDir = {
            immediate_alert: "immediate",
            daily_digest: "daily",
            weekly_review: "weekly",
            verification_required: "verify",
        }[actionable.action_type];

        const filename = `${actionable.enriched_id}.json`;
        const filepath = path.join(ACTIONABLE_LOGS_DIR, queueDir, filename);

        await fs.writeFile(filepath, JSON.stringify(actionable, null, 2));
    }

    /**
     * Execute immediate alert
     */
    private async executeImmediateAlert(actionable: ActionableSignal): Promise<void> {
        // Write to immediate alerts file for CLI pickup
        const alertsFile = path.join(ACTIONABLE_LOGS_DIR, "immediate-alerts.jsonl");

        const alert = {
            timestamp: new Date().toISOString(),
            signal_id: actionable.enriched_id,
            summary: actionable.payload.summary,
            required_response: actionable.payload.required_response,
            details: actionable.payload.details,
        };

        await fs.appendFile(alertsFile, JSON.stringify(alert) + "\n");

        // TODO: Add external notification integrations
        // - Email
        // - Slack
        // - SMS
        // - Desktop notification

        console.error(`\n🚨 IMMEDIATE ALERT: ${actionable.payload.summary}\n`);
    }

    /**
     * Get pending actions by type
     */
    async getPendingActions(
        type: "immediate_alert" | "daily_digest" | "weekly_review" | "verification_required"
    ): Promise<ActionableSignal[]> {
        const queueDir = {
            immediate_alert: "immediate",
            daily_digest: "daily",
            weekly_review: "weekly",
            verification_required: "verify",
        }[type];

        const dirPath = path.join(ACTIONABLE_LOGS_DIR, queueDir);
        const files = await fs.readdir(dirPath);

        const actions: ActionableSignal[] = [];

        for (const file of files) {
            if (!file.endsWith(".json")) continue;

            const filepath = path.join(dirPath, file);
            const data = await fs.readFile(filepath, "utf-8");
            const action = JSON.parse(data);

            if (!action.resolved) {
                actions.push(action);
            }
        }

        return actions;
    }

    /**
     * Mark action as resolved
     */
    async resolveAction(
        enrichedId: string,
        type: "immediate_alert" | "daily_digest" | "weekly_review" | "verification_required",
        resolutionNote?: string
    ): Promise<void> {
        const queueDir = {
            immediate_alert: "immediate",
            daily_digest: "daily",
            weekly_review: "weekly",
            verification_required: "verify",
        }[type];

        const filepath = path.join(ACTIONABLE_LOGS_DIR, queueDir, `${enrichedId}.json`);

        try {
            const data = await fs.readFile(filepath, "utf-8");
            const action: ActionableSignal = JSON.parse(data);

            action.resolved = true;
            action.resolution_note = resolutionNote;

            await fs.writeFile(filepath, JSON.stringify(action, null, 2));
        } catch (error) {
            console.error(`Failed to resolve action ${enrichedId}:`, error);
        }
    }

    /**
     * Get action statistics
     */
    async getStats(): Promise<{
        immediate_pending: number;
        daily_pending: number;
        weekly_pending: number;
        verify_pending: number;
    }> {
        const immediate = await this.getPendingActions("immediate_alert");
        const daily = await this.getPendingActions("daily_digest");
        const weekly = await this.getPendingActions("weekly_review");
        const verify = await this.getPendingActions("verification_required");

        return {
            immediate_pending: immediate.length,
            daily_pending: daily.length,
            weekly_pending: weekly.length,
            verify_pending: verify.length,
        };
    }
}

// Singleton instance
let actionRouterInstance: ActionRouter | null = null;

export async function getActionRouter(): Promise<ActionRouter> {
    if (!actionRouterInstance) {
        actionRouterInstance = new ActionRouter();
    }
    return actionRouterInstance;
}
