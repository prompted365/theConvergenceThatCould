/**
 * GPU Quota Enforcer
 *
 * Enforces customer usage limits:
 * - Track GPU hours consumed
 * - Block jobs when quota exceeded
 * - Reset quotas at period boundaries
 * - Alert on approaching limits
 *
 * Integrates with UserClient for billing data.
 */

import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import {
    Customer,
    QuotaStatus,
    QuotaExceededError,
    GpuaasError,
} from "./types.js";
import { UserClient } from "./user-client.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface QuotaEnforcerConfig {
    userClient: UserClient;
    storageDir?: string;
    warningThreshold?: number; // 0.0 - 1.0 (e.g., 0.8 = 80%)
}

export class QuotaEnforcer {
    private userClient: UserClient;
    private storageDir: string;
    private warningThreshold: number;
    private customers: Map<string, Customer>;
    private usageCache: Map<string, QuotaStatus>;

    constructor(config: QuotaEnforcerConfig) {
        this.userClient = config.userClient;
        this.storageDir = config.storageDir || path.join(__dirname, "../../logs/gpuaas");
        this.warningThreshold = config.warningThreshold || 0.8;
        this.customers = new Map();
        this.usageCache = new Map();
    }

    /**
     * Initialize quota enforcer
     */
    async init(): Promise<void> {
        await fs.mkdir(this.storageDir, { recursive: true });
        await this.loadCustomers();
    }

    /**
     * Register customer
     */
    async registerCustomer(customer: Customer): Promise<void> {
        this.customers.set(customer.id, customer);
        await this.saveCustomers();
    }

    /**
     * Check if customer can submit job
     */
    async checkQuota(customerId: string, estimatedGpuHours: number = 0.1): Promise<QuotaStatus> {
        const customer = this.customers.get(customerId);
        if (!customer) {
            throw new GpuaasError(`Customer ${customerId} not found`, "CUSTOMER_NOT_FOUND");
        }

        const quotaStatus = await this.getQuotaStatus(customerId);

        const projectedUsage = quotaStatus.used_gpu_hours + estimatedGpuHours;

        if (projectedUsage > quotaStatus.quota_gpu_hours) {
            throw new QuotaExceededError(
                customerId,
                quotaStatus.used_gpu_hours,
                quotaStatus.quota_gpu_hours
            );
        }

        // Check if approaching limit
        const usageRatio = projectedUsage / quotaStatus.quota_gpu_hours;
        if (usageRatio >= this.warningThreshold && usageRatio < 1.0) {
            console.warn(
                `⚠️ Customer ${customerId} approaching quota limit: ${(usageRatio * 100).toFixed(1)}%`
            );
        }

        return quotaStatus;
    }

    /**
     * Get quota status for customer
     */
    async getQuotaStatus(customerId: string, forceRefresh: boolean = false): Promise<QuotaStatus> {
        const customer = this.customers.get(customerId);
        if (!customer) {
            throw new GpuaasError(`Customer ${customerId} not found`, "CUSTOMER_NOT_FOUND");
        }

        // Check cache
        const cached = this.usageCache.get(customerId);
        if (cached && !forceRefresh) {
            const cacheAge = Date.now() - new Date(cached.period_start).getTime();
            if (cacheAge < 5 * 60 * 1000) {
                // 5 minute cache
                return cached;
            }
        }

        // Fetch from API
        const usedGpuHours = await this.fetchUsedGpuHours(customer);

        const { periodStart, periodEnd } = this.getBillingPeriod(customer.billing_period);

        const quotaStatus: QuotaStatus = {
            customer_id: customerId,
            quota_gpu_hours: customer.quota_gpu_hours,
            used_gpu_hours: usedGpuHours,
            remaining_gpu_hours: Math.max(0, customer.quota_gpu_hours - usedGpuHours),
            period_start: periodStart,
            period_end: periodEnd,
            is_over_quota: usedGpuHours > customer.quota_gpu_hours,
        };

        this.usageCache.set(customerId, quotaStatus);

        return quotaStatus;
    }

    /**
     * Record GPU usage for job
     */
    async recordUsage(customerId: string, gpuHours: number): Promise<void> {
        const quotaStatus = this.usageCache.get(customerId);
        if (quotaStatus) {
            quotaStatus.used_gpu_hours += gpuHours;
            quotaStatus.remaining_gpu_hours = Math.max(
                0,
                quotaStatus.quota_gpu_hours - quotaStatus.used_gpu_hours
            );
            quotaStatus.is_over_quota = quotaStatus.used_gpu_hours > quotaStatus.quota_gpu_hours;
        }

        await this.logUsage(customerId, gpuHours);
    }

