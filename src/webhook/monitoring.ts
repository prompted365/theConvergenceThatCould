import { promises as fs } from "fs";
import path from "path";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

/**
 * Monitoring and Alerting System
 *
 * Production monitoring for webhook server, fusion core, and audit system.
 * Real-time alerts for failures, health checks, and metrics collection.
 *
 * Features:
 * - Health check system for all components
 * - Metrics collection every minute
 * - Alert condition detection
 * - Multi-channel alert delivery (logs, macOS notifications, Claude wake)
 * - Dashboard data export
 * - Continuous monitoring loop
 */

const MONITORING_DIR = path.join(process.cwd(), "monitoring-logs");
const METRICS_DIR = MONITORING_DIR;
const ALERTS_FILE = path.join(MONITORING_DIR, "alerts.jsonl");
const CLAUDE_WAKE_FILE = path.join(MONITORING_DIR, "claude-wake-needed.jsonl");
const HOURLY_SUMMARY_FILE = path.join(MONITORING_DIR, "hourly-summary.jsonl");
const WEBHOOK_LOGS_DIR = path.join(process.cwd(), "webhook-logs");
const AUDIT_LOGS_DIR = path.join(process.cwd(), "audit-logs");

// Alert conditions
const ALERT_CONDITIONS = {
    error_rate_high: {
        threshold: 0.05, // 5% error rate
        severity: "high" as const,
        message: "Webhook error rate exceeds 5%"
    },
    queue_depth_critical: {
        threshold: 100,
        severity: "critical" as const,
        message: "Queue depth > 100 signals"
    },
    accuracy_degraded: {
        threshold: 0.75, // Below 75%
        severity: "high" as const,
        message: "Audit accuracy dropped below 75%"
    },
    webhook_down: {
        threshold: 60, // 60 seconds no requests
        severity: "critical" as const,
        message: "Webhook server appears down"
    }
};

export interface HealthStatus {
    webhook_server: {
        status: "healthy" | "degraded" | "down";
        uptime_seconds: number;
        requests_per_minute: number;
        error_rate: number;
    };
    fusion_core: {
        status: "healthy" | "degraded" | "down";
        queue_depth: number;
        processing_rate: number;
    };
    audit_system: {
        status: "healthy" | "degraded" | "down";
        pending_audits: number;
        avg_accuracy: number;
    };
    overall: "healthy" | "degraded" | "down";
}

export interface MetricsSnapshot {
    timestamp: string;
    webhook_requests_received: number;
    signals_processed: number;
    errors_encountered: number;
    avg_processing_time_ms: number;
    audit_completion_rate: number;
    category_accuracy_scores: {
        content_vectors: number;
        mission_alignment: number;
        actor_assessment: number;
        pattern_prediction: number;
        routing: number;
    };
}

export interface HourlySummary {
    timestamp: string;
    signals_processed: number;
    audits_completed: number;
    avg_accuracy: number;
    error_count: number;
    alerts_triggered: string[];
}

interface Alert {
    timestamp: string;
    severity: "critical" | "high" | "medium" | "low";
    condition: string;
    message: string;
    details: any;
}

export class MonitoringSystem {
    private isRunning = false;
    private intervalHandle: NodeJS.Timeout | null = null;
    private lastMetricsSnapshot: MetricsSnapshot | null = null;
    private hourlyMetrics: MetricsSnapshot[] = [];
    private lastHourlySummary: Date = new Date();
    private webhookHealthEndpoint = "http://localhost:3000/health";
    private webhookMetricsEndpoint = "http://localhost:3000/metrics";

    constructor() {
        this.ensureDirectories();
    }

    private async ensureDirectories() {
        await fs.mkdir(MONITORING_DIR, { recursive: true });
        await fs.mkdir(WEBHOOK_LOGS_DIR, { recursive: true });
        await fs.mkdir(AUDIT_LOGS_DIR, { recursive: true });
    }

    /**
     * Start continuous monitoring loop
     */
    async startMonitoring(intervalMs: number = 60000): Promise<void> {
        if (this.isRunning) {
            console.log("Monitoring already running");
            return;
        }

        this.isRunning = true;
        console.log(`🔍 Monitoring started (interval: ${intervalMs}ms)`);

        // Run initial check immediately
        await this.runMonitoringCycle();

        // Schedule regular checks
        this.intervalHandle = setInterval(async () => {
            try {
                await this.runMonitoringCycle();
            } catch (error) {
                console.error("Monitoring cycle error:", error);
                // Continue monitoring even if one cycle fails
            }
        }, intervalMs);
    }

