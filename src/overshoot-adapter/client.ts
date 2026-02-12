/**
 * Overshoot Vision Client
 *
 * Server-side client wrapping the Overshoot SDK's StreamClient.
 * Provides high-level methods for video analysis workflows plus
 * direct access to the low-level API.
 *
 * The browser-only RealtimeVision class is NOT used here.
 * This client uses StreamClient (HTTP + WebSocket) which works in Node.js.
 */

import { StreamClient } from "overshoot";
import type {
    StreamCreateRequest,
    StreamCreateResponse,
    StreamInferenceResult,
    StreamConfigResponse,
    KeepaliveResponse,
    StatusResponse,
    ModelInfo,
} from "overshoot";
import type {
    OvershootAdapterConfig,
    VideoAnalysisRequest,
    VideoAnalysisSession,
    AnalysisResult,
    AnalysisPreset,
} from "./types.js";
import { ANALYSIS_PRESETS } from "./types.js";

// WebSocket import for Node.js (not available globally like in browsers)
import { WebSocket } from "ws";

// Patch global WebSocket for the SDK (it expects browser WebSocket)
if (typeof globalThis.WebSocket === "undefined") {
    (globalThis as any).WebSocket = WebSocket;
}

export class OvershootVisionClient {
    private client: StreamClient;
    private config: Required<OvershootAdapterConfig>;
    private activeSessions: Map<string, VideoAnalysisSession> = new Map();
    private resultCallbacks: Map<string, (result: AnalysisResult) => void> = new Map();
    private keepaliveIntervals: Map<string, ReturnType<typeof setInterval>> = new Map();
    private websockets: Map<string, WebSocket> = new Map();

    constructor(config: OvershootAdapterConfig) {
        this.config = {
            apiKey: config.apiKey,
            apiUrl: config.apiUrl || process.env.OVERSHOOT_API_URL || "https://api.overshoot.ai",
            defaultModel: config.defaultModel || process.env.OVERSHOOT_DEFAULT_MODEL || "Qwen/Qwen3-VL-30B-A3B-Instruct",
            defaultBackend: config.defaultBackend || (process.env.OVERSHOOT_DEFAULT_BACKEND as "overshoot" | "gemini") || "overshoot",
            timeout: config.timeout || 30000,
        };

        this.client = new StreamClient({
            baseUrl: this.config.apiUrl,
            apiKey: this.config.apiKey,
        });
    }

    // ============= HIGH-LEVEL API =============

    /**
     * Start a video analysis session via LiveKit.
     * Returns the session and begins streaming results to the callback.
     */
    async startAnalysis(
        request: VideoAnalysisRequest,
        onResult: (result: AnalysisResult) => void,
    ): Promise<VideoAnalysisSession> {
        if (!request.livekitUrl || !request.livekitToken) {
            throw new Error("LiveKit URL and token are required for server-side streaming");
        }

        const mode = request.mode || "clip";
        const model = request.model || this.config.defaultModel;
        const backend = request.backend || this.config.defaultBackend;

        const processing = mode === "frame"
            ? { interval_seconds: request.frameConfig?.intervalSeconds ?? 0.2 }
            : {
                sampling_ratio: request.clipConfig?.samplingRatio ?? 0.8,
                fps: request.clipConfig?.fps ?? 30,
                clip_length_seconds: request.clipConfig?.clipLengthSeconds ?? 0.5,
                delay_seconds: request.clipConfig?.delaySeconds ?? 0.2,
            };

        const createRequest: StreamCreateRequest = {
            source: {
                type: "livekit",
                url: request.livekitUrl,
                token: request.livekitToken,
            },
            mode,
            processing,
            inference: {
                prompt: request.prompt,
                backend,
                model,
                ...(request.outputSchema && { output_schema_json: request.outputSchema }),
                ...(request.maxOutputTokens && { max_output_tokens: request.maxOutputTokens }),
            },
        };

        const response = await this.client.createStream(createRequest);

        const session: VideoAnalysisSession = {
            streamId: response.stream_id,
            model,
            mode,
            backend,
            createdAt: new Date().toISOString(),
            ...(response.lease && {
                leaseExpiresAt: new Date(
                    Date.now() + response.lease.ttl_seconds * 1000
                ).toISOString(),
            }),
        };

        this.activeSessions.set(response.stream_id, session);
        this.resultCallbacks.set(response.stream_id, onResult);

        // Set up keepalive
        if (response.lease?.ttl_seconds) {
            const intervalMs = (response.lease.ttl_seconds / 2) * 1000;
            const interval = setInterval(async () => {
                try {
                    await this.client.renewLease(response.stream_id);
                } catch (err) {
                    console.error(`[overshoot] Keepalive failed for ${response.stream_id}:`, err);
                    this.stopAnalysis(response.stream_id).catch(() => {});
                }
            }, intervalMs);
            this.keepaliveIntervals.set(response.stream_id, interval);
        }

        // Connect WebSocket for results
        this.connectResultStream(response.stream_id);

        return session;
    }

