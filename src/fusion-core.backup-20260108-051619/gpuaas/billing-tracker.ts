/**
 * GPU Billing Tracker
 *
 * Tracks costs and billing events:
 * - Record GPU usage per job
 * - Calculate costs based on pool rates
 * - Generate usage reports
 * - Export billing data for invoicing
 *
 * Integrates with UserClient for historical billing data.
 */

import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import {
    BillingEvent,
    UsageReport,
    UsageBreakdown,
    GpuJob,
    GpuaasError,
} from "./types.js";
import { UserClient } from "./user-client.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface BillingTrackerConfig {
    userClient: UserClient;
    storageDir?: string;
    defaultRatePerGpuHour?: number;
}

export interface BillingRate {
    pool_id: number;
    rate_per_gpu_hour: number;
    gpu_model: string;
}

export class BillingTracker {
    private userClient: UserClient;
    private storageDir: string;
    private defaultRatePerGpuHour: number;
    private events: BillingEvent[];
    private rates: Map<number, BillingRate>;

    constructor(config: BillingTrackerConfig) {
        this.userClient = config.userClient;
        this.storageDir = config.storageDir || path.join(__dirname, "../../logs/gpuaas");
        this.defaultRatePerGpuHour = config.defaultRatePerGpuHour || 5.0; // $5/hour default
        this.events = [];
        this.rates = new Map();
    }

    /**
     * Initialize billing tracker
     */
    async init(): Promise<void> {
        await fs.mkdir(this.storageDir, { recursive: true });
        await this.loadRates();
        await this.loadEvents();
    }

    /**
     * Record job start event
     */
    async recordJobStart(customerId: string, jobId: string, poolId: number): Promise<void> {
        const event: BillingEvent = {
            id: this.generateEventId(),
            customer_id: customerId,
            job_id: jobId,
            timestamp: new Date().toISOString(),
            event_type: "job_started",
            pool_id: poolId,
        };

        this.events.push(event);
        await this.appendEvent(event);
    }

    /**
     * Record job completion event
     */
    async recordJobComplete(
        customerId: string,
        jobId: string,
        poolId: number,
        gpuSeconds: number
    ): Promise<void> {
        const gpuHours = gpuSeconds / 3600;
        const costUsd = this.calculateCost(poolId, gpuHours);

        const event: BillingEvent = {
            id: this.generateEventId(),
            customer_id: customerId,
            job_id: jobId,
            timestamp: new Date().toISOString(),
            event_type: "job_completed",
            gpu_seconds: gpuSeconds,
            cost_usd: costUsd,
            pool_id: poolId,
            metadata: {
                gpu_hours: gpuHours,
                rate_per_hour: this.getRateForPool(poolId),
            },
        };

        this.events.push(event);
        await this.appendEvent(event);
    }

    /**
     * Get usage report for customer
     */
    async getUsageReport(
        customerId: string,
        startDate: string,
        endDate: string
    ): Promise<UsageReport> {
        // Filter events by customer and date range
        const start = new Date(startDate);
        const end = new Date(endDate);

        const customerEvents = this.events.filter(event => {
            if (event.customer_id !== customerId) return false;
            const eventDate = new Date(event.timestamp);
            return eventDate >= start && eventDate <= end;
        });

        // Aggregate by day
        const dailyUsage: Map<string, UsageBreakdown> = new Map();

        for (const event of customerEvents) {
            if (event.event_type !== "job_completed") continue;

            const date = event.timestamp.split("T")[0];
            const gpuHours = (event.gpu_seconds || 0) / 3600;
            const costUsd = event.cost_usd || 0;

            const existing = dailyUsage.get(date);
            if (existing) {
                existing.gpu_hours += gpuHours;
                existing.compute_cost_usd += costUsd;
                existing.total_cost_usd += costUsd;
                existing.jobs++;
            } else {
                dailyUsage.set(date, {
                    date,
                    gpu_hours: gpuHours,
                    compute_cost_usd: costUsd,
                    storage_cost_usd: 0, // TODO: Track storage separately
                    total_cost_usd: costUsd,
                    jobs: 1,
                });
            }
        }

        const breakdown = Array.from(dailyUsage.values()).sort((a, b) =>
            a.date.localeCompare(b.date)
        );

        const totalCostUsd = breakdown.reduce((sum, day) => sum + day.total_cost_usd, 0);
        const totalGpuHours = breakdown.reduce((sum, day) => sum + day.gpu_hours, 0);

        return {
            customer_id: customerId,
            period: { start: startDate, end: endDate },
            total_cost_usd: totalCostUsd,
            total_gpu_hours: totalGpuHours,
            breakdown,
        };
    }

    /**
     * Get cost for job
     */
    getCostForJob(jobId: string): number {
        const completionEvent = this.events.find(
            e => e.job_id === jobId && e.event_type === "job_completed"
        );

        return completionEvent?.cost_usd || 0;
    }

    /**
     * Set billing rate for pool
     */
    async setPoolRate(poolId: number, ratePerGpuHour: number, gpuModel: string): Promise<void> {
        this.rates.set(poolId, {
            pool_id: poolId,
            rate_per_gpu_hour: ratePerGpuHour,
            gpu_model: gpuModel,
        });

        await this.saveRates();
    }

