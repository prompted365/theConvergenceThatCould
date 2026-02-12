/**
 * GPUaaS Orchestrator - Manages GPU job queue and billing
 *
 * Stub module. Full implementation was in fusion-core.backup.
 * This provides the interface so dependent modules compile.
 */

export { SunlinkConnector, getSunlinkConnector } from "./sunlink-connector.js";

export interface GpuaasOrchestrator {
    submitJob(jobType: string, payload: Record<string, unknown>): Promise<string>;
    getJobStatus(jobId: string): Promise<Record<string, unknown>>;
    getCosts(resourceId: string): Promise<Record<string, unknown>>;
    getCurrentProvider(): string;
    checkProviderHealth(): Promise<Record<string, unknown>>;
    getStats(): Promise<Record<string, any>>;
}

let instance: GpuaasOrchestrator | null = null;

export async function getGpuaasOrchestrator(): Promise<GpuaasOrchestrator> {
    if (!instance) {
        instance = {
            async submitJob(_jobType, _payload) {
                throw new Error("[GpuaasOrchestrator] Stub: not yet wired");
            },
            async getJobStatus(_jobId) {
                throw new Error("[GpuaasOrchestrator] Stub: not yet wired");
            },
            async getCosts(_resourceId) {
                throw new Error("[GpuaasOrchestrator] Stub: not yet wired");
            },
            getCurrentProvider() {
                return "stub";
            },
            async checkProviderHealth() {
                return { status: "stub" };
            },
            async getStats() {
                return { provider: { current_provider: "stub" } };
            },
        };
    }
    return instance;
}