    /**
     * Run a preset analysis using a predefined prompt template.
     * Great for common video editing tasks like scene detection, OCR, etc.
     */
    async startPresetAnalysis(
        preset: AnalysisPreset,
        livekitUrl: string,
        livekitToken: string,
        onResult: (result: AnalysisResult) => void,
        overrides?: Partial<VideoAnalysisRequest>,
    ): Promise<VideoAnalysisSession> {
        const prompt = ANALYSIS_PRESETS[preset];
        if (!prompt) {
            throw new Error(`Unknown preset: ${preset}. Available: ${Object.keys(ANALYSIS_PRESETS).join(", ")}`);
        }

        return this.startAnalysis(
            {
                livekitUrl,
                livekitToken,
                prompt,
                // Preset-specific mode defaults
                mode: ["text_extraction", "thumbnail_selection", "color_analysis"].includes(preset)
                    ? "frame"
                    : "clip",
                ...overrides,
            },
            onResult,
        );
    }

    /**
     * Update the analysis prompt on a running session.
     * Useful for switching tasks mid-stream without reconnecting.
     */
    async updatePrompt(streamId: string, prompt: string): Promise<StreamConfigResponse> {
        if (!this.activeSessions.has(streamId)) {
            throw new Error(`No active session: ${streamId}`);
        }
        return this.client.updatePrompt(streamId, prompt);
    }

    /**
     * Switch a running session to use a preset prompt.
     */
    async switchToPreset(streamId: string, preset: AnalysisPreset): Promise<StreamConfigResponse> {
        const prompt = ANALYSIS_PRESETS[preset];
        if (!prompt) {
            throw new Error(`Unknown preset: ${preset}`);
        }
        return this.updatePrompt(streamId, prompt);
    }

    /**
     * Stop a video analysis session and clean up resources.
     */
    async stopAnalysis(streamId: string): Promise<void> {
        // Clear keepalive
        const interval = this.keepaliveIntervals.get(streamId);
        if (interval) {
            clearInterval(interval);
            this.keepaliveIntervals.delete(streamId);
        }

        // Close WebSocket
        const ws = this.websockets.get(streamId);
        if (ws) {
            ws.close();
            this.websockets.delete(streamId);
        }

        // Close stream on server
        try {
            await this.client.closeStream(streamId);
        } catch (err) {
            console.warn(`[overshoot] Failed to close stream ${streamId}:`, err);
        }

        this.activeSessions.delete(streamId);
        this.resultCallbacks.delete(streamId);
    }

    /**
     * Stop all active sessions.
     */
    async stopAll(): Promise<void> {
        const ids = Array.from(this.activeSessions.keys());
        await Promise.allSettled(ids.map((id) => this.stopAnalysis(id)));
    }

    // ============= LOW-LEVEL / DIRECT API =============

    /**
     * Create a stream directly via the low-level API.
     * For advanced use cases where you manage the WebRTC/LiveKit connection yourself.
     */
    async createStream(request: StreamCreateRequest): Promise<StreamCreateResponse> {
        return this.client.createStream(request);
    }

    /** Renew the lease on a stream */
    async renewLease(streamId: string): Promise<KeepaliveResponse> {
        return this.client.renewLease(streamId);
    }

    /** Close a stream directly */
    async closeStream(streamId: string): Promise<StatusResponse> {
        return this.client.closeStream(streamId);
    }

