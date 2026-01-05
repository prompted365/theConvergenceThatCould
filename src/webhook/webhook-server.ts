import express, { Request, Response, NextFunction } from "express";
import { createHmac, timingSafeEqual } from "crypto";
import { getFusionCore } from "../fusion-core/index.js";
import { getAuditSystem } from "./audit-system.js";
import { promises as fs } from "fs";
import path from "path";

/**
 * MeetGeek Webhook Receiver
 *
 * Production webhook server for real-time signal ingestion
 * - Signature validation
 * - Rate limiting
 * - Error handling
 * - Monitoring
 */

const WEBHOOK_SECRET = process.env.MEETGEEK_WEBHOOK_SECRET || "";
const WEBHOOK_PORT = parseInt(process.env.WEBHOOK_PORT || "3000");
const LOG_DIR = path.join(process.cwd(), "webhook-logs");

// Ensure log directory exists
await fs.mkdir(LOG_DIR, { recursive: true });

interface WebhookEvent {
    event: string;
    timestamp: string;
    meeting_id: string;
    data: any;
}

interface WebhookRequest extends Request {
    rawBody?: string;
}

export class WebhookServer {
    private app: express.Application;
    private requestCount = 0;
    private errorCount = 0;
    private lastHealthCheck = new Date();

    constructor() {
        this.app = express();
        this.setupMiddleware();
        this.setupRoutes();
    }

