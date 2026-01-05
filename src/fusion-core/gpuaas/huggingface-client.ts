/**
 * Hugging Face Spaces Client
 *
 * Free/low-cost GPU inference provider using Hugging Face Spaces
 * Primary use: Real-ESRGAN 4x upscaling
 *
 * Available spaces:
 * - philz1337x/clarity-upscaler (Real-ESRGAN 4x)
 * - AI-Forever/Real-ESRGAN (original implementation)
 */

import {
    GpuJobRequest,
    GpuJobResult,
    GpuaasError,
} from "./types.js";

export interface HuggingFaceClientConfig {
    apiToken?: string;
    defaultSpace?: string;
    timeout?: number;
}

export interface HuggingFaceSpaceRequest {
    data: any[];
}

export interface HuggingFaceSpaceResponse {
    data: any[];
    duration?: number;
}

export class HuggingFaceClient {
    private apiToken?: string;
    private defaultSpace: string;
    private timeout: number;
    private baseUrl: string;

    constructor(config?: HuggingFaceClientConfig) {
        this.apiToken = config?.apiToken;
        this.defaultSpace = config?.defaultSpace || "philz1337x/clarity-upscaler";
        this.timeout = config?.timeout || 120000; // 120 seconds for image processing
        this.baseUrl = "https://huggingface.co/spaces";
    }

    /**
     * Execute GPU inference job
     */
    async executeInference(job: GpuJobRequest): Promise<GpuJobResult> {
        const startTime = Date.now();

        try {
            // Only support image processing for now
            if (job.job_type !== "image_processing") {
                throw new GpuaasError(
                    `Hugging Face backend only supports image_processing, got: ${job.job_type}`,
                    "UNSUPPORTED_JOB_TYPE"
                );
            }

            // Extract parameters
            const imageUrl = job.workload.input_data?.image_url;
            const scaleFactor = job.workload.parameters?.scale_factor || 4;

            if (!imageUrl) {
                throw new GpuaasError(
                    "image_url required for image_processing jobs",
                    "MISSING_PARAMETER"
                );
            }

            // Execute enhancement
            const enhancedImageUrl = await this.enhanceImageInternal(
                imageUrl,
                scaleFactor
            );

            const endTime = Date.now();
            const gpuSeconds = (endTime - startTime) / 1000;

            return {
                job_id: job.metadata?.job_id || `hf-${Date.now()}`,
                status: "completed",
                result: { enhanced_image_url: enhancedImageUrl },
                cost_usd: 0, // Free on HF Spaces
                gpu_seconds: gpuSeconds,
                pool_id: -2, // HF Spaces (not a pool)
            };
        } catch (error: any) {
            const endTime = Date.now();
            const gpuSeconds = (endTime - startTime) / 1000;

            return {
                job_id: job.metadata?.job_id || `hf-${Date.now()}`,
                status: "failed",
                error: error.message,
                cost_usd: 0,
                gpu_seconds: gpuSeconds,
                pool_id: -2,
            };
        }
    }

    /**
     * Image enhancement using Real-ESRGAN on Hugging Face Spaces
     */
    async enhanceImage(params: {
        imageUrl: string;
        scaleFactor: number;
        model?: string;
    }): Promise<{
        enhancedImageUrl: string;
        processingTimeMs: number;
        costUsd: number;
    }> {
        const startTime = Date.now();

        try {
            const enhancedImageUrl = await this.enhanceImageInternal(
                params.imageUrl,
                params.scaleFactor,
                params.model
            );

            const processingTimeMs = Date.now() - startTime;

            return {
                enhancedImageUrl,
                processingTimeMs,
                costUsd: 0, // Free
            };
        } catch (error: any) {
            throw new GpuaasError(
                `Hugging Face image enhancement failed: ${error.message}`,
                "HUGGINGFACE_INFERENCE_ERROR",
                { originalError: error }
            );
        }
    }

