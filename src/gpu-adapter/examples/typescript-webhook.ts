/**
 * Sunlink Solar Assessment Webhook - TypeScript Integration Example
 *
 * Drop this into your existing webhook handler
 * Works with Express, Fastify, Hono, or any Node.js framework
 */

import { getGpuAdapterClient } from "../client.js";

// Example: Express webhook handler
export async function handleSolarAssessmentWebhook(req: any, res: any) {
    try {
        const { contactId, address } = req.body;

        console.log(`Processing solar assessment for ${address}`);

        // ========== EXISTING SUNLINK LOGIC ==========

        // 1. Geocode address
        const geocoded = await geocodeAddress(address);
        if (!geocoded.lat || !geocoded.lng) {
            return res.status(400).json({ error: "Geocoding failed" });
        }

        // 2. Call Google Solar API
        const solarData = await callGoogleSolarAPI(geocoded.lat, geocoded.lng);

        // 3. Extract low-quality imagery
        const buildingInsights = solarData.buildingInsights;
        const rgbUrl = solarData.imagery?.rgbUrl; // Low quality from Google
        const fluxUrl = buildingInsights?.solarPotential?.annualFluxUrl;
        const dsmUrl = solarData.imagery?.dsmUrl;

        // Create assessment record
        const assessmentId = `solar-${Date.now()}`;
        await createAssessment({
            id: assessmentId,
            contact_id: contactId,
            address,
            lat: geocoded.lat,
            lng: geocoded.lng,
            rgb_url: rgbUrl,
            flux_url: fluxUrl,
            dsm_url: dsmUrl,
            status: "processing",
        });

        // ========== NEW: GPU ENHANCEMENT ==========

        // Initialize GPU client
        const gpuClient = getGpuAdapterClient({
            baseUrl: process.env.SUNLINK_GPU_API_URL || "http://localhost:3001",
        });

        console.log(`Enhancing images for assessment ${assessmentId}...`);

        // Enhance all images (batch)
        const enhanced = await gpuClient.enhanceAssessment({
            assessmentId,
            images: {
                rgbUrl,
                fluxUrl,
                dsmUrl,
            },
            scaleFactor: 4, // 4x upscale
        });

        console.log(`✓ Images enhanced:`);
        console.log(`  RGB: ${enhanced.rgb?.enhancedUrl}`);
        console.log(`  Flux: ${enhanced.flux?.enhancedUrl}`);
        console.log(`  DSM: ${enhanced.dsm?.enhancedUrl}`);
        console.log(`  Cost: $${enhanced.totalCostUsd.toFixed(4)}`);
        console.log(`  GPU time: ${enhanced.totalGpuSeconds}s`);

        // Update assessment with enhanced URLs
        await updateAssessment(assessmentId, {
            rgb_url_4k: enhanced.rgb?.enhancedUrl,
            flux_url_4k: enhanced.flux?.enhancedUrl,
            dsm_url_4k: enhanced.dsm?.enhancedUrl,
            gpu_cost_usd: enhanced.totalCostUsd,
            gpu_seconds: enhanced.totalGpuSeconds,
            status: "enhanced",
        });

        // ========== EXISTING SUNLINK LOGIC (CONTINUED) ==========

        // Generate report with enhanced images
        const reportUrl = await generateSolarReport({
            assessmentId,
            buildingInsights,
            enhancedImages: {
                rgb: enhanced.rgb?.enhancedUrl || rgbUrl,
                flux: enhanced.flux?.enhancedUrl || fluxUrl,
                dsm: enhanced.dsm?.enhancedUrl || dsmUrl,
            },
        });

        // Update GHL custom field with report URL
        await updateGHLContact(contactId, {
            solar_report_url: reportUrl,
            solar_assessment_id: assessmentId,
            gpu_cost: enhanced.totalCostUsd,
        });

        // Send to customer
        await sendReportEmail(contactId, reportUrl);

        res.json({
            success: true,
            assessmentId,
            reportUrl,
            gpuCost: enhanced.totalCostUsd,
        });
    } catch (error: any) {
        console.error("Solar assessment error:", error);
        res.status(500).json({ error: error.message });
    }
}

// ========== HELPER FUNCTIONS (EXISTING SUNLINK CODE) ==========

async function geocodeAddress(address: string): Promise<{ lat: number; lng: number }> {
    // Your existing geocoding logic
    return { lat: 37.7749, lng: -122.4194 }; // Placeholder
}

async function callGoogleSolarAPI(lat: number, lng: number): Promise<any> {
    // Your existing Google Solar API call
    return {}; // Placeholder
}

async function createAssessment(data: any): Promise<void> {
    // Your existing database insert
}

async function updateAssessment(id: string, data: any): Promise<void> {
    // Your existing database update
}

async function generateSolarReport(params: any): Promise<string> {
    // Your existing report generation
    return "https://sunlink-reports.s3.amazonaws.com/report.pdf"; // Placeholder
}

async function updateGHLContact(contactId: string, data: any): Promise<void> {
    // Your existing GHL API call
}

async function sendReportEmail(contactId: string, reportUrl: string): Promise<void> {
    // Your existing email sending
}

// ========== ALTERNATIVE: SINGLE IMAGE ENHANCEMENT ==========

async function enhanceSingleImage(assessmentId: string, imageUrl: string, imageType: string) {
    const gpuClient = getGpuAdapterClient();

    const enhanced = await gpuClient.enhanceImage({
        assessmentId,
        imageUrl,
        imageType: imageType as "rgb" | "flux" | "dsm",
        scaleFactor: 4,
    });

    console.log(`Enhanced ${imageType}: ${enhanced.enhancedUrl}`);
    console.log(`Cost: $${enhanced.costUsd.toFixed(6)}`);

    return enhanced;
}

// ========== COST TRACKING ==========

async function trackMonthlyGpuCosts() {
    const gpuClient = getGpuAdapterClient();

    const now = new Date();
    const usage = await gpuClient.getMonthlyUsage(now.getFullYear(), now.getMonth() + 1);

    console.log(`GPU Usage for ${usage.period}:`);
    console.log(`  Assessments: ${usage.assessmentsProcessed}`);
    console.log(`  Images: ${usage.imagesEnhanced}`);
    console.log(`  GPU Hours: ${usage.totalGpuHours.toFixed(2)}`);
    console.log(`  Total Cost: $${usage.totalCostUsd.toFixed(2)}`);

    // Store in your billing database
    await storeBillingRecord({
        period: usage.period,
        provider: "prompted_gpuaas",
        cost_usd: usage.totalCostUsd,
        gpu_hours: usage.totalGpuHours,
        assessments: usage.assessmentsProcessed,
    });
}

async function storeBillingRecord(data: any): Promise<void> {
    // Your existing billing storage
}
