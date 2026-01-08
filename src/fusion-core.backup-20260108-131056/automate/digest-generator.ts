import { ActionableSignal } from "../types/fusion-core.js";
import { getActionRouter } from "./action-router.js";
import { getRawLogger } from "../ingest/raw-logger.js";
import { promises as fs } from "fs";
import path from "path";

/**
 * Digest Generator
 *
 * Generates periodic summaries:
 * - Daily: High-signal rollup (06:00)
 * - Weekly: Mission progress analysis
 * - Monthly: Trajectory assessment vs 4-year objectives
 */

const DIGESTS_DIR = path.join(process.cwd(), "src/fusion-core/logs/digests");

export class DigestGenerator {
    constructor() {
        this.ensureDirectories();
    }

    private async ensureDirectories(): Promise<void> {
        await fs.mkdir(DIGESTS_DIR, { recursive: true });
        await fs.mkdir(path.join(DIGESTS_DIR, "daily"), { recursive: true });
        await fs.mkdir(path.join(DIGESTS_DIR, "weekly"), { recursive: true });
        await fs.mkdir(path.join(DIGESTS_DIR, "monthly"), { recursive: true });
    }

    /**
     * Generate daily digest
     */
    async generateDailyDigest(): Promise<string> {
        const router = await getActionRouter();
        const logger = await getRawLogger();

        // Get today's signals
        const todaySignals = await logger.getTodaySignals("enriched");

        // Get pending daily actions
        const dailyActions = await router.getPendingActions("daily_digest");

        // Get immediate alerts
        const immediateActions = await router.getPendingActions("immediate_alert");

        const digest = {
            date: new Date().toISOString().split("T")[0],
            generated_at: new Date().toISOString(),
            summary: {
                total_signals: todaySignals.length,
                immediate_alerts: immediateActions.length,
                daily_actions: dailyActions.length,
            },
            immediate_alerts: immediateActions.map(a => ({
                summary: a.payload.summary,
                trigger: a.trigger_reason,
                required_response: a.payload.required_response,
            })),
            daily_actions: dailyActions.map(a => ({
                summary: a.payload.summary,
                details: a.payload.details,
                deadline: a.payload.deadline,
            })),
            mission_progress: this.analyzeMissionProgress(todaySignals),
        };

        // Write to file
        const filename = `daily-${digest.date}.json`;
        const filepath = path.join(DIGESTS_DIR, "daily", filename);
        await fs.writeFile(filepath, JSON.stringify(digest, null, 2));

        // Generate markdown summary
        const markdown = this.generateDailyMarkdown(digest);
        const markdownPath = path.join(DIGESTS_DIR, "daily", `daily-${digest.date}.md`);
        await fs.writeFile(markdownPath, markdown);

        return markdownPath;
    }

    /**
     * Generate weekly digest
     */
    async generateWeeklyDigest(): Promise<string> {
        const router = await getActionRouter();
        const logger = await getRawLogger();

        const weekAgo = new Date();
        weekAgo.setDate(weekAgo.getDate() - 7);

        const weekSignals = await logger.getSignalsByDateRange(weekAgo, new Date(), "enriched");

        const weeklyActions = await router.getPendingActions("weekly_review");

        const digest = {
            week_ending: new Date().toISOString().split("T")[0],
            generated_at: new Date().toISOString(),
            summary: {
                total_signals: weekSignals.length,
                weekly_actions: weeklyActions.length,
            },
            mission_progress: this.analyzeMissionProgress(weekSignals),
            actor_insights: this.analyzeActorActivity(weekSignals),
            pattern_analysis: this.analyzePatterns(weekSignals),
        };

        const filename = `weekly-${digest.week_ending}.json`;
        const filepath = path.join(DIGESTS_DIR, "weekly", filename);
        await fs.writeFile(filepath, JSON.stringify(digest, null, 2));

        const markdown = this.generateWeeklyMarkdown(digest);
        const markdownPath = path.join(DIGESTS_DIR, "weekly", `weekly-${digest.week_ending}.md`);
        await fs.writeFile(markdownPath, markdown);

        return markdownPath;
    }

    /**
     * Analyze mission progress from signals
     */
    private analyzeMissionProgress(signals: any[]): any {
        const phaseProgress = {
            governance: { signals: 0, advances: 0, blocks: 0 },
            enterprise: { signals: 0, advances: 0, blocks: 0 },
            defense: { signals: 0, advances: 0, blocks: 0 },
            business: { signals: 0, advances: 0, blocks: 0 },
        };

        signals.forEach(signal => {
            const evaluation = signal.evaluation;

            evaluation.mission_alignment.phase_impact?.forEach((impact: any) => {
                const phase = phaseProgress[impact.phase as keyof typeof phaseProgress];
                if (phase) {
                    phase.signals++;
                    if (impact.impact_type === "advances") phase.advances++;
                    if (impact.impact_type === "blocks") phase.blocks++;
                }
            });
        });

        return phaseProgress;
    }

