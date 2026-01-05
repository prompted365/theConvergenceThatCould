/**
 * Sunlink GPUaaS Client
 *
 * TypeScript/JavaScript client for calling Sunlink GPUaaS Adapter API
 * Use this from Node.js backends, Lambda functions, or frontend services
 */

export interface EnhanceImageRequest {
    assessmentId: string;
    imageUrl: string;
    imageType: "rgb" | "flux" | "dsm";
    scaleFactor?: number;
    model?: string;
}

export interface EnhanceImageResponse {
    assessmentId: string;
    imageType: string;
    originalUrl: string;
    enhancedUrl: string;
    scaleFactor: number;
    processingTimeMs: number;
    costUsd: number;
    gpuSeconds: number;
    jobId: string;
}

export interface EnhanceAssessmentRequest {
    assessmentId: string;
    images: {
        rgbUrl?: string;
        fluxUrl?: string;
        dsmUrl?: string;
    };
    scaleFactor?: number;
}

export interface EnhanceAssessmentResponse {
    rgb?: EnhanceImageResponse;
    flux?: EnhanceImageResponse;
    dsm?: EnhanceImageResponse;
    totalCostUsd: number;
    totalGpuSeconds: number;
}

export interface JobStatus {
    job_id: string;
    status: "pending" | "queued" | "running" | "completed" | "failed" | "cancelled";
    progress?: number;
    cost_usd_so_far?: number;
}

export interface AssessmentCosts {
    assessmentId: string;
    totalCostUsd: number;
    jobs: number;
}

export interface MonthlyUsage {
    period: string;
    totalCostUsd: number;
    totalGpuHours: number;
    assessmentsProcessed: number;
    imagesEnhanced: number;
}

export interface ProviderInfo {
    current: "hostedai" | "cloudflare";
    health: {
        hostedai?: { healthy: boolean; message: string };
        cloudflare?: { healthy: boolean; message: string };
    };
}

export class SunlinkGpuClient {
    private baseUrl: string;
    private timeout: number;

    constructor(config: { baseUrl?: string; timeout?: number } = {}) {
        this.baseUrl = config.baseUrl || process.env.SUNLINK_GPU_API_URL || "http://localhost:3001";
        this.timeout = config.timeout || 120000; // 2 minutes for GPU processing
    }

    /**
     * Enhance single solar image
     */
    async enhanceImage(request: EnhanceImageRequest): Promise<EnhanceImageResponse> {
        const response = await this.request<{ data: EnhanceImageResponse }>(
            "POST",
            "/enhance/image",
            request
        );

        return response.data;
    }

    /**
     * Enhance all images for assessment (batch)
     */
    async enhanceAssessment(request: EnhanceAssessmentRequest): Promise<EnhanceAssessmentResponse> {
        const response = await this.request<{ data: EnhanceAssessmentResponse }>(
            "POST",
            "/enhance/assessment",
            request
        );

        return response.data;
    }

    /**
     * Get job status
     */
    async getJobStatus(jobId: string): Promise<JobStatus> {
        const response = await this.request<{ data: JobStatus }>(
            "GET",
            `/jobs/${jobId}`
        );

        return response.data;
    }

    /**
     * Get GPU costs for assessment
     */
    async getAssessmentCosts(
        assessmentId: string,
        startDate?: string,
        endDate?: string
    ): Promise<AssessmentCosts> {
        const params = new URLSearchParams();
        if (startDate) params.append("startDate", startDate);
        if (endDate) params.append("endDate", endDate);

        const url = `/assessments/${assessmentId}/costs${params.toString() ? `?${params}` : ""}`;

        const response = await this.request<{ data: AssessmentCosts }>("GET", url);

        return response.data;
    }

    /**
     * Get monthly usage summary
     */
    async getMonthlyUsage(year: number, month: number): Promise<MonthlyUsage> {
        const params = new URLSearchParams({ year: year.toString(), month: month.toString() });

        const response = await this.request<{ data: MonthlyUsage }>(
            "GET",
            `/usage/monthly?${params}`
        );

        return response.data;
    }

    /**
     * Get current GPU provider info
     */
    async getProviderInfo(): Promise<ProviderInfo> {
        const response = await this.request<{ data: ProviderInfo }>("GET", "/provider");

        return response.data;
    }

    /**
     * Health check
     */
    async healthCheck(): Promise<{ status: string; provider: string; uptime: number }> {
        const response = await this.request<{ status: string; provider: string; uptime: number }>(
            "GET",
            "/health"
        );

        return response;
    }

    // ============= PRIVATE HELPERS =============

    private async request<T>(
        method: "GET" | "POST",
        path: string,
        body?: any
    ): Promise<T> {
        const url = `${this.baseUrl}${path}`;

        const options: RequestInit = {
            method,
            headers: {
                "Content-Type": "application/json",
            },
            signal: AbortSignal.timeout(this.timeout),
        };

        if (body && method === "POST") {
            options.body = JSON.stringify(body);
        }

        try {
            const response = await fetch(url, options);

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({ error: response.statusText }));
                throw new Error(
                    `Sunlink GPU API error: ${response.status} ${errorData.error || response.statusText}`
                );
            }

            return await response.json();
        } catch (error: any) {
            if (error.name === "AbortError") {
                throw new Error("Sunlink GPU API request timeout");
            }

            throw new Error(`Sunlink GPU API request failed: ${error.message}`);
        }
    }
}

// Singleton instance
let clientInstance: SunlinkGpuClient | null = null;

export function getSunlinkGpuClient(config?: { baseUrl?: string; timeout?: number }): SunlinkGpuClient {
    if (!clientInstance && config) {
        clientInstance = new SunlinkGpuClient(config);
    }

    if (!clientInstance) {
        clientInstance = new SunlinkGpuClient();
    }

    return clientInstance;
}
