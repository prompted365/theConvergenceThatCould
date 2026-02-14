/**
 * Sentiment Engine
 *
 * Real-time narrative-aware sentiment analysis powered by Overshoot VLM.
 * NOT traditional "happy/sad" detection. This maps visual emotional content
 * to the narrative zone system (OPENER/WASTELAND/MODERN_WORLD/RESOLUTION),
 * grounds it in civilization priors, enforces ethical motivation constraints,
 * and tracks temporal sentiment arcs for video editing workflows.
 *
 * Pipeline: Overshoot VLM → Structured Sentiment → Zone Mapping →
 *           Motivation Check → Temporal Arc Tracking → Overlay + AudioX Bridge
 */

import type { AnalysisResult } from "./types.js";
import { ZoneType, MotivationLayer } from "../narrative-fusion-core/types.js";
import type {
    NarrativeSignal,
    NarrativeConstraint,
    SignalMetadata,
    NarrativeGrammar,
} from "../narrative-fusion-core/types.js";
import { SignalSource, SignalType } from "../narrative-fusion-core/types.js";

// ============= VLM OUTPUT SCHEMA =============

/**
 * JSON Schema pushed to Overshoot's outputSchema for structured sentiment extraction.
 * The VLM returns this shape on every inference frame/clip.
 */
export const SENTIMENT_OUTPUT_SCHEMA = {
    type: "object",
    properties: {
        // Core emotion detected from visual content
        emotion: {
            type: "string",
            enum: [
                "tense", "peaceful", "hopeful", "melancholic",
                "triumphant", "mysterious", "energetic", "fearful",
                "joyful", "somber", "intimate", "chaotic", "serene",
                "ominous", "neutral",
            ],
        },
        // Intensity 0.0-1.0
        intensity: { type: "number", minimum: 0, maximum: 1 },
        // Visual cues that informed the emotion read
        visualCues: {
            type: "object",
            properties: {
                colorTemperature: { type: "string", enum: ["warm", "neutral", "cool", "mixed"] },
                lighting: { type: "string", enum: ["bright", "dim", "dramatic", "natural", "artificial"] },
                movement: { type: "string", enum: ["static", "slow", "moderate", "fast", "chaotic"] },
                composition: { type: "string", enum: ["close-up", "medium", "wide", "extreme-wide"] },
                facialExpression: { type: "string" },
                bodyLanguage: { type: "string" },
            },
            required: ["colorTemperature", "lighting", "movement"],
        },
        // Environment context
        environment: {
            type: "object",
            properties: {
                setting: { type: "string" },
                timeOfDay: { type: "string", enum: ["dawn", "morning", "afternoon", "dusk", "night", "unknown"] },
                indoor: { type: "boolean" },
                crowded: { type: "boolean" },
            },
            required: ["setting"],
        },
        // Narrative beat suggestion
        narrativeBeat: { type: "string" },
        // Confidence in the overall read
        confidence: { type: "number", minimum: 0, maximum: 1 },
    },
    required: ["emotion", "intensity", "visualCues", "environment", "confidence"],
} as const;

/** Typed version of what the VLM returns */
export interface VLMSentimentOutput {
    emotion: string;
    intensity: number;
    visualCues: {
        colorTemperature: "warm" | "neutral" | "cool" | "mixed";
        lighting: "bright" | "dim" | "dramatic" | "natural" | "artificial";
        movement: "static" | "slow" | "moderate" | "fast" | "chaotic";
        composition?: "close-up" | "medium" | "wide" | "extreme-wide";
        facialExpression?: string;
        bodyLanguage?: string;
    };
    environment: {
        setting: string;
        timeOfDay?: "dawn" | "morning" | "afternoon" | "dusk" | "night" | "unknown";
        indoor?: boolean;
        crowded?: boolean;
    };
    narrativeBeat?: string;
    confidence: number;
}

// ============= ZONE MAPPING =============

