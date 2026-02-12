/**
 * Overshoot Adapter Types
 *
 * Server-side types for the Overshoot real-time vision adapter.
 * Re-exports SDK types and adds adapter-specific ones for video editing workflows.
 */

// Re-export all SDK types for consumers
export type {
    StreamSource,
    StreamMode,
    ModelBackend,
    ClipProcessingConfig,
    FrameProcessingConfig,
    StreamProcessingConfig,
    StreamInferenceConfig,
    StreamCreateRequest,
    StreamCreateResponse,
    StreamInferenceResult,
    StreamConfigResponse,
    KeepaliveResponse,
    StatusResponse,
    ErrorResponse,
    ModelInfo,
    ModelStatus,
    SourceConfig,
    WebRTCSourceConfig,
    LiveKitSourceConfig,
    StreamStopReason,
    FinishReason,
} from "overshoot";

// ============= Adapter-Specific Types =============

export interface OvershootAdapterConfig {
    apiKey: string;
    apiUrl?: string;
    defaultModel?: string;
    defaultBackend?: "overshoot" | "gemini";
    timeout?: number;
}

/**
 * High-level video analysis request for the adapter API.
 * Wraps Overshoot's stream creation with video-editing-friendly parameters.
 */
export interface VideoAnalysisRequest {
    /** LiveKit room URL for real-time stream analysis */
    livekitUrl?: string;
    /** LiveKit auth token */
    livekitToken?: string;
    /** Natural language prompt describing what to analyze */
    prompt: string;
    /** Which model to use. Defaults to env OVERSHOOT_DEFAULT_MODEL */
    model?: string;
    /** Processing mode: "clip" for temporal/motion, "frame" for static/OCR */
    mode?: "clip" | "frame";
    /** Backend: "overshoot" (self-hosted VLMs) or "gemini" */
    backend?: "overshoot" | "gemini";
    /** Optional JSON schema for structured output */
    outputSchema?: Record<string, any>;
    /** Max output tokens per inference */
    maxOutputTokens?: number;
    /** Clip mode config overrides */
    clipConfig?: {
        samplingRatio?: number;
        fps?: number;
        clipLengthSeconds?: number;
        delaySeconds?: number;
    };
    /** Frame mode config overrides */
    frameConfig?: {
        intervalSeconds?: number;
    };
}

export interface VideoAnalysisSession {
    streamId: string;
    model: string;
    mode: "clip" | "frame";
    backend: "overshoot" | "gemini";
    createdAt: string;
    leaseExpiresAt?: string;
}

export interface AnalysisResult {
    id: string;
    streamId: string;
    mode: "clip" | "frame";
    model: string;
    backend: "overshoot" | "gemini";
    prompt: string;
    result: string;
    inferenceLatencyMs: number;
    totalLatencyMs: number;
    ok: boolean;
    error: string | null;
    finishReason: "stop" | "length" | "content_filter" | null;
    receivedAt: string;
}

/** Preset analysis prompts for common video editing tasks */
export type AnalysisPreset =
    | "scene_detection"
    | "shot_composition"
    | "motion_tracking"
    | "text_extraction"
    | "content_moderation"
    | "color_analysis"
    | "object_detection"
    | "face_detection"
    | "action_recognition"
    | "thumbnail_selection"
    | "debate_rhetorical_affect"
    | "debate_audience_reaction"
    | "debate_caption_extract"
    | "debate_scene_context";

export const ANALYSIS_PRESETS: Record<AnalysisPreset, string> = {
    scene_detection:
        "Analyze this video for scene changes. Report: scene type (indoor/outdoor/abstract), dominant colors, lighting (bright/dim/mixed), camera movement (static/pan/zoom/dolly), and confidence score 0-1. If a scene transition occurs, describe the transition type (cut/fade/dissolve/wipe).",
    shot_composition:
        "Analyze the shot composition. Report: framing (close-up/medium/wide/extreme-wide), rule of thirds alignment, depth of field (shallow/deep), leading lines present (yes/no), symmetry score 0-1, visual weight distribution (left/center/right).",
    motion_tracking:
        "Track all moving objects in frame. For each: describe the object, bounding box as [x%, y%, width%, height%], direction of movement (up/down/left/right/stationary), estimated speed (slow/medium/fast), and whether it enters or exits frame.",
    text_extraction:
        "Extract ALL visible text from the frame. For each text element: the text content, approximate position (top-left/top-center/top-right/center/bottom-left/bottom-center/bottom-right), font size estimate (small/medium/large), and whether it appears to be a title, subtitle, label, or overlay.",
    content_moderation:
        "Assess content safety. Report flags for: violence (none/mild/moderate/severe), nudity (none/suggestive/explicit), language (if text visible: clean/mild/strong), substances (none/alcohol/tobacco/drugs), suitability rating (G/PG/PG-13/R/NC-17), and specific concerns if any.",
    color_analysis:
        "Analyze the color palette. Report: dominant colors (top 5 with hex codes), color temperature (warm/neutral/cool), saturation level (desaturated/normal/vibrant), contrast ratio (low/medium/high), color harmony type (complementary/analogous/triadic/monochromatic), and LUT suggestion for color grading.",
    object_detection:
        "Detect and list all significant objects in frame. For each: object class, confidence score 0-1, approximate bounding box as [x%, y%, width%, height%], whether it's in focus, and its relative size (small/medium/large) in the frame.",
    face_detection:
        "Detect all visible faces. For each: approximate position [x%, y%, width%, height%], estimated expression (neutral/happy/sad/surprised/angry/confused), gaze direction (camera/left/right/up/down), face size relative to frame (small/medium/large), and whether the face is partially occluded.",
    action_recognition:
        "Describe the primary action or activity occurring. Report: action category, number of people involved, energy level (calm/moderate/energetic), interaction type (solo/group/with-objects), and narrative moment (establishing/rising-action/climax/resolution).",
    thumbnail_selection:
        "Evaluate this frame as a potential video thumbnail. Score 0-10 on: visual appeal, clarity/sharpness, subject prominence, emotional impact, and click-worthiness. Provide an overall thumbnail score and suggest what would make it better.",
    debate_rhetorical_affect:
        "Analyze the speaker's rhetorical delivery in this debate segment. Report: body language cues (posture, gestures, head movement), facial expression during their own statements AND during opponent's statements, vocal delivery indicators visible from lip movement and jaw tension, eye contact patterns (camera vs opponent vs moderator vs notes). Classify the overall rhetorical tone as one of: assertive, defensive, conciliatory, aggressive, measured, evasive, passionate, neutral. Provide a confidence score 0-1. IMPORTANT: This is an ESTIMATE based on visual cues only.",
    debate_audience_reaction:
        "Analyze visible audience reactions in this debate segment. Report: crowd movement patterns (applause gestures, standing, seated reaction), visible facial expressions in audience (if discernible), audience density and composition, reaction timing relative to speaker statements. Classify overall audience response as: enthusiastic, attentive, divided, restless, or not visible. Provide confidence 0-1.",
    debate_caption_extract:
        "Extract ALL visible text from this debate broadcast frame. Focus on: speaker identification chyrons/lower-thirds (name, title, party, state), topic labels or segment headers, network branding, closed caption text, countdown timers, any on-screen graphics with text. For each text element: content, position, whether it identifies a speaker, and font size.",
    debate_scene_context:
        "Analyze the overall debate stage layout and context. Report: number of podiums/positions visible, speaker positions (left/center/right), moderator position, stage design and branding, lighting setup, camera angle, whether split-screen is used, audience visibility. Do NOT attempt to identify speakers by face -- report positions only.",
};
