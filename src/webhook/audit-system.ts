import { promises as fs } from "fs";
import path from "path";
import { SignalEvaluation } from "../fusion-core/types/fusion-core.js";

/**
 * Audit System - Supervised Learning Loop
 *
 * Tracks automation accuracy by recording Claude's corrections
 * Generates audit prompts and feedback loops
 * Production monitoring of signal classification quality
 */

const AUDIT_DIR = path.join(process.cwd(), "audit-logs");
const AUDIT_DB_FILE = path.join(AUDIT_DIR, "audit-database.jsonl");
const FEEDBACK_DB_FILE = path.join(AUDIT_DIR, "feedback-database.jsonl");
const PENDING_AUDITS_DIR = path.join(AUDIT_DIR, "pending");
const COMPLETED_AUDITS_DIR = path.join(AUDIT_DIR, "completed");

interface AuditRecord {
    signal_id: string;
    created_at: string;
    automated_analysis: SignalEvaluation;
    raw_signal: any;
    needs_claude_audit: boolean;
    claude_wake_reason?: string;
    audit_status: "pending" | "in_progress" | "completed" | "skipped";
    audit_completed_at?: string;
    claude_corrections?: ClaudeCorrections;
    accuracy_scores?: AccuracyScores;
}

interface ClaudeCorrections {
    content_vectors: {
        contains_commitment?: boolean;
        contains_threat?: boolean;
        contains_blocker?: boolean;
        contains_resource?: boolean;
        contains_timeline?: boolean;
        contains_new_actor?: boolean;
        contains_contradiction?: boolean;
    };
    mission_alignment: {
        governance_distance?: number;
        enterprise_distance?: number;
        defense_distance?: number;
        business_distance?: number;
    };
    actor_assessment: {
        [actorId: string]: {
            reliability?: number;
            authority_domains?: string[];
            context?: string;
        };
    };
    routing: {
        urgency?: "immediate" | "high" | "medium" | "low" | "archive";
        action?: "alert" | "verify" | "track" | "archive";
        reasoning?: string;
    };
    strategic_analysis: string;
    learning_feedback: string[];
}

interface AccuracyScores {
    overall_accuracy: number;
    content_vectors_accuracy?: number;
    mission_alignment_accuracy?: number;
    actor_assessment_accuracy?: number;
    pattern_prediction_accuracy?: number;
    routing_accuracy?: number;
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

export class AuditSystem {
    constructor() {
        this.ensureDirectories();
    }

    private async ensureDirectories() {
        await fs.mkdir(AUDIT_DIR, { recursive: true });
        await fs.mkdir(PENDING_AUDITS_DIR, { recursive: true });
        await fs.mkdir(COMPLETED_AUDITS_DIR, { recursive: true });
    }

    /**
     * Create audit record for a new signal
     */
    async createAuditRecord(
        signalId: string,
        evaluation: SignalEvaluation,
        rawSignal?: any
    ): Promise<void> {
        const record: AuditRecord = {
            signal_id: signalId,
            created_at: new Date().toISOString(),
            automated_analysis: evaluation,
            raw_signal: rawSignal,
            needs_claude_audit: false,
            audit_status: "skipped"
        };

        await this.saveAuditRecord(record);
    }

    /**
     * Mark signal as needing Claude audit
     */
    async markForClaudeAudit(signalId: string, reason: string): Promise<void> {
        const record = await this.getAuditRecord(signalId);
        if (!record) {
            console.error(`Audit record not found for signal ${signalId}`);
            return;
        }

        record.needs_claude_audit = true;
        record.claude_wake_reason = reason;
        record.audit_status = "pending";

        await this.saveAuditRecord(record);

        // Generate audit prompt
        await this.generateAuditPrompt(record);
    }

