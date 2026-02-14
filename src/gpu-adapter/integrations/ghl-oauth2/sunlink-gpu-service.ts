/**
 * Sunlink GPU Service - ghl-oauth2-redis-postgres Integration
 *
 * Drop this into: ghl-oauth2-redis-postgres/src/services/gpu/
 *
 * Pre-configured SDK for Sunlink backend:
 * - Auto-updates Supabase assessments table
 * - Handles GHL custom field updates
 * - Built-in error handling and logging
 * - Cost tracking integration
 * - Graceful degradation to original images
 */

import { GpuAdapterClient } from "../../client.js";

export interface SunlinkAssessment {
    id: string;
    contact_id: string;
    address: string;
    lat: number;
    lng: number;
    rgb_url: string;
    flux_url?: string;
    dsm_url?: string;
    rgb_url_4k?: string;
    flux_url_4k?: string;
    dsm_url_4k?: string;
    gpu_cost_usd?: number;
    gpu_seconds?: number;
    gpu_provider?: string;
    status?: string;
    enhanced_at?: string;
}

export interface EnhancementResult {
    success: boolean;
    assessmentId: string;
    enhanced: boolean;
    urls: {
        rgb: string;
        flux?: string;
        dsm?: string;
    };
    cost?: number;
    error?: string;
}

export class SunlinkGpuService {
    private client: GpuAdapterClient;
    private supabase: any; // Import from your Supabase client
    private ghlApi: any; // Import from your GHL API client

    constructor(config: {
        apiUrl?: string;
        supabase: any;
        ghlApi: any;
    }) {
        this.client = new GpuAdapterClient({
            baseUrl: config.apiUrl || process.env.GPU_ADAPTER_API_URL || "http://localhost:3001",
        });
        this.supabase = config.supabase;
        this.ghlApi = config.ghlApi;
    }

    /**
     * Enhance solar assessment images
     *
     * Main method - handles everything:
     * 1. Call GPU API
     * 2. Update Supabase
     * 3. Update GHL custom fields
     * 4. Handle errors gracefully
     *
     * Usage:
     *   const result = await gpuService.enhanceAssessment(assessment);
     *   const reportUrl = await generateReport(result.urls.rgb);
     */
    async enhanceAssessment(assessment: SunlinkAssessment): Promise<EnhancementResult> {
        const { id, rgb_url, flux_url, dsm_url, contact_id } = assessment;

        console.log(`[GPU] Enhancing assessment ${id}...`);

        try {
            // 1. Check if already enhanced
            if (assessment.rgb_url_4k) {
                console.log(`[GPU] Assessment ${id} already enhanced, skipping`);
                return {
                    success: true,
                    assessmentId: id,
                    enhanced: false,
                    urls: {
                        rgb: assessment.rgb_url_4k,
                        flux: assessment.flux_url_4k,
                        dsm: assessment.dsm_url_4k,
                    },
                };
            }

            // 2. Call GPU API
            const startTime = Date.now();

            const enhanced = await this.client.enhanceAssessment({
                assessmentId: id,
                images: {
                    rgbUrl: rgb_url,
                    fluxUrl: flux_url,
                    dsmUrl: dsm_url,
                },
                scaleFactor: 4,
            });

            const processingTime = Date.now() - startTime;

            console.log(`[GPU] ✓ Assessment ${id} enhanced in ${processingTime}ms`);
            console.log(`[GPU]   RGB: ${enhanced.rgb?.enhancedUrl}`);
            console.log(`[GPU]   Flux: ${enhanced.flux?.enhancedUrl || "skipped"}`);
            console.log(`[GPU]   DSM: ${enhanced.dsm?.enhancedUrl || "skipped"}`);
            console.log(`[GPU]   Cost: $${enhanced.totalCostUsd.toFixed(6)}`);

            // 3. Update Supabase
            await this.updateDatabase(id, {
                rgb_url_4k: enhanced.rgb?.enhancedUrl,
                flux_url_4k: enhanced.flux?.enhancedUrl,
                dsm_url_4k: enhanced.dsm?.enhancedUrl,
                gpu_cost_usd: enhanced.totalCostUsd,
                gpu_seconds: enhanced.totalGpuSeconds,
                gpu_provider: await this.getCurrentProvider(),
                enhanced_at: new Date().toISOString(),
                status: "enhanced",
            });

            // 4. Update GHL custom fields
            await this.updateGHLFields(contact_id, {
                gpu_enhanced: "yes",
                gpu_cost: enhanced.totalCostUsd.toFixed(4),
            });

            return {
                success: true,
                assessmentId: id,
                enhanced: true,
                urls: {
                    rgb: enhanced.rgb?.enhancedUrl || rgb_url,
                    flux: enhanced.flux?.enhancedUrl || flux_url,
                    dsm: enhanced.dsm?.enhancedUrl || dsm_url,
                },
                cost: enhanced.totalCostUsd,
            };
        } catch (error: any) {
            console.error(`[GPU] ✗ Enhancement failed for ${id}:`, error.message);

            // Graceful degradation - use original images
            await this.updateDatabase(id, {
                status: "enhancement_failed",
            });

            return {
                success: false,
                assessmentId: id,
                enhanced: false,
                urls: {
                    rgb: rgb_url,
                    flux: flux_url,
                    dsm: dsm_url,
                },
                error: error.message,
            };
        }
    }

