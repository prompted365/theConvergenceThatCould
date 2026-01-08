import { RawSignal, EnrichedSignal, SignalEvaluation } from "./types/fusion-core.js";
import { SignalEvaluator } from "./classify/signal-evaluator.js";
import { getRawLogger } from "./ingest/raw-logger.js";
import { getDedupeGuardian } from "./ingest/dedupe-guardian.js";
import { getActionRouter } from "./automate/action-router.js";
import { getActorGraph } from "./anchors/actor-graph.js";
import { getPatternAnchors } from "./anchors/pattern-anchors.js";
import { getSignalValidator } from "./validation/SignalValidator.js";
import { getPerformanceMonitor } from "./validation/PerformanceMonitor.js";
import { getCircuitBreaker } from "./validation/CircuitBreaker.js";
import { getQualityScorer } from "./validation/QualityScorer.js";

/**
 * operationTorque Fusion Core
 *
 * Main orchestrator for signal processing pipeline:
 * 1. Ingest → Raw logging (immutable)
 * 2. Dedupe → Prevent duplicate processing
 * 3. Evaluate → Grounded measurement against mission anchors
 * 4. Enrich → Add context, patterns, actor history
 * 5. Route → Automation based on evaluation
 *
 * North Star: Defend meaning. Year 4: Business → Enterprise → Governance.
 */

export class FusionCore {
    private evaluator: SignalEvaluator;
    private signalValidator: any;
    private performanceMonitor: any;
    private circuitBreaker: any;
    private qualityScorer: any;

    constructor() {
        this.evaluator = new SignalEvaluator();
        this.signalValidator = getSignalValidator();
        this.performanceMonitor = getPerformanceMonitor();
        this.circuitBreaker = getCircuitBreaker();
        this.qualityScorer = getQualityScorer();

        // Register circuit breakers for critical components
        this.circuitBreaker.register('signal_processing', { failureThreshold: 5, timeout_ms: 60000 });
        this.circuitBreaker.register('deduplication', { failureThreshold: 3, timeout_ms: 30000 });
        this.circuitBreaker.register('enrichment', { failureThreshold: 5, timeout_ms: 60000 });
    }

    /**
     * Process a raw signal through the entire pipeline
     */
    async processSignal(
        source: "meetgeek" | "email" | "slack" | "manual",
        sourceId: string,
        participants: string[],
        rawData: any,
        metadata?: any
    ): Promise<{
        signal_id: string;
        evaluation: SignalEvaluation;
        action_required: boolean;
    }> {
        const startTime = Date.now();

        try {
            // Execute with circuit breaker protection
            return await this.circuitBreaker.execute('signal_processing', async () => {
                return await this.processSignalInternal(source, sourceId, participants, rawData, metadata, startTime);
            });
        } catch (error: any) {
            // Record error metrics
            this.performanceMonitor.recordMetrics('fusion_core', {
                error_count: 1,
                error_rate: 1.0,
            });
            throw error;
        }
    }

    /**
     * Internal signal processing with validation checkpoints
     */
    private async processSignalInternal(
        source: "meetgeek" | "email" | "slack" | "manual",
        sourceId: string,
        participants: string[],
        rawData: any,
        metadata: any,
        startTime: number
    ): Promise<{
        signal_id: string;
        evaluation: SignalEvaluation;
        action_required: boolean;
    }> {
        // 1. Dedupe check
        const dedupeGuardian = await getDedupeGuardian();
        const content = this.extractContentForDedupe(rawData);

        const dupeCheck = await dedupeGuardian.checkDuplicate(
            source,
            sourceId,
            content,
            participants
        );

        if (dupeCheck.isDuplicate) {
            console.log(`Duplicate signal detected: ${dupeCheck.existingSignalId}`);
            return {
                signal_id: dupeCheck.existingSignalId!,
                evaluation: await this.getExistingEvaluation(dupeCheck.existingSignalId!),
                action_required: false,
            };
        }

        // 2. Log raw signal (immutable source of truth)
        const logger = await getRawLogger();
        const signalId = await logger.logRaw(source, sourceId, participants, rawData, metadata);

        // Register in dedupe DB
        await dedupeGuardian.registerSignal(source, sourceId, content, participants, signalId);

        // 3. Retrieve raw signal
        const rawSignal = await logger.getRawSignal(signalId);
        if (!rawSignal) {
            throw new Error(`Failed to retrieve raw signal ${signalId}`);
        }

        // VALIDATION CHECKPOINT: Validate raw signal quality
        const validationResult = await this.signalValidator.validateRawSignal(rawSignal);
        if (!validationResult.passed) {
            console.warn(`Signal validation issues for ${signalId}:`, validationResult.errors);
            // Continue processing but log quality issues
        }

        // Score signal quality
        const qualityScore = this.qualityScorer.scoreSignal(validationResult.metrics);
        if (qualityScore.overall < 0.6) {
            console.warn(`Low quality signal ${signalId}: ${qualityScore.overall.toFixed(2)}`, qualityScore.recommendation);
        }

        // 4. Evaluate signal
        const evaluation = await this.evaluator.evaluate(rawSignal);

        // 5. Update actor graph based on signal content
        await this.updateActorGraph(rawSignal, evaluation);

        // 6. Update pattern anchors
        await this.updatePatternAnchors(signalId, evaluation);

        // 7. Log enriched signal
        const enrichedSignal: EnrichedSignal = {
            raw_id: signalId,
            raw_signal: rawSignal,
            evaluation,
            processed_at: new Date().toISOString(),
            processing_version: "1.0.0",
        };

        await logger.logEnriched(rawSignal, evaluation);

        // 8. Route to automation
        const router = await getActionRouter();
        const actionable = await router.routeSignal(enrichedSignal);

        // Record performance metrics
        const duration = Date.now() - startTime;
        this.performanceMonitor.recordMetrics('fusion_core', {
            latency_p95_ms: duration,
            latency_max_ms: duration,
            signals_processed: 1,
            error_count: 0,
            error_rate: 0,
            quality_score_avg: qualityScore.overall,
            data_loss_count: 0,
        });

        return {
            signal_id: signalId,
            evaluation,
            action_required: evaluation.requires_action,
        };
    }

