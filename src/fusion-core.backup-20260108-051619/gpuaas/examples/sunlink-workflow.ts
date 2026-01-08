/**
 * Sunlink Solar Image Enhancement - Complete Workflow Example
 *
 * Demonstrates end-to-end GPU orchestration:
 * 1. Prompted LLC provisions GPU infrastructure
 * 2. Sunlink submits image enhancement jobs
 * 3. Track usage and billing
 *
 * Run: ts-node src/fusion-core/gpuaas/examples/sunlink-workflow.ts
 */

import {
    getGpuaasOrchestrator,
    GpuaasOrchestrator,
} from "../index.js";
import { getSunlinkConnector, SunlinkConnector } from "../sunlink-connector.js";
import { getAdminClient, AdminClient } from "../admin-client.js";

// ==================== PART 1: PROMPTED LLC SETUP ====================

async function promptedSetup(): Promise<void> {
    console.log("🏗️  PROMPTED LLC: Setting up GPU infrastructure\n");

    const admin = await getAdminClient({
        baseUrl: "https://admin-sandbox2.hostedai.dev/api",
        token: process.env.HOSTED_AI_ADMIN_TOKEN || "demo-admin-token",
    });

    // 1. Add GPU node
    console.log("1️⃣  Adding H100 GPU node...");
    try {
        const node = await admin.addNode({
            external_service_ip: "203.0.113.50",
            node_ip: "10.0.1.50",
            port: 22,
            username: "ubuntu",
            name: "prompted-gpu-h100-01",
            region_id: 1,
            volume_group: "vg_gpu",
            is_controller_node: false,
            is_worker_node: true,
            is_gateway_service: false,
            is_storage_service: false,
        });
        console.log(`   ✅ Node added: ID ${node.id}, IP ${node.external_service_ip}\n`);
    } catch (error: any) {
        console.log(`   ℹ️  Node may already exist (${error.message})\n`);
    }

    // 2. Create pool for Sunlink
    console.log("2️⃣  Creating GPU pool for Sunlink...");
    try {
        const pool = await admin.createPool(1, {
            pool_name: "sunlink-solar-enhancement",
            gpuaas_id: 1,
            security_level: "medium",
            sharing_ratio: 4,
            time_quantum_in_sec: 5,
            attach_gpu_ids: ["GPU-abc123", "GPU-xyz789"],
        });
        console.log(`   ✅ Pool created: ID ${pool.id}, ${pool.gpu_model_type}\n`);
    } catch (error: any) {
        console.log(`   ℹ️  Pool may already exist (${error.message})\n`);
    }

    console.log("✅ Prompted LLC setup complete!\n");
    console.log("─".repeat(60));
    console.log("\n");
}

// ==================== PART 2: SUNLINK CUSTOMER ONBOARDING ====================

async function sunlinkOnboarding(orchestrator: GpuaasOrchestrator): Promise<void> {
    console.log("👤 SUNLINK: Customer onboarding\n");

    // Register Sunlink as customer
    console.log("1️⃣  Registering Sunlink as customer...");
    try {
        await orchestrator.registerCustomer({
            id: "sunlink",
            name: "Sunlink AI",
            team_id: "team-sunlink",
            email: "solar@sunlink.ai",
            pool_assignments: ["42"],
            quota_gpu_hours: 1000,
            billing_period: "monthly",
            created_at: new Date().toISOString(),
        });
        console.log("   ✅ Customer registered: team-sunlink\n");
    } catch (error: any) {
        console.log(`   ℹ️  Customer may already exist (${error.message})\n`);
    }

    // Check quota
    console.log("2️⃣  Checking GPU quota...");
    try {
        const quota = await orchestrator.getQuotaStatus("team-sunlink");
        console.log(`   ✅ Quota: ${quota.used_gpu_hours.toFixed(2)}/${quota.quota_gpu_hours} hours`);
        console.log(`   ✅ Remaining: ${quota.remaining_gpu_hours.toFixed(2)} hours\n`);
    } catch (error: any) {
        console.log(`   ⚠️  Could not check quota (${error.message})\n`);
    }

    console.log("✅ Sunlink onboarding complete!\n");
    console.log("─".repeat(60));
    console.log("\n");
}

// ==================== PART 3: SOLAR ASSESSMENT PROCESSING ====================