/** Map emotion keywords to narrative zones */
const EMOTION_ZONE_MAP: Record<string, ZoneType> = {
    // OPENER: intimate, warm, establishing
    intimate: ZoneType.OPENER,
    hopeful: ZoneType.OPENER,
    serene: ZoneType.OPENER,
    neutral: ZoneType.OPENER,

    // WASTELAND: tension, action, threat
    tense: ZoneType.WASTELAND,
    fearful: ZoneType.WASTELAND,
    chaotic: ZoneType.WASTELAND,
    ominous: ZoneType.WASTELAND,

    // MODERN_WORLD: urban, educational, informational
    energetic: ZoneType.MODERN_WORLD,
    mysterious: ZoneType.MODERN_WORLD,

    // RESOLUTION: hope, warmth, resolution
    peaceful: ZoneType.RESOLUTION,
    triumphant: ZoneType.RESOLUTION,
    joyful: ZoneType.RESOLUTION,

    // Ambiguous - contextual
    melancholic: ZoneType.WASTELAND,
    somber: ZoneType.WASTELAND,
};

/** Map emotion to safe motivation layer (SOCIAL and PRESTIGE always blocked) */
const EMOTION_MOTIVATION_MAP: Record<string, MotivationLayer> = {
    fearful: MotivationLayer.PRIMITIVE,
    tense: MotivationLayer.PRIMITIVE,

    mysterious: MotivationLayer.COGNITIVE,
    neutral: MotivationLayer.COGNITIVE,
    energetic: MotivationLayer.COGNITIVE,

    intimate: MotivationLayer.SELF_IMAGE,
    melancholic: MotivationLayer.SELF_IMAGE,
    somber: MotivationLayer.SELF_IMAGE,

    peaceful: MotivationLayer.TRANSCENDENT,
    triumphant: MotivationLayer.TRANSCENDENT,
    joyful: MotivationLayer.TRANSCENDENT,
    hopeful: MotivationLayer.TRANSCENDENT,
    serene: MotivationLayer.TRANSCENDENT,
    chaotic: MotivationLayer.PRIMITIVE,
    ominous: MotivationLayer.PRIMITIVE,
};

// ============= TEMPORAL ARC =============

export interface SentimentArcPoint {
    timestamp: number;
    emotion: string;
    intensity: number;
    zone: ZoneType;
    motivationLayer: MotivationLayer;
    confidence: number;
    visualCues: VLMSentimentOutput["visualCues"];
    environment: VLMSentimentOutput["environment"];
    narrativeBeat?: string;
}

export interface SentimentArc {
    /** Rolling window of recent sentiment points */
    points: SentimentArcPoint[];
    /** Current dominant zone (mode of recent window) */
    currentZone: ZoneType;
    /** Previous zone before last transition */
    previousZone: ZoneType | null;
    /** Whether a zone transition just occurred */
    zoneTransitionDetected: boolean;
    /** Average intensity over the window */
    avgIntensity: number;
    /** Sentiment trend: rising, falling, stable */
    trend: "rising" | "falling" | "stable";
    /** Narrative arc phase based on zone sequence */
    arcPhase: "establishing" | "rising-action" | "climax" | "resolution" | "unknown";
    /** Coherence: how consistent is the sentiment read (0-1) */
    coherence: number;
}

// ============= SENTIMENT ENGINE =============

export interface SentimentEngineConfig {
    /** Rolling window size for temporal arc tracking */
    windowSize?: number;
    /** Minimum confidence to accept a VLM sentiment read */
    minConfidence?: number;
    /** Zone transition requires N consecutive readings in new zone */
    transitionThreshold?: number;
    /** Callback when a zone transition is detected */
    onZoneTransition?: (from: ZoneType, to: ZoneType, arc: SentimentArc) => void;
    /** Callback on every processed sentiment frame */
    onSentimentUpdate?: (arc: SentimentArc, latest: SentimentArcPoint) => void;
}

const DEFAULT_CONFIG: Required<Omit<SentimentEngineConfig, "onZoneTransition" | "onSentimentUpdate">> = {
    windowSize: 30,
    minConfidence: 0.3,
    transitionThreshold: 3,
};

export class SentimentEngine {
    private config: Required<Omit<SentimentEngineConfig, "onZoneTransition" | "onSentimentUpdate">> & SentimentEngineConfig;
    private arc: SentimentArc;
    private consecutiveZoneCounts: Map<ZoneType, number> = new Map();

