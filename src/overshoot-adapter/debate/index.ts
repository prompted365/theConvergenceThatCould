/**
 * Debate Analysis Module
 *
 * Real-time debate overlay system: per-speaker sentiment,
 * topic detection, transcript cross-referencing, and ethical guardrails.
 *
 * Quick start:
 *   import { DebateSessionManager } from "./overshoot-adapter/debate";
 *   const session = new DebateSessionManager();
 *   await session.startDebate({ speakers: ["Speaker A", "Speaker B"] });
 */

// ---- Session Manager (main orchestrator) ----
export { DebateSessionManager } from "./session-manager.js";

// ---- Sub-systems ----
export { SpeakerTracker } from "./speaker-tracker.js";
export type { SpeakerChangeCallback } from "./speaker-tracker.js";
export { TopicDetector } from "./topic-detector.js";
export { DebateContextCache } from "./context-cache.js";
export { DebateOverlayController } from "./debate-overlay.js";

// ---- Presets ----
export { DEBATE_PRESETS } from "./debate-presets.js";
export type { DebatePreset } from "./debate-presets.js";

// ---- Types ----
export type {
    DebateSpeaker,
    TranscriptEntry,
    DetectedTopic,
    TopicProfile,
    RhetoricalAffect,
    RhetoricalTone,
    SpeakerDebateState,
    DebateGovernance,
    DebateOverlayState,
    DebateOverlayMode,
    DebateSessionConfig,
    DebateOverlayListener,
} from "./types.js";
