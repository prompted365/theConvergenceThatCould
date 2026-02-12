#!/usr/bin/env node
/**
 * Overshoot Vision Adapter - REST API Server
 *
 * Standalone service for real-time AI video analysis via Overshoot.
 * Exposes video editing analysis workflows as HTTP endpoints.
 *
 * Routes:
 * - POST /analyze          - Start a video analysis session
 * - POST /analyze/preset   - Start with a preset prompt (scene detection, OCR, etc.)
 * - PATCH /streams/:id/prompt - Update analysis prompt mid-stream
 * - DELETE /streams/:id    - Stop an analysis session
 * - GET /streams           - List active sessions
 * - GET /streams/:id       - Get session details
 * - GET /streams/:id/results - Get buffered results
 *
 * Sentiment:
 * - GET /sentiment/state    - Get current sentiment overlay state
 * - POST /sentiment/toggle  - Toggle overlay visibility
 * - POST /sentiment/mode    - Set overlay mode (radar/veil/hud)
 * - POST /sentiment/purpose - Set overlay purpose (creator/broadcast/governance)
 * - POST /sentiment/audiox  - Set AudioX bridge mode (passive/reactive/modulate)
 * - GET /sentiment/arc      - Get sentiment temporal arc
 * - GET /sentiment/triggers - Get AudioX crossfade trigger history
 *
 * - GET /models            - List available vision models
 * - GET /presets           - List available analysis presets
 * - GET /health            - Health check
 */

import express, { Request, Response } from "express";
import { getOvershootClient, OvershootVisionClient } from "./client.js";
import type { AnalysisResult, AnalysisPreset } from "./types.js";
import { ANALYSIS_PRESETS } from "./types.js";
import { SentimentEngine } from "./sentiment-engine.js";
import { computeEmotionalVector } from "./emotional-vector.js";
import { getOverlayController, renderOverlayText } from "./overlay-controller.js";
import type { OverlayMode, OverlayPurpose } from "./overlay-controller.js";
import { getAudioXBridge } from "./audiox-bridge.js";
import type { AudioXActivationMode } from "./audiox-bridge.js";
import { DebateSessionManager } from "./debate/session-manager.js";
import type { DebateOverlayMode } from "./debate/types.js";

const app = express();
app.use(express.json());

let client: OvershootVisionClient;

// In-memory result buffer per stream (ring buffer, last N results)
const RESULT_BUFFER_SIZE = 100;
const resultBuffers: Map<string, AnalysisResult[]> = new Map();

function bufferResult(streamId: string, result: AnalysisResult) {
    let buffer = resultBuffers.get(streamId);
    if (!buffer) {
        buffer = [];
        resultBuffers.set(streamId, buffer);
    }
    buffer.push(result);
    if (buffer.length > RESULT_BUFFER_SIZE) {
        buffer.shift();
    }

    // Feed the sentiment engine on every result
    sentimentEngine.processResult(result);
}

// Sentiment system instances
const sentimentEngine = new SentimentEngine({
    onZoneTransition: (from, to, arc) => {
        const bridge = getAudioXBridge();
        const vector = computeEmotionalVector({
            emotion: arc.points[arc.points.length - 1]?.emotion || "neutral",
            intensity: arc.avgIntensity,
            visualCues: arc.points[arc.points.length - 1]?.visualCues || {
                colorTemperature: "neutral", lighting: "natural", movement: "static",
            },
            environment: arc.points[arc.points.length - 1]?.environment || { setting: "unknown" },
            confidence: arc.coherence,
        });
        bridge.handleZoneTransition(from, to, arc, vector);
    },
    onSentimentUpdate: (arc, latest) => {
        const vector = computeEmotionalVector({
            emotion: latest.emotion,
            intensity: latest.intensity,
            visualCues: latest.visualCues,
            environment: latest.environment,
            confidence: latest.confidence,
        });
        getOverlayController().ingest(vector);

        // Continuous modulation if active
        getAudioXBridge().computeModulation(vector);
    },
});