    constructor(config: SentimentEngineConfig = {}) {
        this.config = { ...DEFAULT_CONFIG, ...config };
        this.arc = {
            points: [],
            currentZone: ZoneType.UNKNOWN,
            previousZone: null,
            zoneTransitionDetected: false,
            avgIntensity: 0,
            trend: "stable",
            arcPhase: "unknown",
            coherence: 0,
        };
    }

    /**
     * The prompt sent to Overshoot VLM for sentiment extraction.
     * Designed for structured JSON output via outputSchema.
     */
    static get SENTIMENT_PROMPT(): string {
        return [
            "Analyze the emotional content and mood of this video.",
            "Assess: the dominant emotion, its intensity, what visual cues inform your read",
            "(color temperature, lighting, movement, composition, facial expressions, body language),",
            "the environment context (setting, time of day, indoor/outdoor, crowd density),",
            "and what narrative beat this moment represents.",
            "Be precise and grounded in what you actually see - no speculation.",
        ].join(" ");
    }

    /**
     * Process a raw Overshoot inference result into a sentiment reading.
     * This is the main entry point - called by the overlay system for each frame.
     */
    processResult(result: AnalysisResult): SentimentArcPoint | null {
        if (!result.ok || !result.result) return null;

        let parsed: VLMSentimentOutput;
        try {
            parsed = JSON.parse(result.result);
        } catch {
            return null;
        }

        if (parsed.confidence < this.config.minConfidence) return null;

        // Map emotion → zone + motivation
        const zone = EMOTION_ZONE_MAP[parsed.emotion] || ZoneType.UNKNOWN;
        const motivationLayer = EMOTION_MOTIVATION_MAP[parsed.emotion] || MotivationLayer.COGNITIVE;

        // Block SOCIAL/PRESTIGE by construction (shouldn't happen from visual analysis,
        // but defense-in-depth)
        if (motivationLayer === MotivationLayer.SOCIAL || motivationLayer === MotivationLayer.PRESTIGE) {
            return null;
        }

        const point: SentimentArcPoint = {
            timestamp: Date.now(),
            emotion: parsed.emotion,
            intensity: parsed.intensity,
            zone,
            motivationLayer,
            confidence: parsed.confidence,
            visualCues: parsed.visualCues,
            environment: parsed.environment,
            narrativeBeat: parsed.narrativeBeat,
        };

        this.updateArc(point);
        return point;
    }

    /** Get the current sentiment arc state */
    getArc(): SentimentArc {
        return { ...this.arc };
    }

    /** Get the current zone */
    getCurrentZone(): ZoneType {
        return this.arc.currentZone;
    }

    /** Reset the engine state */
    reset(): void {
        this.arc = {
            points: [],
            currentZone: ZoneType.UNKNOWN,
            previousZone: null,
            zoneTransitionDetected: false,
            avgIntensity: 0,
            trend: "stable",
            arcPhase: "unknown",
            coherence: 0,
        };
        this.consecutiveZoneCounts.clear();
    }

