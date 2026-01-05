#!/usr/bin/env node
/**
 * Sunlink GPUaaS Adapter - REST API Server
 *
 * Standalone service that Sunlink's backend calls for GPU image enhancement
 * Backend-agnostic: Works with Python Lambda, Node.js, or any HTTP client
 *
 * Routes:
 * - POST /enhance/image - Enhance single solar image
 * - POST /enhance/assessment - Enhance all images for assessment
 * - GET /jobs/:jobId - Get job status
 * - GET /assessments/:id/costs - Get GPU costs for assessment
 * - GET /health - Health check
 */

import express, { Request, Response } from "express";
import { getSunlinkConnector, SunlinkConnector } from "../fusion-core/gpuaas/sunlink-connector.js";
import { getGpuaasOrchestrator } from "../fusion-core/gpuaas/index.js";

const app = express();
app.use(express.json());

let connector: SunlinkConnector;

// Initialize on startup
async function init() {
    const orchestrator = await getGpuaasOrchestrator();
    connector = await getSunlinkConnector({
        customerId: process.env.SUNLINK_CUSTOMER_ID || "team-sunlink",
    });

    console.log("✓ Sunlink GPUaaS Adapter initialized");
    console.log(`  Provider: ${orchestrator.getCurrentProvider()}`);
    console.log(`  Customer: ${process.env.SUNLINK_CUSTOMER_ID || "team-sunlink"}`);
}

/**
 * POST /enhance/image
 *
 * Enhance single solar image
 *
 * Request:
 * {
 *   "assessmentId": "solar-xyz789",
 *   "imageUrl": "s3://sunlink-solar/assessments/xyz789/rgb.png",
 *   "imageType": "rgb",
 *   "scaleFactor": 4
 * }
 *
 * Response:
 * {
 *   "success": true,
 *   "data": {
 *     "assessmentId": "solar-xyz789",
 *     "imageType": "rgb",
 *     "originalUrl": "s3://...",
 *     "enhancedUrl": "s3://...",
 *     "scaleFactor": 4,
 *     "processingTimeMs": 2500,
 *     "costUsd": 0.0012,
 *     "gpuSeconds": 2.5,
 *     "jobId": "gpu-job-123"
 *   }
 * }
 */
app.post("/enhance/image", async (req: Request, res: Response) => {
    try {
        const { assessmentId, imageUrl, imageType, scaleFactor, model } = req.body;

        // Validation
        if (!assessmentId || !imageUrl || !imageType) {
            return res.status(400).json({
                success: false,
                error: "Missing required fields: assessmentId, imageUrl, imageType",
            });
        }

        const result = await connector.enhanceImage({
            assessmentId,
            imageUrl,
            imageType: imageType as "rgb" | "flux" | "dsm",
            scaleFactor: scaleFactor || 4,
            model,
        });

        res.json({
            success: true,
            data: result,
        });
    } catch (error: any) {
        console.error("Image enhancement error:", error);
        res.status(500).json({
            success: false,
            error: error.message,
        });
    }
});

/**
 * POST /enhance/assessment
 *
 * Enhance all images for solar assessment (batch)
 *
 * Request:
 * {
 *   "assessmentId": "solar-xyz789",
 *   "images": {
 *     "rgbUrl": "s3://sunlink-solar/assessments/xyz789/rgb.png",
 *     "fluxUrl": "s3://sunlink-solar/assessments/xyz789/flux.png",
 *     "dsmUrl": "s3://sunlink-solar/assessments/xyz789/dsm.png"
 *   },
 *   "scaleFactor": 4
 * }
 *
 * Response:
 * {
 *   "success": true,
 *   "data": {
 *     "rgb": { ... },
 *     "flux": { ... },
 *     "dsm": { ... },
 *     "totalCostUsd": 0.0036,
 *     "totalGpuSeconds": 7.5
 *   }
 * }
 */
app.post("/enhance/assessment", async (req: Request, res: Response) => {
    try {
        const { assessmentId, images, scaleFactor } = req.body;

        if (!assessmentId || !images) {
            return res.status(400).json({
                success: false,
                error: "Missing required fields: assessmentId, images",
            });
        }

        const result = await connector.enhanceAssessmentImages(
            assessmentId,
            images,
            scaleFactor || 4
        );

        res.json({
            success: true,
            data: result,
        });
    } catch (error: any) {
        console.error("Assessment enhancement error:", error);
        res.status(500).json({
            success: false,
            error: error.message,
        });
    }
});

/**
 * GET /jobs/:jobId
 *
 * Get job status
 *
 * Response:
 * {
 *   "success": true,
 *   "data": {
 *     "job_id": "gpu-job-123",
 *     "status": "completed",
 *     "progress": 100,
 *     "cost_usd_so_far": 0.0012
 *   }
 * }
 */