    /**
     * Stop monitoring loop
     */
    stopMonitoring(): void {
        if (this.intervalHandle) {
            clearInterval(this.intervalHandle);
            this.intervalHandle = null;
        }
        this.isRunning = false;
        console.log("🛑 Monitoring stopped");
    }

    /**
     * Single monitoring cycle
     */
    private async runMonitoringCycle(): Promise<void> {
        const cycleStart = Date.now();

        // 1. Collect metrics
        const metrics = await this.collectMetrics();

        // 2. Get health status
        const health = await this.getHealthStatus();

        // 3. Check alert conditions
        await this.checkAlertConditions(health, metrics);

        // 4. Store metrics snapshot
        await this.storeMetricsSnapshot(metrics);

        // 5. Export hourly summaries if needed
        await this.exportHourlySummaryIfNeeded();

        const cycleDuration = Date.now() - cycleStart;
        console.log(`✓ Monitoring cycle completed in ${cycleDuration}ms - Overall: ${health.overall}`);
    }

    /**
     * Get comprehensive health status
     */
    async getHealthStatus(): Promise<HealthStatus> {
        const webhookHealth = await this.getWebhookHealth();
        const fusionHealth = await this.getFusionCoreHealth();
        const auditHealth = await this.getAuditSystemHealth();

        // Determine overall status
        let overall: "healthy" | "degraded" | "down" = "healthy";

        if (webhookHealth.status === "down" || fusionHealth.status === "down" || auditHealth.status === "down") {
            overall = "down";
        } else if (webhookHealth.status === "degraded" || fusionHealth.status === "degraded" || auditHealth.status === "degraded") {
            overall = "degraded";
        }

        return {
            webhook_server: webhookHealth,
            fusion_core: fusionHealth,
            audit_system: auditHealth,
            overall
        };
    }

    /**
     * Get webhook server health
     */
    private async getWebhookHealth(): Promise<HealthStatus['webhook_server']> {
        try {
            // Try to fetch health endpoint
            const response = await fetch(this.webhookHealthEndpoint, {
                signal: AbortSignal.timeout(5000)
            });

            if (!response.ok) {
                return {
                    status: "down",
                    uptime_seconds: 0,
                    requests_per_minute: 0,
                    error_rate: 1.0
                };
            }

            const healthData = await response.json();

            // Calculate requests per minute from logs
            const requestsPerMinute = await this.getRecentRequestRate();
            const errorRate = healthData.errors > 0
                ? healthData.errors / Math.max(healthData.requests, 1)
                : 0;

            let status: "healthy" | "degraded" | "down" = "healthy";
            if (errorRate > 0.05) {
                status = "degraded";
            }

            return {
                status,
                uptime_seconds: healthData.uptime || 0,
                requests_per_minute: requestsPerMinute,
                error_rate: errorRate
            };
        } catch (error) {
            // Webhook server not responding
            return {
                status: "down",
                uptime_seconds: 0,
                requests_per_minute: 0,
                error_rate: 1.0
            };
        }
    }

    /**
     * Get fusion core health
     */
    private async getFusionCoreHealth(): Promise<HealthStatus['fusion_core']> {
        try {
            const response = await fetch(this.webhookMetricsEndpoint, {
                signal: AbortSignal.timeout(5000)
            });

            if (!response.ok) {
                return {
                    status: "down",
                    queue_depth: 0,
                    processing_rate: 0
                };
            }

            const metricsData = await response.json();
            const fusionStats = metricsData.fusion_core || {};

            // Queue depth from signals stats
            const queueDepth = fusionStats.signals?.total_signals || 0;
            const processingRate = await this.calculateProcessingRate();

            let status: "healthy" | "degraded" | "down" = "healthy";
            if (queueDepth > 100) {
                status = "degraded";
            }

            return {
                status,
                queue_depth: queueDepth,
                processing_rate: processingRate
            };
        } catch (error) {
            return {
                status: "degraded",
                queue_depth: 0,
                processing_rate: 0
            };
        }
    }