    /**
     * Analyze actor activity
     */
    private analyzeActorActivity(signals: any[]): any {
        const actorActivity = new Map<string, any>();

        signals.forEach(signal => {
            const actor = signal.evaluation.actor_authority.primary_actor;
            if (!actor) return;

            if (!actorActivity.has(actor.id)) {
                actorActivity.set(actor.id, {
                    name: actor.name,
                    signals: 0,
                    reliability: actor.signal_history.reliability_ratio,
                    commitments: 0,
                    resources: 0,
                });
            }

            const activity = actorActivity.get(actor.id);
            activity.signals++;

            if (signal.evaluation.content_vectors.contains_commitment) {
                activity.commitments++;
            }
            if (signal.evaluation.content_vectors.contains_resource) {
                activity.resources++;
            }
        });

        return Array.from(actorActivity.values())
            .sort((a, b) => b.signals - a.signals)
            .slice(0, 10);
    }

    /**
     * Analyze pattern occurrences
     */
    private analyzePatterns(signals: any[]): any {
        const patterns = new Map<string, number>();

        signals.forEach(signal => {
            signal.evaluation.pattern_matches?.forEach((match: any) => {
                patterns.set(match.pattern_id, (patterns.get(match.pattern_id) || 0) + 1);
            });
        });

        return Array.from(patterns.entries())
            .map(([pattern_id, count]) => ({ pattern_id, count }))
            .sort((a, b) => b.count - a.count);
    }

    /**
     * Generate daily markdown summary
     */
    private generateDailyMarkdown(digest: any): string {
        const lines = [
            `# Daily Signal Digest - ${digest.date}`,
            "",
            `Generated: ${digest.generated_at}`,
            "",
            "## Summary",
            "",
            `- **Total Signals**: ${digest.summary.total_signals}`,
            `- **Immediate Alerts**: ${digest.summary.immediate_alerts}`,
            `- **Daily Actions**: ${digest.summary.daily_actions}`,
            "",
        ];

        if (digest.immediate_alerts.length > 0) {
            lines.push("## 🚨 Immediate Alerts");
            lines.push("");
            digest.immediate_alerts.forEach((alert: any) => {
                lines.push(`### ${alert.summary}`);
                lines.push("");
                lines.push(`**Trigger**: ${alert.trigger}`);
                lines.push(`**Required Response**: ${alert.required_response}`);
                lines.push("");
            });
        }

        if (digest.daily_actions.length > 0) {
            lines.push("## Daily Actions");
            lines.push("");
            digest.daily_actions.forEach((action: any) => {
                lines.push(`- ${action.summary}`);
                if (action.deadline) {
                    lines.push(`  - Deadline: ${action.deadline}`);
                }
            });
            lines.push("");
        }

        lines.push("## Mission Progress");
        lines.push("");
        Object.entries(digest.mission_progress).forEach(([phase, progress]: [string, any]) => {
            lines.push(`### ${phase.charAt(0).toUpperCase() + phase.slice(1)}`);
            lines.push("");
            lines.push(`- Signals: ${progress.signals}`);
            lines.push(`- Advances: ${progress.advances}`);
            lines.push(`- Blocks: ${progress.blocks}`);
            lines.push("");
        });

        return lines.join("\n");
    }

    /**
     * Generate weekly markdown summary
     */
    private generateWeeklyMarkdown(digest: any): string {
        const lines = [
            `# Weekly Signal Digest - Week Ending ${digest.week_ending}`,
            "",
            `Generated: ${digest.generated_at}`,
            "",
            "## Summary",
            "",
            `- **Total Signals**: ${digest.summary.total_signals}`,
            "",
            "## Mission Progress",
            "",
        ];

        Object.entries(digest.mission_progress).forEach(([phase, progress]: [string, any]) => {
            lines.push(`### ${phase.charAt(0).toUpperCase() + phase.slice(1)}`);
            lines.push("");
            lines.push(`- Signals: ${progress.signals}`);
            lines.push(`- Advances: ${progress.advances}`);
            lines.push(`- Blocks: ${progress.blocks}`);
            lines.push("");
        });

        if (digest.actor_insights.length > 0) {
            lines.push("## Top Actors");
            lines.push("");
            digest.actor_insights.forEach((actor: any) => {
                lines.push(`### ${actor.name}`);
                lines.push("");
                lines.push(`- Signals: ${actor.signals}`);
                lines.push(`- Reliability: ${(actor.reliability * 100).toFixed(0)}%`);
                lines.push(`- Commitments: ${actor.commitments}`);
                lines.push(`- Resources: ${actor.resources}`);
                lines.push("");
            });
        }

        if (digest.pattern_analysis.length > 0) {
            lines.push("## Pattern Analysis");
            lines.push("");
            digest.pattern_analysis.forEach((pattern: any) => {
                lines.push(`- ${pattern.pattern_id}: ${pattern.count} occurrences`);
            });
            lines.push("");
        }

        return lines.join("\n");
    }
}

export async function getDigestGenerator(): Promise<DigestGenerator> {
    return new DigestGenerator();
}
