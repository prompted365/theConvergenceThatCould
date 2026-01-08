/**
 * GPUaaS Orchestrator - Main Entry Point
 *
 * Coordinates GPU job execution across:
 * - Admin API (pool management)
 * - User API (billing, authentication)
 * - Job queue (routing, prioritization)
 * - Quota enforcement (usage limits)
 * - Billing tracking (cost metering)
 *
 * North Star: Seamless GPU orchestration for operationTorque customers.
 */

import {
    GpuJobRequest,
    GpuJobResult,
    GpuJobStatus,
    GpuJob,
    UsageReport,
    QuotaStatus,
    Customer,
    Pool,
    PoolConfig,
    GpuaasError,
    QuotaExceededError,
} from "./types.js";

import { AdminClient, getAdminClient, AdminClientConfig } from "./admin-client.js";
import { UserClient, getUserClient, UserClientConfig } from "./user-client.js";
import { JobQueue, getJobQueue } from "./job-queue.js";
import { PoolManager, getPoolManager } from "./pool-manager.js";
import { QuotaEnforcer, getQuotaEnforcer } from "./quota-enforcer.js";
import { BillingTracker, getBillingTracker } from "./billing-tracker.js";
import { GpuProviderManager, getProviderManager, GpuProviderConfig, GpuProvider } from "./provider.js";

export interface GpuaasOrchestratorConfig {
    adminClient?: AdminClientConfig;
    userClient?: UserClientConfig;
    provider?: GpuProviderConfig;
}

export class GpuaasOrchestrator {
    private adminClient: AdminClient | null = null;
    private userClient: UserClient | null = null;
    private jobQueue: JobQueue | null = null;
    private poolManager: PoolManager | null = null;
    private quotaEnforcer: QuotaEnforcer | null = null;
    private billingTracker: BillingTracker | null = null;
    private providerManager: GpuProviderManager | null = null;
    private initialized: boolean = false;

    /**
     * Initialize orchestrator
     */
    async init(config?: GpuaasOrchestratorConfig): Promise<void> {
        if (this.initialized) return;

        // Initialize clients
        this.adminClient = await getAdminClient(config?.adminClient);
        this.userClient = await getUserClient(config?.userClient);

        // Initialize provider manager (Hosted.AI + Cloudflare)
        this.providerManager = await getProviderManager(config?.provider);

        // Initialize components
        this.poolManager = await getPoolManager({ adminClient: this.adminClient });
        this.jobQueue = await getJobQueue();
        this.quotaEnforcer = await getQuotaEnforcer({ userClient: this.userClient });
        this.billingTracker = await getBillingTracker({ userClient: this.userClient });

        this.initialized = true;

        // Log provider status
        const providerStats = this.providerManager.getStats();
        console.log(`GPU Provider: ${providerStats.current_provider}`);
    }

    // ============= JOB MANAGEMENT =============

    /**
     * Submit GPU job
     *
     * 1. Check quota
     * 2. Submit to queue
     * 3. Route to pool
     * 4. Execute job
     * 5. Record billing
     */
    async submitJob(request: GpuJobRequest): Promise<GpuJobResult> {
        this.ensureInitialized();

        // 1. Check quota
        const estimatedGpuHours =
            (request.resource_requirements.estimated_duration_sec || 60) / 3600;

        const quotaStatus = await this.quotaEnforcer!.checkQuota(
            request.customer_id,
            estimatedGpuHours
        );

        console.log(
            `✅ Quota check passed: ${quotaStatus.used_gpu_hours.toFixed(2)}/${quotaStatus.quota_gpu_hours} hours`
        );

        // 2. Submit to queue
        const job = await this.jobQueue!.submitJob(request);

        console.log(`📥 Job ${job.id} submitted to queue`);

        // 3. Route to pool
        const customer = this.quotaEnforcer!.getCustomer(request.customer_id);
        if (!customer) {
            throw new GpuaasError(`Customer ${request.customer_id} not found`, "CUSTOMER_NOT_FOUND");
        }

        const availablePools = await this.poolManager!.listPools();
        const poolAssignment = await this.jobQueue!.routeJob(job.id, availablePools, customer);

        console.log(`🎯 Job ${job.id} routed to pool ${poolAssignment.pool_name}`);

        // Update job status
        await this.jobQueue!.updateJobStatus(job.id, "queued", {
            pool_id: poolAssignment.pool_id,
        });

        // 4. Execute job (placeholder - actual execution via Kubernetes/Hosted.AI)
        const result = await this.executeJob(job, poolAssignment.pool_id);

        // 5. Record billing
        await this.billingTracker!.recordJobComplete(
            request.customer_id,
            job.id,
            poolAssignment.pool_id,
            result.gpu_seconds
        );

        await this.quotaEnforcer!.recordUsage(request.customer_id, result.gpu_seconds / 3600);

        console.log(`✅ Job ${job.id} completed: ${result.cost_usd.toFixed(4)} USD`);

        return result;
    }

    /**
     * Get job status
     */
    async getJobStatus(jobId: string): Promise<GpuJobStatus> {
        this.ensureInitialized();

        const job = this.jobQueue!.getJob(jobId);
        if (!job) {
            throw new GpuaasError(`Job ${jobId} not found`, "JOB_NOT_FOUND");
        }

        return {
            job_id: job.id,
            status: job.status,
            progress: job.status === "completed" ? 100 : undefined,
            cost_usd_so_far: job.cost_usd,
        };
    }

