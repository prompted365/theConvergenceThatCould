#!/usr/bin/env node

/**
 * operationTorque Webhook Server - Main Entry Point
 *
 * Production webhook server with:
 * - Real-time signal ingestion
 * - Confidence-gated automation
 * - Audit system integration
 * - Meta-learning feedback loops
 * - Monitoring and alerting
 */

import { WebhookServer } from "./webhook-server.js";
import { getMonitoringSystem } from "./monitoring.js";

async function main() {
    console.log("=== operationTorque Webhook Server ===");
    console.log("Starting production server...\n");

    // Start webhook server
    const webhookServer = new WebhookServer();
    webhookServer.start();

    // Start monitoring system
    console.log("Starting monitoring system...");
    const monitoring = getMonitoringSystem();
    await monitoring.startMonitoring(60000); // Every 60 seconds

    console.log("\n✓ All systems operational");
    console.log("Press Ctrl+C to stop\n");

    // Graceful shutdown
    process.on('SIGINT', async () => {
        console.log("\n\nShutting down gracefully...");
        monitoring.stopMonitoring();
        process.exit(0);
    });

    process.on('SIGTERM', async () => {
        console.log("\n\nShutting down gracefully...");
        monitoring.stopMonitoring();
        process.exit(0);
    });
}

main().catch(error => {
    console.error("Fatal error:", error);
    process.exit(1);
});
