import { promises as fs } from "fs";
import * as path from "path";

/**
 * Weekly Meta-Learning Analyzer
 *
 * Analyzes audit feedback over 7-day windows to:
 * - Calculate accuracy metrics by category
 * - Detect systematic errors (patterns appearing 3+ times)
 * - Propose pattern weight adjustments and anchor refinements
 * - Generate actionable meta-learning prompts for human review
 *
 * Runs weekly to improve automation accuracy through supervised learning
 */

const AUDIT_DIR = path.join(process.cwd(), "audit-logs");
const FEEDBACK_DB_FILE = path.join(AUDIT_DIR, "feedback-database.jsonl");
const AUDIT_DB_FILE = path.join(AUDIT_DIR, "audit-database.jsonl");
const META_LEARNING_DIR = path.join(AUDIT_DIR, "meta-learning");

// ============================================================================
// TYPES
// ============================================================================

export interface WeeklyAnalysis {
    period: { start: string; end: string };
    signals_processed: number;
    claude_audits: number;
    accuracy_by_category: {
        content_vectors: number;
        mission_alignment: number;
        actor_assessment: number;
        pattern_prediction: number;
        routing: number;
    };
    systematic_errors: Array<{
        pattern: string;
        frequency: number;
        recommendation: string;
    }>;
    proposed_adjustments: Array<{
        type: string;
        current_value: any;
        proposed_value: any;
        reasoning: string;
    }>;
}

interface FeedbackRecord {
    timestamp: string;
    signal_id: string;
    category: string;
    automated_value: any;
    corrected_value: any;
    accuracy: number;
    learning_feedback: string[];
}