app.get("/jobs/:jobId", async (req: Request, res: Response) => {
    try {
        const { jobId } = req.params;

        const orchestrator = await getGpuaasOrchestrator();
        const status = await orchestrator.getJobStatus(jobId);

        res.json({
            success: true,
            data: status,
        });
    } catch (error: any) {
        console.error("Job status error:", error);
        res.status(500).json({
            success: false,
            error: error.message,
        });
    }
});

/**
 * GET /assessments/:id/costs
 *
 * Get GPU costs for assessment
 *
 * Response:
 * {
 *   "success": true,
 *   "data": {
 *     "assessmentId": "solar-xyz789",
 *     "totalCostUsd": 0.0036,
 *     "jobs": 3
 *   }
 * }
 */
app.get("/assessments/:id/costs", async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const { startDate, endDate } = req.query;

        const costs = await connector.getAssessmentCosts(
            id,
            startDate as string || new Date(0).toISOString(),
            endDate as string || new Date().toISOString()
        );

        res.json({
            success: true,
            data: costs,
        });
    } catch (error: any) {
        console.error("Cost retrieval error:", error);
        res.status(500).json({
            success: false,
            error: error.message,
        });
    }
});

/**
 * GET /usage/monthly
 *
 * Get monthly usage summary
 *
 * Query params: year, month
 *
 * Response:
 * {
 *   "success": true,
 *   "data": {
 *     "period": "2026-01",
 *     "totalCostUsd": 39.50,
 *     "totalGpuHours": 31.6,
 *     "assessmentsProcessed": 15000,
 *     "imagesEnhanced": 45000
 *   }
 * }
 */
app.get("/usage/monthly", async (req: Request, res: Response) => {
    try {
        const year = parseInt(req.query.year as string) || new Date().getFullYear();
        const month = parseInt(req.query.month as string) || new Date().getMonth() + 1;

        const usage = await connector.getMonthlyUsage(year, month);

        res.json({
            success: true,
            data: usage,
        });
    } catch (error: any) {
        console.error("Usage retrieval error:", error);
        res.status(500).json({
            success: false,
            error: error.message,
        });
    }
});

/**
 * GET /provider
 *
 * Get current GPU provider info
 *
 * Response:
 * {
 *   "success": true,
 *   "data": {
 *     "current": "cloudflare",
 *     "health": {
 *       "cloudflare": { "healthy": true, "message": "..." },
 *       "hostedai": { "healthy": false, "message": "..." }
 *     }
 *   }
 * }
 */
app.get("/provider", async (req: Request, res: Response) => {
    try {
        const orchestrator = await getGpuaasOrchestrator();
        const current = orchestrator.getCurrentProvider();
        const health = await orchestrator.checkProviderHealth();

        res.json({
            success: true,
            data: {
                current,
                health,
            },
        });
    } catch (error: any) {
        console.error("Provider check error:", error);
        res.status(500).json({
            success: false,
            error: error.message,
        });
    }
});

/**
 * GET /health
 *
 * Health check
 */
app.get("/health", async (req: Request, res: Response) => {
    try {
        const orchestrator = await getGpuaasOrchestrator();
        const stats = await orchestrator.getStats();

        res.json({
            success: true,
            status: "healthy",
            provider: stats.provider.current_provider,
            uptime: process.uptime(),
        });
    } catch (error: any) {
        res.status(503).json({
            success: false,
            status: "unhealthy",
            error: error.message,
        });
    }
});

/**
 * Start server
 */
async function start() {
    await init();

    const port = parseInt(process.env.SUNLINK_ADAPTER_PORT || "3001");

    app.listen(port, () => {
        console.log(`\n✓ Sunlink GPUaaS Adapter listening on port ${port}`);
        console.log(`\nEndpoints:`);
        console.log(`  POST http://localhost:${port}/enhance/image`);
        console.log(`  POST http://localhost:${port}/enhance/assessment`);
        console.log(`  GET  http://localhost:${port}/jobs/:jobId`);
        console.log(`  GET  http://localhost:${port}/assessments/:id/costs`);
        console.log(`  GET  http://localhost:${port}/usage/monthly`);
        console.log(`  GET  http://localhost:${port}/provider`);
        console.log(`  GET  http://localhost:${port}/health\n`);
    });
}

// Graceful shutdown
process.on("SIGINT", () => {
    console.log("\nShutting down gracefully...");
    process.exit(0);
});

process.on("SIGTERM", () => {
    console.log("\nShutting down gracefully...");
    process.exit(0);
});

// Start if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
    start().catch(error => {
        console.error("Fatal error:", error);
        process.exit(1);
    });
}

export { app, start };