    /**
     * Internal image enhancement logic
     */
    private async enhanceImageInternal(
        imageUrl: string,
        scaleFactor: number = 4,
        space?: string
    ): Promise<string> {
        const targetSpace = space || this.defaultSpace;
        const url = `${this.baseUrl}/${targetSpace}/api/predict`;

        // Request format varies by space
        const request: HuggingFaceSpaceRequest = {
            data: [imageUrl, scaleFactor],
        };

        try {
            const headers: Record<string, string> = {
                "Content-Type": "application/json",
            };

            // Add authorization if API token is provided
            if (this.apiToken) {
                headers["Authorization"] = `Bearer ${this.apiToken}`;
            }

            const response = await fetch(url, {
                method: "POST",
                headers,
                body: JSON.stringify(request),
                signal: AbortSignal.timeout(this.timeout),
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new GpuaasError(
                    `Hugging Face API request failed: ${response.status} ${response.statusText}`,
                    "HUGGINGFACE_API_ERROR",
                    { status: response.status, body: errorText }
                );
            }

            const result: HuggingFaceSpaceResponse = await response.json();

            // Extract enhanced image URL from response
            // Format varies by space, typically result.data[0] or result.data[0].url
            const enhancedImageUrl = this.extractImageUrl(result);

            if (!enhancedImageUrl) {
                throw new GpuaasError(
                    "Failed to extract enhanced image URL from response",
                    "INVALID_RESPONSE",
                    { response: result }
                );
            }

            return enhancedImageUrl;
        } catch (error: any) {
            if (error instanceof GpuaasError) {
                throw error;
            }

            throw new GpuaasError(
                `Hugging Face API request failed: ${error.message}`,
                "NETWORK_ERROR",
                { originalError: error }
            );
        }
    }

    /**
     * Extract image URL from HF Spaces response
     */
    private extractImageUrl(response: HuggingFaceSpaceResponse): string | null {
        // Try common response formats
        if (Array.isArray(response.data) && response.data.length > 0) {
            const first = response.data[0];

            // Direct URL string
            if (typeof first === "string") {
                return first;
            }

            // Object with url property
            if (first && typeof first === "object" && "url" in first) {
                return first.url as string;
            }

            // Object with path property
            if (first && typeof first === "object" && "path" in first) {
                return first.path as string;
            }
        }

        return null;
    }

    /**
     * Health check
     */
    async healthCheck(): Promise<{ healthy: boolean; message: string }> {
        try {
            // Try a simple request to the default space
            const testUrl = `${this.baseUrl}/${this.defaultSpace}`;

            const response = await fetch(testUrl, {
                method: "HEAD",
                signal: AbortSignal.timeout(5000),
            });

            const healthy = response.ok || response.status === 405; // 405 = method not allowed, but space exists

            return {
                healthy,
                message: healthy
                    ? `Hugging Face Spaces healthy (${this.defaultSpace})`
                    : `Space unreachable: ${response.status}`,
            };
        } catch (error: any) {
            return {
                healthy: false,
                message: `Hugging Face health check failed: ${error.message}`,
            };
        }
    }

    /**
     * List available Real-ESRGAN spaces
     */
    listAvailableSpaces(): string[] {
        return [
            "philz1337x/clarity-upscaler",
            "AI-Forever/Real-ESRGAN",
            "sczhou/CodeFormer",
        ];
    }
}

// Singleton instance
let huggingfaceClientInstance: HuggingFaceClient | null = null;

export async function getHuggingFaceClient(
    config?: HuggingFaceClientConfig
): Promise<HuggingFaceClient> {
    if (!huggingfaceClientInstance) {
        // Load from environment if available
        const apiToken = process.env.HUGGINGFACE_API_TOKEN;
        const defaultSpace =
            process.env.HUGGINGFACE_DEFAULT_SPACE || "philz1337x/clarity-upscaler";

        huggingfaceClientInstance = new HuggingFaceClient({
            ...config,
            apiToken: config?.apiToken || apiToken,
            defaultSpace: config?.defaultSpace || defaultSpace,
        });
    }

    return huggingfaceClientInstance;
}