async function init() {
    client = getOvershootClient();
    const models = await client.getModels();
    const health = await client.healthCheck();

    // Initialize overlay + bridge singletons
    getOverlayController({ visible: false, mode: "hud", purpose: "creator" });
    getAudioXBridge({ mode: "passive" });

    console.log("[overshoot] Adapter initialized");
    console.log(`[overshoot] API: ${health.apiUrl} (reachable: ${health.reachable})`);
    console.log(`[overshoot] Models: ${models.map((m) => `${m.model} (${m.status})`).join(", ")}`);
    console.log("[overshoot] Sentiment engine: ready");
    console.log("[overshoot] Overlay: off (toggle via POST /sentiment/toggle)");
    console.log("[overshoot] AudioX bridge: passive");
}

/**
 * POST /analyze
 *
 * Start a video analysis session with a custom prompt.
 *
 * Request:
 * {
 *   "livekitUrl": "wss://your-livekit-server.com",
 *   "livekitToken": "eyJ...",
 *   "prompt": "Describe what's happening in this video",
 *   "model": "Qwen/Qwen3-VL-30B-A3B-Instruct",
 *   "mode": "clip",
 *   "backend": "overshoot",
 *   "outputSchema": { ... },
 *   "maxOutputTokens": 256,
 *   "clipConfig": { "samplingRatio": 0.8, "fps": 30, "clipLengthSeconds": 0.5 },
 *   "frameConfig": { "intervalSeconds": 0.2 }
 * }
 */