    /**
     * Get audit system health
     */
    private async getAuditSystemHealth(): Promise<HealthStatus['audit_system']> {
        try {
            const response = await fetch(this.webhookMetricsEndpoint, {
                signal: AbortSignal.timeout(5000)
            });

            if (!response.ok) {
                return {
                    status: "down",
                    pending_audits: 0,
                    avg_accuracy: 0
                };
            }

            const metricsData = await response.json();
            const auditStats = metricsData.audit_system || {};

            const pendingAudits = auditStats.pending_audits || 0;
            const avgAccuracy = auditStats.avg_accuracy || 0;

            let status: "healthy" | "degraded" | "down" = "healthy";
            if (avgAccuracy > 0 && avgAccuracy < 0.75) {
                status = "degraded";
            }

            return {
                status,
                pending_audits: pendingAudits,
                avg_accuracy: avgAccuracy
            };
        } catch (error) {
            return {
                status: "degraded",
                pending_audits: 0,
                avg_accuracy: 0
            };
        }
    }

    /**
     * Collect comprehensive metrics
     */
    async collectMetrics(): Promise<MetricsSnapshot> {
        const timestamp = new Date().toISOString();

        try {
            const response = await fetch(this.webhookMetricsEndpoint, {
                signal: AbortSignal.timeout(5000)
            });

            let metricsData: any = {};
            if (response.ok) {
                metricsData = await response.json();
            }

            const webhookStats = metricsData.webhook || {};
            const fusionStats = metricsData.fusion_core || {};
            const auditStats = metricsData.audit_system || {};

            // Calculate metrics
            const webhookRequests = webhookStats.requests || 0;
            const signalsProcessed = fusionStats.signals?.total_signals || 0;
            const errors = webhookStats.errors || 0;
            const avgProcessingTime = await this.calculateAvgProcessingTime();

            const completedAudits = auditStats.completed_audits || 0;
            const totalAudits = auditStats.total_audits || 1;
            const auditCompletionRate = completedAudits / totalAudits;

            const categoryAccuracy = auditStats.category_accuracy || {
                content_vectors: 0,
                mission_alignment: 0,
                actor_assessment: 0,
                pattern_prediction: 0,
                routing: 0
            };

            return {
                timestamp,
                webhook_requests_received: webhookRequests,
                signals_processed: signalsProcessed,
                errors_encountered: errors,
                avg_processing_time_ms: avgProcessingTime,
                audit_completion_rate: auditCompletionRate,
                category_accuracy_scores: categoryAccuracy
            };
        } catch (error) {
            // Return empty metrics on error
            return {
                timestamp,
                webhook_requests_received: 0,
                signals_processed: 0,
                errors_encountered: 0,
                avg_processing_time_ms: 0,
                audit_completion_rate: 0,
                category_accuracy_scores: {
                    content_vectors: 0,
                    mission_alignment: 0,
                    actor_assessment: 0,
                    pattern_prediction: 0,
                    routing: 0
                }
            };
        }
    }

    /**
     * Check alert conditions and trigger alerts
     */
    private async checkAlertConditions(health: HealthStatus, metrics: MetricsSnapshot): Promise<void> {
        const alerts: Alert[] = [];

        // Check error rate
        if (health.webhook_server.error_rate > ALERT_CONDITIONS.error_rate_high.threshold) {
            alerts.push({
                timestamp: new Date().toISOString(),
                severity: ALERT_CONDITIONS.error_rate_high.severity,
                condition: "error_rate_high",
                message: ALERT_CONDITIONS.error_rate_high.message,
                details: {
                    current_rate: health.webhook_server.error_rate,
                    threshold: ALERT_CONDITIONS.error_rate_high.threshold
                }
            });
        }

        // Check queue depth
        if (health.fusion_core.queue_depth > ALERT_CONDITIONS.queue_depth_critical.threshold) {
            alerts.push({
                timestamp: new Date().toISOString(),
                severity: ALERT_CONDITIONS.queue_depth_critical.severity,
                condition: "queue_depth_critical",
                message: ALERT_CONDITIONS.queue_depth_critical.message,
                details: {
                    current_depth: health.fusion_core.queue_depth,
                    threshold: ALERT_CONDITIONS.queue_depth_critical.threshold
                }
            });
        }

        // Check accuracy
        if (health.audit_system.avg_accuracy > 0 &&
            health.audit_system.avg_accuracy < ALERT_CONDITIONS.accuracy_degraded.threshold) {
            alerts.push({
                timestamp: new Date().toISOString(),
                severity: ALERT_CONDITIONS.accuracy_degraded.severity,
                condition: "accuracy_degraded",
                message: ALERT_CONDITIONS.accuracy_degraded.message,
                details: {
                    current_accuracy: health.audit_system.avg_accuracy,
                    threshold: ALERT_CONDITIONS.accuracy_degraded.threshold
                }
            });
        }

        // Check if webhook is down
        if (health.webhook_server.status === "down") {
            alerts.push({
                timestamp: new Date().toISOString(),
                severity: ALERT_CONDITIONS.webhook_down.severity,
                condition: "webhook_down",
                message: ALERT_CONDITIONS.webhook_down.message,
                details: {
                    uptime: health.webhook_server.uptime_seconds
                }
            });
        }

        // Deliver alerts
        for (const alert of alerts) {
            await this.deliverAlert(alert);
        }
    }