    /**
     * Batch process multiple signals (for initial ingestion)
     */
    async batchProcess(signals: Array<{
        source: "meetgeek" | "email" | "slack" | "manual";
        sourceId: string;
        participants: string[];
        rawData: any;
        metadata?: any;
    }>): Promise<{
        processed: number;
        duplicates: number;
        actions_required: number;
    }> {
        let processed = 0;
        let duplicates = 0;
        let actionsRequired = 0;

        for (const signal of signals) {
            try {
                const result = await this.processSignal(
                    signal.source,
                    signal.sourceId,
                    signal.participants,
                    signal.rawData,
                    signal.metadata
                );

                processed++;

                if (result.action_required) {
                    actionsRequired++;
                }
            } catch (error: any) {
                if (error.message?.includes("Duplicate")) {
                    duplicates++;
                } else {
                    console.error(`Error processing signal ${signal.sourceId}:`, error);
                }
            }
        }

        return { processed, duplicates, actions_required: actionsRequired };
    }

    /**
     * Get system statistics
     */
    async getStats(): Promise<any> {
        const logger = await getRawLogger();
        const router = await getActionRouter();
        const actorGraph = await getActorGraph();
        const dedupeGuardian = await getDedupeGuardian();

        const logStats = await logger.getStats();
        const actionStats = await router.getStats();
        const actorStats = actorGraph.getStats();
        const dedupeStats = await dedupeGuardian.getStats();

        return {
            signals: logStats,
            actions: actionStats,
            actors: actorStats,
            dedupe: dedupeStats,
        };
    }

    // ======= PRIVATE HELPERS =======

    /**
     * Extract content for deduplication
     */
    private extractContentForDedupe(rawData: any): string {
        if (typeof rawData === "string") return rawData;

        return [
            rawData.title || "",
            rawData.summary || "",
            rawData.body || "",
            rawData.text || "",
        ]
            .filter(Boolean)
            .join("\n");
    }

    /**
     * Get existing evaluation for duplicate signal
     */
    private async getExistingEvaluation(signalId: string): Promise<SignalEvaluation> {
        const logger = await getRawLogger();
        const enriched = await logger.getEnrichedSignal(signalId);

        if (!enriched) {
            throw new Error(`No enriched signal found for ${signalId}`);
        }

        return enriched.evaluation;
    }

    /**
     * Update actor graph based on signal
     */
    private async updateActorGraph(
        rawSignal: RawSignal,
        evaluation: SignalEvaluation
    ): Promise<void> {
        const actorGraph = await getActorGraph();

        const primaryActor = rawSignal.participants[0];
        if (!primaryActor) return;

        // Update authority domains based on mission alignment
        const relevantAnchors = evaluation.mission_alignment.relevant_anchors;
        if (relevantAnchors.length > 0) {
            await actorGraph.updateAuthorityDomains(primaryActor, relevantAnchors);
        }

        // Record actions based on content vectors
        if (evaluation.content_vectors.contains_commitment) {
            const commitmentId = `${rawSignal.id}-commitment`;
            await actorGraph.recordAction(primaryActor, {
                id: commitmentId,
                timestamp: rawSignal.timestamp,
                type: "commitment",
                description: evaluation.content_vectors.commitment_details?.action || "commitment",
                verified: false,
                outcome: "pending",
            });
        }

        if (evaluation.content_vectors.contains_resource) {
            await actorGraph.recordAction(primaryActor, {
                id: `${rawSignal.id}-resource`,
                timestamp: rawSignal.timestamp,
                type: "resource_provision",
                description:
                    `${evaluation.content_vectors.resource_details?.type} resource offered`,
                verified: false,
                outcome: "pending",
            });
        }

        if (evaluation.content_vectors.contains_blocker) {
            await actorGraph.recordAction(primaryActor, {
                id: `${rawSignal.id}-blocker`,
                timestamp: rawSignal.timestamp,
                type: "blocker",
                description: evaluation.content_vectors.blocker_details?.type || "blocker",
                verified: true,
                outcome: "unknown",
            });
        }

        // Create relationships between participants
        for (let i = 0; i < rawSignal.participants.length - 1; i++) {
            for (let j = i + 1; j < rawSignal.participants.length; j++) {
                await actorGraph.createRelationship(
                    rawSignal.participants[i],
                    rawSignal.participants[j]
                );
            }
        }

        await actorGraph.save();
    }

    /**
     * Update pattern anchors with predictions
     */
    private async updatePatternAnchors(
        signalId: string,
        evaluation: SignalEvaluation
    ): Promise<void> {
        const patternAnchors = await getPatternAnchors();

        evaluation.pattern_matches.forEach(match => {
            patternAnchors.recordOccurrence(
                match.pattern_id,
                signalId,
                match.predicted_outcome
            );
        });

        await patternAnchors.save();
    }
}

// Singleton instance
let fusionCoreInstance: FusionCore | null = null;

export async function getFusionCore(): Promise<FusionCore> {
    if (!fusionCoreInstance) {
        fusionCoreInstance = new FusionCore();
    }
    return fusionCoreInstance;
}