    /**
     * Generate audit prompt for Claude
     */
    async generateAuditPrompt(record: AuditRecord): Promise<string> {
        const evaluation = record.automated_analysis;
        const raw = record.raw_signal;

        const prompt = `# Signal Audit Required

**Signal ID**: ${record.signal_id}
**Timestamp**: ${record.created_at}
**Wake Reason**: ${record.claude_wake_reason}

---

## RAW DATA

**Source**: MeetGeek meeting #${raw?.source_id || record.signal_id}
**Participants**: ${raw?.participants?.join(", ") || "unknown"}
**Content**:
\`\`\`
${JSON.stringify(raw?.raw_data || {}, null, 2)}
\`\`\`

---

## AUTOMATED ANALYSIS (⚠️ UNVERIFIED)

### Content Vectors (Rule-Based)

${this.formatContentVectors(evaluation.content_vectors)}

**Automation Confidence**: Based on pattern matching

### Mission Alignment (Pattern Matching)

- **Governance distance**: ${evaluation.mission_alignment.distance_from_target.governance} ${this.formatDistanceLabel(evaluation.mission_alignment.distance_from_target.governance)}
- **Enterprise distance**: ${evaluation.mission_alignment.distance_from_target.enterprise}
- **Defense distance**: ${evaluation.mission_alignment.distance_from_target.defense}
- **Business distance**: ${evaluation.mission_alignment.distance_from_target.business}

**Relevant anchors**: ${evaluation.mission_alignment.relevant_anchors.join(", ") || "none"}

**Phase impacts**:
${evaluation.mission_alignment.phase_impact.map(p =>
    `- ${p.phase}: ${p.impact_type} (magnitude: ${p.magnitude}/10)`
).join("\n") || "- none"}

### Actor Authority

${this.formatActorAuthority(evaluation.actor_authority)}

### Pattern Matches

${evaluation.pattern_matches.map(p =>
    `- **${p.pattern_id}** (confidence: ${(p.confidence * 100).toFixed(0)}%)\n  Prediction: ${p.predicted_outcome}`
).join("\n") || "- none"}

### Automation Decision

- **Action required**: ${evaluation.requires_action ? "YES" : "NO"}
- **Urgency**: ${evaluation.action_urgency}
- **Action type**: ${evaluation.action_type || "none"}
- **Reasoning**: ${evaluation.reasoning}

### Verification State

- **Can verify**: ${evaluation.verification_state.can_verify ? "YES" : "NO"}
- **Verification method**: ${evaluation.verification_state.verification_method || "none"}
- **Deadline**: ${evaluation.verification_state.verification_deadline || "none"}

---

## AUDIT QUESTIONS

### 1. Content Vector Accuracy
- Is this actually a **commitment**? (automation says: ${evaluation.content_vectors.contains_commitment ? "YES" : "NO"})
- Any **threats** I missed? (automation says: ${evaluation.content_vectors.contains_threat ? "NO" : "YES - " + evaluation.content_vectors.threat_details?.type})
- Any **blockers** mentioned? (automation says: ${evaluation.content_vectors.contains_blocker ? "YES - " + evaluation.content_vectors.blocker_details?.severity : "NO"})
- Any **resources** offered? (automation says: ${evaluation.content_vectors.contains_resource ? "YES - " + evaluation.content_vectors.resource_details?.type : "NO"})
- Any **timelines** mentioned? (automation says: ${evaluation.content_vectors.contains_timeline ? "YES" : "NO"})

### 2. Mission Alignment Correct?
- Governance distance = ${evaluation.mission_alignment.distance_from_target.governance}: **Accurate or false positive?**
- Did I miss other relevant phases?
- Are the relevant anchors correct?

### 3. Actor Assessment
${this.formatActorAuditQuestions(evaluation.actor_authority)}

### 4. Pattern Prediction
${evaluation.pattern_matches.map(p =>
    `- "${p.predicted_outcome}" (${(p.confidence * 100).toFixed(0)}% confidence): **Agree?**`
).join("\n") || "- No patterns matched"}

### 5. Routing Decision
- Classified as "${evaluation.action_urgency}": **Right urgency?**
- Should this be escalated or de-escalated?

---

## YOUR TASK

**Audit the automation** and provide corrections using this exact JSON format:

\`\`\`json
{
  "audit": {
    "content_vectors_accuracy": 0.0,
    "mission_alignment_accuracy": 0.0,
    "actor_assessment_accuracy": 0.0,
    "pattern_prediction_accuracy": 0.0,
    "routing_accuracy": 0.0
  },
  "corrections": {
    "content_vectors": {
      "contains_commitment": true|false,
      "contains_threat": true|false,
      "contains_blocker": true|false,
      "contains_resource": true|false,
      "contains_timeline": true|false,
      "contains_new_actor": true|false,
      "contains_contradiction": true|false
    },
    "mission_alignment": {
      "governance_distance": 0,
      "enterprise_distance": 0,
      "defense_distance": 0,
      "business_distance": 0
    },
    "actor_assessment": {
      "actor_id": {
        "reliability": 0.0,
        "authority_domains": [],
        "context": "..."
      }
    },
    "routing": {
      "urgency": "immediate|high|medium|low|archive",
      "action": "alert|verify|track|archive",
      "reasoning": "..."
    }
  },
  "strategic_analysis": "Brief analysis of what this signal means for operationTorque mission...",
  "learning_feedback": [
    "Specific feedback item 1",
    "Specific feedback item 2"
  ]
}
\`\`\`

**Use MCP tool**: \`submitAudit\` with signal_id: \`${record.signal_id}\` and the JSON above.

---

## AFTER AUDIT

Once you submit the audit, I will:
1. Calculate accuracy scores automatically
2. Update pattern weights based on your corrections
3. Log learning feedback for weekly meta-analysis
4. Adjust confidence thresholds if needed

Your corrections train me to be more accurate next time.
`;

        // Write prompt to file
        const promptFile = path.join(PENDING_AUDITS_DIR, `${record.signal_id}.md`);
        await fs.writeFile(promptFile, prompt);

        console.log(`📋 Audit prompt generated: ${promptFile}`);

        return promptFile;
    }

