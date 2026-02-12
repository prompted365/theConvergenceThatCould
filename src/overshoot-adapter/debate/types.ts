/**
 * Debate Overlay Types
 *
 * All types for the RealtimeSentimentRail debate analysis system.
 * Extends the existing sentiment/overlay types for multi-speaker
 * debate analysis with ethical guardrails.
 */

import type { SentimentArc } from "../sentiment-engine.js";
import type { EmotionalVector } from "../emotional-vector.js";

// ============= SPEAKER IDENTITY =============

/** Speaker identity (no face recognition -- text/caption only) */
export interface DebateSpeaker {
    id: string;
    name: string;
    /** Display label: "Candidate A", "Moderator" */
    label: string;
    /** How this speaker was identified */
    identifiedBy: "caption" | "ocr" | "manual";
}

// ============= TRANSCRIPT CACHE =============

/** Cached transcript entry from campaign trail */
export interface TranscriptEntry {
    speaker: string;
    text: string;
    topic: string;
    date: string;
    /** e.g. "Rally in Iowa", "CNN Town Hall" */
    source: string;
    /** For semantic search via RuVector */
    embedding?: number[];
}

// ============= TOPIC CLASSIFICATION =============

/** Topic classification result */
export interface DetectedTopic {
    /** e.g. "economy", "healthcare", "foreign-policy" */
    topic: string;
    confidence: number;
    keywords: string[];
    /** Cross-references from transcript cache */
    relatedTranscripts: TranscriptEntry[];
}

/** Topic profile for weighted keyword matching */
export interface TopicProfile {
    topic: string;
    /** High-weight keywords */
    primaryKeywords: string[];
    /** Low-weight keywords */
    secondaryKeywords: string[];
}

// ============= RHETORICAL AFFECT =============

/**
 * Rhetorical affect -- NOT "emotion". Ethical framing.
 * Always labeled as an estimate, never ground truth.
 */
export interface RhetoricalAffect {
    tone:
        | "assertive"
        | "defensive"
        | "conciliatory"
        | "aggressive"
        | "measured"
        | "evasive"
        | "passionate"
        | "neutral";
    /** Must be displayed prominently */
    confidence: number;
    /** Always true -- this is an ESTIMATE, not ground truth */
    estimate: true;
    /** e.g. "AI-generated rhetorical tone estimate" */
    disclaimer: string;
}

export type RhetoricalTone = RhetoricalAffect["tone"];

// ============= PER-SPEAKER STATE =============

/** Per-speaker debate state */
export interface SpeakerDebateState {
    speaker: DebateSpeaker;
    arc: SentimentArc;
    vector: EmotionalVector;
    currentTopic: DetectedTopic | null;
    speakingNow: boolean;
    totalSpeakingTime: number;
    rhetoricalAffect: RhetoricalAffect;
}

// ============= DEBATE OVERLAY STATE =============

/** Governance status for ethical monitoring */
export interface DebateGovernance {
    /** Both speakers analyzed identically */
    symmetryCheck: boolean;
    /** Minimum confidence to display (default 0.5) */
    confidenceGate: number;
    /** How many readings were suppressed below gate */
    suppressedCount: number;
    ethicalStatus: "clear" | "warning" | "suppressed";
}

/** Full debate overlay state */
export interface DebateOverlayState {
    /** Symmetrical array -- no positional priority */
    speakers: SpeakerDebateState[];
    activeSpeaker: string | null;
    currentTopic: DetectedTopic | null;
    elapsedTime: number;
    disclaimer: string;
    governance: DebateGovernance;
}

/** Debate overlay display modes */
export type DebateOverlayMode =
    | "debate-hud"          // Full metrics
    | "debate-broadcast"    // Minimal for audience
    | "debate-governance";  // Ethics focus

// ============= SESSION CONFIG =============

/** Configuration for starting a debate session */
export interface DebateSessionConfig {
    /** Pre-registered speaker names */
    speakers?: string[];
    /** Path to transcript corpus JSON files */
    transcriptPath?: string;
    /** Minimum confidence to display in overlay (default 0.5) */
    confidenceGate?: number;
    /** Rolling window size for per-speaker sentiment engines (default 30) */
    sentimentWindowSize?: number;
    /** Overlay mode (default "debate-hud") */
    overlayMode?: DebateOverlayMode;
    /** VLM analysis preset override */
    analysisPreset?: string;
}

/** Debate overlay listener callback */
export type DebateOverlayListener = (state: DebateOverlayState) => void;
