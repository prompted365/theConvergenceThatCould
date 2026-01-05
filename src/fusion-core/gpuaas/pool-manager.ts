/**
 * GPU Pool Manager
 *
 * Manages pool lifecycle and availability:
 * - Create/delete pools via Admin API
 * - Track pool utilization
 * - Monitor pool health
 * - Cache pool metadata
 *
 * Integrates with AdminClient for Hosted.AI operations.
 */

import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import {
    Pool,
    PoolConfig,
    PoolAssignment,
    GpuaasError,
    PoolUnavailableError,
} from "./types.js";
import { AdminClient } from "./admin-client.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface PoolManagerConfig {
    adminClient: AdminClient;
    storageDir?: string;
    cacheTtlSeconds?: number;
}

export class PoolManager {
    private adminClient: AdminClient;
    private storageDir: string;
    private cacheTtlSeconds: number;
    private pools: Map<number, Pool>;
    private lastCacheUpdate: number;

    constructor(config: PoolManagerConfig) {
        this.adminClient = config.adminClient;
        this.storageDir = config.storageDir || path.join(__dirname, "../../logs/gpuaas");
        this.cacheTtlSeconds = config.cacheTtlSeconds || 60; // 1 minute default
        this.pools = new Map();
        this.lastCacheUpdate = 0;
    }

    /**
     * Initialize pool manager
     */
    async init(): Promise<void> {
        await fs.mkdir(this.storageDir, { recursive: true });
        await this.refreshPools();
    }

    /**
     * Create new pool
     */
    async createPool(gpuaasId: number, config: PoolConfig): Promise<Pool> {
        const pool = await this.adminClient.createPool(gpuaasId, config);

        this.pools.set(pool.id, pool);
        await this.saveCache();

        return pool;
    }

    /**
     * Delete pool
     */
    async deletePool(poolId: number): Promise<void> {
        await this.adminClient.deletePool(poolId);

        this.pools.delete(poolId);
        await this.saveCache();
    }

    /**
     * Get pool by ID
     */
    async getPool(poolId: number, forceRefresh: boolean = false): Promise<Pool | null> {
        if (forceRefresh || this.isCacheStale()) {
            await this.refreshPools();
        }

        return this.pools.get(poolId) || null;
    }

    /**
     * List all pools
     */
    async listPools(forceRefresh: boolean = false): Promise<Pool[]> {
        if (forceRefresh || this.isCacheStale()) {
            await this.refreshPools();
        }

        return Array.from(this.pools.values());
    }

    /**
     * Get pools for customer
     */
    async getCustomerPools(poolIds: string[]): Promise<Pool[]> {
        if (this.isCacheStale()) {
            await this.refreshPools();
        }

        const pools: Pool[] = [];
        for (const poolIdStr of poolIds) {
            const poolId = parseInt(poolIdStr, 10);
            const pool = this.pools.get(poolId);
            if (pool) {
                pools.push(pool);
            }
        }

        return pools;
    }

    /**
     * Check pool availability
     */
    async checkAvailability(poolId: number): Promise<PoolAssignment> {
        const pool = await this.getPool(poolId);

        if (!pool) {
            throw new PoolUnavailableError(poolId, "Pool not found");
        }

        if (pool.status !== "active") {
            throw new PoolUnavailableError(poolId, `Pool status: ${pool.status}`);
        }

        // TODO: Query actual pool utilization from Kubernetes
        // For now, assume pool is available if status is active
        return {
            pool_id: pool.id,
            pool_name: pool.pool_name,
            availability: "available",
            estimated_queue_time_sec: 0,
        };
    }

    /**
     * Get pool statistics
     */
    getStats(): {
        total_pools: number;
        active: number;
        disabled: number;
        maintenance: number;
        by_security_level: Record<string, number>;
        by_gpu_model: Record<string, number>;
    } {
        const stats = {
            total_pools: this.pools.size,
            active: 0,
            disabled: 0,
            maintenance: 0,
            by_security_level: {} as Record<string, number>,
            by_gpu_model: {} as Record<string, number>,
        };

        for (const pool of this.pools.values()) {
            if (pool.status === "active") stats.active++;
            else if (pool.status === "disabled") stats.disabled++;
            else if (pool.status === "maintenance") stats.maintenance++;

            stats.by_security_level[pool.security_level] =
                (stats.by_security_level[pool.security_level] || 0) + 1;

            stats.by_gpu_model[pool.gpu_model_type] =
                (stats.by_gpu_model[pool.gpu_model_type] || 0) + 1;
        }

        return stats;
    }

    // ============= PRIVATE HELPERS =============

    /**
     * Refresh pool cache from API
     */
    private async refreshPools(): Promise<void> {
        try {
            const pools = await this.adminClient.listPools();

            this.pools.clear();
            for (const pool of pools) {
                this.pools.set(pool.id, pool);
            }

            this.lastCacheUpdate = Date.now();
            await this.saveCache();
        } catch (error: any) {
            console.error("Error refreshing pools:", error);
            // Fall back to cached data
        }
    }

    /**
     * Check if cache is stale
     */
    private isCacheStale(): boolean {
        const ageSeconds = (Date.now() - this.lastCacheUpdate) / 1000;
        return ageSeconds > this.cacheTtlSeconds;
    }

    /**
     * Save pool cache to disk
     */
    private async saveCache(): Promise<void> {
        const cacheFile = path.join(this.storageDir, "pool-cache.json");

        const data = {
            pools: Array.from(this.pools.values()),
            last_updated: new Date().toISOString(),
        };

        await fs.writeFile(cacheFile, JSON.stringify(data, null, 2), "utf-8");
    }

    /**
     * Load pool cache from disk
     */
    private async loadCache(): Promise<void> {
        const cacheFile = path.join(this.storageDir, "pool-cache.json");

        try {
            const data = await fs.readFile(cacheFile, "utf-8");
            const parsed = JSON.parse(data);

            this.pools.clear();
            for (const pool of parsed.pools || []) {
                this.pools.set(pool.id, pool);
            }

            this.lastCacheUpdate = Date.now();
        } catch (error: any) {
            if (error.code !== "ENOENT") {
                console.error("Error loading pool cache:", error);
            }
        }
    }
}

// Singleton instance
let poolManagerInstance: PoolManager | null = null;

export async function getPoolManager(config?: PoolManagerConfig): Promise<PoolManager> {
    if (!poolManagerInstance && config) {
        poolManagerInstance = new PoolManager(config);
        await poolManagerInstance.init();
    }

    if (!poolManagerInstance) {
        throw new Error("PoolManager not initialized. Call getPoolManager(config) first.");
    }

    return poolManagerInstance;
}