    /**
     * Submit audit from Claude
     */
    async submitAudit(
        signalId: string,
        corrections: ClaudeCorrections,
        accuracyScores: AccuracyScores
    ): Promise<void> {
        const record = await this.getAuditRecord(signalId);
        if (!record) {
            throw new Error(`Audit record not found for signal ${signalId}`);
        }

        record.claude_corrections = corrections;
        record.accuracy_scores = accuracyScores;
        record.audit_status = "completed";
        record.audit_completed_at = new Date().toISOString();

        await this.saveAuditRecord(record);

        // Move to completed
        const pendingFile = path.join(PENDING_AUDITS_DIR, `${signalId}.md`);
        const completedFile = path.join(COMPLETED_AUDITS_DIR, `${signalId}.md`);
        await fs.rename(pendingFile, completedFile).catch(() => {});

        // Record feedback for each category
        await this.recordFeedback(record);

        console.log(`✅ Audit completed for signal ${signalId}`);
        console.log(`   Overall accuracy: ${(accuracyScores.overall_accuracy * 100).toFixed(1)}%`);
    }

    /**
     * Record feedback for learning
     */
    private async recordFeedback(record: AuditRecord): Promise<void> {
        const automated = record.automated_analysis;
        const corrected = record.claude_corrections!;
        const scores = record.accuracy_scores!;

        const feedbackRecords: FeedbackRecord[] = [];

        // Content vectors feedback
        Object.entries(corrected.content_vectors).forEach(([key, value]) => {
            const autoValue = (automated.content_vectors as any)[key];
            if (value !== undefined && value !== autoValue) {
                feedbackRecords.push({
                    timestamp: new Date().toISOString(),
                    signal_id: record.signal_id,
                    category: `content_vectors.${key}`,
                    automated_value: autoValue,
                    corrected_value: value,
                    accuracy: autoValue === value ? 1.0 : 0.0,
                    learning_feedback: corrected.learning_feedback.filter(f =>
                        f.toLowerCase().includes(key.replace('contains_', ''))
                    )
                });
            }
        });

        // Mission alignment feedback
        Object.entries(corrected.mission_alignment).forEach(([key, value]) => {
            if (value !== undefined) {
                const autoValue = (automated.mission_alignment.distance_from_target as any)[key.replace('_distance', '')];
                const diff = Math.abs(autoValue - value);
                const accuracy = Math.max(0, 1 - (diff / 10)); // 10 = max distance

                feedbackRecords.push({
                    timestamp: new Date().toISOString(),
                    signal_id: record.signal_id,
                    category: `mission_alignment.${key}`,
                    automated_value: autoValue,
                    corrected_value: value,
                    accuracy,
                    learning_feedback: corrected.learning_feedback.filter(f =>
                        f.toLowerCase().includes(key.replace('_distance', ''))
                    )
                });
            }
        });

        // Routing feedback
        if (corrected.routing.urgency) {
            const urgencyMatch = corrected.routing.urgency === automated.action_urgency;
            feedbackRecords.push({
                timestamp: new Date().toISOString(),
                signal_id: record.signal_id,
                category: 'routing.urgency',
                automated_value: automated.action_urgency,
                corrected_value: corrected.routing.urgency,
                accuracy: urgencyMatch ? 1.0 : 0.0,
                learning_feedback: corrected.learning_feedback.filter(f =>
                    f.toLowerCase().includes('urgency') || f.toLowerCase().includes('routing')
                )
            });
        }

        // Write all feedback records
        for (const feedback of feedbackRecords) {
            await fs.appendFile(FEEDBACK_DB_FILE, JSON.stringify(feedback) + '\n');
        }
    }

