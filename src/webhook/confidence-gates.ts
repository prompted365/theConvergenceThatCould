import { promises as fs } from "fs";
import * as path from "path";
import { SignalEvaluation } from "../fusion-core/types/fusion-core.js";
import { getActionRouter } from "../fusion-core/automate/action-router.js";

/**
 * Confidence-Gated Automation System
 *
 * Only auto-acts when accuracy is high enough based on historical performance.
 * Low confidence signals go to human review.
 *
 * Production implementation - no stubs.
 */

const AUDIT_DB_FILE = path.join(process.cwd(), "audit-logs", "audit-database.jsonl");
const CONFIDENCE_REPORTS_DIR = path.join(process.cwd(), "audit-logs", "confidence-reports");
const REVIEW_PROMPTS_DIR = path.join(process.cwd(), "audit-logs", "review-prompts");

// ============================================================================
// CONFIGURATION
// ============================================================================

const CONFIDENCE_THRESHOLDS = {
    auto_act: 0.90,        // Can take action automatically
    human_review: 0.70,    // Needs review but not urgent
    immediate_review: 0.50 // Low confidence, flag immediately
};

const HISTORICAL_WINDOW_DAYS = 30;

// ============================================================================
// TYPES
// ============================================================================

export interface ConfidenceAssessment {
    signal_id: string;
    category_confidence: {
        content_vectors: number;
        mission_alignment: number;
        actor_assessment: number;
        routing: number;
    };
    overall_confidence: number;
    can_auto_act: boolean;
    requires_human_review: boolean;
    reasoning: string;
}

interface AuditRecord {
    signal_id: string;
    created_at: string;
    automated_analysis: SignalEvaluation;
    raw_signal: any;
    needs_claude_audit: boolean;
    claude_wake_reason?: string;
    audit_status: "pending" | "in_progress" | "completed" | "skipped";
    audit_completed_at?: string;
    claude_corrections?: any;
    accuracy_scores?: {
        content_vectors_accuracy: number;
        mission_alignment_accuracy: number;
        actor_assessment_accuracy: number;
        pattern_prediction_accuracy: number;
        routing_accuracy: number;
        overall_accuracy: number;
    };
}

interface HistoricalAccuracy {
    content_vectors: number;
    mission_alignment: number;
    actor_assessment: number;
    routing: number;
    overall: number;
    sample_size: number;
}

interface ExecutionResult {
    executed: boolean;
    action_taken?: string;
    held_for_review?: boolean;
    confidence_assessment: ConfidenceAssessment;
}

interface ConfidenceReport {
    date: string;
    signals_auto_acted: number;
    signals_held_for_review: number;
    signals_immediate_review: number;
    avg_confidence: number;
    category_confidence: {
        content_vectors: number;
        mission_alignment: number;
        actor_assessment: number;
        routing: number;
    };
}

// ============================================================================
// CONFIDENCE CALCULATOR
// ============================================================================

/**
 * Load historical accuracy from completed audits
 */