    /**
     * Get billing statistics
     */
    getStats(): {
        total_events: number;
        total_jobs_completed: number;
        total_revenue_usd: number;
        total_gpu_hours: number;
        events_by_type: Record<string, number>;
    } {
        const stats = {
            total_events: this.events.length,
            total_jobs_completed: 0,
            total_revenue_usd: 0,
            total_gpu_hours: 0,
            events_by_type: {} as Record<string, number>,
        };

        for (const event of this.events) {
            stats.events_by_type[event.event_type] =
                (stats.events_by_type[event.event_type] || 0) + 1;

            if (event.event_type === "job_completed") {
                stats.total_jobs_completed++;
                stats.total_revenue_usd += event.cost_usd || 0;
                stats.total_gpu_hours += (event.gpu_seconds || 0) / 3600;
            }
        }

        return stats;
    }

    /**
     * Export billing data for invoicing
     */
    async exportBillingData(
        customerId: string,
        startDate: string,
        endDate: string
    ): Promise<string> {
        const report = await this.getUsageReport(customerId, startDate, endDate);

        const csv = [
            "Date,GPU Hours,Compute Cost USD,Storage Cost USD,Total Cost USD,Jobs",
            ...report.breakdown.map(day =>
                [
                    day.date,
                    day.gpu_hours.toFixed(4),
                    day.compute_cost_usd.toFixed(2),
                    day.storage_cost_usd.toFixed(2),
                    day.total_cost_usd.toFixed(2),
                    day.jobs,
                ].join(",")
            ),
            "",
            `Total,${report.total_gpu_hours.toFixed(4)},${report.total_cost_usd.toFixed(2)},,${report.total_cost_usd.toFixed(2)},`,
        ].join("\n");

        const exportFile = path.join(
            this.storageDir,
            `billing-${customerId}-${startDate}-${endDate}.csv`
        );

        await fs.writeFile(exportFile, csv, "utf-8");

        return exportFile;
    }

    // ============= PRIVATE HELPERS =============

    /**
     * Calculate cost based on pool rate
     */
    private calculateCost(poolId: number, gpuHours: number): number {
        const rate = this.getRateForPool(poolId);
        return gpuHours * rate;
    }

    /**
     * Get rate for pool (with fallback to default)
     */
    private getRateForPool(poolId: number): number {
        const rate = this.rates.get(poolId);
        return rate?.rate_per_gpu_hour || this.defaultRatePerGpuHour;
    }

    /**
     * Generate unique event ID
     */
    private generateEventId(): string {
        return `billing-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }

    /**
     * Append event to JSONL log
     */
    private async appendEvent(event: BillingEvent): Promise<void> {
        const eventsFile = path.join(this.storageDir, "billing-events.jsonl");
        await fs.appendFile(eventsFile, JSON.stringify(event) + "\n", "utf-8");
    }

    /**
     * Load billing rates from storage
     */
    private async loadRates(): Promise<void> {
        const ratesFile = path.join(this.storageDir, "billing-rates.json");

        try {
            const data = await fs.readFile(ratesFile, "utf-8");
            const parsed = JSON.parse(data);

            this.rates.clear();
            for (const rate of parsed.rates || []) {
                this.rates.set(rate.pool_id, rate);
            }
        } catch (error: any) {
            if (error.code !== "ENOENT") {
                console.error("Error loading billing rates:", error);
            }

            // Set default rates for common GPU models
            this.rates.set(0, {
                pool_id: 0,
                rate_per_gpu_hour: 5.0,
                gpu_model: "NVIDIA H100",
            });
        }
    }

    /**
     * Save billing rates to storage
     */
    private async saveRates(): Promise<void> {
        const ratesFile = path.join(this.storageDir, "billing-rates.json");

        const data = {
            rates: Array.from(this.rates.values()),
            last_updated: new Date().toISOString(),
        };

        await fs.writeFile(ratesFile, JSON.stringify(data, null, 2), "utf-8");
    }

    /**
     * Load billing events from JSONL log
     */
    private async loadEvents(): Promise<void> {
        const eventsFile = path.join(this.storageDir, "billing-events.jsonl");

        try {
            const data = await fs.readFile(eventsFile, "utf-8");
            const lines = data.trim().split("\n");

            this.events = lines
                .filter(line => line.trim().length > 0)
                .map(line => JSON.parse(line));
        } catch (error: any) {
            if (error.code !== "ENOENT") {
                console.error("Error loading billing events:", error);
            }
        }
    }
}

// Singleton instance
let billingTrackerInstance: BillingTracker | null = null;

export async function getBillingTracker(config?: BillingTrackerConfig): Promise<BillingTracker> {
    if (!billingTrackerInstance && config) {
        billingTrackerInstance = new BillingTracker(config);
        await billingTrackerInstance.init();
    }

    if (!billingTrackerInstance) {
        throw new Error("BillingTracker not initialized. Call getBillingTracker(config) first.");
    }

    return billingTrackerInstance;
}