    /**
     * Enhance single image only
     *
     * Use when you only need RGB enhanced:
     *   const result = await gpuService.enhanceSingleImage(assessment, 'rgb');
     */
    async enhanceSingleImage(
        assessment: SunlinkAssessment,
        imageType: "rgb" | "flux" | "dsm"
    ): Promise<EnhancementResult> {
        const { id } = assessment;
        const imageUrl = assessment[`${imageType}_url`];

        if (!imageUrl) {
            return {
                success: false,
                assessmentId: id,
                enhanced: false,
                urls: {
                    rgb: assessment.rgb_url,
                },
                error: `No ${imageType} URL found`,
            };
        }

        try {
            const enhanced = await this.client.enhanceImage({
                assessmentId: id,
                imageUrl,
                imageType,
                scaleFactor: 4,
            });

            await this.updateDatabase(id, {
                [`${imageType}_url_4k`]: enhanced.enhancedUrl,
                gpu_cost_usd: enhanced.costUsd,
                gpu_seconds: enhanced.gpuSeconds,
                enhanced_at: new Date().toISOString(),
            });

            return {
                success: true,
                assessmentId: id,
                enhanced: true,
                urls: {
                    rgb: imageType === "rgb" ? enhanced.enhancedUrl : assessment.rgb_url,
                },
                cost: enhanced.costUsd,
            };
        } catch (error: any) {
            console.error(`[GPU] Failed to enhance ${imageType}:`, error.message);

            return {
                success: false,
                assessmentId: id,
                enhanced: false,
                urls: {
                    rgb: assessment.rgb_url,
                },
                error: error.message,
            };
        }
    }

    /**
     * Get assessment costs
     */
    async getAssessmentCosts(assessmentId: string): Promise<number> {
        try {
            const costs = await this.client.getAssessmentCosts(assessmentId);
            return costs.totalCostUsd;
        } catch (error) {
            console.error(`[GPU] Failed to get costs for ${assessmentId}:`, error);
            return 0;
        }
    }

    /**
     * Get monthly GPU usage summary
     */
    async getMonthlyUsage(year?: number, month?: number) {
        const now = new Date();
        const usage = await this.client.getMonthlyUsage(
            year || now.getFullYear(),
            month || now.getMonth() + 1
        );

        return {
            period: usage.period,
            totalCost: usage.totalCostUsd,
            gpuHours: usage.totalGpuHours,
            assessments: usage.assessmentsProcessed,
            images: usage.imagesEnhanced,
            avgCostPerAssessment: usage.totalCostUsd / Math.max(usage.assessmentsProcessed, 1),
        };
    }

    /**
     * Check GPU provider health
     */
    async checkHealth(): Promise<{ healthy: boolean; provider: string }> {
        try {
            const health = await this.client.healthCheck();
            return {
                healthy: health.status === "healthy",
                provider: health.provider,
            };
        } catch (error) {
            return {
                healthy: false,
                provider: "unknown",
            };
        }
    }

    // ============= PRIVATE HELPERS =============

    /**
     * Update Supabase assessments table
     */
    private async updateDatabase(assessmentId: string, data: Partial<SunlinkAssessment>): Promise<void> {
        try {
            const { error } = await this.supabase
                .from("assessments")
                .update(data)
                .eq("id", assessmentId);

            if (error) {
                console.error(`[GPU] Supabase update failed:`, error);
            }
        } catch (error) {
            console.error(`[GPU] Database update error:`, error);
        }
    }

    /**
     * Update GHL custom fields
     */
    private async updateGHLFields(contactId: string, fields: Record<string, string>): Promise<void> {
        try {
            await this.ghlApi.updateContact(contactId, {
                customFields: fields,
            });
        } catch (error) {
            console.error(`[GPU] GHL update failed:`, error);
            // Non-blocking error - continue
        }
    }

    /**
     * Get current GPU provider
     */
    private async getCurrentProvider(): Promise<string> {
        try {
            const info = await this.client.getProviderInfo();
            return info.current;
        } catch (error) {
            return "unknown";
        }
    }
}

// Singleton instance
let gpuServiceInstance: SunlinkGpuService | null = null;

/**
 * Get Sunlink GPU service singleton
 *
 * Usage in your code:
 *   import { getSunlinkGpuService } from './services/gpu/sunlink-gpu-service';
 *
 *   const gpuService = getSunlinkGpuService({ supabase, ghlApi });
 *   const result = await gpuService.enhanceAssessment(assessment);
 */
export function getSunlinkGpuService(config?: {
    apiUrl?: string;
    supabase?: any;
    ghlApi?: any;
}): SunlinkGpuService {
    if (!gpuServiceInstance && config?.supabase && config?.ghlApi) {
        gpuServiceInstance = new SunlinkGpuService({
            apiUrl: config.apiUrl,
            supabase: config.supabase,
            ghlApi: config.ghlApi,
        });
    }

    if (!gpuServiceInstance) {
        throw new Error("SunlinkGpuService not initialized. Call with supabase and ghlApi first.");
    }

    return gpuServiceInstance;
}