async function loadHistoricalAccuracy(): Promise<HistoricalAccuracy> {
    try {
        const data = await fs.readFile(AUDIT_DB_FILE, 'utf-8');
        const lines = data.trim().split('\n').filter(l => l.trim());

        // Filter completed audits from last 30 days
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - HISTORICAL_WINDOW_DAYS);

        const completedAudits: AuditRecord[] = lines
            .map(line => JSON.parse(line))
            .filter(record =>
                record.audit_status === 'completed' &&
                record.accuracy_scores &&
                new Date(record.audit_completed_at!) >= cutoffDate
            );

        if (completedAudits.length === 0) {
            // No historical data - use conservative defaults
            return {
                content_vectors: 0.75,
                mission_alignment: 0.75,
                actor_assessment: 0.75,
                routing: 0.75,
                overall: 0.75,
                sample_size: 0
            };
        }

        // Calculate average accuracy per category
        const totals = completedAudits.reduce(
            (acc, record) => {
                acc.content_vectors += record.accuracy_scores!.content_vectors_accuracy;
                acc.mission_alignment += record.accuracy_scores!.mission_alignment_accuracy;
                acc.actor_assessment += record.accuracy_scores!.actor_assessment_accuracy;
                acc.routing += record.accuracy_scores!.routing_accuracy;
                acc.overall += record.accuracy_scores!.overall_accuracy;
                return acc;
            },
            {
                content_vectors: 0,
                mission_alignment: 0,
                actor_assessment: 0,
                routing: 0,
                overall: 0
            }
        );

        const count = completedAudits.length;

        return {
            content_vectors: totals.content_vectors / count,
            mission_alignment: totals.mission_alignment / count,
            actor_assessment: totals.actor_assessment / count,
            routing: totals.routing / count,
            overall: totals.overall / count,
            sample_size: count
        };
    } catch (error) {
        // File doesn't exist or error reading - use conservative defaults
        return {
            content_vectors: 0.75,
            mission_alignment: 0.75,
            actor_assessment: 0.75,
            routing: 0.75,
            overall: 0.75,
            sample_size: 0
        };
    }
}

/**
 * Assess confidence for a signal based on historical accuracy
 */
export async function assessConfidence(
    signalId: string,
    evaluation: SignalEvaluation
): Promise<ConfidenceAssessment> {
    const historicalAccuracy = await loadHistoricalAccuracy();

    // Use historical accuracy as confidence proxy
    const categoryConfidence = {
        content_vectors: historicalAccuracy.content_vectors,
        mission_alignment: historicalAccuracy.mission_alignment,
        actor_assessment: historicalAccuracy.actor_assessment,
        routing: historicalAccuracy.routing
    };

    // Calculate overall confidence (weighted average)
    // Higher weight on content vectors and routing as they drive actions
    const overallConfidence = (
        categoryConfidence.content_vectors * 0.35 +
        categoryConfidence.mission_alignment * 0.20 +
        categoryConfidence.actor_assessment * 0.15 +
        categoryConfidence.routing * 0.30
    );

    // Determine if we can auto-act
    const canAutoAct =
        overallConfidence >= CONFIDENCE_THRESHOLDS.auto_act &&
        Object.values(categoryConfidence).every(c => c >= 0.85);

    // Determine if requires human review
    const requiresHumanReview = !canAutoAct;

    // Generate reasoning
    const reasoning = generateConfidenceReasoning(
        overallConfidence,
        categoryConfidence,
        historicalAccuracy.sample_size,
        evaluation
    );

    return {
        signal_id: signalId,
        category_confidence: categoryConfidence,
        overall_confidence: overallConfidence,
        can_auto_act: canAutoAct,
        requires_human_review: requiresHumanReview,
        reasoning
    };
}

/**
 * Generate human-readable confidence reasoning
 */
function generateConfidenceReasoning(
    overallConfidence: number,
    categoryConfidence: {
        content_vectors: number;
        mission_alignment: number;
        actor_assessment: number;
        routing: number;
    },
    sampleSize: number,
    evaluation: SignalEvaluation
): string {
    const parts: string[] = [];

    // Overall assessment
    if (overallConfidence >= CONFIDENCE_THRESHOLDS.auto_act) {
        parts.push(`High confidence (${(overallConfidence * 100).toFixed(1)}%) - system can auto-act`);
    } else if (overallConfidence >= CONFIDENCE_THRESHOLDS.human_review) {
        parts.push(`Medium confidence (${(overallConfidence * 100).toFixed(1)}%) - requires human review`);
    } else {
        parts.push(`Low confidence (${(overallConfidence * 100).toFixed(1)}%) - requires immediate review`);
    }

    // Historical basis
    if (sampleSize === 0) {
        parts.push("No historical data - using conservative defaults");
    } else {
        parts.push(`Based on ${sampleSize} audits from last ${HISTORICAL_WINDOW_DAYS} days`);
    }

    // Category breakdown
    const weakCategories = Object.entries(categoryConfidence)
        .filter(([_, conf]) => conf < 0.85)
        .map(([cat, conf]) => `${cat}: ${(conf * 100).toFixed(1)}%`);

    if (weakCategories.length > 0) {
        parts.push(`Weak categories: ${weakCategories.join(", ")}`);
    }

    // Special conditions
    if (isGovernanceSignal(evaluation) && overallConfidence < 0.80) {
        parts.push("Governance signal requires higher confidence threshold");
    }

    return parts.join(". ");
}

