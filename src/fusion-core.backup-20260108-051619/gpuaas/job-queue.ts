/**
 * GPU Job Queue Manager
 *
 * Routes GPU jobs to appropriate pools based on:
 * - Customer quota status
 * - Pool availability
 * - Job priority
 * - Resource requirements
 *
 * Persists queue state to local JSON storage.
 */

import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import {
    GpuJob,
    GpuJobRequest,
    PoolAssignment,
    Pool,
    Customer,
    GpuaasError,
    JobExecutionError,
} from "./types.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface JobQueueConfig {
    storageDir?: string;
    maxQueueSize?: number;
    defaultPriority?: "low" | "medium" | "high";
}

export class JobQueue {
    private storageDir: string;
    private maxQueueSize: number;
    private defaultPriority: "low" | "medium" | "high";
    private jobs: Map<string, GpuJob>;
    private queue: string[]; // Job IDs in priority order

    constructor(config: JobQueueConfig = {}) {
        this.storageDir = config.storageDir || path.join(__dirname, "../../logs/gpuaas");
        this.maxQueueSize = config.maxQueueSize || 1000;
        this.defaultPriority = config.defaultPriority || "medium";
        this.jobs = new Map();
        this.queue = [];
    }

    /**
     * Initialize queue from storage
     */
    async init(): Promise<void> {
        await fs.mkdir(this.storageDir, { recursive: true });

        const queueFile = path.join(this.storageDir, "job-queue.json");
        try {
            const data = await fs.readFile(queueFile, "utf-8");
            const parsed = JSON.parse(data);

            this.jobs = new Map(Object.entries(parsed.jobs || {}));
            this.queue = parsed.queue || [];
        } catch (error: any) {
            if (error.code !== "ENOENT") {
                console.error("Error loading job queue:", error);
            }
            // Start with empty queue
        }
    }

    /**
     * Submit job to queue
     */
    async submitJob(request: GpuJobRequest): Promise<GpuJob> {
        if (this.queue.length >= this.maxQueueSize) {
            throw new GpuaasError(
                `Job queue full (max ${this.maxQueueSize})`,
                "QUEUE_FULL"
            );
        }

        const job: GpuJob = {
            id: this.generateJobId(),
            customer_id: request.customer_id,
            pool_id: null,
            job_type: request.job_type,
            status: "pending",
            submitted_at: new Date().toISOString(),
            workload: request.workload,
        };

        this.jobs.set(job.id, job);

        // Insert into queue based on priority
        const priority = request.resource_requirements.priority || this.defaultPriority;
        this.insertByPriority(job.id, priority);

        await this.save();

        return job;
    }

    /**
     * Route job to pool
     */
    async routeJob(
        jobId: string,
        availablePools: Pool[],
        customer: Customer
    ): Promise<PoolAssignment> {
        const job = this.jobs.get(jobId);
        if (!job) {
            throw new JobExecutionError(jobId, "Job not found");
        }

        // Filter pools assigned to customer
        const customerPools = availablePools.filter(p =>
            customer.pool_assignments.includes(p.id.toString())
        );

        if (customerPools.length === 0) {
            throw new GpuaasError(
                `No pools assigned to customer ${customer.id}`,
                "NO_POOLS_ASSIGNED"
            );
        }

        // Select best pool based on availability
        const poolScores = customerPools.map(pool => ({
            pool,
            score: this.scorePool(pool, job),
        }));

        poolScores.sort((a, b) => b.score - a.score);

        const selectedPool = poolScores[0].pool;

        return {
            pool_id: selectedPool.id,
            pool_name: selectedPool.pool_name,
            availability: selectedPool.status === "active" ? "available" : "busy",
        };
    }