    /** Get available models and their readiness status */
    async getModels(): Promise<ModelInfo[]> {
        try {
            return await this.client.getModels();
        } catch {
            // /models endpoint may not be publicly available yet.
            // Return the known models from docs as a fallback.
            // Full model catalog from docs (status assumed ready as fallback)
            return [
                // Large (best quality, ~500-1000ms)
                { model: "Qwen/Qwen3-VL-30B-A3B-Instruct", ready: true, status: "ready" },
                { model: "Qwen/Qwen3-VL-32B-Instruct", ready: true, status: "ready" },
                { model: "OpenGVLab/InternVL3_5-30B-A3B", ready: true, status: "ready" },
                { model: "RedHatAI/Qwen2.5-VL-72B-Instruct-FP8-dynamic", ready: true, status: "ready" },
                // Medium (balanced, ~200-500ms)
                { model: "Qwen/Qwen3-VL-8B-Instruct", ready: true, status: "ready" },
                { model: "allenai/Molmo2-8B", ready: true, status: "ready" },
                // Small (fastest, ~100-200ms)
                { model: "Qwen/Qwen3-VL-4B-Instruct", ready: true, status: "ready" },
                { model: "OpenGVLab/InternVL3_5-4B", ready: true, status: "ready" },
                { model: "Qwen/Qwen3-VL-2B-Instruct", ready: true, status: "ready" },
                { model: "openbmb/MiniCPM-V-4_5", ready: true, status: "ready" },
            ];
        }
    }

    /**
     * Health check against the Overshoot API.
     * Falls back to checking if the API base URL is reachable.
     */
    async healthCheck(): Promise<{ reachable: boolean; apiUrl: string }> {
        try {
            await this.client.healthCheck();
            return { reachable: true, apiUrl: this.config.apiUrl };
        } catch {
            // /healthz may not exist; try a basic fetch to confirm reachability
            try {
                const resp = await fetch(this.config.apiUrl, {
                    method: "HEAD",
                    signal: AbortSignal.timeout(5000),
                });
                return { reachable: resp.status < 500, apiUrl: this.config.apiUrl };
            } catch {
                return { reachable: false, apiUrl: this.config.apiUrl };
            }
        }
    }

    // ============= SESSION MANAGEMENT =============

    /** Get all active sessions */
    getActiveSessions(): VideoAnalysisSession[] {
        return Array.from(this.activeSessions.values());
    }

    /** Get a specific session */
    getSession(streamId: string): VideoAnalysisSession | undefined {
        return this.activeSessions.get(streamId);
    }

    /** Check if a session is active */
    isSessionActive(streamId: string): boolean {
        return this.activeSessions.has(streamId);
    }

    // ============= PRIVATE HELPERS =============

    private connectResultStream(streamId: string): void {
        const ws = this.client.connectWebSocket(streamId) as unknown as WebSocket;

        ws.on("open", () => {
            ws.send(JSON.stringify({ api_key: this.config.apiKey }));
        });

        ws.on("message", (data: Buffer | string) => {
            try {
                const raw: StreamInferenceResult = JSON.parse(data.toString());
                const result: AnalysisResult = {
                    id: raw.id,
                    streamId: raw.stream_id,
                    mode: raw.mode,
                    model: raw.model_name,
                    backend: raw.model_backend,
                    prompt: raw.prompt,
                    result: raw.result,
                    inferenceLatencyMs: raw.inference_latency_ms,
                    totalLatencyMs: raw.total_latency_ms,
                    ok: raw.ok,
                    error: raw.error,
                    finishReason: raw.finish_reason,
                    receivedAt: new Date().toISOString(),
                };
                const callback = this.resultCallbacks.get(streamId);
                if (callback) callback(result);
            } catch (err) {
                console.error(`[overshoot] Failed to parse result for ${streamId}:`, err);
            }
        });

        ws.on("error", (err: Error) => {
            console.error(`[overshoot] WebSocket error for ${streamId}:`, err);
            this.stopAnalysis(streamId).catch(() => {});
        });

        ws.on("close", (code: number, reason: Buffer) => {
            const msg = reason.toString();
            if (this.activeSessions.has(streamId)) {
                console.warn(`[overshoot] Stream ${streamId} closed: code=${code} reason=${msg}`);
                this.stopAnalysis(streamId).catch(() => {});
            }
        });

        this.websockets.set(streamId, ws);
    }
}

// ============= SINGLETON =============

let instance: OvershootVisionClient | null = null;

export function getOvershootClient(config?: OvershootAdapterConfig): OvershootVisionClient {
    if (!instance) {
        const apiKey = config?.apiKey || process.env.OVERSHOOT_API_KEY;
        if (!apiKey) {
            throw new Error("OVERSHOOT_API_KEY is required. Set it in .env or pass via config.");
        }
        instance = new OvershootVisionClient({ ...config, apiKey });
    }
    return instance;
}