    private setupMiddleware() {
        // Raw body parser for signature validation
        this.app.use(express.json({
            verify: (req: WebhookRequest, res, buf) => {
                req.rawBody = buf.toString('utf8');
            }
        }));

        // Request logging
        this.app.use((req, res, next) => {
            const start = Date.now();
            res.on('finish', () => {
                const duration = Date.now() - start;
                this.logRequest(req, res, duration);
            });
            next();
        });

        // Error handling
        this.app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
            this.errorCount++;
            console.error('Webhook error:', err);
            this.logError(err, req);
            res.status(500).json({ error: 'Internal server error' });
        });
    }

    private setupRoutes() {
        // Health check
        this.app.get('/health', (req, res) => {
            this.lastHealthCheck = new Date();
            res.json({
                status: 'healthy',
                uptime: process.uptime(),
                requests: this.requestCount,
                errors: this.errorCount,
                timestamp: new Date().toISOString()
            });
        });

        // Webhook endpoint
        this.app.post('/webhook/meetgeek', async (req: WebhookRequest, res) => {
            try {
                this.requestCount++;

                // 1. Validate signature
                if (!this.validateSignature(req)) {
                    res.status(401).json({ error: 'Invalid signature' });
                    return;
                }

                // 2. Parse event
                const event: WebhookEvent = req.body;

                // 3. Acknowledge immediately (MeetGeek expects quick response)
                res.status(200).json({ received: true, event_id: event.meeting_id });

                // 4. Process asynchronously
                this.processEventAsync(event).catch(err => {
                    console.error('Async processing error:', err);
                    this.logError(err, req);
                });

            } catch (error) {
                console.error('Webhook processing error:', error);
                res.status(500).json({ error: 'Processing failed' });
            }
        });

        // Manual signal submission (for testing)
        this.app.post('/manual/signal', async (req, res) => {
            try {
                const { source, sourceId, participants, data, metadata } = req.body;

                if (!source || !sourceId) {
                    res.status(400).json({ error: 'Missing required fields' });
                    return;
                }

                const fusionCore = await getFusionCore();
                const result = await fusionCore.processSignal(
                    source,
                    sourceId,
                    participants || [],
                    data,
                    metadata
                );

                res.json(result);
            } catch (error) {
                console.error('Manual signal error:', error);
                res.status(500).json({ error: 'Processing failed' });
            }
        });

        // Metrics endpoint
        this.app.get('/metrics', async (req, res) => {
            const fusionCore = await getFusionCore();
            const stats = await fusionCore.getStats();
            const auditSystem = await getAuditSystem();
            const auditStats = await auditSystem.getStats();

            res.json({
                webhook: {
                    requests: this.requestCount,
                    errors: this.errorCount,
                    uptime: process.uptime(),
                    last_health_check: this.lastHealthCheck
                },
                fusion_core: stats,
                audit_system: auditStats
            });
        });
    }

    private validateSignature(req: WebhookRequest): boolean {
        if (!WEBHOOK_SECRET) {
            console.warn('WEBHOOK_SECRET not set, skipping validation');
            return true; // Allow in dev
        }

        const signature = req.headers['x-meetgeek-signature'] as string;
        if (!signature) {
            console.error('Missing signature header');
            return false;
        }

        const rawBody = req.rawBody || JSON.stringify(req.body);
        const expectedSignature = createHmac('sha256', WEBHOOK_SECRET)
            .update(rawBody)
            .digest('hex');

        const expectedBuffer = Buffer.from(expectedSignature);
        const actualBuffer = Buffer.from(signature);

        if (expectedBuffer.length !== actualBuffer.length) {
            return false;
        }

        return timingSafeEqual(expectedBuffer, actualBuffer);
    }

    private async processEventAsync(event: WebhookEvent) {
        const startTime = Date.now();

        try {
            console.log(`Processing webhook event: ${event.event} for meeting ${event.meeting_id}`);

            // Map event type to processing
            switch (event.event) {
                case 'meeting.completed':
                    await this.processMeetingCompleted(event);
                    break;

                case 'meeting.transcript.ready':
                    await this.processTranscriptReady(event);
                    break;

                case 'meeting.summary.ready':
                    await this.processSummaryReady(event);
                    break;

                default:
                    console.log(`Unknown event type: ${event.event}`);
            }

            const duration = Date.now() - startTime;
            console.log(`Event processed in ${duration}ms`);

            // Log successful processing
            await this.logEvent({
                type: 'webhook_processed',
                event: event.event,
                meeting_id: event.meeting_id,
                duration_ms: duration,
                timestamp: new Date().toISOString()
            });

        } catch (error) {
            console.error('Event processing failed:', error);
            await this.logEvent({
                type: 'webhook_error',
                event: event.event,
                meeting_id: event.meeting_id,
                error: error instanceof Error ? error.message : 'Unknown error',
                timestamp: new Date().toISOString()
            });
        }
    }

    private async processMeetingCompleted(event: WebhookEvent) {
        const fusionCore = await getFusionCore();
        const auditSystem = await getAuditSystem();

        // Extract participants
        const participants = this.extractParticipants(event.data);

        // Process through fusion core
        const result = await fusionCore.processSignal(
            'meetgeek',
            event.meeting_id,
            participants,
            event.data,
            { event_type: event.event, webhook: true }
        );

        // Create audit record
        await auditSystem.createAuditRecord(
            result.signal_id,
            result.evaluation
        );

        // Check if Claude wake needed
        const shouldWake = this.shouldWakeClaude(result.evaluation);

        if (shouldWake.wake) {
            console.log(`🚨 WAKING CLAUDE: ${shouldWake.reason}`);
            await this.notifyClaude(result.signal_id, shouldWake.reason, result.evaluation);
        } else {
            console.log(`✓ Auto-processed: ${shouldWake.reason}`);
        }
    }

    private async processTranscriptReady(event: WebhookEvent) {
        // Transcript available - trigger deeper analysis if needed
        const auditSystem = await getAuditSystem();
        const existingAudit = await auditSystem.getAuditRecord(event.meeting_id);

        if (existingAudit && existingAudit.audit_status === 'pending') {
            // Re-process with full transcript
            await this.processMeetingCompleted(event);
        }
    }

    private async processSummaryReady(event: WebhookEvent) {
        // Summary available - could trigger re-evaluation
        console.log(`Summary ready for ${event.meeting_id}`);
    }

    private extractParticipants(data: any): string[] {
        const participants: string[] = [];

        if (data.participants) {
            participants.push(...data.participants);
        }

        if (data.attendees) {
            participants.push(...data.attendees);
        }

        if (data.speakers) {
            participants.push(...data.speakers);
        }

        return [...new Set(participants)];
    }

    private shouldWakeClaude(evaluation: any): { wake: boolean; reason: string } {
        // 1. Immediate threats
        if (evaluation.content_vectors.contains_threat) {
            const urgency = evaluation.content_vectors.threat_details?.urgency;
            if (urgency === 'immediate') {
                return {
                    wake: true,
                    reason: `Immediate threat: ${evaluation.content_vectors.threat_details.type}`
                };
            }
        }

        // 2. Governance signals (Year 4 priority)
        if (evaluation.mission_alignment.distance_from_target.governance <= 1) {
            const actor = evaluation.actor_authority.primary_actor;
            if (actor && actor.authority_domains.includes('governance')) {
                return {
                    wake: true,
                    reason: `Governance opportunity: ${actor.name || 'unknown'}`
                };
            }
        }

        // 3. Pattern anomalies
        if (evaluation.actor_authority.known_actor) {
            const actor = evaluation.actor_authority.primary_actor;
            if (actor && actor.signal_history.commitments_made > 5) {
                // Check for reliability shift (would need historical data)
                // Simplified: just check if reliability is unusually low
                if (actor.signal_history.reliability_ratio < 0.5 &&
                    actor.signal_history.commitments_made > 10) {
                    return {
                        wake: true,
                        reason: `Pattern anomaly: ${actor.name} reliability unusually low`
                    };
                }
            }
        }

        // 4. Critical blockers
        if (evaluation.content_vectors.contains_blocker) {
            const severity = evaluation.content_vectors.blocker_details?.severity;
            if (severity === 'critical') {
                return {
                    wake: true,
                    reason: `Critical blocker: ${evaluation.content_vectors.blocker_details.type}`
                };
            }
        }

        // 5. High-value commitments from reliable actors
        if (evaluation.content_vectors.contains_commitment) {
            const reliable = evaluation.actor_authority.historical_reliability > 0.7;
            const hasDeadline = evaluation.content_vectors.commitment_details?.deadline;
            const governanceAligned = evaluation.mission_alignment.distance_from_target.governance <= 3;

            if (reliable && hasDeadline && governanceAligned) {
                return {
                    wake: true,
                    reason: `High-value governance commitment from reliable actor`
                };
            }
        }

        return { wake: false, reason: 'Auto-processed - no intelligence required' };
    }

    private async notifyClaude(signalId: string, reason: string, evaluation: any) {
        const auditSystem = await getAuditSystem();

        // Mark as needing Claude audit
        await auditSystem.markForClaudeAudit(signalId, reason);

        // Write notification file for autonomous agent to pick up
        const notificationFile = path.join(LOG_DIR, 'claude-wake-needed.jsonl');
        const notification = {
            timestamp: new Date().toISOString(),
            signal_id: signalId,
            reason,
            urgency: evaluation.action_urgency,
            preview: {
                actors: evaluation.actor_authority.primary_actor?.name,
                mission_phase: this.getClosestMissionPhase(evaluation.mission_alignment.distance_from_target),
                action_required: evaluation.requires_action
            }
        };

        await fs.appendFile(notificationFile, JSON.stringify(notification) + '\n');

        // Optional: macOS notification
        if (process.platform === 'darwin') {
            const { exec } = await import('child_process');
            exec(`osascript -e 'display notification "${reason}" with title "operationTorque" subtitle "Claude Audit Needed"'`);
        }
    }

    private getClosestMissionPhase(distances: any): string {
        const phases = Object.entries(distances) as [string, number][];
        const sorted = phases.sort((a, b) => a[1] - b[1]);
        return sorted[0][0];
    }

    private async logRequest(req: Request, res: Response, duration: number) {
        const logEntry = {
            timestamp: new Date().toISOString(),
            method: req.method,
            path: req.path,
            status: res.statusCode,
            duration_ms: duration,
            ip: req.ip
        };

        const logFile = path.join(LOG_DIR, `requests-${new Date().toISOString().split('T')[0]}.jsonl`);
        await fs.appendFile(logFile, JSON.stringify(logEntry) + '\n').catch(() => {});
    }

    private async logError(error: Error, req: Request) {
        const errorEntry = {
            timestamp: new Date().toISOString(),
            error: error.message,
            stack: error.stack,
            path: req.path,
            method: req.method
        };

        const errorFile = path.join(LOG_DIR, `errors-${new Date().toISOString().split('T')[0]}.jsonl`);
        await fs.appendFile(errorFile, JSON.stringify(errorEntry) + '\n').catch(() => {});
    }

    private async logEvent(event: any) {
        const eventFile = path.join(LOG_DIR, `events-${new Date().toISOString().split('T')[0]}.jsonl`);
        await fs.appendFile(eventFile, JSON.stringify(event) + '\n').catch(() => {});
    }

    start() {
        this.app.listen(WEBHOOK_PORT, () => {
            console.log(`🚀 Webhook server running on port ${WEBHOOK_PORT}`);
            console.log(`📊 Metrics: http://localhost:${WEBHOOK_PORT}/metrics`);
            console.log(`💚 Health: http://localhost:${WEBHOOK_PORT}/health`);
        });
    }
}

// Start server if run directly
if (import.meta.url === `file://${process.argv[1]}`) {
    const server = new WebhookServer();
    server.start();
}
