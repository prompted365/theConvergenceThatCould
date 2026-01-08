/**
 * Sunlink Solar Image Enhancement Connector
 *
 * Specialized interface for Sunlink's solar assessment workflow:
 * - Enhance RGB imagery (Google Solar API)
 * - Enhance flux maps (irradiance visualization)
 * - Enhance DSM (Digital Surface Model)
 * - Track costs per assessment
 *
 * Integrates with GpuaasOrchestrator for job submission.
 */

import { GpuaasOrchestrator, getGpuaasOrchestrator } from "./index.js";
import { GpuJobRequest, GpuJobResult, GpuaasError } from "./types.js";

export interface SunlinkImageEnhanceRequest {
    assessmentId: string;
    imageUrl: string;
    imageType: "rgb" | "flux" | "dsm";
    scaleFactor: number;
    model?: "RealESRGAN_x4plus" | "RealESRGAN_x2plus";
    outputFormat?: "png" | "jpg" | "webp";
}

export interface EnhancedImage {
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

export interface SunlinkConnectorConfig {
    customerId: string;
    outputBucket?: string;
    defaultModel?: string;
}

export class SunlinkConnector {
    private orchestrator: GpuaasOrchestrator | null = null;
    private customerId: string;
    private outputBucket: string;
    private defaultModel: string;

    constructor(config: SunlinkConnectorConfig) {
        this.customerId = config.customerId;
        this.outputBucket = config.outputBucket || "sunlink-solar-enhanced";
        this.defaultModel = config.defaultModel || "RealESRGAN_x4plus";
    }

    /**
     * Initialize connector
     */
    async init(): Promise<void> {
        this.orchestrator = await getGpuaasOrchestrator();
    }

    /**
     * Enhance solar image
     *
     * Primary interface for Sunlink solar assessment pipeline:
     * 1. Submit GPU job for image enhancement
     * 2. Wait for completion
     * 3. Return enhanced image URL + cost
     */
    async enhanceImage(request: SunlinkImageEnhanceRequest): Promise<EnhancedImage> {
        if (!this.orchestrator) {
            throw new GpuaasError("SunlinkConnector not initialized", "NOT_INITIALIZED");
        }

        const startTime = Date.now();

        // Construct GPU job request
        const jobRequest: GpuJobRequest = {
            customer_id: this.customerId,
            job_type: "image_processing",
            workload: {
                model: request.model || this.defaultModel,
                input_data: {
                    image_url: request.imageUrl,
                    scale_factor: request.scaleFactor,
                    output_format: request.outputFormat || "png",
                },
                parameters: {
                    image_type: request.imageType,
                    assessment_id: request.assessmentId,
                    output_bucket: this.outputBucket,
                },
            },
            resource_requirements: {
                gpu_memory_mb: 8192, // 8GB for Real-ESRGAN
                estimated_duration_sec: this.estimateDuration(request),
                priority: this.getPriority(request.imageType),
            },
            metadata: {
                source: "sunlink",
                assessment_id: request.assessmentId,
                image_type: request.imageType,
            },
        };

        // Submit job
        const result = await this.orchestrator.submitJob(jobRequest);

        const processingTimeMs = Date.now() - startTime;

        // Extract enhanced image URL from result
        const enhancedUrl = this.constructEnhancedUrl(
            request.assessmentId,
            request.imageType,
            request.scaleFactor
        );

        return {
            assessmentId: request.assessmentId,
            imageType: request.imageType,
            originalUrl: request.imageUrl,
            enhancedUrl,
            scaleFactor: request.scaleFactor,
            processingTimeMs,
            costUsd: result.cost_usd,
            gpuSeconds: result.gpu_seconds,
            jobId: result.job_id,
        };
    }

    /**
     * Batch enhance multiple images for assessment
     *
     * Typical solar assessment has 3 images: RGB, flux, DSM
     */
    async enhanceAssessmentImages(
        assessmentId: string,
        images: {
            rgbUrl?: string;
            fluxUrl?: string;
            dsmUrl?: string;
        },
        scaleFactor: number = 4
    ): Promise<{
        rgb?: EnhancedImage;
        flux?: EnhancedImage;
        dsm?: EnhancedImage;
        totalCostUsd: number;
        totalGpuSeconds: number;
    }> {
        const results: any = {};
        let totalCostUsd = 0;
        let totalGpuSeconds = 0;

        // Enhance RGB
        if (images.rgbUrl) {
            const enhanced = await this.enhanceImage({
                assessmentId,
                imageUrl: images.rgbUrl,
                imageType: "rgb",
                scaleFactor,
            });
            results.rgb = enhanced;
            totalCostUsd += enhanced.costUsd;
            totalGpuSeconds += enhanced.gpuSeconds;
        }

        // Enhance flux map
        if (images.fluxUrl) {
            const enhanced = await this.enhanceImage({
                assessmentId,
                imageUrl: images.fluxUrl,
                imageType: "flux",
                scaleFactor,
            });
            results.flux = enhanced;
            totalCostUsd += enhanced.costUsd;
            totalGpuSeconds += enhanced.gpuSeconds;
        }

        // Enhance DSM
        if (images.dsmUrl) {
            const enhanced = await this.enhanceImage({
                assessmentId,
                imageUrl: images.dsmUrl,
                imageType: "dsm",
                scaleFactor,
            });
            results.dsm = enhanced;
            totalCostUsd += enhanced.costUsd;
            totalGpuSeconds += enhanced.gpuSeconds;
        }

        return {
            ...results,
            totalCostUsd,
            totalGpuSeconds,
        };
    }