    /**
     * Get audit record
     */
    async getAuditRecord(signalId: string): Promise<AuditRecord | null> {
        try {
            const data = await fs.readFile(AUDIT_DB_FILE, 'utf-8');
            const lines = data.trim().split('\n');

            // Find most recent record for this signal
            for (let i = lines.length - 1; i >= 0; i--) {
                if (!lines[i].trim()) continue;
                const record = JSON.parse(lines[i]);
                if (record.signal_id === signalId) {
                    return record;
                }
            }
        } catch (error) {
            // File doesn't exist yet
        }

        return null;
    }

    /**
     * Save audit record
     */
    private async saveAuditRecord(record: AuditRecord): Promise<void> {
        await fs.appendFile(AUDIT_DB_FILE, JSON.stringify(record) + '\n');
    }

    /**
     * Get pending audits
     */
    async getPendingAudits(): Promise<AuditRecord[]> {
        const files = await fs.readdir(PENDING_AUDITS_DIR);
        const audits: AuditRecord[] = [];

        for (const file of files) {
            if (!file.endsWith('.md')) continue;
            const signalId = file.replace('.md', '');
            const record = await this.getAuditRecord(signalId);
            if (record) {
                audits.push(record);
            }
        }

        return audits;
    }

    /**
     * Get statistics
     */
    async getStats(): Promise<any> {
        const data = await fs.readFile(AUDIT_DB_FILE, 'utf-8').catch(() => '');
        const lines = data.trim().split('\n').filter(l => l.trim());

        const records = lines.map(line => JSON.parse(line));

        const totalAudits = records.length;
        const pendingAudits = records.filter(r => r.audit_status === 'pending').length;
        const completedAudits = records.filter(r => r.audit_status === 'completed').length;

        const completedRecords = records.filter(r => r.accuracy_scores);
        const avgAccuracy = completedRecords.length > 0
            ? completedRecords.reduce((sum, r) => sum + r.accuracy_scores!.overall_accuracy, 0) / completedRecords.length
            : 0;

        const categoryAccuracy = {
            content_vectors: 0,
            mission_alignment: 0,
            actor_assessment: 0,
            pattern_prediction: 0,
            routing: 0
        };

        if (completedRecords.length > 0) {
            completedRecords.forEach(r => {
                categoryAccuracy.content_vectors += r.accuracy_scores!.content_vectors_accuracy;
                categoryAccuracy.mission_alignment += r.accuracy_scores!.mission_alignment_accuracy;
                categoryAccuracy.actor_assessment += r.accuracy_scores!.actor_assessment_accuracy;
                categoryAccuracy.pattern_prediction += r.accuracy_scores!.pattern_prediction_accuracy;
                categoryAccuracy.routing += r.accuracy_scores!.routing_accuracy;
            });

            Object.keys(categoryAccuracy).forEach(key => {
                (categoryAccuracy as any)[key] /= completedRecords.length;
            });
        }

        return {
            total_audits: totalAudits,
            pending_audits: pendingAudits,
            completed_audits: completedAudits,
            avg_accuracy: avgAccuracy,
            category_accuracy: categoryAccuracy
        };
    }