    /**
     * Convert the latest sentiment reading into a NarrativeSignal
     * for feeding into the narrative-fusion-core pipeline.
     */
    toNarrativeSignal(point: SentimentArcPoint): NarrativeSignal {
        const metadata: SignalMetadata = {
            confidence: point.confidence,
            processingStage: "raw",
            sentiment: point.intensity,
            venture: "overshoot-vision",
            topics: [point.emotion, point.zone],
            entities: point.environment.setting ? [point.environment.setting] : [],
        };

        const grammar: NarrativeGrammar = {
            soundDesign: this.emotionToSoundDesign(point.emotion, point.visualCues),
            volumeLayers: {
                background: {
                    level: -12,
                    elements: ["ambient", point.environment.indoor ? "room-tone" : "natural-atmos"],
                    density: point.intensity * 0.3,
                },
                midground: {
                    level: -6,
                    elements: this.emotionToMidgroundElements(point.emotion),
                    density: point.intensity * 0.6,
                },
                foreground: {
                    level: 0,
                    elements: this.emotionToForegroundElements(point.emotion, point.intensity),
                    density: point.intensity,
                },
            },
            spatial: {
                position: point.visualCues.composition === "wide" ? "wide" : "center",
                movement: this.movementToSpatialMovement(point.visualCues.movement),
                depth: point.visualCues.composition === "close-up" ? "close"
                    : point.visualCues.composition === "extreme-wide" ? "far"
                    : "mid",
            },
            narrative: point.narrativeBeat || point.emotion,
            exclude: this.getExclusions(point.zone),
        };

        const constraints: NarrativeConstraint[] = [
            {
                type: "ethical",
                rule: "No SOCIAL/PRESTIGE motivation exploitation",
                enforced: true,
                violationSeverity: "critical",
            },
        ];

        return {
            id: `sentiment-${point.timestamp}-${Math.random().toString(36).slice(2, 8)}`,
            timestamp: new Date(point.timestamp),
            source: SignalSource.AUDIOX,
            type: SignalType.VIDEO_SIGNAL,
            payload: point,
            metadata,
            anchors: [
                {
                    id: `zone-${point.zone}`,
                    type: "zone" as any,
                    label: point.zone,
                    metadata: { confidence: point.confidence },
                },
                {
                    id: `motivation-${point.motivationLayer}`,
                    type: "motivation" as any,
                    label: point.motivationLayer,
                    metadata: {},
                },
            ],
            narrative: {
                zone: point.zone,
                motivationLayer: point.motivationLayer,
                intent: point.narrativeBeat || `Visual sentiment: ${point.emotion} (${point.intensity.toFixed(2)})`,
                constraints,
                emission: {
                    duration: 2,
                    sampleRate: 44100,
                    channels: 2,
                    format: "wav",
                },
            },
            grammar,
        };
    }

    // ============= PRIVATE =============

    private updateArc(point: SentimentArcPoint): void {
        // Add to rolling window
        this.arc.points.push(point);
        if (this.arc.points.length > this.config.windowSize) {
            this.arc.points.shift();
        }

        // Detect zone transition
        this.arc.zoneTransitionDetected = false;
        this.updateZoneTracking(point.zone);

        // Calculate arc metrics
        this.arc.avgIntensity = this.arc.points.reduce((sum, p) => sum + p.intensity, 0) / this.arc.points.length;
        this.arc.trend = this.calculateTrend();
        this.arc.coherence = this.calculateCoherence();
        this.arc.arcPhase = this.detectArcPhase();

        // Fire callbacks
        this.config.onSentimentUpdate?.(this.getArc(), point);
    }

    private updateZoneTracking(newZone: ZoneType): void {
        // Increment count for this zone, reset others
        for (const zone of Object.values(ZoneType)) {
            if (zone === newZone) {
                this.consecutiveZoneCounts.set(zone, (this.consecutiveZoneCounts.get(zone) || 0) + 1);
            } else {
                this.consecutiveZoneCounts.set(zone, 0);
            }
        }

        const count = this.consecutiveZoneCounts.get(newZone) || 0;
        if (count >= this.config.transitionThreshold && newZone !== this.arc.currentZone) {
            this.arc.previousZone = this.arc.currentZone;
            this.arc.currentZone = newZone;
            this.arc.zoneTransitionDetected = true;
            this.config.onZoneTransition?.(this.arc.previousZone!, newZone, this.getArc());
        }
    }

    private calculateTrend(): "rising" | "falling" | "stable" {
        const pts = this.arc.points;
        if (pts.length < 5) return "stable";

        const recentHalf = pts.slice(-Math.floor(pts.length / 2));
        const olderHalf = pts.slice(0, Math.floor(pts.length / 2));

        const recentAvg = recentHalf.reduce((s, p) => s + p.intensity, 0) / recentHalf.length;
        const olderAvg = olderHalf.reduce((s, p) => s + p.intensity, 0) / olderHalf.length;

        const delta = recentAvg - olderAvg;
        if (delta > 0.1) return "rising";
        if (delta < -0.1) return "falling";
        return "stable";
    }

    private calculateCoherence(): number {
        const pts = this.arc.points;
        if (pts.length < 2) return 1;

        // Coherence = how many points agree on the current zone
        const zoneAgreement = pts.filter((p) => p.zone === this.arc.currentZone).length / pts.length;

        // Weight by confidence
        const avgConfidence = pts.reduce((s, p) => s + p.confidence, 0) / pts.length;

        return zoneAgreement * 0.7 + avgConfidence * 0.3;
    }