/**
 * Check if signal is governance-related
 */
function isGovernanceSignal(evaluation: SignalEvaluation): boolean {
    return evaluation.mission_alignment.distance_from_target.governance <= 2;
}

// ============================================================================
// DECISION LOGIC
// ============================================================================

export function shouldAutoAct(
    confidence: ConfidenceAssessment,
    evaluation: SignalEvaluation
): {
    decision: "auto_act" | "human_review" | "immediate_review";
    reasoning: string;
} {
    const categoryValues = Object.values(confidence.category_confidence);

    // IMMEDIATE REVIEW: Any category below 0.50 OR governance signal with confidence < 0.80
    if (categoryValues.some(c => c < CONFIDENCE_THRESHOLDS.immediate_review)) {
        return {
            decision: "immediate_review",
            reasoning: "One or more categories below 50% confidence - requires immediate human review"
        };
    }

    if (isGovernanceSignal(evaluation) && confidence.overall_confidence < 0.80) {
        return {
            decision: "immediate_review",
            reasoning: "Governance signal with confidence below 80% - requires immediate review"
        };
    }

    // AUTO-ACT: Overall >= 0.90 AND all categories >= 0.85
    if (
        confidence.overall_confidence >= CONFIDENCE_THRESHOLDS.auto_act &&
        categoryValues.every(c => c >= 0.85)
    ) {
        return {
            decision: "auto_act",
            reasoning: "High confidence across all categories - safe to auto-act"
        };
    }

    // HUMAN REVIEW: Everything else
    return {
        decision: "human_review",
        reasoning: "Confidence sufficient for review but not auto-action"
    };
}

// ============================================================================
// ACTION EXECUTION
// ============================================================================

/**
 * Execute action with confidence gating
 */
export async function executeWithConfidence(
    signalId: string,
    evaluation: SignalEvaluation,
    rawSignal?: any
): Promise<ExecutionResult> {
    await ensureDirectories();

    // Assess confidence
    const confidence = await assessConfidence(signalId, evaluation);

    // Make decision
    const decision = shouldAutoAct(confidence, evaluation);

    // Log decision
    await logConfidenceDecision(signalId, confidence, decision);

    // Execute based on decision
    if (decision.decision === "auto_act") {
        // Route to action queue
        const actionRouter = await getActionRouter();
        await actionRouter.routeSignal({
            raw_id: signalId,
            raw_signal: rawSignal || { id: signalId, timestamp: new Date().toISOString(), source: "meetgeek", source_id: signalId, participants: [], raw_data: {}, metadata: {} },
            evaluation,
            processed_at: new Date().toISOString(),
            processing_version: "1.0.0"
        });

        console.log(`✅ Signal ${signalId} auto-acted (confidence: ${(confidence.overall_confidence * 100).toFixed(1)}%)`);

        return {
            executed: true,
            action_taken: evaluation.action_type || "routed",
            held_for_review: false,
            confidence_assessment: confidence
        };
    } else {
        // Hold for review
        await generateReviewPrompt(signalId, evaluation, confidence, decision, rawSignal);

        console.log(`⏸️  Signal ${signalId} held for ${decision.decision} (confidence: ${(confidence.overall_confidence * 100).toFixed(1)}%)`);

        return {
            executed: false,
            held_for_review: true,
            confidence_assessment: confidence
        };
    }
}