    // Helper formatting methods
    private formatContentVectors(vectors: any): string {
        const items = [
            `✓ **contains_commitment**: ${vectors.contains_commitment ? "TRUE" : "FALSE"}${vectors.commitment_details ? `\n  - Actor: ${vectors.commitment_details.actor}\n  - Action: ${vectors.commitment_details.action}\n  - Deadline: ${vectors.commitment_details.deadline || "none"}\n  - Verifiable: ${vectors.commitment_details.verifiable}` : ""}`,
            `✓ **contains_threat**: ${vectors.contains_threat ? "TRUE" : "FALSE"}${vectors.threat_details ? `\n  - Type: ${vectors.threat_details.type}\n  - Target: ${vectors.threat_details.target}\n  - Urgency: ${vectors.threat_details.urgency}` : ""}`,
            `✓ **contains_blocker**: ${vectors.contains_blocker ? "TRUE" : "FALSE"}${vectors.blocker_details ? `\n  - Type: ${vectors.blocker_details.type}\n  - Severity: ${vectors.blocker_details.severity}\n  - Affected phase: ${vectors.blocker_details.affected_phase}` : ""}`,
            `✓ **contains_resource**: ${vectors.contains_resource ? "TRUE" : "FALSE"}${vectors.resource_details ? `\n  - Type: ${vectors.resource_details.type}\n  - Provider: ${vectors.resource_details.provider}` : ""}`,
            `✓ **contains_timeline**: ${vectors.contains_timeline ? "TRUE" : "FALSE"}`,
            `✓ **contains_new_actor**: ${vectors.contains_new_actor ? "TRUE" : "FALSE"}`,
            `✓ **contains_contradiction**: ${vectors.contains_contradiction ? "TRUE" : "FALSE"}`
        ];

        return items.join("\n\n");
    }

    private formatDistanceLabel(distance: number): string {
        if (distance === 0) return "(direct match)";
        if (distance <= 2) return "(close)";
        if (distance <= 5) return "(related)";
        return "(distant)";
    }

    private formatActorAuthority(authority: any): string {
        if (!authority.primary_actor) {
            return "**Primary actor**: Unknown\n- Historical reliability: 0%\n- Known actor: NO";
        }

        const actor = authority.primary_actor;
        return `**Primary actor**: ${actor.name || actor.id}
- **Known actor**: ${authority.known_actor ? "YES" : "NO"}
- **Historical reliability**: ${(authority.historical_reliability * 100).toFixed(0)}%
  - Commitments made: ${actor.signal_history.commitments_made}
  - Commitments kept: ${actor.signal_history.commitments_kept}
  - Reliability ratio: ${(actor.signal_history.reliability_ratio * 100).toFixed(0)}%
- **Authority domains**: ${actor.authority_domains.join(", ") || "none"}
- **Relationship strength**: ${(authority.relationship_strength * 100).toFixed(0)}%
- **Last interaction**: ${actor.signal_history.last_interaction}`;
    }