app.post("/analyze", async (req: Request, res: Response) => {
    try {
        const { livekitUrl, livekitToken, prompt, ...rest } = req.body;

        if (!livekitUrl || !livekitToken) {
            return res.status(400).json({
                success: false,
                error: "Missing required fields: livekitUrl, livekitToken",
            });
        }
        if (!prompt) {
            return res.status(400).json({
                success: false,
                error: "Missing required field: prompt",
            });
        }

        const session = await client.startAnalysis(
            { livekitUrl, livekitToken, prompt, ...rest },
            (result) => bufferResult(result.streamId, result),
        );

        res.json({ success: true, data: session });
    } catch (error: any) {
        console.error("[overshoot] Analysis start error:", error);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * POST /analyze/preset
 *
 * Start analysis with a predefined prompt preset.
 *
 * Request:
 * {
 *   "livekitUrl": "wss://your-livekit-server.com",
 *   "livekitToken": "eyJ...",
 *   "preset": "scene_detection",
 *   "model": "Qwen/Qwen3-VL-30B-A3B-Instruct"
 * }
 */
app.post("/analyze/preset", async (req: Request, res: Response) => {
    try {
        const { livekitUrl, livekitToken, preset, ...overrides } = req.body;

        if (!livekitUrl || !livekitToken) {
            return res.status(400).json({
                success: false,
                error: "Missing required fields: livekitUrl, livekitToken",
            });
        }
        if (!preset) {
            return res.status(400).json({
                success: false,
                error: "Missing required field: preset",
            });
        }
        if (!ANALYSIS_PRESETS[preset as AnalysisPreset]) {
            return res.status(400).json({
                success: false,
                error: `Unknown preset: ${preset}. Available: ${Object.keys(ANALYSIS_PRESETS).join(", ")}`,
            });
        }

        const session = await client.startPresetAnalysis(
            preset as AnalysisPreset,
            livekitUrl,
            livekitToken,
            (result) => bufferResult(result.streamId, result),
            overrides,
        );

        res.json({ success: true, data: session });
    } catch (error: any) {
        console.error("[overshoot] Preset analysis error:", error);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * PATCH /streams/:id/prompt
 *
 * Update the analysis prompt on a running stream.
 * Can pass a raw prompt or a preset name.
 *
 * Request:
 * { "prompt": "New prompt text" }
 * or
 * { "preset": "text_extraction" }
 */
app.patch("/streams/:id/prompt", async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const { prompt, preset } = req.body;

        if (!prompt && !preset) {
            return res.status(400).json({
                success: false,
                error: "Provide either 'prompt' or 'preset'",
            });
        }

        const resolvedPrompt = preset
            ? ANALYSIS_PRESETS[preset as AnalysisPreset]
            : prompt;

        if (!resolvedPrompt) {
            return res.status(400).json({
                success: false,
                error: `Unknown preset: ${preset}`,
            });
        }

        const config = await client.updatePrompt(id, resolvedPrompt);
        res.json({ success: true, data: config });
    } catch (error: any) {
        console.error("[overshoot] Prompt update error:", error);
        res.status(error.message.includes("No active session") ? 404 : 500).json({
            success: false,
            error: error.message,
        });
    }
});

/**
 * DELETE /streams/:id
 *
 * Stop an analysis session and clean up.
 */
app.delete("/streams/:id", async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        await client.stopAnalysis(id);
        resultBuffers.delete(id);
        res.json({ success: true, message: `Stream ${id} stopped` });
    } catch (error: any) {
        console.error("[overshoot] Stop error:", error);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /streams
 *
 * List all active analysis sessions.
 */
app.get("/streams", (_req: Request, res: Response) => {
    const sessions = client.getActiveSessions();
    res.json({
        success: true,
        data: {
            count: sessions.length,
            sessions,
        },
    });
});

/**
 * GET /streams/:id
 *
 * Get session details and recent results.
 */
app.get("/streams/:id", (req: Request, res: Response) => {
    const { id } = req.params;
    const session = client.getSession(id);

    if (!session) {
        return res.status(404).json({ success: false, error: "Session not found" });
    }

    const results = resultBuffers.get(id) || [];
    res.json({
        success: true,
        data: {
            session,
            results: {
                count: results.length,
                latest: results.slice(-10),
            },
        },
    });
});

/**
 * GET /streams/:id/results
 *
 * Get buffered results for a session.
 * Query params: limit (default 50), offset (default 0)
 */
app.get("/streams/:id/results", (req: Request, res: Response) => {
    const { id } = req.params;
    const limit = Math.min(parseInt(req.query.limit as string) || 50, RESULT_BUFFER_SIZE);
    const offset = parseInt(req.query.offset as string) || 0;

    if (!client.isSessionActive(id)) {
        return res.status(404).json({ success: false, error: "Session not found" });
    }

    const results = resultBuffers.get(id) || [];
    const slice = results.slice(offset, offset + limit);

    res.json({
        success: true,
        data: {
            total: results.length,
            offset,
            limit,
            results: slice,
        },
    });
});

// ============================================================================
// SENTIMENT SYSTEM ENDPOINTS
// ============================================================================

/**
 * GET /sentiment/state
 *
 * Get the current sentiment overlay state.
 * Returns the full OverlayState including vector, metrics, and governance.
 * Query param: format=text returns ANSI text for TUI rendering.
 */
app.get("/sentiment/state", (_req: Request, res: Response) => {
    const overlay = getOverlayController();
    const state = overlay.getState();

    if (_req.query.format === "text") {
        return res.type("text/plain").send(renderOverlayText(state));
    }

    res.json({ success: true, data: state });
});

/**
 * POST /sentiment/toggle
 *
 * Toggle overlay visibility. Returns new visibility state.
 */
app.post("/sentiment/toggle", (_req: Request, res: Response) => {
    const visible = getOverlayController().toggle();
    res.json({ success: true, data: { visible } });
});

/**
 * POST /sentiment/mode
 *
 * Set overlay display mode.
 * Body: { "mode": "radar" | "veil" | "hud" }
 * Or no body to cycle through modes.
 */
app.post("/sentiment/mode", (req: Request, res: Response) => {
    const overlay = getOverlayController();
    const { mode } = req.body;

    if (mode) {
        if (!["radar", "veil", "hud"].includes(mode)) {
            return res.status(400).json({
                success: false,
                error: "Invalid mode. Use: radar, veil, hud",
            });
        }
        overlay.setMode(mode as OverlayMode);
        res.json({ success: true, data: { mode } });
    } else {
        const newMode = overlay.cycleMode();
        res.json({ success: true, data: { mode: newMode } });
    }
});

/**
 * POST /sentiment/purpose
 *
 * Set overlay purpose/use-case context.
 * Body: { "purpose": "creator" | "broadcast" | "governance" }
 */
app.post("/sentiment/purpose", (req: Request, res: Response) => {
    const { purpose } = req.body;
    if (!purpose || !["creator", "broadcast", "governance"].includes(purpose)) {
        return res.status(400).json({
            success: false,
            error: "Invalid purpose. Use: creator, broadcast, governance",
        });
    }
    getOverlayController().setPurpose(purpose as OverlayPurpose);
    res.json({ success: true, data: { purpose } });
});

/**
 * POST /sentiment/audiox
 *
 * Set AudioX bridge activation mode.
 * Body: { "mode": "passive" | "reactive" | "modulate" }
 */
app.post("/sentiment/audiox", (req: Request, res: Response) => {
    const { mode } = req.body;
    if (!mode || !["passive", "reactive", "modulate"].includes(mode)) {
        return res.status(400).json({
            success: false,
            error: "Invalid AudioX mode. Use: passive, reactive, modulate",
        });
    }
    getAudioXBridge().setMode(mode as AudioXActivationMode);
    res.json({ success: true, data: { audioxMode: mode } });
});

/**
 * GET /sentiment/arc
 *
 * Get the temporal sentiment arc (rolling window of recent readings).
 */
app.get("/sentiment/arc", (_req: Request, res: Response) => {
    const arc = sentimentEngine.getArc();
    res.json({ success: true, data: arc });
});

/**
 * GET /sentiment/triggers
 *
 * Get AudioX crossfade trigger history.
 */
app.get("/sentiment/triggers", (_req: Request, res: Response) => {
    const triggers = getAudioXBridge().getTriggerHistory();
    res.json({
        success: true,
        data: {
            count: triggers.length,
            audioxMode: getAudioXBridge().getMode(),
            triggers,
        },
    });
});

// ============================================================================
// DEBATE SYSTEM ENDPOINTS
// ============================================================================

const debateSession = new DebateSessionManager();

/**
 * POST /debate/start
 *
 * Start a debate analysis session.
 * Body: { speakers?: string[], transcriptPath?: string, confidenceGate?: number,
 *         sentimentWindowSize?: number, overlayMode?: string }
 */
app.post("/debate/start", async (req: Request, res: Response) => {
    try {
        if (debateSession.isRunning()) {
            return res.status(409).json({ success: false, error: "Debate session already running" });
        }
        await debateSession.startDebate(req.body);
        res.json({ success: true, message: "Debate session started" });
    } catch (error: any) {
        console.error("[overshoot] Debate start error:", error);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * POST /debate/stop
 *
 * Stop the current debate session.
 */
app.post("/debate/stop", (_req: Request, res: Response) => {
    if (!debateSession.isRunning()) {
        return res.status(404).json({ success: false, error: "No debate session running" });
    }
    debateSession.stopDebate();
    res.json({ success: true, message: "Debate session stopped" });
});

/**
 * POST /debate/speaker
 *
 * Add or identify a speaker.
 * Body: { name: string, label?: string }
 */
app.post("/debate/speaker", (req: Request, res: Response) => {
    const { name, label } = req.body;
    if (!name) {
        return res.status(400).json({ success: false, error: "Missing required field: name" });
    }
    const speaker = debateSession.addSpeaker(name, label);
    res.json({ success: true, data: speaker });
});

/**
 * GET /debate/state
 *
 * Get full DebateOverlayState.
 * Query param: format=text returns ANSI text for TUI rendering.
 */
app.get("/debate/state", (req: Request, res: Response) => {
    const state = debateSession.getState();
    if (req.query.format === "text") {
        return res.type("text/plain").send(debateSession.getOverlayController().renderText());
    }
    res.json({ success: true, data: state });
});

/**
 * GET /debate/speakers
 *
 * Get per-speaker sentiment arcs.
 */
app.get("/debate/speakers", (_req: Request, res: Response) => {
    const arcs = debateSession.getSpeakerArcs();
    res.json({ success: true, data: arcs });
});

/**
 * GET /debate/topics
 *
 * Get topic history with cross-references.
 */
app.get("/debate/topics", (_req: Request, res: Response) => {
    const topics = debateSession.getTopicDetector().getTopicHistory();
    const current = debateSession.getTopicDetector().getCurrentTopic();
    res.json({ success: true, data: { current, history: topics } });
});

/**
 * GET /debate/cache/search
 *
 * Search transcript cache.
 * Query params: q (required), speaker (optional), topic (optional)
 */
app.get("/debate/cache/search", (req: Request, res: Response) => {
    const q = req.query.q as string;
    if (!q) {
        return res.status(400).json({ success: false, error: "Missing required query param: q" });
    }
    const speaker = req.query.speaker as string | undefined;
    const topic = req.query.topic as string | undefined;
    const results = debateSession.getContextCache().search(q, speaker, topic);
    res.json({ success: true, data: { count: results.length, results } });
});

/**
 * POST /debate/cache/load
 *
 * Load transcript corpus from disk.
 * Body: { path: string }
 */
app.post("/debate/cache/load", async (req: Request, res: Response) => {
    const { path } = req.body;
    if (!path) {
        return res.status(400).json({ success: false, error: "Missing required field: path" });
    }
    try {
        const loaded = await debateSession.getContextCache().loadTranscripts(path);
        res.json({ success: true, data: { loaded, total: debateSession.getContextCache().size } });
    } catch (error: any) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// ============================================================================
// MODELS / PRESETS / HEALTH
// ============================================================================

/**
 * GET /models
 *
 * List available vision models and their status.
 */
app.get("/models", async (_req: Request, res: Response) => {
    try {
        const models = await client.getModels();
        res.json({ success: true, data: models });
    } catch (error: any) {
        console.error("[overshoot] Models check error:", error);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /presets
 *
 * List available analysis presets and their prompts.
 */
app.get("/presets", (_req: Request, res: Response) => {
    const presets = Object.entries(ANALYSIS_PRESETS).map(([name, prompt]) => ({
        name,
        prompt,
        recommendedMode: ["text_extraction", "thumbnail_selection", "color_analysis"].includes(name)
            ? "frame"
            : "clip",
    }));
    res.json({ success: true, data: presets });
});

/**
 * GET /health
 *
 * Health check against Overshoot API.
 */
app.get("/health", async (_req: Request, res: Response) => {
    try {
        const health = await client.healthCheck();
        const sessions = client.getActiveSessions();
        res.json({
            success: true,
            status: health.reachable ? "healthy" : "degraded",
            provider: "overshoot",
            apiUrl: health.apiUrl,
            apiReachable: health.reachable,
            activeSessions: sessions.length,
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

    const port = parseInt(process.env.OVERSHOOT_ADAPTER_PORT || "3002");

    app.listen(port, () => {
        console.log(`\n[overshoot] Vision Adapter listening on port ${port}`);
        console.log(`\nEndpoints:`);
        console.log(`  POST   http://localhost:${port}/analyze`);
        console.log(`  POST   http://localhost:${port}/analyze/preset`);
        console.log(`  PATCH  http://localhost:${port}/streams/:id/prompt`);
        console.log(`  DELETE http://localhost:${port}/streams/:id`);
        console.log(`  GET    http://localhost:${port}/streams`);
        console.log(`  GET    http://localhost:${port}/streams/:id`);
        console.log(`  GET    http://localhost:${port}/streams/:id/results`);
        console.log(`  ---`);
        console.log(`  GET    http://localhost:${port}/sentiment/state`);
        console.log(`  POST   http://localhost:${port}/sentiment/toggle`);
        console.log(`  POST   http://localhost:${port}/sentiment/mode`);
        console.log(`  POST   http://localhost:${port}/sentiment/purpose`);
        console.log(`  POST   http://localhost:${port}/sentiment/audiox`);
        console.log(`  GET    http://localhost:${port}/sentiment/arc`);
        console.log(`  GET    http://localhost:${port}/sentiment/triggers`);
        console.log(`  ---`);
        console.log(`  POST   http://localhost:${port}/debate/start`);
        console.log(`  POST   http://localhost:${port}/debate/stop`);
        console.log(`  POST   http://localhost:${port}/debate/speaker`);
        console.log(`  GET    http://localhost:${port}/debate/state`);
        console.log(`  GET    http://localhost:${port}/debate/speakers`);
        console.log(`  GET    http://localhost:${port}/debate/topics`);
        console.log(`  GET    http://localhost:${port}/debate/cache/search`);
        console.log(`  POST   http://localhost:${port}/debate/cache/load`);
        console.log(`  ---`);
        console.log(`  GET    http://localhost:${port}/models`);
        console.log(`  GET    http://localhost:${port}/presets`);
        console.log(`  GET    http://localhost:${port}/health\n`);
    });
}

// Graceful shutdown - clean up all streams
process.on("SIGINT", async () => {
    console.log("\n[overshoot] Shutting down, closing all streams...");
    await client?.stopAll().catch(() => {});
    process.exit(0);
});

process.on("SIGTERM", async () => {
    console.log("\n[overshoot] Shutting down, closing all streams...");
    await client?.stopAll().catch(() => {});
    process.exit(0);
});

if (require.main === module) {
    start().catch((error) => {
        console.error("[overshoot] Fatal error:", error);
        process.exit(1);
    });
}

export { app, start };
