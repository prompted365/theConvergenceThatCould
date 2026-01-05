/**
 * GPU Provider Abstraction Layer
 *
 * Unified interface for multiple GPU backends:
 * - Hosted.AI (primary, when live)
 * - Cloudflare AI Gateway (fallback/development)
 *
 * Supports automatic fallback and provider toggle
 */

import {
    GpuJobRequest,
    GpuJobResult,
    GpuaasError,
} from "./types.js";
import { CloudflareClient, getCloudflareClient } from "./cloudflare-client.js";

export type GpuProvider = "hostedai" | "cloudflare";

export interface GpuProviderConfig {
    primary: GpuProvider;
    fallback?: GpuProvider;
    enableFallback?: boolean;
    hostedai?: {
        adminUrl: string;
        adminToken: string;
        userUrl: string;
        userToken?: string;
    };
    cloudflare?: {
        accountId: string;
        gatewaySlug: string;
        apiToken: string;
    };
}

export interface GpuBackend {
    name: GpuProvider;
    executeJob(job: GpuJobRequest): Promise<GpuJobResult>;
    enhanceImage(params: {
        imageUrl: string;
        scaleFactor: number;
        model?: string;
    }): Promise<{
        enhancedImageUrl: string;
        processingTimeMs: number;
        costUsd: number;
    }>;
    healthCheck(): Promise<{ healthy: boolean; message: string }>;
}

/**
 * Hosted.AI Backend (when live)
 */
class HostedAIBackend implements GpuBackend {
    name: GpuProvider = "hostedai";

    async executeJob(job: GpuJobRequest): Promise<GpuJobResult> {
        // TODO: Implement when Hosted.AI APIs are live
        // For now, simulate execution
        const startTime = Date.now();

        await new Promise(resolve => setTimeout(resolve, 100)); // Simulate 100ms

        const endTime = Date.now();
        const gpuSeconds = (endTime - startTime) / 1000;

        return {
            job_id: job.metadata?.job_id || `hosted-${Date.now()}`,
            status: "completed",
            result: { simulated: true, provider: "hostedai" },
            cost_usd: 0.0001,
            gpu_seconds: gpuSeconds,
            pool_id: 42,
        };
    }

    async enhanceImage(params: {
        imageUrl: string;
        scaleFactor: number;
        model?: string;
    }): Promise<{
        enhancedImageUrl: string;
        processingTimeMs: number;
        costUsd: number;
    }> {
        // TODO: Implement when Hosted.AI workload deployment is available
        const startTime = Date.now();

        await new Promise(resolve => setTimeout(resolve, 100));

        const processingTimeMs = Date.now() - startTime;

        return {
            enhancedImageUrl: params.imageUrl.replace(".png", "_4x.png"),
            processingTimeMs,
            costUsd: 0.0012,
        };
    }

    async healthCheck(): Promise<{ healthy: boolean; message: string }> {
        // TODO: Check actual Hosted.AI API health
        // For now, return "not ready"
        return {
            healthy: false,
            message: "Hosted.AI APIs not yet live (using fallback)",
        };
    }
}

/**
 * Cloudflare Backend (fallback)
 */
class CloudflareBackend implements GpuBackend {
    name: GpuProvider = "cloudflare";
    private client: CloudflareClient;

    constructor(client: CloudflareClient) {
        this.client = client;
    }

    async executeJob(job: GpuJobRequest): Promise<GpuJobResult> {
        return this.client.executeInference(job);
    }

    async enhanceImage(params: {
        imageUrl: string;
        scaleFactor: number;
        model?: string;
    }): Promise<{
        enhancedImageUrl: string;
        processingTimeMs: number;
        costUsd: number;
    }> {
        return this.client.enhanceImage(params);
    }

    async healthCheck(): Promise<{ healthy: boolean; message: string }> {
        return this.client.healthCheck();
    }
}

/**
 * Provider Manager - Routes jobs to appropriate backend
 */
export class GpuProviderManager {
    private config: GpuProviderConfig;
    private backends: Map<GpuProvider, GpuBackend>;
    private currentProvider: GpuProvider;
    private stats: {
        jobs_by_provider: Record<GpuProvider, number>;
        fallbacks: number;
        last_health_check: string | null;
    };

    constructor(config: GpuProviderConfig) {
        this.config = config;
        this.backends = new Map();
        this.currentProvider = config.primary;
        this.stats = {
            jobs_by_provider: { hostedai: 0, cloudflare: 0 },
            fallbacks: 0,
            last_health_check: null,
        };
    }

    /**
     * Initialize backends
     */
    async init(): Promise<void> {
        // Initialize Hosted.AI backend
        const hostedai = new HostedAIBackend();
        this.backends.set("hostedai", hostedai);

        // Initialize Cloudflare backend if configured
        if (this.config.cloudflare) {
            const cloudflareClient = await getCloudflareClient(this.config.cloudflare);
            const cloudflare = new CloudflareBackend(cloudflareClient);
            this.backends.set("cloudflare", cloudflare);
        }

        // Run initial health check
        await this.checkHealth();
    }