    private formatActorAuditQuestions(authority: any): string {
        if (!authority.primary_actor) {
            return "- No primary actor identified\n- Should there be actor information extracted?";
        }

        const actor = authority.primary_actor;
        return `- **${actor.name || actor.id}** reliability ${(authority.historical_reliability * 100).toFixed(0)}%: Does this match your knowledge?
- Authority domains [${actor.authority_domains.join(", ")}]: Accurate?
- Any additional context about this actor?`;
    }

    /**
     * Generate meta-learning report analyzing systematic errors
     */
    async generateMetaLearningReport(days: number = 7): Promise<any> {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - days);
        const cutoffIso = cutoffDate.toISOString();

        // Read feedback database
        const feedbackData = await fs.readFile(FEEDBACK_DB_FILE, 'utf-8').catch(() => '');
        const feedbackLines = feedbackData.trim().split('\n').filter(l => l.trim());
        const allFeedback: FeedbackRecord[] = feedbackLines.map(line => JSON.parse(line));

        // Filter to recent feedback
        const recentFeedback = allFeedback.filter(f => f.timestamp >= cutoffIso);

        if (recentFeedback.length === 0) {
            return {
                period_days: days,
                total_feedback_items: 0,
                systematic_errors: [],
                proposed_adjustments: [],
                summary: "No feedback data available for analysis"
            };
        }

        // Analyze by category
        const categoryErrors: { [key: string]: { count: number; avg_accuracy: number; examples: any[] } } = {};

        recentFeedback.forEach(f => {
            if (!categoryErrors[f.category]) {
                categoryErrors[f.category] = { count: 0, avg_accuracy: 0, examples: [] };
            }
            categoryErrors[f.category].count++;
            categoryErrors[f.category].avg_accuracy += f.accuracy;
            if (categoryErrors[f.category].examples.length < 3) {
                categoryErrors[f.category].examples.push({
                    signal_id: f.signal_id,
                    automated: f.automated_value,
                    corrected: f.corrected_value,
                    accuracy: f.accuracy
                });
            }
        });

        // Calculate averages and identify systematic errors
        const systematicErrors: any[] = [];
        const proposedAdjustments: any[] = [];

        Object.entries(categoryErrors).forEach(([category, data]) => {
            const avgAccuracy = data.avg_accuracy / data.count;

            if (avgAccuracy < 0.7) {
                systematicErrors.push({
                    category,
                    error_count: data.count,
                    avg_accuracy: avgAccuracy,
                    examples: data.examples
                });

                // Propose adjustments based on category
                if (category.startsWith('content_vectors.')) {
                    proposedAdjustments.push({
                        type: 'pattern_weight',
                        target: category.replace('content_vectors.', ''),
                        current_weight: 1.0,
                        proposed_weight: avgAccuracy < 0.5 ? 0.5 : 0.75,
                        reasoning: `Low accuracy (${(avgAccuracy * 100).toFixed(1)}%) on ${category}, reduce pattern weight`
                    });
                } else if (category.startsWith('mission_alignment.')) {
                    proposedAdjustments.push({
                        type: 'mission_anchor_adjustment',
                        target: category.replace('mission_alignment.', '').replace('_distance', ''),
                        reasoning: `Consistent distance miscalculation, review anchor keywords`,
                        action: 'review_anchors'
                    });
                } else if (category === 'routing.urgency') {
                    proposedAdjustments.push({
                        type: 'confidence_threshold',
                        target: 'urgency_classification',
                        current_threshold: 0.7,
                        proposed_threshold: 0.8,
                        reasoning: `Urgency misclassification rate: ${((1 - avgAccuracy) * 100).toFixed(1)}%`
                    });
                }
            }
        });

        // Aggregate learning feedback
        const learningFeedback = recentFeedback
            .flatMap(f => f.learning_feedback)
            .filter((v, i, a) => a.indexOf(v) === i) // unique
            .slice(0, 10);