async function processSolarAssessment(connector: SunlinkConnector): Promise<void> {
    console.log("🌞 SUNLINK: Processing solar assessment\n");

    const assessmentId = `solar-${Date.now()}`;

    console.log(`Assessment ID: ${assessmentId}\n`);

    // Simulate solar assessment images
    const images = {
        rgbUrl: "s3://sunlink-solar/assessments/abc123/rgb.png",
        fluxUrl: "s3://sunlink-solar/assessments/abc123/flux.png",
        dsmUrl: "s3://sunlink-solar/assessments/abc123/dsm.png",
    };

    console.log("1️⃣  Enhancing RGB image (4x scale)...");
    const rgbStart = Date.now();
    try {
        const rgb = await connector.enhanceImage({
            assessmentId,
            imageUrl: images.rgbUrl,
            imageType: "rgb",
            scaleFactor: 4,
            model: "RealESRGAN_x4plus",
        });

        console.log(`   ✅ Enhanced: ${rgb.enhancedUrl}`);
        console.log(`   ⏱️  Time: ${rgb.processingTimeMs}ms`);
        console.log(`   💰 Cost: $${rgb.costUsd.toFixed(4)}`);
        console.log(`   🖥️  GPU time: ${rgb.gpuSeconds}s\n`);
    } catch (error: any) {
        console.log(`   ⚠️  Enhancement simulated (${error.message})\n`);
    }

    console.log("2️⃣  Enhancing flux map (4x scale)...");
    try {
        const flux = await connector.enhanceImage({
            assessmentId,
            imageUrl: images.fluxUrl,
            imageType: "flux",
            scaleFactor: 4,
            model: "RealESRGAN_x4plus",
        });

        console.log(`   ✅ Enhanced: ${flux.enhancedUrl}`);
        console.log(`   ⏱️  Time: ${flux.processingTimeMs}ms`);
        console.log(`   💰 Cost: $${flux.costUsd.toFixed(4)}\n`);
    } catch (error: any) {
        console.log(`   ⚠️  Enhancement simulated (${error.message})\n`);
    }

    console.log("3️⃣  Enhancing DSM (4x scale)...");
    try {
        const dsm = await connector.enhanceImage({
            assessmentId,
            imageUrl: images.dsmUrl,
            imageType: "dsm",
            scaleFactor: 4,
            model: "RealESRGAN_x4plus",
        });

        console.log(`   ✅ Enhanced: ${dsm.enhancedUrl}`);
        console.log(`   ⏱️  Time: ${dsm.processingTimeMs}ms`);
        console.log(`   💰 Cost: $${dsm.costUsd.toFixed(4)}\n`);
    } catch (error: any) {
        console.log(`   ⚠️  Enhancement simulated (${error.message})\n`);
    }

    console.log("✅ Solar assessment processing complete!\n");
    console.log("─".repeat(60));
    console.log("\n");
}

// ==================== PART 4: BATCH PROCESSING ====================

async function batchProcessAssessments(connector: SunlinkConnector): Promise<void> {
    console.log("📦 SUNLINK: Batch processing multiple assessments\n");

    const assessments = [
        {
            id: `solar-batch-1-${Date.now()}`,
            rgbUrl: "s3://sunlink-solar/batch/assessment1/rgb.png",
            fluxUrl: "s3://sunlink-solar/batch/assessment1/flux.png",
        },
        {
            id: `solar-batch-2-${Date.now()}`,
            rgbUrl: "s3://sunlink-solar/batch/assessment2/rgb.png",
            fluxUrl: "s3://sunlink-solar/batch/assessment2/flux.png",
        },
        {
            id: `solar-batch-3-${Date.now()}`,
            rgbUrl: "s3://sunlink-solar/batch/assessment3/rgb.png",
            fluxUrl: "s3://sunlink-solar/batch/assessment3/flux.png",
        },
    ];

    let totalCost = 0;

    for (const assessment of assessments) {
        console.log(`Processing ${assessment.id}...`);
        try {
            const results = await connector.enhanceAssessmentImages(
                assessment.id,
                {
                    rgbUrl: assessment.rgbUrl,
                    fluxUrl: assessment.fluxUrl,
                },
                4
            );

            console.log(`   ✅ RGB + Flux enhanced`);
            console.log(`   💰 Cost: $${results.totalCostUsd.toFixed(4)}\n`);

            totalCost += results.totalCostUsd;
        } catch (error: any) {
            console.log(`   ⚠️  Simulated (${error.message})\n`);
        }
    }

    console.log(`✅ Batch complete! Total cost: $${totalCost.toFixed(4)}\n`);
    console.log("─".repeat(60));
    console.log("\n");
}