    /**
     * Get customer
     */
    getCustomer(customerId: string): Customer | undefined {
        return this.customers.get(customerId);
    }

    /**
     * List all customers
     */
    listCustomers(): Customer[] {
        return Array.from(this.customers.values());
    }

    /**
     * Get quota statistics
     */
    getStats(): {
        total_customers: number;
        over_quota: number;
        approaching_limit: number;
        total_quota_hours: number;
        total_used_hours: number;
    } {
        const stats = {
            total_customers: this.customers.size,
            over_quota: 0,
            approaching_limit: 0,
            total_quota_hours: 0,
            total_used_hours: 0,
        };

        for (const quotaStatus of this.usageCache.values()) {
            stats.total_quota_hours += quotaStatus.quota_gpu_hours;
            stats.total_used_hours += quotaStatus.used_gpu_hours;

            if (quotaStatus.is_over_quota) {
                stats.over_quota++;
            } else {
                const usageRatio = quotaStatus.used_gpu_hours / quotaStatus.quota_gpu_hours;
                if (usageRatio >= this.warningThreshold) {
                    stats.approaching_limit++;
                }
            }
        }

        return stats;
    }

    // ============= PRIVATE HELPERS =============

    /**
     * Fetch used GPU hours from billing API
     */
    private async fetchUsedGpuHours(customer: Customer): Promise<number> {
        const { periodStart, periodEnd } = this.getBillingPeriod(customer.billing_period);

        try {
            const billing = await this.userClient.getTeamBilling({
                team_id: customer.team_id,
                start_date: periodStart.split("T")[0],
                end_date: periodEnd.split("T")[0],
                interval: "daily",
                timezone: "UTC",
            });

            return billing.breakdown.reduce((sum, day) => sum + (day.gpu_hours || 0), 0);
        } catch (error: any) {
            console.error(`Error fetching billing for ${customer.id}:`, error);
            return 0; // Fall back to 0 on error
        }
    }

    /**
     * Get billing period boundaries
     */
    private getBillingPeriod(
        period: "hourly" | "daily" | "monthly"
    ): { periodStart: string; periodEnd: string } {
        const now = new Date();
        let periodStart: Date;
        let periodEnd: Date;

        if (period === "hourly") {
            periodStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours());
            periodEnd = new Date(periodStart);
            periodEnd.setHours(periodEnd.getHours() + 1);
        } else if (period === "daily") {
            periodStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            periodEnd = new Date(periodStart);
            periodEnd.setDate(periodEnd.getDate() + 1);
        } else {
            // monthly
            periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
            periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);
        }

        return {
            periodStart: periodStart.toISOString(),
            periodEnd: periodEnd.toISOString(),
        };
    }

    /**
     * Log usage event
     */
    private async logUsage(customerId: string, gpuHours: number): Promise<void> {
        const usageFile = path.join(this.storageDir, "usage-log.jsonl");

        const logEntry = {
            timestamp: new Date().toISOString(),
            customer_id: customerId,
            gpu_hours: gpuHours,
        };

        await fs.appendFile(usageFile, JSON.stringify(logEntry) + "\n", "utf-8");
    }

    /**
     * Load customers from storage
     */
    private async loadCustomers(): Promise<void> {
        const customersFile = path.join(this.storageDir, "customers.json");

        try {
            const data = await fs.readFile(customersFile, "utf-8");
            const parsed = JSON.parse(data);

            this.customers.clear();
            for (const customer of parsed.customers || []) {
                this.customers.set(customer.id, customer);
            }
        } catch (error: any) {
            if (error.code !== "ENOENT") {
                console.error("Error loading customers:", error);
            }
        }
    }

    /**
     * Save customers to storage
     */
    private async saveCustomers(): Promise<void> {
        const customersFile = path.join(this.storageDir, "customers.json");

        const data = {
            customers: Array.from(this.customers.values()),
            last_updated: new Date().toISOString(),
        };

        await fs.writeFile(customersFile, JSON.stringify(data, null, 2), "utf-8");
    }
}

// Singleton instance
let quotaEnforcerInstance: QuotaEnforcer | null = null;

export async function getQuotaEnforcer(config?: QuotaEnforcerConfig): Promise<QuotaEnforcer> {
    if (!quotaEnforcerInstance && config) {
        quotaEnforcerInstance = new QuotaEnforcer(config);
        await quotaEnforcerInstance.init();
    }

    if (!quotaEnforcerInstance) {
        throw new Error("QuotaEnforcer not initialized. Call getQuotaEnforcer(config) first.");
    }

    return quotaEnforcerInstance;
}