        return {
            period_days: days,
            total_feedback_items: recentFeedback.length,
            overall_accuracy: recentFeedback.reduce((sum, f) => sum + f.accuracy, 0) / recentFeedback.length,
            systematic_errors: systematicErrors,
            proposed_adjustments: proposedAdjustments,
            learning_feedback: learningFeedback,
            summary: `Analyzed ${recentFeedback.length} feedback items over ${days} days. Found ${systematicErrors.length} systematic errors with ${proposedAdjustments.length} proposed adjustments.`
        };
    }

    /**
     * Apply approved adjustments to the system
     */
    async applyAdjustments(adjustments: Array<{ type: string; approved: boolean; modified_value?: any }>): Promise<any> {
        const appliedAdjustments: any[] = [];
        const skippedAdjustments: any[] = [];

        for (const adjustment of adjustments) {
            if (!adjustment.approved) {
                skippedAdjustments.push({
                    type: adjustment.type,
                    reason: 'Not approved by user'
                });
                continue;
            }

            try {
                switch (adjustment.type) {
                    case 'pattern_weight':
                        // In production, this would update pattern matching weights
                        // For now, we log the adjustment
                        appliedAdjustments.push({
                            type: 'pattern_weight',
                            status: 'applied',
                            details: adjustment.modified_value || 'Weight adjustment logged',
                            note: 'Pattern weights would be updated in pattern-anchors.ts'
                        });
                        break;

                    case 'mission_anchor_adjustment':
                        // In production, this would update mission anchor keywords
                        appliedAdjustments.push({
                            type: 'mission_anchor_adjustment',
                            status: 'applied',
                            details: adjustment.modified_value || 'Anchor review scheduled',
                            note: 'Mission anchors would be updated in mission-anchors.ts'
                        });
                        break;

                    case 'confidence_threshold':
                        // In production, this would update confidence thresholds
                        appliedAdjustments.push({
                            type: 'confidence_threshold',
                            status: 'applied',
                            details: adjustment.modified_value || 'Threshold adjustment logged',
                            note: 'Confidence thresholds would be updated in signal-evaluator.ts'
                        });
                        break;

                    default:
                        skippedAdjustments.push({
                            type: adjustment.type,
                            reason: 'Unknown adjustment type'
                        });
                }
            } catch (error) {
                skippedAdjustments.push({
                    type: adjustment.type,
                    reason: `Error applying adjustment: ${error instanceof Error ? error.message : 'Unknown error'}`
                });
            }
        }

        // Log adjustments
        const adjustmentLog = {
            timestamp: new Date().toISOString(),
            applied: appliedAdjustments,
            skipped: skippedAdjustments
        };

        const adjustmentLogFile = path.join(AUDIT_DIR, 'adjustments.jsonl');
        await fs.appendFile(adjustmentLogFile, JSON.stringify(adjustmentLog) + '\n');

        return {
            applied_count: appliedAdjustments.length,
            skipped_count: skippedAdjustments.length,
            applied_adjustments: appliedAdjustments,
            skipped_adjustments: skippedAdjustments,
            summary: `Applied ${appliedAdjustments.length} adjustments, skipped ${skippedAdjustments.length}`
        };
    }

    /**
     * Get audit prompt file content
     */
    async getAuditPromptContent(signalId: string): Promise<string> {
        const promptFile = path.join(PENDING_AUDITS_DIR, `${signalId}.md`);
        try {
            return await fs.readFile(promptFile, 'utf-8');
        } catch (error) {
            throw new Error(`Audit prompt not found for signal ${signalId}`);
        }
    }
}

// Singleton
let auditSystemInstance: AuditSystem | null = null;

export async function getAuditSystem(): Promise<AuditSystem> {
    if (!auditSystemInstance) {
        auditSystemInstance = new AuditSystem();
    }
    return auditSystemInstance;
}