    /**
     * Execute job with automatic fallback
     */
    async executeJob(job: GpuJobRequest): Promise<GpuJobResult & { provider: GpuProvider }> {
        const primaryBackend = this.backends.get(this.currentProvider);
        if (!primaryBackend) {
            throw new GpuaasError(
                `Provider ${this.currentProvider} not initialized`,
                "PROVIDER_NOT_FOUND"
            );
        }

        try {
            // Try primary provider
            const result = await primaryBackend.executeJob(job);
            this.stats.jobs_by_provider[this.currentProvider]++;

            return {
                ...result,
                provider: this.currentProvider,
            };
        } catch (error: any) {
            console.error(`Primary provider ${this.currentProvider} failed:`, error.message);

            // Try fallback if enabled
            if (this.config.enableFallback && this.config.fallback) {
                console.log(`Falling back to ${this.config.fallback}...`);

                const fallbackBackend = this.backends.get(this.config.fallback);
                if (!fallbackBackend) {
                    throw error; // No fallback available
                }

                try {
                    const result = await fallbackBackend.executeJob(job);
                    this.stats.jobs_by_provider[this.config.fallback]++;
                    this.stats.fallbacks++;

                    return {
                        ...result,
                        provider: this.config.fallback,
                    };
                } catch (fallbackError: any) {
                    console.error(`Fallback provider ${this.config.fallback} also failed:`, fallbackError.message);
                    throw fallbackError;
                }
            }

            throw error;
        }
    }

    /**
     * Enhance image with automatic fallback
     */
    async enhanceImage(params: {
        imageUrl: string;
        scaleFactor: number;
        model?: string;
    }): Promise<{
        enhancedImageUrl: string;
        processingTimeMs: number;
        costUsd: number;
        provider: GpuProvider;
    }> {
        const primaryBackend = this.backends.get(this.currentProvider);
        if (!primaryBackend) {
            throw new GpuaasError(
                `Provider ${this.currentProvider} not initialized`,
                "PROVIDER_NOT_FOUND"
            );
        }

        try {
            // Try primary provider
            const result = await primaryBackend.enhanceImage(params);

            return {
                ...result,
                provider: this.currentProvider,
            };
        } catch (error: any) {
            console.error(`Primary provider ${this.currentProvider} failed:`, error.message);

            // Try fallback if enabled
            if (this.config.enableFallback && this.config.fallback) {
                console.log(`Falling back to ${this.config.fallback}...`);

                const fallbackBackend = this.backends.get(this.config.fallback);
                if (!fallbackBackend) {
                    throw error;
                }

                try {
                    const result = await fallbackBackend.enhanceImage(params);
                    this.stats.fallbacks++;

                    return {
                        ...result,
                        provider: this.config.fallback,
                    };
                } catch (fallbackError: any) {
                    console.error(`Fallback provider ${this.config.fallback} also failed:`, fallbackError.message);
                    throw fallbackError;
                }
            }

            throw error;
        }
    }

    /**
     * Switch provider manually
     */
    async switchProvider(provider: GpuProvider): Promise<void> {
        if (!this.backends.has(provider)) {
            throw new GpuaasError(
                `Provider ${provider} not available`,
                "PROVIDER_NOT_FOUND"
            );
        }

        console.log(`Switching GPU provider: ${this.currentProvider} → ${provider}`);
        this.currentProvider = provider;
    }

    /**
     * Check health of all providers
     */
    async checkHealth(): Promise<Record<GpuProvider, { healthy: boolean; message: string }>> {
        const health: Record<string, any> = {};

        for (const [provider, backend] of this.backends) {
            try {
                health[provider] = await backend.healthCheck();
            } catch (error: any) {
                health[provider] = {
                    healthy: false,
                    message: `Health check failed: ${error.message}`,
                };
            }
        }

        this.stats.last_health_check = new Date().toISOString();

        // Auto-switch to fallback if primary is unhealthy
        if (
            health[this.currentProvider]?.healthy === false &&
            this.config.fallback &&
            health[this.config.fallback]?.healthy === true
        ) {
            console.log(`⚠️ Primary provider ${this.currentProvider} unhealthy, switching to ${this.config.fallback}`);
            await this.switchProvider(this.config.fallback);
        }

        return health as Record<GpuProvider, { healthy: boolean; message: string }>;
    }

    /**
     * Get current provider
     */
    getCurrentProvider(): GpuProvider {
        return this.currentProvider;
    }

    /**
     * Get statistics
     */
    getStats(): {
        current_provider: GpuProvider;
        jobs_by_provider: Record<GpuProvider, number>;
        fallbacks: number;
        last_health_check: string | null;
    } {
        return {
            current_provider: this.currentProvider,
            ...this.stats,
        };
    }
}

// Singleton instance
let providerManagerInstance: GpuProviderManager | null = null;

export async function getProviderManager(config?: GpuProviderConfig): Promise<GpuProviderManager> {
    if (!providerManagerInstance && config) {
        providerManagerInstance = new GpuProviderManager(config);
        await providerManagerInstance.init();
    }

    if (!providerManagerInstance) {
        // Load from environment
        const primary = (process.env.GPU_PROVIDER || "cloudflare") as GpuProvider;
        const enableFallback = process.env.GPU_ENABLE_FALLBACK !== "false";
        const fallback = primary === "hostedai" ? "cloudflare" : "hostedai";

        const config: GpuProviderConfig = {
            primary,
            fallback: enableFallback ? fallback : undefined,
            enableFallback,
            cloudflare: {
                accountId: process.env.CLOUDFLARE_ACCOUNT_ID || "",
                gatewaySlug: process.env.CLOUDFLARE_GATEWAY_SLUG || "operationtorque",
                apiToken: process.env.CLOUDFLARE_API_TOKEN || "",
            },
        };

        providerManagerInstance = new GpuProviderManager(config);
        await providerManagerInstance.init();
    }

    return providerManagerInstance;
}