    /**
     * Get assessment enhancement costs
     */
    async getAssessmentCosts(
        assessmentId: string,
        startDate: string,
        endDate: string
    ): Promise<{
        assessmentId: string;
        totalCostUsd: number;
        jobs: number;
    }> {
        if (!this.orchestrator) {
            throw new GpuaasError("SunlinkConnector not initialized", "NOT_INITIALIZED");
        }

        const jobs = await this.orchestrator.listJobs(this.customerId, "completed");

        const assessmentJobs = jobs.filter(
            job => job.metadata?.assessment_id === assessmentId
        );

        const totalCostUsd = assessmentJobs.reduce(
            (sum, job) => sum + (job.cost_usd || 0),
            0
        );

        return {
            assessmentId,
            totalCostUsd,
            jobs: assessmentJobs.length,
        };
    }

    /**
     * Get monthly usage summary for Sunlink
     */
    async getMonthlyUsage(year: number, month: number): Promise<{
        period: string;
        totalCostUsd: number;
        totalGpuHours: number;
        assessmentsProcessed: number;
        imagesEnhanced: number;
    }> {
        if (!this.orchestrator) {
            throw new GpuaasError("SunlinkConnector not initialized", "NOT_INITIALIZED");
        }

        const startDate = new Date(year, month - 1, 1).toISOString().split("T")[0];
        const endDate = new Date(year, month, 0).toISOString().split("T")[0];

        const report = await this.orchestrator.getUsageReport(
            this.customerId,
            startDate,
            endDate
        );

        const jobs = await this.orchestrator.listJobs(this.customerId, "completed");
        const monthJobs = jobs.filter(job => {
            const jobDate = new Date(job.submitted_at);
            return (
                jobDate.getFullYear() === year &&
                jobDate.getMonth() + 1 === month
            );
        });

        // Count unique assessments
        const uniqueAssessments = new Set(
            monthJobs.map(job => job.metadata?.assessment_id).filter(Boolean)
        );

        return {
            period: `${year}-${String(month).padStart(2, "0")}`,
            totalCostUsd: report.total_cost_usd,
            totalGpuHours: report.total_gpu_hours,
            assessmentsProcessed: uniqueAssessments.size,
            imagesEnhanced: monthJobs.length,
        };
    }

    // ============= PRIVATE HELPERS =============

    /**
     * Estimate job duration based on image type and scale factor
     */
    private estimateDuration(request: SunlinkImageEnhanceRequest): number {
        // Base duration: 2.5 seconds (from Sunlink scenario)
        const baseDuration = 2.5;

        // Scale factor impact (x4 is baseline)
        const scaleFactor = request.scaleFactor / 4;

        // Image type impact
        const typeMultiplier: Record<string, number> = {
            rgb: 1.0, // Standard RGB
            flux: 1.2, // Flux map may have more detail
            dsm: 0.8, // DSM is simpler grayscale
        };

        const multiplier = typeMultiplier[request.imageType] || 1.0;

        return baseDuration * scaleFactor * multiplier;
    }

    /**
     * Get job priority based on image type
     */
    private getPriority(imageType: string): "low" | "medium" | "high" {
        // RGB is highest priority (shows up in report first)
        if (imageType === "rgb") return "high";
        // Flux is medium priority
        if (imageType === "flux") return "medium";
        // DSM is lowest priority
        return "low";
    }

    /**
     * Construct enhanced image URL
     */
    private constructEnhancedUrl(
        assessmentId: string,
        imageType: string,
        scaleFactor: number
    ): string {
        // TODO: Replace with actual S3/storage URL after processing
        return `s3://${this.outputBucket}/${assessmentId}/${imageType}_${scaleFactor}x.png`;
    }
}

// Singleton instance
let sunlinkConnectorInstance: SunlinkConnector | null = null;

export async function getSunlinkConnector(
    config?: SunlinkConnectorConfig
): Promise<SunlinkConnector> {
    if (!sunlinkConnectorInstance && config) {
        sunlinkConnectorInstance = new SunlinkConnector(config);
        await sunlinkConnectorInstance.init();
    }

    if (!sunlinkConnectorInstance) {
        // Load from environment
        const customerId = process.env.SUNLINK_CUSTOMER_ID || "team-sunlink";

        sunlinkConnectorInstance = new SunlinkConnector({ customerId });
        await sunlinkConnectorInstance.init();
    }

    return sunlinkConnectorInstance;
}