    /**
     * Deliver alert through multiple channels
     */
    private async deliverAlert(alert: Alert): Promise<void> {
        // 1. Write to alerts log
        await fs.appendFile(ALERTS_FILE, JSON.stringify(alert) + '\n');

        console.log(`🚨 ALERT [${alert.severity.toUpperCase()}]: ${alert.message}`);
        console.log(`   Details:`, alert.details);

        // 2. macOS notification
        if (process.platform === 'darwin') {
            try {
                await execAsync(
                    `osascript -e 'display notification "${alert.message}" with title "operationTorque Alert" subtitle "${alert.severity.toUpperCase()}"'`
                );
            } catch (error) {
                // Notifications may fail, don't crash
            }
        }

        // 3. Write to Claude wake file if critical
        if (alert.severity === 'critical') {
            const wakeNotification = {
                timestamp: alert.timestamp,
                alert_type: alert.condition,
                severity: alert.severity,
                message: alert.message,
                details: alert.details,
                requires_immediate_attention: true
            };

            await fs.appendFile(CLAUDE_WAKE_FILE, JSON.stringify(wakeNotification) + '\n');
            console.log(`   ⚠️  Claude wake notification sent`);
        }
    }

    /**
     * Store metrics snapshot to daily file
     */
    private async storeMetricsSnapshot(metrics: MetricsSnapshot): Promise<void> {
        const today = new Date().toISOString().split('T')[0];
        const metricsFile = path.join(METRICS_DIR, `metrics-${today}.jsonl`);

        await fs.appendFile(metricsFile, JSON.stringify(metrics) + '\n');

        // Store in memory for hourly summary
        this.hourlyMetrics.push(metrics);
        this.lastMetricsSnapshot = metrics;
    }

    /**
     * Export hourly summary if an hour has passed
     */
    private async exportHourlySummaryIfNeeded(): Promise<void> {
        const now = new Date();
        const hoursSinceLastSummary = (now.getTime() - this.lastHourlySummary.getTime()) / (1000 * 60 * 60);

        if (hoursSinceLastSummary >= 1 && this.hourlyMetrics.length > 0) {
            await this.exportHourlySummary();
            this.hourlyMetrics = [];
            this.lastHourlySummary = now;
        }
    }

    /**
     * Export hourly summary
     */
    private async exportHourlySummary(): Promise<void> {
        if (this.hourlyMetrics.length === 0) {
            return;
        }

        // Aggregate metrics over the hour
        const signalsProcessed = this.hourlyMetrics[this.hourlyMetrics.length - 1].signals_processed -
                                 (this.hourlyMetrics[0]?.signals_processed || 0);

        const errorCount = this.hourlyMetrics.reduce((sum, m) => sum + m.errors_encountered, 0);

        // Calculate average accuracy
        const accuracyScores = this.hourlyMetrics
            .filter(m => m.audit_completion_rate > 0)
            .map(m => {
                const scores = m.category_accuracy_scores;
                return (scores.content_vectors + scores.mission_alignment +
                        scores.actor_assessment + scores.pattern_prediction + scores.routing) / 5;
            });

        const avgAccuracy = accuracyScores.length > 0
            ? accuracyScores.reduce((a, b) => a + b, 0) / accuracyScores.length
            : 0;

        // Get alerts triggered in this hour
        const alertsTriggered = await this.getAlertsFromLastHour();

        const summary: HourlySummary = {
            timestamp: new Date().toISOString(),
            signals_processed: signalsProcessed,
            audits_completed: Math.floor(this.hourlyMetrics[this.hourlyMetrics.length - 1].audit_completion_rate * 100),
            avg_accuracy: avgAccuracy,
            error_count: errorCount,
            alerts_triggered: alertsTriggered
        };

        await fs.appendFile(HOURLY_SUMMARY_FILE, JSON.stringify(summary) + '\n');
        console.log(`📊 Hourly summary exported: ${summary.signals_processed} signals, ${summary.error_count} errors, ${(summary.avg_accuracy * 100).toFixed(1)}% accuracy`);
    }