/**
 * Log confidence decision for reporting
 */
async function logConfidenceDecision(
    signalId: string,
    confidence: ConfidenceAssessment,
    decision: { decision: string; reasoning: string }
): Promise<void> {
    const logEntry = {
        timestamp: new Date().toISOString(),
        signal_id: signalId,
        overall_confidence: confidence.overall_confidence,
        category_confidence: confidence.category_confidence,
        decision: decision.decision,
        reasoning: decision.reasoning
    };

    const logFile = path.join(CONFIDENCE_REPORTS_DIR, "decision-log.jsonl");
    await fs.appendFile(logFile, JSON.stringify(logEntry) + '\n');
}

// ============================================================================
// REVIEW PROMPT GENERATION
// ============================================================================

/**
 * Generate review prompt for low confidence signals
 */
async function generateReviewPrompt(
    signalId: string,
    evaluation: SignalEvaluation,
    confidence: ConfidenceAssessment,
    decision: { decision: string; reasoning: string },
    rawSignal?: any
): Promise<string> {
    const urgencyLabel = decision.decision === "immediate_review" ? "🚨 IMMEDIATE" : "⚠️  STANDARD";
    const urgencyNote = decision.decision === "immediate_review"
        ? "This signal requires immediate attention due to low confidence or governance sensitivity."
        : "This signal should be reviewed when convenient.";

    const prompt = `# ${urgencyLabel} Human Review Required

**Signal ID**: ${signalId}
**Timestamp**: ${new Date().toISOString()}
**Overall Confidence**: ${(confidence.overall_confidence * 100).toFixed(1)}%

---

## CONFIDENCE ASSESSMENT

**Decision**: ${decision.decision.toUpperCase()}
**Reasoning**: ${decision.reasoning}

### Category Confidence Breakdown

| Category | Confidence | Status |
|----------|-----------|--------|
| Content Vectors | ${(confidence.category_confidence.content_vectors * 100).toFixed(1)}% | ${confidence.category_confidence.content_vectors >= 0.85 ? "✅ Good" : confidence.category_confidence.content_vectors >= 0.70 ? "⚠️ Medium" : "❌ Low"} |
| Mission Alignment | ${(confidence.category_confidence.mission_alignment * 100).toFixed(1)}% | ${confidence.category_confidence.mission_alignment >= 0.85 ? "✅ Good" : confidence.category_confidence.mission_alignment >= 0.70 ? "⚠️ Medium" : "❌ Low"} |
| Actor Assessment | ${(confidence.category_confidence.actor_assessment * 100).toFixed(1)}% | ${confidence.category_confidence.actor_assessment >= 0.85 ? "✅ Good" : confidence.category_confidence.actor_assessment >= 0.70 ? "⚠️ Medium" : "❌ Low"} |
| Routing | ${(confidence.category_confidence.routing * 100).toFixed(1)}% | ${confidence.category_confidence.routing >= 0.85 ? "✅ Good" : confidence.category_confidence.routing >= 0.70 ? "⚠️ Medium" : "❌ Low"} |

**Why this matters**: ${urgencyNote}

---

## AUTOMATED ANALYSIS (Unverified)

### Action Assessment

- **Requires action**: ${evaluation.requires_action ? "YES" : "NO"}
- **Urgency**: ${evaluation.action_urgency}
- **Action type**: ${evaluation.action_type || "none"}
- **Reasoning**: ${evaluation.reasoning}

### Content Vectors

${formatContentVectors(evaluation.content_vectors)}

### Mission Alignment

- **Governance distance**: ${evaluation.mission_alignment.distance_from_target.governance}
- **Enterprise distance**: ${evaluation.mission_alignment.distance_from_target.enterprise}
- **Defense distance**: ${evaluation.mission_alignment.distance_from_target.defense}
- **Business distance**: ${evaluation.mission_alignment.distance_from_target.business}

**Relevant anchors**: ${evaluation.mission_alignment.relevant_anchors.join(", ") || "none"}

### Actor Authority

${formatActorAuthority(evaluation.actor_authority)}

### Pattern Matches

${evaluation.pattern_matches.map(p =>
    `- **${p.pattern_id}** (confidence: ${(p.confidence * 100).toFixed(0)}%)\n  Prediction: ${p.predicted_outcome}`
).join("\n") || "- none"}

---

## RAW DATA

${rawSignal ? `\`\`\`json
${JSON.stringify(rawSignal, null, 2)}
\`\`\`` : "No raw signal data available"}

