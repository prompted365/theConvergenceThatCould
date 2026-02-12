/**
 * operationTorque Fusion Core
 * Main exports and singleton accessors
 *
 * Provides getFusionCore() and getDigestGenerator() as lazy singletons.
 * Full implementations were in fusion-core.backup; this module provides
 * typed stubs so dependent code compiles while the pipeline is being
 * restored/rewired.
 */

export * from "./types/fusion-core.js";
export { getActionRouter } from "./automate/action-router.js";
export { getContextPersistence, ContextPersistence } from "./context/ContextPersistence.js";
export { getScheduledJobsViewer } from "./scheduler/ScheduledJobsViewer.js";
export { getSunlinkConnector, getGpuaasOrchestrator } from "./gpuaas/index.js";

// -------------------------------------------------------------------
// FusionCore stub
// -------------------------------------------------------------------

export interface FusionCoreInstance {
    processSignal(
        source: string,
        sourceId: string,
        participants: string[],
        rawData: any,
        metadata?: any
    ): Promise<{ signal_id: string; evaluation: any; action_required: boolean }>;

    batchProcess(signals: any[]): Promise<any[]>;
    getStats(): Promise<Record<string, unknown>>;
    getRecentSignals(limit?: number): Promise<any[]>;
}

let fusionCoreInstance: FusionCoreInstance | null = null;

export async function getFusionCore(): Promise<FusionCoreInstance> {
    if (!fusionCoreInstance) {
        fusionCoreInstance = {
            async processSignal(_source, sourceId, _participants, _rawData, _metadata) {
                console.warn("[FusionCore] Stub: processSignal called but pipeline not wired");
                return {
                    signal_id: sourceId,
                    evaluation: {},
                    action_required: false,
                };
            },
            async getStats() {
                return { status: "stub", signals_processed: 0 };
            },
            async batchProcess(_signals) {
                console.warn("[FusionCore] Stub: batchProcess called but pipeline not wired");
                return [];
            },
            async getRecentSignals(_limit) {
                return [];
            },
        };
    }
    return fusionCoreInstance;
}

// -------------------------------------------------------------------
// DigestGenerator stub
// -------------------------------------------------------------------

export interface DigestGeneratorInstance {
    generateDigest(options?: Record<string, unknown>): Promise<string>;
    generateDailyDigest(options?: Record<string, unknown>): Promise<string>;
    generateWeeklyDigest(options?: Record<string, unknown>): Promise<string>;
}

let digestInstance: DigestGeneratorInstance | null = null;

export async function getDigestGenerator(): Promise<DigestGeneratorInstance> {
    if (!digestInstance) {
        digestInstance = {
            async generateDigest(_options) {
                return "[DigestGenerator] Stub: no digest available";
            },
            async generateDailyDigest(_options) {
                return "[DigestGenerator] Stub: no daily digest available";
            },
            async generateWeeklyDigest(_options) {
                return "[DigestGenerator] Stub: no weekly digest available";
            },
        };
    }
    return digestInstance;
}
