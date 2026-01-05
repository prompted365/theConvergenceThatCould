/**
 * Cloudflare AI Gateway Client
 *
 * Fallback GPU inference provider using Cloudflare's AI Gateway
 * Supports Workers AI models and universal gateway
 *
 * Base URL: https://gateway.ai.cloudflare.com/v1/{account_id}/{gateway_slug}
 */

import {
    GpuJobRequest,
    GpuJobResult,
    GpuaasError,
} from "./types.js";

export interface CloudflareClientConfig {
    accountId: string;
    gatewaySlug: string;
    apiToken: string;
    baseUrl?: string;
    timeout?: number;
}

export interface CloudflareInferenceRequest {
    prompt?: string;
    image?: string;
    model?: string;
    max_tokens?: number;
    temperature?: number;
    stream?: boolean;
}

export interface CloudflareInferenceResponse {
    result: {
        response?: string;
        image?: string;
        embedding?: number[];
    };
    success: boolean;
    errors: string[];
    messages: string[];
}

export class CloudflareClient {
    private accountId: string;
    private gatewaySlug: string;
    private apiToken: string;
    private baseUrl: string;
    private timeout: number;

    constructor(config: CloudflareClientConfig) {
        this.accountId = config.accountId;
        this.gatewaySlug = config.gatewaySlug;
        this.apiToken = config.apiToken;
        this.baseUrl = config.baseUrl || "https://gateway.ai.cloudflare.com";
        this.timeout = config.timeout || 60000; // 60 seconds for image processing
    }

    /**
     * Execute GPU inference job
     * Maps GpuJobRequest to Cloudflare AI Gateway format
     */
    async executeInference(job: GpuJobRequest): Promise<GpuJobResult> {
        const startTime = Date.now();

        try {
            // Map job type to Cloudflare model
            const model = this.selectModel(job);

            // Build request
            const request = this.buildRequest(job, model);

            // Execute inference
            const response = await this.runInference(model, request);

            const endTime = Date.now();
            const gpuSeconds = (endTime - startTime) / 1000;

            // Calculate cost (Cloudflare pricing: ~$0.01 per 1000 requests)
            const costUsd = 0.00001; // $0.00001 per request (placeholder)

            return {
                job_id: job.metadata?.job_id || `cf-${Date.now()}`,
                status: "completed",
                result: response.result,
                cost_usd: costUsd,
                gpu_seconds: gpuSeconds,
                pool_id: -1, // Cloudflare (not a pool)
            };
        } catch (error: any) {
            const endTime = Date.now();
            const gpuSeconds = (endTime - startTime) / 1000;

            return {
                job_id: job.metadata?.job_id || `cf-${Date.now()}`,
                status: "failed",
                error: error.message,
                cost_usd: 0,
                gpu_seconds: gpuSeconds,
                pool_id: -1,
            };
        }
    }

    /**
     * Image enhancement using Cloudflare AI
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

        // Cloudflare Workers AI doesn't have Real-ESRGAN yet
        // Use stable-diffusion-xl-base-1.0 or similar for upscaling
        const model = params.model || "@cf/stabilityai/stable-diffusion-xl-base-1.0";

        try {
            // For now, simulate enhancement
            // TODO: Implement actual Cloudflare AI image enhancement when available
            const response = await this.runInference(model, {
                prompt: `enhance and upscale image by ${params.scaleFactor}x, high quality, sharp details`,
                image: params.imageUrl,
            });

            const processingTimeMs = Date.now() - startTime;

            return {
                enhancedImageUrl: params.imageUrl, // TODO: Return actual enhanced image
                processingTimeMs,
                costUsd: 0.00001,
            };
        } catch (error: any) {
            throw new GpuaasError(
                `Cloudflare image enhancement failed: ${error.message}`,
                "CLOUDFLARE_INFERENCE_ERROR",
                { originalError: error }
            );
        }
    }

    /**
     * Run inference on Cloudflare AI Gateway
     */
    private async runInference(
        model: string,
        request: CloudflareInferenceRequest
    ): Promise<CloudflareInferenceResponse> {
        const url = `${this.baseUrl}/v1/${this.accountId}/${this.gatewaySlug}/${model}`;

        const options: RequestInit = {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${this.apiToken}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify(request),
            signal: AbortSignal.timeout(this.timeout),
        };

        try {
            const response = await fetch(url, options);

            if (!response.ok) {
                const errorText = await response.text();
                throw new GpuaasError(
                    `Cloudflare API request failed: ${response.status} ${response.statusText}`,
                    "CLOUDFLARE_API_ERROR",
                    { status: response.status, body: errorText }
                );
            }

            return await response.json();
        } catch (error: any) {
            if (error instanceof GpuaasError) {
                throw error;
            }

            throw new GpuaasError(
                `Cloudflare API request failed: ${error.message}`,
                "NETWORK_ERROR",
                { originalError: error }
            );
        }
    }