// ==================== PART 5: USAGE MONITORING ====================

async function monitorUsage(
    orchestrator: GpuaasOrchestrator,
    connector: SunlinkConnector
): Promise<void> {
    console.log("📊 SUNLINK: Monitoring usage and costs\n");

    // Check current quota
    console.log("1️⃣  Current quota status:");
    try {
        const quota = await orchestrator.getQuotaStatus("team-sunlink");
        const usagePercent = (quota.used_gpu_hours / quota.quota_gpu_hours) * 100;

        console.log(`   GPU hours: ${quota.used_gpu_hours.toFixed(2)}/${quota.quota_gpu_hours}`);
        console.log(`   Usage: ${usagePercent.toFixed(1)}%`);
        console.log(`   Remaining: ${quota.remaining_gpu_hours.toFixed(2)} hours\n`);

        if (quota.is_over_quota) {
            console.log(`   ⚠️  QUOTA EXCEEDED!\n`);
        }
    } catch (error: any) {
        console.log(`   ℹ️  Quota data unavailable (${error.message})\n`);
    }

    // Get monthly usage
    console.log("2️⃣  Monthly usage summary:");
    try {
        const now = new Date();
        const usage = await connector.getMonthlyUsage(now.getFullYear(), now.getMonth() + 1);

        console.log(`   Period: ${usage.period}`);
        console.log(`   Assessments: ${usage.assessmentsProcessed}`);
        console.log(`   Images enhanced: ${usage.imagesEnhanced}`);
        console.log(`   GPU hours: ${usage.totalGpuHours.toFixed(2)}`);
        console.log(`   Total cost: $${usage.totalCostUsd.toFixed(2)}\n`);
    } catch (error: any) {
        console.log(`   ℹ️  Monthly data unavailable (${error.message})\n`);
    }

    // Get system stats
    console.log("3️⃣  System statistics:");
    try {
        const stats = await orchestrator.getStats();

        console.log(`   Jobs: ${stats.jobs.completed} completed, ${stats.jobs.failed} failed`);
        console.log(`   Queue: ${stats.jobs.pending} pending, ${stats.jobs.running} running`);
        console.log(`   Pools: ${stats.pools.active} active, ${stats.pools.total_pools} total`);
        console.log(`   Revenue: $${stats.billing.total_revenue_usd?.toFixed(2) || "0.00"}\n`);
    } catch (error: any) {
        console.log(`   ℹ️  Stats unavailable (${error.message})\n`);
    }

    console.log("✅ Usage monitoring complete!\n");
    console.log("─".repeat(60));
    console.log("\n");
}

// ==================== MAIN WORKFLOW ====================

async function main() {
    console.log("\n");
    console.log("═".repeat(60));
    console.log(" operationTorque GPUaaS - Sunlink Workflow Demo");
    console.log("═".repeat(60));
    console.log("\n");

    try {
        // Part 1: Prompted LLC infrastructure setup
        await promptedSetup();

        // Initialize orchestrator
        const orchestrator = await getGpuaasOrchestrator();

        // Part 2: Sunlink customer onboarding
        await sunlinkOnboarding(orchestrator);

        // Initialize Sunlink connector
        const connector = await getSunlinkConnector({
            customerId: "team-sunlink",
        });

        // Part 3: Process single solar assessment
        await processSolarAssessment(connector);

        // Part 4: Batch process multiple assessments
        await batchProcessAssessments(connector);

        // Part 5: Monitor usage and costs
        await monitorUsage(orchestrator, connector);

        console.log("═".repeat(60));
        console.log(" ✅ Sunlink GPUaaS Workflow Complete!");
        console.log("═".repeat(60));
        console.log("\n");
    } catch (error: any) {
        console.error("\n❌ Workflow error:", error.message);
        console.error("\nNote: This is a demo with simulated GPU execution.");
        console.error("Actual GPU jobs require Kubernetes pod deployment.\n");
    }
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
    main().catch(console.error);
}

export { main };