---

## YOUR TASK

Review the automated analysis above and decide:

1. **Should this signal be acted upon?** If yes, what action?
2. **Are the content vectors accurate?** Any corrections needed?
3. **Is the mission alignment correct?** Any phase impacts missed?
4. **Is the urgency classification appropriate?**

If you determine action is needed, you can:
- Manually route to action queue
- Create follow-up tasks
- Escalate to immediate attention

If the analysis was accurate, consider this a data point to improve confidence.
If corrections are needed, use the audit system to log them for learning.

---

**File**: \`${REVIEW_PROMPTS_DIR}/${signalId}.md\`
`;

    const promptFile = path.join(REVIEW_PROMPTS_DIR, `${signalId}.md`);
    await fs.writeFile(promptFile, prompt);

    return promptFile;
}

/**
 * Format content vectors for display
 */
function formatContentVectors(vectors: any): string {
    const items: string[] = [];

    if (vectors.contains_commitment) {
        items.push(`✓ **Commitment**: ${vectors.commitment_details?.actor} will ${vectors.commitment_details?.action}${vectors.commitment_details?.deadline ? ` by ${vectors.commitment_details.deadline}` : ""}`);
    }

    if (vectors.contains_threat) {
        items.push(`⚠️ **Threat**: ${vectors.threat_details?.type} targeting ${vectors.threat_details?.target} (urgency: ${vectors.threat_details?.urgency})`);
    }

    if (vectors.contains_blocker) {
        items.push(`🚧 **Blocker**: ${vectors.blocker_details?.type} (severity: ${vectors.blocker_details?.severity})`);
    }

    if (vectors.contains_resource) {
        items.push(`💰 **Resource**: ${vectors.resource_details?.type} from ${vectors.resource_details?.provider}`);
    }

    if (vectors.contains_timeline) {
        items.push(`📅 **Timeline**: ${vectors.timeline_details?.event} by ${vectors.timeline_details?.deadline}`);
    }

    if (vectors.contains_new_actor) {
        items.push(`👤 **New Actor**: ${vectors.new_actor_details?.name} introduced by ${vectors.new_actor_details?.introduced_by}`);
    }

    if (vectors.contains_contradiction) {
        items.push(`⚡ **Contradiction**: Conflicts with signal ${vectors.contradiction_details?.conflicts_with_signal_id}`);
    }

    return items.length > 0 ? items.join("\n") : "- No significant content vectors detected";
}

/**
 * Format actor authority for display
 */
function formatActorAuthority(authority: any): string {
    if (!authority.primary_actor) {
        return "**Primary actor**: Unknown";
    }

    const actor = authority.primary_actor;
    return `**Primary actor**: ${actor.name || actor.id}
- **Known actor**: ${authority.known_actor ? "YES" : "NO"}
- **Historical reliability**: ${(authority.historical_reliability * 100).toFixed(0)}%
- **Authority domains**: ${actor.authority_domains.join(", ") || "none"}
- **Relationship strength**: ${(authority.relationship_strength * 100).toFixed(0)}%`;
}

// ============================================================================
// REPORTING
// ============================================================================

/**
 * Generate daily confidence report
 */