    /**
     * List jobs for customer
     */
    async listJobs(customerId: string, status?: GpuJob["status"]): Promise<GpuJob[]> {
        this.ensureInitialized();

        return this.jobQueue!.listJobsByCustomer(customerId, status);
    }

    /**
     * Cancel job
     */
    async cancelJob(jobId: string): Promise<void> {
        this.ensureInitialized();

        await this.jobQueue!.updateJobStatus(jobId, "cancelled");
    }

    // ============= CUSTOMER MANAGEMENT =============

    /**
     * Register new customer
     */
    async registerCustomer(customer: Customer): Promise<void> {
        this.ensureInitialized();

        await this.quotaEnforcer!.registerCustomer(customer);
    }

    /**
     * Get customer quota status
     */
    async getQuotaStatus(customerId: string): Promise<QuotaStatus> {
        this.ensureInitialized();

        return this.quotaEnforcer!.getQuotaStatus(customerId);
    }

    /**
     * Get usage report
     */
    async getUsageReport(
        customerId: string,
        startDate: string,
        endDate: string
    ): Promise<UsageReport> {
        this.ensureInitialized();

        return this.billingTracker!.getUsageReport(customerId, startDate, endDate);
    }

    // ============= POOL MANAGEMENT =============

    /**
     * Create GPU pool (admin)
     */
    async createPool(gpuaasId: number, config: PoolConfig): Promise<Pool> {
        this.ensureInitialized();

        return this.poolManager!.createPool(gpuaasId, config);
    }

    /**
     * List all pools (admin)
     */
    async listPools(): Promise<Pool[]> {
        this.ensureInitialized();

        return this.poolManager!.listPools();
    }

    /**
     * Delete pool (admin)
     */
    async deletePool(poolId: number): Promise<void> {
        this.ensureInitialized();

        await this.poolManager!.deletePool(poolId);
    }

    // ============= PROVIDER MANAGEMENT =============

    /**
     * Switch GPU provider
     */
    async switchProvider(provider: GpuProvider): Promise<void> {
        this.ensureInitialized();

        await this.providerManager!.switchProvider(provider);
    }

    /**
     * Get current GPU provider
     */
    getCurrentProvider(): GpuProvider {
        this.ensureInitialized();

        return this.providerManager!.getCurrentProvider();
    }

    /**
     * Check provider health
     */
    async checkProviderHealth(): Promise<Record<GpuProvider, { healthy: boolean; message: string }>> {
        this.ensureInitialized();

        return this.providerManager!.checkHealth();
    }

    // ============= STATISTICS =============

    /**
     * Get system statistics
     */
    async getStats(): Promise<{
        jobs: any;
        pools: any;
        quota: any;
        billing: any;
        provider: any;
    }> {
        this.ensureInitialized();

        return {
            jobs: this.jobQueue!.getStats(),
            pools: this.poolManager!.getStats(),
            quota: this.quotaEnforcer!.getStats(),
            billing: this.billingTracker!.getStats(),
            provider: this.providerManager!.getStats(),
        };
    }

    // ============= PRIVATE HELPERS =============

    /**
     * Execute job on GPU pool
     *
     * Uses provider manager to route to:
     * - Hosted.AI (primary, when live)
     * - Cloudflare AI Gateway (fallback)
     */
    private async executeJob(job: GpuJob, poolId: number): Promise<GpuJobResult> {
        // Update status to running
        await this.jobQueue!.updateJobStatus(job.id, "running", {
            started_at: new Date().toISOString(),
        });

        await this.billingTracker!.recordJobStart(job.customer_id, job.id, poolId);

        // Build job request with metadata
        const jobRequest: GpuJobRequest = {
            customer_id: job.customer_id,
            job_type: job.job_type,
            workload: job.workload,
            resource_requirements: {
                gpu_memory_mb: 8192,
                estimated_duration_sec: 10,
                priority: "medium",
            },
            metadata: {
                job_id: job.id,
                pool_id: poolId,
            },
        };

        try {
            // Execute via provider manager (auto-fallback enabled)
            const result = await this.providerManager!.executeJob(jobRequest);

            console.log(`Job ${job.id} completed on ${result.provider}: $${result.cost_usd.toFixed(6)}`);

            // Update status to completed
            await this.jobQueue!.updateJobStatus(job.id, "completed", {
                completed_at: new Date().toISOString(),
                result: result.result,
                cost_usd: result.cost_usd,
                gpu_seconds: result.gpu_seconds,
            });

            return result;
        } catch (error: any) {
            console.error(`Job ${job.id} failed:`, error.message);

            // Update status to failed
            await this.jobQueue!.updateJobStatus(job.id, "failed", {
                completed_at: new Date().toISOString(),
                error: error.message,
            });

            throw error;
        }
    }

    /**
     * Ensure orchestrator is initialized
     */
    private ensureInitialized(): void {
        if (!this.initialized) {
            throw new GpuaasError(
                "GpuaasOrchestrator not initialized. Call init() first.",
                "NOT_INITIALIZED"
            );
        }
    }
}

// Singleton instance
let orchestratorInstance: GpuaasOrchestrator | null = null;

export async function getGpuaasOrchestrator(
    config?: GpuaasOrchestratorConfig
): Promise<GpuaasOrchestrator> {
    if (!orchestratorInstance) {
        orchestratorInstance = new GpuaasOrchestrator();
        await orchestratorInstance.init(config);
    }
    return orchestratorInstance;
}

// Re-export types for convenience
export * from "./types.js";
export { AdminClient } from "./admin-client.js";
export { UserClient } from "./user-client.js";