    private detectArcPhase(): SentimentArc["arcPhase"] {
        const zone = this.arc.currentZone;
        const trend = this.arc.trend;
        const intensity = this.arc.avgIntensity;

        if (zone === ZoneType.OPENER) return "establishing";
        if (zone === ZoneType.WASTELAND && trend === "rising") return "rising-action";
        if ((zone === ZoneType.WASTELAND || zone === ZoneType.MODERN_WORLD) && intensity > 0.7) return "climax";
        if (zone === ZoneType.RESOLUTION) return "resolution";
        if (trend === "rising") return "rising-action";
        return "unknown";
    }

    // ============= GRAMMAR HELPERS =============

    private emotionToSoundDesign(emotion: string, cues: VLMSentimentOutput["visualCues"]): string[] {
        const base: Record<string, string[]> = {
            tense: ["strings-tremolo", "low-bass-drone", "percussion-subtle"],
            peaceful: ["piano-soft", "ambient-pad", "nature-wind"],
            hopeful: ["piano-ascending", "strings-warm", "light-percussion"],
            melancholic: ["cello-solo", "rain-ambience", "piano-minor"],
            triumphant: ["brass-fanfare", "drums-epic", "strings-soaring"],
            mysterious: ["synth-pad-dark", "harp-plucks", "bass-subtle"],
            energetic: ["drums-driving", "bass-synth", "synth-lead"],
            fearful: ["strings-dissonant", "bass-rumble", "silence-gaps"],
            joyful: ["piano-major", "ukulele", "percussion-light"],
            somber: ["organ-soft", "strings-slow", "choir-distant"],
            intimate: ["acoustic-guitar", "voice-whisper", "room-tone"],
            chaotic: ["percussion-complex", "synth-noise", "distortion-glitch"],
            serene: ["flute-gentle", "water-flowing", "ambient-shimmer"],
            ominous: ["bass-deep-pulse", "metal-scrape", "wind-howling"],
            neutral: ["ambient-neutral", "light-texture"],
        };

        const elements = base[emotion] || base.neutral;

        // Augment based on visual movement
        if (cues.movement === "fast" || cues.movement === "chaotic") {
            elements.push("tempo-increase");
        }

        return elements;
    }

    private emotionToMidgroundElements(emotion: string): string[] {
        const map: Record<string, string[]> = {
            tense: ["harmonic-tension", "rhythmic-pulse"],
            peaceful: ["harmonic-warm", "texture-soft"],
            hopeful: ["harmonic-ascending", "rhythm-gentle"],
            melancholic: ["harmonic-minor", "texture-rain"],
            triumphant: ["harmonic-major", "rhythm-driving"],
            mysterious: ["harmonic-ambiguous", "texture-dark"],
            energetic: ["harmonic-power", "rhythm-syncopated"],
            fearful: ["harmonic-dissonant", "silence"],
            joyful: ["harmonic-bright", "rhythm-bouncy"],
            somber: ["harmonic-minor-slow", "texture-hollow"],
        };
        return map[emotion] || ["harmonic-neutral", "texture-minimal"];
    }

    private emotionToForegroundElements(emotion: string, intensity: number): string[] {
        if (intensity < 0.3) return ["subtle-accent"];
        if (intensity < 0.6) return ["melodic-phrase", "rhythmic-hit"];
        return ["melodic-theme", "dynamic-accent", "climax-swell"];
    }

    private movementToSpatialMovement(movement: string): string {
        const map: Record<string, string> = {
            static: "static",
            slow: "gentle-drift",
            moderate: "pan left to right",
            fast: "rapid-sweep",
            chaotic: "random-spatialization",
        };
        return map[movement] || "static";
    }

    private getExclusions(zone: ZoneType): string[] {
        // Each zone has sonic elements that should be excluded
        const map: Record<string, string[]> = {
            [ZoneType.OPENER]: ["harsh-distortion", "aggressive-drums", "noise"],
            [ZoneType.WASTELAND]: ["upbeat-melody", "cheerful-vocals", "major-key"],
            [ZoneType.MODERN_WORLD]: ["natural-only", "silence", "minimal"],
            [ZoneType.RESOLUTION]: ["dissonance", "aggressive", "mechanical"],
        };
        return map[zone] || [];
    }
}
