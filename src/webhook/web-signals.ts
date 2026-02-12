import { Router, Request, Response } from "express";
import { createHmac, timingSafeEqual } from "crypto";

/**
 * Web Signals Webhook Handler
 *
 * Receives webhook events from crawlset backend and converts them
 * into fusion-core compatible signals for the operationTorque pipeline.
 *
 * Event types:
 *   - item.discovered   : New web content found by a webset or monitor
 *   - item.changed       : Previously tracked content has been modified
 *   - webset.completed   : A webset collection run has finished
 *   - monitor.triggered  : A scheduled monitor detected matching content
 *
 * Signature validation uses HMAC-SHA256 with CRAWLSET_WEBHOOK_SECRET.
 */

const CRAWLSET_WEBHOOK_SECRET = process.env.CRAWLSET_WEBHOOK_SECRET || "";

// -------------------------------------------------------------------
// Types
// -------------------------------------------------------------------

export type WebSignalEventType =
    | "item.discovered"
    | "item.changed"
    | "webset.completed"
    | "monitor.triggered";

export type SignalPriority = "high" | "medium" | "low";

export interface WebSignalEvent {
    event: WebSignalEventType;
    timestamp: string;
    source_id: string;
    data: {
        url?: string;
        title?: string;
        content?: string;
        webset_id?: string;
        monitor_id?: string;
        changes?: Record<string, unknown>;
        metadata?: Record<string, unknown>;
        [key: string]: unknown;
    };
}

export interface FusionSignal {
    source: string;
    sourceId: string;
    eventType: WebSignalEventType;
    priority: SignalPriority;
    timestamp: string;
    data: WebSignalEvent["data"];
    metadata: {
        webhook: true;
        origin: "crawlset";
        receivedAt: string;
    };
}

interface WebhookRequest extends Request {
    rawBody?: string;
}

// -------------------------------------------------------------------
// Helpers
// -------------------------------------------------------------------

/**
 * Validate HMAC-SHA256 signature from the crawlset backend.
 * Header: x-crawlset-signature
 */
/**
 * Validate HMAC-SHA256 signature from the crawlset backend.
 * Header: x-crawlset-signature
 *
 * IMPORTANT: For reliable validation, mount express.json() with a `verify`
 * callback that stores the raw body on `req.rawBody`. Without the raw body,
 * JSON.stringify may produce different serialization (key order, whitespace)
 * than the original payload, causing HMAC mismatches. Example:
 *
 *   app.use(express.json({
 *     verify: (req, _res, buf) => { (req as any).rawBody = buf.toString(); }
 *   }));
 */
function validateSignature(req: WebhookRequest): boolean {
    if (!CRAWLSET_WEBHOOK_SECRET) {
        console.warn("[web-signals] CRAWLSET_WEBHOOK_SECRET not set, skipping validation");
        return true; // Allow in development
    }

    const signature = req.headers["x-crawlset-signature"] as string | undefined;
    if (!signature) {
        console.error("[web-signals] Missing x-crawlset-signature header");
        return false;
    }

    if (!req.rawBody) {
        console.warn("[web-signals] rawBody not available; falling back to JSON.stringify (may cause HMAC mismatch)");
    }

    const rawBody = req.rawBody || JSON.stringify(req.body);
    const expected = createHmac("sha256", CRAWLSET_WEBHOOK_SECRET)
        .update(rawBody)
        .digest("hex");

    const expectedBuf = Buffer.from(expected);
    const actualBuf = Buffer.from(signature);

    if (expectedBuf.length !== actualBuf.length) {
        return false;
    }

    return timingSafeEqual(expectedBuf, actualBuf);
}

/**
 * Determine signal priority based on event type.
 *
 *   item.discovered  -> high   (new intelligence, act fast)
 *   monitor.triggered -> high  (scheduled alert fired)
 *   item.changed     -> medium (content drift detected)
 *   webset.completed -> low    (batch operation finished)
 *   default          -> low
 */
export function calculatePriority(eventType: string): SignalPriority {
    switch (eventType) {
        case "item.discovered":
        case "monitor.triggered":
            return "high";
        case "item.changed":
            return "medium";
        case "webset.completed":
        default:
            return "low";
    }
}

/**
 * Convert a raw crawlset webhook event into a fusion-core compatible signal.
 */
export function toFusionSignal(event: WebSignalEvent): FusionSignal {
    return {
        source: "crawlset",
        sourceId: event.source_id || event.data?.webset_id || event.data?.monitor_id || "unknown",
        eventType: event.event,
        priority: calculatePriority(event.event),
        timestamp: event.timestamp || new Date().toISOString(),
        data: event.data,
        metadata: {
            webhook: true,
            origin: "crawlset",
            receivedAt: new Date().toISOString(),
        },
    };
}

// -------------------------------------------------------------------
// Router
// -------------------------------------------------------------------

const router = Router();

/**
 * POST /webhook/web-signals
 *
 * Receives webhook payloads from the crawlset backend, validates the
 * signature, converts the event to a fusion signal, and enqueues it.
 */
router.post("/", async (req: WebhookRequest, res: Response) => {
    try {
        // 1. Validate signature
        if (!validateSignature(req)) {
            res.status(401).json({ error: "Invalid signature" });
            return;
        }

        // 2. Parse event
        const event: WebSignalEvent = req.body;

        if (!event.event) {
            res.status(400).json({ error: "Missing event type" });
            return;
        }

        // 3. Acknowledge immediately so crawlset does not retry
        const signal = toFusionSignal(event);
        res.status(200).json({
            received: true,
            event_type: event.event,
            priority: signal.priority,
            source_id: signal.sourceId,
        });

        // 4. Async processing (fire-and-forget)
        processSignalAsync(signal).catch((err) => {
            console.error("[web-signals] Async processing error:", err);
        });
    } catch (error) {
        console.error("[web-signals] Webhook processing error:", error);
        res.status(500).json({ error: "Processing failed" });
    }
});

/**
 * GET /webhook/web-signals/health
 *
 * Simple health check for the web signals endpoint.
 */
router.get("/health", (_req: Request, res: Response) => {
    res.json({
        status: "healthy",
        source: "crawlset",
        secretConfigured: !!CRAWLSET_WEBHOOK_SECRET,
        timestamp: new Date().toISOString(),
    });
});

// -------------------------------------------------------------------
// Async signal processing
// -------------------------------------------------------------------

async function processSignalAsync(signal: FusionSignal): Promise<void> {
    console.log(
        `[web-signals] Processing ${signal.eventType} (priority=${signal.priority}) from ${signal.sourceId}`
    );

    // Attempt to forward to fusion-core if available
    try {
        // Dynamic import to avoid hard dependency - fusion-core may not be initialised
        const { getFusionCore } = await import("../fusion-core/index.js");
        const fusionCore = await getFusionCore();
        await fusionCore.processSignal(
            signal.source,
            signal.sourceId,
            [], // participants - crawlset events don't have participants
            signal.data,
            {
                event_type: signal.eventType,
                priority: signal.priority,
                ...signal.metadata,
            }
        );
        console.log(`[web-signals] Signal forwarded to fusion-core: ${signal.sourceId}`);
    } catch (err) {
        // Fusion-core may not be running; log but don't crash
        console.warn("[web-signals] Could not forward to fusion-core:", (err as Error).message);
    }
}

export { router as webSignalsRouter };
export default router;