    /**
     * Select appropriate Cloudflare model based on job type
     */
    private selectModel(job: GpuJobRequest): string {
        const modelMap: Record<string, string> = {
            "image_processing": "@cf/stabilityai/stable-diffusion-xl-base-1.0",
            "inference": "@cf/meta/llama-3-8b-instruct",
            "training": "@cf/meta/llama-3-8b-instruct", // Not really training
        };

        // Check if model specified in workload
        if (job.workload.model) {
            return job.workload.model;
        }

        return modelMap[job.job_type] || "@cf/meta/llama-3-8b-instruct";
    }

    /**
     * Build Cloudflare inference request from job
     */
    private buildRequest(
        job: GpuJobRequest,
        model: string
    ): CloudflareInferenceRequest {
        const request: CloudflareInferenceRequest = {
            model,
        };

        // Handle different job types
        if (job.job_type === "image_processing") {
            request.prompt = job.workload.parameters?.prompt || "enhance image quality";
            request.image = job.workload.input_data?.image_url;
        } else if (job.job_type === "inference") {
            request.prompt = job.workload.input_data?.prompt;
            request.max_tokens = job.workload.parameters?.max_tokens || 100;
            request.temperature = job.workload.parameters?.temperature || 0.7;
        }

        return request;
    }

    /**
     * Health check
     */
    async healthCheck(): Promise<{ healthy: boolean; message: string }> {
        try {
            // Try a simple inference
            const response = await this.runInference(
                "@cf/meta/llama-3-8b-instruct",
                { prompt: "test", max_tokens: 1 }
            );

            return {
                healthy: response.success,
                message: response.success ? "Cloudflare AI Gateway healthy" : "API error",
            };
        } catch (error: any) {
            return {
                healthy: false,
                message: `Cloudflare health check failed: ${error.message}`,
            };
        }
    }

    /**
     * Get available models
     */
    async listModels(): Promise<string[]> {
        // Cloudflare Workers AI models (as of 2024)
        return [
            "@cf/meta/llama-3-8b-instruct",
            "@cf/meta/llama-2-7b-chat-int8",
            "@cf/mistral/mistral-7b-instruct-v0.1",
            "@cf/stabilityai/stable-diffusion-xl-base-1.0",
            "@cf/lykon/dreamshaper-8-lcm",
        ];
    }
}

// Singleton instance
let cloudflareClientInstance: CloudflareClient | null = null;

export async function getCloudflareClient(config?: CloudflareClientConfig): Promise<CloudflareClient> {
    if (!cloudflareClientInstance && config) {
        cloudflareClientInstance = new CloudflareClient(config);
    }

    if (!cloudflareClientInstance) {
        // Load from environment
        const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
        const gatewaySlug = process.env.CLOUDFLARE_GATEWAY_SLUG || "operationtorque";
        const apiToken = process.env.CLOUDFLARE_API_TOKEN;

        if (!accountId || !apiToken) {
            throw new Error("CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN required");
        }

        cloudflareClientInstance = new CloudflareClient({
            accountId,
            gatewaySlug,
            apiToken,
        });
    }

    return cloudflareClientInstance;
}