export async function generateDailyReport(): Promise<ConfidenceReport> {
    await ensureDirectories();

    const today = new Date().toISOString().split('T')[0];
    const logFile = path.join(CONFIDENCE_REPORTS_DIR, "decision-log.jsonl");

    try {
        const data = await fs.readFile(logFile, 'utf-8');
        const lines = data.trim().split('\n').filter(l => l.trim());

        // Filter today's decisions
        const todayDecisions = lines
            .map(line => JSON.parse(line))
            .filter(entry => entry.timestamp.startsWith(today));

        if (todayDecisions.length === 0) {
            return {
                date: today,
                signals_auto_acted: 0,
                signals_held_for_review: 0,
                signals_immediate_review: 0,
                avg_confidence: 0,
                category_confidence: {
                    content_vectors: 0,
                    mission_alignment: 0,
                    actor_assessment: 0,
                    routing: 0
                }
            };
        }

        const autoActed = todayDecisions.filter(d => d.decision === "auto_act").length;
        const humanReview = todayDecisions.filter(d => d.decision === "human_review").length;
        const immediateReview = todayDecisions.filter(d => d.decision === "immediate_review").length;

        const avgConfidence = todayDecisions.reduce((sum, d) => sum + d.overall_confidence, 0) / todayDecisions.length;

        const categoryTotals = todayDecisions.reduce(
            (acc, d) => {
                acc.content_vectors += d.category_confidence.content_vectors;
                acc.mission_alignment += d.category_confidence.mission_alignment;
                acc.actor_assessment += d.category_confidence.actor_assessment;
                acc.routing += d.category_confidence.routing;
                return acc;
            },
            { content_vectors: 0, mission_alignment: 0, actor_assessment: 0, routing: 0 }
        );

        const count = todayDecisions.length;

        const report: ConfidenceReport = {
            date: today,
            signals_auto_acted: autoActed,
            signals_held_for_review: humanReview,
            signals_immediate_review: immediateReview,
            avg_confidence: avgConfidence,
            category_confidence: {
                content_vectors: categoryTotals.content_vectors / count,
                mission_alignment: categoryTotals.mission_alignment / count,
                actor_assessment: categoryTotals.actor_assessment / count,
                routing: categoryTotals.routing / count
            }
        };

        // Write report
        const reportFile = path.join(CONFIDENCE_REPORTS_DIR, `${today}.json`);
        await fs.writeFile(reportFile, JSON.stringify(report, null, 2));

        // Log summary
        console.log(`\n📊 Confidence Report - ${today}`);
        console.log(`   Auto-acted: ${autoActed}`);
        console.log(`   Held for review: ${humanReview}`);
        console.log(`   Immediate review: ${immediateReview}`);
        console.log(`   Avg confidence: ${(avgConfidence * 100).toFixed(1)}%`);

        return report;
    } catch (error) {
        // No log file yet
        return {
            date: today,
            signals_auto_acted: 0,
            signals_held_for_review: 0,
            signals_immediate_review: 0,
            avg_confidence: 0,
            category_confidence: {
                content_vectors: 0,
                mission_alignment: 0,
                actor_assessment: 0,
                routing: 0
            }
        };
    }
}

/**
 * Get pending reviews
 */
export async function getPendingReviews(): Promise<string[]> {
    await ensureDirectories();

    try {
        const files = await fs.readdir(REVIEW_PROMPTS_DIR);
        return files
            .filter(f => f.endsWith('.md'))
            .map(f => path.join(REVIEW_PROMPTS_DIR, f));
    } catch (error) {
        return [];
    }
}

// ============================================================================
// UTILITIES
// ============================================================================

async function ensureDirectories(): Promise<void> {
    await fs.mkdir(path.dirname(AUDIT_DB_FILE), { recursive: true });
    await fs.mkdir(CONFIDENCE_REPORTS_DIR, { recursive: true });
    await fs.mkdir(REVIEW_PROMPTS_DIR, { recursive: true });
}

// ============================================================================
// EXPORTS
// ============================================================================

export {
    CONFIDENCE_THRESHOLDS,
    HistoricalAccuracy,
    ExecutionResult,
    ConfidenceReport
};
