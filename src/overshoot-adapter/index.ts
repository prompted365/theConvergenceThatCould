/**
 * Overshoot Vision Adapter
 *
 * Real-time AI video analysis + narrative-aware sentiment system.
 *
 * SYSTEMS:
 *   Vision Client   — Overshoot VLM streaming (scene detection, OCR, etc.)
 *   Sentiment Engine — Emotion → Zone mapping with ethical constraints
 *   Emotional Vector — Geometric VAD model (valence/arousal/dominance)
 *   Overlay          — Togglable real-time sentiment visualization
 *   AudioX Bridge    — Sonic mood response on zone transitions
 *
 * Quick start:
 *   import { getOvershootClient, SentimentEngine, getOverlayController } from "./overshoot-adapter";
 */

// ---- Vision Client ----
export { OvershootVisionClient, getOvershootClient } from "./client.js";
export { app, start } from "./api-server.js";
export { ANALYSIS_PRESETS } from "./types.js";

// ---- Sentiment Engine ----
export { SentimentEngine, SENTIMENT_OUTPUT_SCHEMA } from "./sentiment-engine.js";
export type { VLMSentimentOutput, SentimentArcPoint, SentimentArc, SentimentEngineConfig } from "./sentiment-engine.js";

// ---- Emotional Vector ----
export { computeEmotionalVector, arcPointToVector, smoothVector, vectorDistance } from "./emotional-vector.js";
export type { EmotionalVector } from "./emotional-vector.js";

// ---- Overlay Controller ----
export { OverlayController, getOverlayController, renderOverlayText, ZONE_COLORS } from "./overlay-controller.js";
export type { OverlayState, OverlayMode, OverlayPurpose, OverlayConfig } from "./overlay-controller.js";

// ---- AudioX Bridge ----
export { AudioXBridge, getAudioXBridge } from "./audiox-bridge.js";
export type {
    AudioXActivationMode,
    AudioXBridgeConfig,
    CrossfadeTrigger,
    ModulationParams,
} from "./audiox-bridge.js";

// ---- Debate System ----
export {
    DebateSessionManager,
    SpeakerTracker,
    TopicDetector,
    DebateContextCache,
    DebateOverlayController,
    DEBATE_PRESETS,
} from "./debate/index.js";
export type {
    DebateSpeaker,
    TranscriptEntry,
    DetectedTopic,
    RhetoricalAffect,
    SpeakerDebateState,
    DebateOverlayState,
    DebateOverlayMode,
    DebateSessionConfig,
    DebateOverlayListener,
    DebatePreset,
} from "./debate/index.js";

// ---- SDK Types ----
export type {
    OvershootAdapterConfig,
    VideoAnalysisRequest,
    VideoAnalysisSession,
    AnalysisResult,
    AnalysisPreset,
    StreamSource,
    StreamMode,
    ModelBackend,
    ClipProcessingConfig,
    FrameProcessingConfig,
    StreamProcessingConfig,
    StreamInferenceResult,
    StreamCreateRequest,
    StreamCreateResponse,
    ModelInfo,
    ModelStatus,
    FinishReason,
    StreamStopReason,
} from "./types.js";