interface AuditRecord {
    signal_id: string;
    created_at: string;
    automated_analysis: any;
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

interface ErrorPattern {
    pattern: string;
    occurrences: Array<{
        signal_id: string;
        timestamp: string;
        feedback: string[];
    }>;
    frequency: number;
}

// ============================================================================
// MAIN WEEKLY ANALYSIS FUNCTION
// ============================================================================

export async function generateWeeklyAnalysis(): Promise<WeeklyAnalysis> {
    console.log("📊 Starting weekly meta-learning analysis...");

    // Ensure directories exist
    await fs.mkdir(META_LEARNING_DIR, { recursive: true });

    // Define 7-day analysis window
    const endDate = new Date();
    const startDate = new Date(endDate.getTime() - 7 * 24 * 60 * 60 * 1000);

    console.log(`   Period: ${startDate.toISOString()} to ${endDate.toISOString()}`);

    // Load data from last 7 days
    const feedbackRecords = await loadFeedbackData(startDate, endDate);
    const auditRecords = await loadAuditData(startDate, endDate);

    console.log(`   Loaded ${feedbackRecords.length} feedback records`);
    console.log(`   Loaded ${auditRecords.length} audit records`);

    // Calculate category accuracy
    const accuracyByCategory = calculateCategoryAccuracy(feedbackRecords, auditRecords);

    // Detect systematic errors (3+ occurrences)
    const systematicErrors = detectSystematicErrors(feedbackRecords, auditRecords);

    // Propose adjustments based on errors
    const proposedAdjustments = generateAdjustmentProposals(
        systematicErrors,
        accuracyByCategory,
        feedbackRecords
    );

    const analysis: WeeklyAnalysis = {
        period: {
            start: startDate.toISOString(),
            end: endDate.toISOString(),
        },
        signals_processed: auditRecords.length,
        claude_audits: auditRecords.filter(r => r.audit_status === "completed").length,
        accuracy_by_category: accuracyByCategory,
        systematic_errors: systematicErrors,
        proposed_adjustments: proposedAdjustments,
    };

    // Generate meta-learning prompt
    await generateMetaLearningPrompt(analysis);

    console.log("✅ Weekly analysis complete");
    console.log(`   Overall accuracy: ${calculateOverallAccuracy(accuracyByCategory).toFixed(1)}%`);
    console.log(`   Systematic errors found: ${systematicErrors.length}`);
    console.log(`   Adjustment proposals: ${proposedAdjustments.length}`);

    return analysis;
}

// ============================================================================
// DATA LOADING
// ============================================================================

async function loadFeedbackData(startDate: Date, endDate: Date): Promise<FeedbackRecord[]> {
    try {
        const data = await fs.readFile(FEEDBACK_DB_FILE, "utf-8");
        const lines = data.trim().split("\n").filter(l => l.trim());

        const records: FeedbackRecord[] = lines
            .map(line => {
                try {
                    return JSON.parse(line) as FeedbackRecord;
                } catch {
                    return null;
                }
            })
            .filter((r): r is FeedbackRecord => r !== null);

        // Filter by date range
        return records.filter(r => {
            const timestamp = new Date(r.timestamp);
            return timestamp >= startDate && timestamp <= endDate;
        });
    } catch (error) {
        // File doesn't exist yet or empty
        console.warn("   No feedback data found");
        return [];
    }
}

async function loadAuditData(startDate: Date, endDate: Date): Promise<AuditRecord[]> {
    try {
        const data = await fs.readFile(AUDIT_DB_FILE, "utf-8");
        const lines = data.trim().split("\n").filter(l => l.trim());

        const records: AuditRecord[] = lines
            .map(line => {
                try {
                    return JSON.parse(line) as AuditRecord;
                } catch {
                    return null;
                }
            })
            .filter((r): r is AuditRecord => r !== null);

        // Filter by date range and deduplicate (keep latest record per signal)
        const recordMap = new Map<string, AuditRecord>();
        records.forEach(r => {
            const timestamp = new Date(r.created_at);
            if (timestamp >= startDate && timestamp <= endDate) {
                recordMap.set(r.signal_id, r);
            }
        });

        return Array.from(recordMap.values());
    } catch (error) {
        // File doesn't exist yet or empty
        console.warn("   No audit data found");
        return [];
    }
}

// ============================================================================
// CATEGORY ACCURACY CALCULATION
// ============================================================================

function calculateCategoryAccuracy(
    feedbackRecords: FeedbackRecord[],
    auditRecords: AuditRecord[]
): WeeklyAnalysis["accuracy_by_category"] {
    const categoryScores = {
        content_vectors: [] as number[],
        mission_alignment: [] as number[],
        actor_assessment: [] as number[],
        pattern_prediction: [] as number[],
        routing: [] as number[],
    };

    // Use audit records for category accuracy (more reliable)
    auditRecords.forEach(record => {
        if (record.accuracy_scores) {
            categoryScores.content_vectors.push(record.accuracy_scores.content_vectors_accuracy);
            categoryScores.mission_alignment.push(record.accuracy_scores.mission_alignment_accuracy);
            categoryScores.actor_assessment.push(record.accuracy_scores.actor_assessment_accuracy);
            categoryScores.pattern_prediction.push(record.accuracy_scores.pattern_prediction_accuracy);
            categoryScores.routing.push(record.accuracy_scores.routing_accuracy);
        }
    });

    // Calculate averages
    const averages = {
        content_vectors: calculateAverage(categoryScores.content_vectors),
        mission_alignment: calculateAverage(categoryScores.mission_alignment),
        actor_assessment: calculateAverage(categoryScores.actor_assessment),
        pattern_prediction: calculateAverage(categoryScores.pattern_prediction),
        routing: calculateAverage(categoryScores.routing),
    };

    return averages;
}

function calculateAverage(values: number[]): number {
    if (values.length === 0) return 0;
    return values.reduce((sum, v) => sum + v, 0) / values.length;
}

function calculateOverallAccuracy(categoryAccuracy: WeeklyAnalysis["accuracy_by_category"]): number {
    const values = Object.values(categoryAccuracy);
    return calculateAverage(values);
}

// ============================================================================
// SYSTEMATIC ERROR DETECTION
// ============================================================================

function detectSystematicErrors(
    feedbackRecords: FeedbackRecord[],
    auditRecords: AuditRecord[]
): WeeklyAnalysis["systematic_errors"] {
    const errorPatterns = new Map<string, ErrorPattern>();

    // Analyze feedback for common error patterns
    feedbackRecords.forEach(feedback => {
        if (feedback.accuracy < 0.8) {
            // Extract error patterns from learning feedback
            feedback.learning_feedback.forEach(feedbackText => {
                const pattern = categorizeError(feedbackText, feedback.category);
                if (pattern) {
                    if (!errorPatterns.has(pattern)) {
                        errorPatterns.set(pattern, {
                            pattern,
                            occurrences: [],
                            frequency: 0,
                        });
                    }
                    const errorPattern = errorPatterns.get(pattern)!;
                    errorPattern.occurrences.push({
                        signal_id: feedback.signal_id,
                        timestamp: feedback.timestamp,
                        feedback: [feedbackText],
                    });
                    errorPattern.frequency++;
                }
            });
        }
    });

    // Also analyze Claude corrections for patterns
    auditRecords.forEach(audit => {
        if (audit.claude_corrections?.learning_feedback) {
            audit.claude_corrections.learning_feedback.forEach((feedbackText: string) => {
                const pattern = categorizeError(feedbackText, "general");
                if (pattern) {
                    if (!errorPatterns.has(pattern)) {
                        errorPatterns.set(pattern, {
                            pattern,
                            occurrences: [],
                            frequency: 0,
                        });
                    }
                    const errorPattern = errorPatterns.get(pattern)!;
                    errorPattern.occurrences.push({
                        signal_id: audit.signal_id,
                        timestamp: audit.audit_completed_at || audit.created_at,
                        feedback: [feedbackText],
                    });
                    errorPattern.frequency++;
                }
            });
        }
    });

    // Filter for systematic errors (3+ occurrences)
    const systematicErrors = Array.from(errorPatterns.values())
        .filter(ep => ep.frequency >= 3)
        .map(ep => ({
            pattern: ep.pattern,
            frequency: ep.frequency,
            recommendation: generateErrorRecommendation(ep.pattern, ep.frequency),
        }))
        .sort((a, b) => b.frequency - a.frequency);

    return systematicErrors;
}

function categorizeError(feedbackText: string, category: string): string | null {
    const lowerFeedback = feedbackText.toLowerCase();

    // Governance-related errors
    if (lowerFeedback.includes("governance") && lowerFeedback.includes("urgency")) {
        return "governance urgency underestimated";
    }
    if (lowerFeedback.includes("governance") && lowerFeedback.includes("miss")) {
        return "governance signals missed";
    }

    // Threat detection errors
    if (lowerFeedback.includes("threat") && (lowerFeedback.includes("miss") || lowerFeedback.includes("implicit"))) {
        return "missing implicit threats";
    }
    if (lowerFeedback.includes("threat") && lowerFeedback.includes("overstat")) {
        return "threat severity overstated";
    }

    // Actor reliability errors
    if (lowerFeedback.includes("actor") && lowerFeedback.includes("reliab")) {
        return "actor reliability miscalculated";
    }
    if (lowerFeedback.includes("actor") && lowerFeedback.includes("unknown")) {
        return "missing actor context";
    }

    // Commitment detection errors
    if (lowerFeedback.includes("commitment") && lowerFeedback.includes("miss")) {
        return "commitments not detected";
    }
    if (lowerFeedback.includes("commitment") && lowerFeedback.includes("false")) {
        return "false commitment detection";
    }

    // Timeline errors
    if (lowerFeedback.includes("timeline") || lowerFeedback.includes("deadline")) {
        return "timeline extraction errors";
    }

    // Routing errors
    if (lowerFeedback.includes("urgency") && (lowerFeedback.includes("too low") || lowerFeedback.includes("underestimated"))) {
        return "urgency underestimated";
    }
    if (lowerFeedback.includes("urgency") && (lowerFeedback.includes("too high") || lowerFeedback.includes("overestimated"))) {
        return "urgency overestimated";
    }

    // Pattern matching errors
    if (lowerFeedback.includes("pattern") && lowerFeedback.includes("miss")) {
        return "pattern matches missed";
    }
    if (lowerFeedback.includes("pattern") && lowerFeedback.includes("false")) {
        return "false pattern matches";
    }

    // Mission alignment errors
    if (lowerFeedback.includes("mission") && lowerFeedback.includes("distance")) {
        return "mission distance miscalculated";
    }
    if (lowerFeedback.includes("anchor") && lowerFeedback.includes("miss")) {
        return "missing relevant anchors";
    }

    return null;
}

function generateErrorRecommendation(pattern: string, frequency: number): string {
    const recommendations: Record<string, string> = {
        "governance urgency underestimated": "Increase governance-related pattern weights by 20%. Add keywords: 'regulation', 'compliance', 'authority', 'legal'.",
        "governance signals missed": "Lower governance detection threshold. Add mission anchors for regulatory terms.",
        "missing implicit threats": "Implement context-aware threat detection. Add patterns for indirect language: 'concerned about', 'worried', 'risk of'.",
        "threat severity overstated": "Reduce threat pattern weights by 15%. Add severity calibration based on actor authority.",
        "actor reliability miscalculated": "Implement weighted reliability score based on commitment/delivery ratio. Increase weight on recent interactions.",
        "missing actor context": "Expand actor metadata extraction. Track organization affiliations and role changes.",
        "commitments not detected": "Add patterns for soft commitments: 'planning to', 'will work on', 'aim to'. Expand deadline extraction.",
        "false commitment detection": "Increase commitment confidence threshold. Require explicit actor + action + timeline.",
        "timeline extraction errors": "Improve date/time parsing. Add relative timeline patterns: 'next week', 'by end of month'.",
        "urgency underestimated": "Lower urgency threshold for governance and threat signals. Increase weight on deadline proximity.",
        "urgency overestimated": "Increase urgency threshold for routine updates. Add context check for false urgency indicators.",
        "pattern matches missed": "Review pattern definitions for overly strict matching. Add fuzzy matching for semantic similarity.",
        "false pattern matches": "Increase pattern confidence threshold. Add negative examples to pattern definitions.",
        "mission distance miscalculated": "Recalibrate distance algorithm. Add semantic similarity scoring for mission anchors.",
        "missing relevant anchors": "Expand mission anchor keyword lists. Add synonyms and related concepts.",
    };

    return recommendations[pattern] || `Review ${pattern} occurrences and adjust relevant thresholds/weights.`;
}

// ============================================================================
// ADJUSTMENT PROPOSALS
// ============================================================================

function generateAdjustmentProposals(
    systematicErrors: WeeklyAnalysis["systematic_errors"],
    accuracyByCategory: WeeklyAnalysis["accuracy_by_category"],
    feedbackRecords: FeedbackRecord[]
): WeeklyAnalysis["proposed_adjustments"] {
    const adjustments: WeeklyAnalysis["proposed_adjustments"] = [];

    // Generate adjustments based on systematic errors
    systematicErrors.forEach(error => {
        const adjustment = generateAdjustmentFromError(error);
        if (adjustment) {
            adjustments.push(adjustment);
        }
    });

    // Generate adjustments based on category accuracy
    Object.entries(accuracyByCategory).forEach(([category, accuracy]) => {
        if (accuracy < 0.85) {
            // Category below threshold - propose adjustment
            const categoryAdjustments = generateCategoryAdjustments(category, accuracy, feedbackRecords);
            adjustments.push(...categoryAdjustments);
        }
    });

    return adjustments;
}

function generateAdjustmentFromError(
    error: WeeklyAnalysis["systematic_errors"][0]
): WeeklyAnalysis["proposed_adjustments"][0] | null {
    const adjustmentMap: Record<string, WeeklyAnalysis["proposed_adjustments"][0]> = {
        "governance urgency underestimated": {
            type: "pattern_weight",
            current_value: 1.0,
            proposed_value: 1.2,
            reasoning: `Governance urgency underestimated ${error.frequency} times. Increase pattern weight to prioritize governance signals.`,
        },
        "missing implicit threats": {
            type: "pattern_keywords",
            current_value: ["threat", "risk", "danger"],
            proposed_value: ["threat", "risk", "danger", "concerned about", "worried", "anxiety", "fear"],
            reasoning: `Missing implicit threats ${error.frequency} times. Add soft language patterns for threat detection.`,
        },
        "actor reliability miscalculated": {
            type: "reliability_algorithm",
            current_value: "simple_ratio",
            proposed_value: "weighted_recent",
            reasoning: `Actor reliability miscalculated ${error.frequency} times. Switch to weighted algorithm favoring recent interactions.`,
        },
        "urgency underestimated": {
            type: "urgency_threshold",
            current_value: 0.7,
            proposed_value: 0.6,
            reasoning: `Urgency underestimated ${error.frequency} times. Lower threshold to increase sensitivity.`,
        },
        "mission distance miscalculated": {
            type: "distance_algorithm",
            current_value: "keyword_match",
            proposed_value: "semantic_similarity",
            reasoning: `Mission distance miscalculated ${error.frequency} times. Upgrade to semantic similarity scoring.`,
        },
    };

    return adjustmentMap[error.pattern] || null;
}

function generateCategoryAdjustments(
    category: string,
    accuracy: number,
    feedbackRecords: FeedbackRecord[]
): WeeklyAnalysis["proposed_adjustments"] {
    const adjustments: WeeklyAnalysis["proposed_adjustments"] = [];

    // Analyze specific errors in this category
    const categoryFeedback = feedbackRecords.filter(f => f.category.startsWith(category));
    const lowAccuracyFeedback = categoryFeedback.filter(f => f.accuracy < 0.5);

    if (category === "content_vectors" && accuracy < 0.85) {
        adjustments.push({
            type: "confidence_gate",
            current_value: 0.5,
            proposed_value: 0.6,
            reasoning: `Content vectors accuracy at ${(accuracy * 100).toFixed(1)}%. Increase confidence gate to reduce false positives.`,
        });
    }

    if (category === "mission_alignment" && accuracy < 0.85) {
        adjustments.push({
            type: "mission_anchors",
            current_value: "existing_keywords",
            proposed_value: "expanded_keywords_plus_synonyms",
            reasoning: `Mission alignment accuracy at ${(accuracy * 100).toFixed(1)}%. Expand mission anchor keywords and add semantic matching.`,
        });
    }

    if (category === "routing" && accuracy < 0.85) {
        adjustments.push({
            type: "urgency_calibration",
            current_value: { immediate: 0.9, high: 0.7, medium: 0.5 },
            proposed_value: { immediate: 0.85, high: 0.65, medium: 0.45 },
            reasoning: `Routing accuracy at ${(accuracy * 100).toFixed(1)}%. Recalibrate urgency thresholds based on recent feedback.`,
        });
    }

    if (category === "pattern_prediction" && accuracy < 0.85) {
        adjustments.push({
            type: "pattern_weights",
            current_value: "uniform_1.0",
            proposed_value: "accuracy_weighted",
            reasoning: `Pattern prediction accuracy at ${(accuracy * 100).toFixed(1)}%. Weight patterns by historical accuracy rates.`,
        });
    }

    return adjustments;
}

// ============================================================================
// META-LEARNING PROMPT GENERATION
// ============================================================================

async function generateMetaLearningPrompt(analysis: WeeklyAnalysis): Promise<string> {
    const weekDate = new Date(analysis.period.end).toISOString().split("T")[0];
    const promptFile = path.join(META_LEARNING_DIR, `weekly-${weekDate}.md`);

    const overallAccuracy = calculateOverallAccuracy(analysis.accuracy_by_category);
    const categoriesBelowThreshold = Object.entries(analysis.accuracy_by_category)
        .filter(([_, acc]) => acc < 0.85)
        .map(([cat, acc]) => `- **${cat}**: ${(acc * 100).toFixed(1)}%`)
        .join("\n");

    const prompt = `# Weekly Meta-Learning Analysis
**Period**: ${new Date(analysis.period.start).toLocaleDateString()} - ${new Date(analysis.period.end).toLocaleDateString()}
**Generated**: ${new Date().toISOString()}

---

## Summary

- **Total signals processed**: ${analysis.signals_processed}
- **Claude audits completed**: ${analysis.claude_audits}
- **Overall automation accuracy**: ${(overallAccuracy * 100).toFixed(1)}%
- **Systematic errors detected**: ${analysis.systematic_errors.length}
- **Adjustment proposals**: ${analysis.proposed_adjustments.length}

---

## Accuracy by Category

| Category | Accuracy | Status |
|----------|----------|--------|
| Content Vectors | ${(analysis.accuracy_by_category.content_vectors * 100).toFixed(1)}% | ${analysis.accuracy_by_category.content_vectors >= 0.85 ? "✅ GOOD" : "⚠️ BELOW THRESHOLD"} |
| Mission Alignment | ${(analysis.accuracy_by_category.mission_alignment * 100).toFixed(1)}% | ${analysis.accuracy_by_category.mission_alignment >= 0.85 ? "✅ GOOD" : "⚠️ BELOW THRESHOLD"} |
| Actor Assessment | ${(analysis.accuracy_by_category.actor_assessment * 100).toFixed(1)}% | ${analysis.accuracy_by_category.actor_assessment >= 0.85 ? "✅ GOOD" : "⚠️ BELOW THRESHOLD"} |
| Pattern Prediction | ${(analysis.accuracy_by_category.pattern_prediction * 100).toFixed(1)}% | ${analysis.accuracy_by_category.pattern_prediction >= 0.85 ? "✅ GOOD" : "⚠️ BELOW THRESHOLD"} |
| Routing | ${(analysis.accuracy_by_category.routing * 100).toFixed(1)}% | ${analysis.accuracy_by_category.routing >= 0.85 ? "✅ GOOD" : "⚠️ BELOW THRESHOLD"} |

**Target**: 85% minimum per category

${categoriesBelowThreshold ? `\n### Categories Below Threshold\n${categoriesBelowThreshold}\n` : ""}

---

## Systematic Errors (3+ occurrences)

${analysis.systematic_errors.length > 0 ? analysis.systematic_errors.map((error, i) => `
### ${i + 1}. ${error.pattern}
- **Frequency**: ${error.frequency} occurrences
- **Recommendation**: ${error.recommendation}
`).join("\n") : "_No systematic errors detected (all error patterns < 3 occurrences)_"}

---

## Proposed Adjustments

${analysis.proposed_adjustments.length > 0 ? analysis.proposed_adjustments.map((adj, i) => `
### ${i + 1}. ${adj.type}
- **Current value**: \`${JSON.stringify(adj.current_value)}\`
- **Proposed value**: \`${JSON.stringify(adj.proposed_value)}\`
- **Reasoning**: ${adj.reasoning}
`).join("\n") : "_No adjustments proposed_"}

---

## Approval Workflow

**Human review required** before applying adjustments.

### To approve adjustments:
1. Review each proposed adjustment above
2. Test changes in development environment
3. Update configuration files:
   - Pattern weights: \`src/fusion-core/config/patterns.ts\`
   - Mission anchors: \`src/fusion-core/config/mission-anchors.ts\`
   - Thresholds: \`src/fusion-core/config/thresholds.ts\`
4. Deploy changes with monitoring
5. Document approval in: \`audit-logs/meta-learning/approvals/${weekDate}.md\`

### To reject adjustments:
1. Document reasoning in: \`audit-logs/meta-learning/rejections/${weekDate}.md\`
2. If errors persist, escalate for deeper investigation

---

## Next Steps

- [ ] Review accuracy metrics
- [ ] Analyze systematic error patterns
- [ ] Evaluate proposed adjustments
- [ ] Approve/reject adjustments
- [ ] Update configuration if approved
- [ ] Monitor post-adjustment accuracy
- [ ] Schedule follow-up analysis in 7 days

---

**Auto-generated by meta-learning analyzer**
`;

    await fs.writeFile(promptFile, prompt);
    console.log(`📝 Meta-learning prompt generated: ${promptFile}`);

    return promptFile;
}

// ============================================================================
// EXPORT
// ============================================================================

export default {
    generateWeeklyAnalysis,
};