    /**
     * Get alerts from the last hour
     */
    private async getAlertsFromLastHour(): Promise<string[]> {
        try {
            const alertData = await fs.readFile(ALERTS_FILE, 'utf-8');
            const lines = alertData.trim().split('\n');
            const oneHourAgo = Date.now() - (60 * 60 * 1000);

            const recentAlerts = lines
                .filter(line => line.trim())
                .map(line => JSON.parse(line))
                .filter((alert: Alert) => new Date(alert.timestamp).getTime() > oneHourAgo)
                .map((alert: Alert) => `${alert.condition} (${alert.severity})`);

            return recentAlerts;
        } catch (error) {
            return [];
        }
    }

    /**
     * Get metrics for external access
     */
    async getMetrics(): Promise<MetricsSnapshot | null> {
        return this.lastMetricsSnapshot;
    }

    // ======= HELPER METHODS =======

    /**
     * Calculate recent request rate
     */
    private async getRecentRequestRate(): Promise<number> {
        try {
            const today = new Date().toISOString().split('T')[0];
            const requestsFile = path.join(WEBHOOK_LOGS_DIR, `requests-${today}.jsonl`);

            const data = await fs.readFile(requestsFile, 'utf-8');
            const lines = data.trim().split('\n');

            // Count requests in last minute
            const oneMinuteAgo = Date.now() - (60 * 1000);
            const recentRequests = lines
                .filter(line => line.trim())
                .map(line => JSON.parse(line))
                .filter((req: any) => new Date(req.timestamp).getTime() > oneMinuteAgo);

            return recentRequests.length;
        } catch (error) {
            return 0;
        }
    }

    /**
     * Calculate processing rate
     */
    private async calculateProcessingRate(): Promise<number> {
        try {
            const today = new Date().toISOString().split('T')[0];
            const eventsFile = path.join(WEBHOOK_LOGS_DIR, `events-${today}.jsonl`);

            const data = await fs.readFile(eventsFile, 'utf-8');
            const lines = data.trim().split('\n');

            // Count processed events in last minute
            const oneMinuteAgo = Date.now() - (60 * 1000);
            const recentEvents = lines
                .filter(line => line.trim())
                .map(line => JSON.parse(line))
                .filter((evt: any) =>
                    evt.type === 'webhook_processed' &&
                    new Date(evt.timestamp).getTime() > oneMinuteAgo
                );

            return recentEvents.length;
        } catch (error) {
            return 0;
        }
    }

    /**
     * Calculate average processing time
     */
    private async calculateAvgProcessingTime(): Promise<number> {
        try {
            const today = new Date().toISOString().split('T')[0];
            const eventsFile = path.join(WEBHOOK_LOGS_DIR, `events-${today}.jsonl`);

            const data = await fs.readFile(eventsFile, 'utf-8');
            const lines = data.trim().split('\n');

            // Get processing times from last 10 events
            const recentEvents = lines
                .filter(line => line.trim())
                .map(line => JSON.parse(line))
                .filter((evt: any) => evt.type === 'webhook_processed' && evt.duration_ms)
                .slice(-10);

            if (recentEvents.length === 0) {
                return 0;
            }

            const totalTime = recentEvents.reduce((sum: number, evt: any) => sum + evt.duration_ms, 0);
            return totalTime / recentEvents.length;
        } catch (error) {
            return 0;
        }
    }
}

// Singleton instance
let monitoringSystemInstance: MonitoringSystem | null = null;

export function getMonitoringSystem(): MonitoringSystem {
    if (!monitoringSystemInstance) {
        monitoringSystemInstance = new MonitoringSystem();
    }
    return monitoringSystemInstance;
}

// Start monitoring if run directly as daemon
if (import.meta.url === `file://${process.argv[1]}`) {
    const monitoring = getMonitoringSystem();

    console.log("🔍 operationTorque Monitoring System");
    console.log("=====================================");
    console.log("");
    console.log("Starting continuous monitoring...");
    console.log("Metrics collection: Every 60 seconds");
    console.log("Hourly summaries: Exported to monitoring-logs/");
    console.log("");
    console.log("Press Ctrl+C to stop");
    console.log("");

    monitoring.startMonitoring(60000);

    // Graceful shutdown
    process.on('SIGINT', () => {
        console.log("\n\nShutting down monitoring system...");
        monitoring.stopMonitoring();
        process.exit(0);
    });

    process.on('SIGTERM', () => {
        console.log("\n\nShutting down monitoring system...");
        monitoring.stopMonitoring();
        process.exit(0);
    });
}