    /**
     * Update job status
     */
    async updateJobStatus(
        jobId: string,
        status: GpuJob["status"],
        updates: Partial<GpuJob> = {}
    ): Promise<void> {
        const job = this.jobs.get(jobId);
        if (!job) {
            throw new JobExecutionError(jobId, "Job not found");
        }

        job.status = status;
        Object.assign(job, updates);

        if (status === "running" && !job.started_at) {
            job.started_at = new Date().toISOString();
        }

        if ((status === "completed" || status === "failed") && !job.completed_at) {
            job.completed_at = new Date().toISOString();
        }

        // Remove from queue if completed/failed
        if (status === "completed" || status === "failed" || status === "cancelled") {
            this.queue = this.queue.filter(id => id !== jobId);
        }

        await this.save();
    }

    /**
     * Get job by ID
     */
    getJob(jobId: string): GpuJob | undefined {
        return this.jobs.get(jobId);
    }

    /**
     * List jobs by customer
     */
    listJobsByCustomer(customerId: string, status?: GpuJob["status"]): GpuJob[] {
        return Array.from(this.jobs.values()).filter(job => {
            if (job.customer_id !== customerId) return false;
            if (status && job.status !== status) return false;
            return true;
        });
    }

    /**
     * Get next job from queue
     */
    getNextJob(): GpuJob | null {
        const nextJobId = this.queue[0];
        if (!nextJobId) return null;

        return this.jobs.get(nextJobId) || null;
    }

    /**
     * Get queue statistics
     */
    getStats(): {
        total_jobs: number;
        pending: number;
        queued: number;
        running: number;
        completed: number;
        failed: number;
        queue_length: number;
    } {
        const stats = {
            total_jobs: this.jobs.size,
            pending: 0,
            queued: 0,
            running: 0,
            completed: 0,
            failed: 0,
            queue_length: this.queue.length,
        };

        for (const job of this.jobs.values()) {
            if (job.status === "pending") stats.pending++;
            else if (job.status === "queued") stats.queued++;
            else if (job.status === "running") stats.running++;
            else if (job.status === "completed") stats.completed++;
            else if (job.status === "failed") stats.failed++;
        }

        return stats;
    }

    // ============= PRIVATE HELPERS =============

    /**
     * Generate unique job ID
     */
    private generateJobId(): string {
        return `gpu-job-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }

    /**
     * Insert job into queue by priority
     */
    private insertByPriority(jobId: string, priority: "low" | "medium" | "high"): void {
        const priorityWeight = { high: 3, medium: 2, low: 1 };
        const weight = priorityWeight[priority];

        // Find insertion point
        let insertIndex = this.queue.length;
        for (let i = 0; i < this.queue.length; i++) {
            const existingJob = this.jobs.get(this.queue[i]);
            if (!existingJob) continue;

            // Assume medium priority if not specified
            const existingPriority = "medium"; // TODO: Store priority in job
            const existingWeight = priorityWeight[existingPriority];

            if (weight > existingWeight) {
                insertIndex = i;
                break;
            }
        }

        this.queue.splice(insertIndex, 0, jobId);
    }

    /**
     * Score pool for job assignment
     */
    private scorePool(pool: Pool, job: GpuJob): number {
        let score = 0;

        // Active pools score higher
        if (pool.status === "active") score += 100;
        else if (pool.status === "disabled") return 0;

        // Lower sharing ratio = better performance
        score += (10 - pool.sharing_ratio) * 10;

        // TODO: Factor in current pool utilization
        // TODO: Factor in estimated queue time

        return score;
    }

    /**
     * Persist queue to disk
     */
    private async save(): Promise<void> {
        const queueFile = path.join(this.storageDir, "job-queue.json");

        const data = {
            jobs: Object.fromEntries(this.jobs),
            queue: this.queue,
            last_updated: new Date().toISOString(),
        };

        await fs.writeFile(queueFile, JSON.stringify(data, null, 2), "utf-8");
    }
}

// Singleton instance
let jobQueueInstance: JobQueue | null = null;

export async function getJobQueue(config?: JobQueueConfig): Promise<JobQueue> {
    if (!jobQueueInstance) {
        jobQueueInstance = new JobQueue(config);
        await jobQueueInstance.init();
    }
    return jobQueueInstance;
}
