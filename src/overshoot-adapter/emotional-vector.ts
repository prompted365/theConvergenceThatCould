/**
 * Emotional Vector
 *
 * Geometric representation of emotional state. NOT categorical.
 * Based on the Valence-Arousal-Dominance model (Russell, Mehrabian)
 * extended with coherence and zone affinity dimensions.
 *
 * This is the central data structure flowing through the entire
 * sentiment system. The overlay, AudioX bridge, and governance
 * layer all read and react to this vector.
 */

import { ZoneType, MotivationLayer } from "../narrative-fusion-core/types.js";
import type { VLMSentimentOutput, SentimentArcPoint } from "./sentiment-engine.js";

// ============= CORE VECTOR =============

export interface EmotionalVector {
    /** Pleasure axis: -1 (negative/unpleasant) → +1 (positive/pleasant) */
    valence: number;
    /** Activation axis: 0 (calm/passive) → 1 (excited/active) */
    arousal: number;
    /** Control axis: 0 (submissive/overwhelmed) → 1 (dominant/in-control) */
    dominance: number;
    /** Internal consistency of the emotional read: 0 → 1 */
    coherence: number;
    /** Affinity to each narrative zone (softmax-normalized, sums to ~1) */
    zoneAffinity: {
        opener: number;
        wasteland: number;
        modern: number;
        resolution: number;
    };
    /** Strongest zone (argmax of zoneAffinity) */
    dominantZone: ZoneType;
    /** Mapped motivation layer (ethically constrained) */
    motivationLayer: MotivationLayer;
    /** Whether ethical constraints suppressed the output */
    suppressed: boolean;
    /** Timestamp of this reading */
    timestamp: number;
}

// ============= EMOTION → VECTOR MAPPING =============

/**
 * Pre-computed emotional vectors for each VLM emotion keyword.
 * Based on established affective science (Russell circumplex model).
 */
const EMOTION_VECTORS: Record<string, { valence: number; arousal: number; dominance: number }> = {
    // High valence, low arousal
    peaceful:    { valence:  0.8, arousal: 0.15, dominance: 0.5 },
    serene:      { valence:  0.85, arousal: 0.1, dominance: 0.55 },
    intimate:    { valence:  0.6, arousal: 0.2, dominance: 0.4 },

    // High valence, high arousal
    joyful:      { valence:  0.9, arousal: 0.8, dominance: 0.7 },
    triumphant:  { valence:  0.95, arousal: 0.9, dominance: 0.95 },
    energetic:   { valence:  0.5, arousal: 0.85, dominance: 0.6 },
    hopeful:     { valence:  0.7, arousal: 0.5, dominance: 0.6 },

    // Low valence, low arousal
    melancholic: { valence: -0.5, arousal: 0.2, dominance: 0.2 },
    somber:      { valence: -0.4, arousal: 0.15, dominance: 0.3 },

    // Low valence, high arousal
    tense:       { valence: -0.6, arousal: 0.8, dominance: 0.4 },
    fearful:     { valence: -0.8, arousal: 0.85, dominance: 0.15 },
    chaotic:     { valence: -0.5, arousal: 0.95, dominance: 0.2 },
    ominous:     { valence: -0.7, arousal: 0.6, dominance: 0.3 },

    // Mid valence
    mysterious:  { valence:  0.0, arousal: 0.5, dominance: 0.4 },
    neutral:     { valence:  0.0, arousal: 0.3, dominance: 0.5 },
};

/**
 * Zone affinity profiles for each emotion.
 * These define how strongly each emotion maps to each narrative zone.
 */
const EMOTION_ZONE_AFFINITY: Record<string, EmotionalVector["zoneAffinity"]> = {
    // OPENER-leaning: intimate, hopeful, serene, neutral
    intimate:    { opener: 0.7, wasteland: 0.05, modern: 0.1,  resolution: 0.15 },
    hopeful:     { opener: 0.5, wasteland: 0.05, modern: 0.15, resolution: 0.3 },
    serene:      { opener: 0.35, wasteland: 0.0,  modern: 0.05, resolution: 0.6 },
    neutral:     { opener: 0.4, wasteland: 0.1,  modern: 0.35, resolution: 0.15 },

    // WASTELAND-leaning: tense, fearful, chaotic, ominous, melancholic, somber
    tense:       { opener: 0.05, wasteland: 0.7, modern: 0.15, resolution: 0.1 },
    fearful:     { opener: 0.05, wasteland: 0.8, modern: 0.1,  resolution: 0.05 },
    chaotic:     { opener: 0.0,  wasteland: 0.75, modern: 0.2, resolution: 0.05 },
    ominous:     { opener: 0.05, wasteland: 0.7, modern: 0.15, resolution: 0.1 },
    melancholic: { opener: 0.15, wasteland: 0.5, modern: 0.1,  resolution: 0.25 },
    somber:      { opener: 0.15, wasteland: 0.45, modern: 0.1, resolution: 0.3 },

    // MODERN_WORLD-leaning: energetic, mysterious
    energetic:   { opener: 0.1, wasteland: 0.15, modern: 0.6,  resolution: 0.15 },
    mysterious:  { opener: 0.15, wasteland: 0.25, modern: 0.45, resolution: 0.15 },

    // RESOLUTION-leaning: peaceful, triumphant, joyful
    peaceful:    { opener: 0.2, wasteland: 0.0,  modern: 0.05, resolution: 0.75 },
    triumphant:  { opener: 0.1, wasteland: 0.05, modern: 0.15, resolution: 0.7 },
    joyful:      { opener: 0.15, wasteland: 0.0,  modern: 0.2, resolution: 0.65 },
};

// ============= VECTOR COMPUTATION =============

/**
 * Convert a VLM sentiment output into an EmotionalVector.
 */
export function computeEmotionalVector(
    sentiment: VLMSentimentOutput,
    prevVector?: EmotionalVector,
): EmotionalVector {
    const emotion = sentiment.emotion;
    const base = EMOTION_VECTORS[emotion] || EMOTION_VECTORS.neutral;
    const affinity = EMOTION_ZONE_AFFINITY[emotion] || EMOTION_ZONE_AFFINITY.neutral;

    // Scale by VLM intensity
    const valence = base.valence * sentiment.intensity;
    const arousal = base.arousal * sentiment.intensity;
    const dominance = base.dominance * sentiment.intensity;

    // Modulate zone affinity by visual cues
    const modulated = modulateByVisualCues(affinity, sentiment.visualCues);

    // Find dominant zone
    const dominantZone = argmaxZone(modulated);

    // Map to motivation layer (ethically constrained)
    const motivationLayer = vectorToMotivation(valence, arousal, dominance);

    // Ethical suppression check
    const suppressed = motivationLayer === MotivationLayer.SOCIAL
        || motivationLayer === MotivationLayer.PRESTIGE;

    // Coherence: how much the visual cues support the detected emotion
    const coherence = computeCoherence(sentiment);

    return {
        valence,
        arousal,
        dominance,
        coherence,
        zoneAffinity: modulated,
        dominantZone,
        motivationLayer: suppressed ? MotivationLayer.COGNITIVE : motivationLayer,
        suppressed,
        timestamp: Date.now(),
    };
}

/**
 * Convert a SentimentArcPoint (from the engine) into an EmotionalVector.
 */
export function arcPointToVector(point: SentimentArcPoint): EmotionalVector {
    const base = EMOTION_VECTORS[point.emotion] || EMOTION_VECTORS.neutral;
    const affinity = EMOTION_ZONE_AFFINITY[point.emotion] || EMOTION_ZONE_AFFINITY.neutral;

    return {
        valence: base.valence * point.intensity,
        arousal: base.arousal * point.intensity,
        dominance: base.dominance * point.intensity,
        coherence: point.confidence,
        zoneAffinity: affinity,
        dominantZone: point.zone,
        motivationLayer: point.motivationLayer,
        suppressed: false,
        timestamp: point.timestamp,
    };
}

// ============= EMA SMOOTHING =============

/**
 * Exponential Moving Average smoothing for EmotionalVectors.
 * Prevents visual flicker in the overlay by smoothing transitions.
 *
 * α = 0.3 recommended (responsive but stable).
 * Lower α = smoother, slower to react.
 * Higher α = more responsive, more jittery.
 */
export function smoothVector(
    current: EmotionalVector,
    previous: EmotionalVector,
    alpha: number = 0.3,
): EmotionalVector {
    const lerp = (a: number, b: number) => alpha * a + (1 - alpha) * b;

    return {
        valence: lerp(current.valence, previous.valence),
        arousal: lerp(current.arousal, previous.arousal),
        dominance: lerp(current.dominance, previous.dominance),
        coherence: lerp(current.coherence, previous.coherence),
        zoneAffinity: {
            opener: lerp(current.zoneAffinity.opener, previous.zoneAffinity.opener),
            wasteland: lerp(current.zoneAffinity.wasteland, previous.zoneAffinity.wasteland),
            modern: lerp(current.zoneAffinity.modern, previous.zoneAffinity.modern),
            resolution: lerp(current.zoneAffinity.resolution, previous.zoneAffinity.resolution),
        },
        // These don't get smoothed - they're discrete
        dominantZone: current.dominantZone,
        motivationLayer: current.motivationLayer,
        suppressed: current.suppressed,
        timestamp: current.timestamp,
    };
}

/**
 * Compute Euclidean distance between two emotional vectors.
 * Useful for detecting significant emotional shifts.
 */
export function vectorDistance(a: EmotionalVector, b: EmotionalVector): number {
    return Math.sqrt(
        Math.pow(a.valence - b.valence, 2) +
        Math.pow(a.arousal - b.arousal, 2) +
        Math.pow(a.dominance - b.dominance, 2)
    );
}

// ============= PRIVATE HELPERS =============

function modulateByVisualCues(
    base: EmotionalVector["zoneAffinity"],
    cues: VLMSentimentOutput["visualCues"],
): EmotionalVector["zoneAffinity"] {
    const result = { ...base };

    // Color temperature affects zone affinity
    if (cues.colorTemperature === "warm") {
        result.opener += 0.05;
        result.resolution += 0.05;
        result.wasteland -= 0.05;
    } else if (cues.colorTemperature === "cool") {
        result.wasteland += 0.05;
        result.modern += 0.03;
        result.resolution -= 0.05;
    }

    // Lighting
    if (cues.lighting === "dramatic") {
        result.wasteland += 0.05;
    } else if (cues.lighting === "bright") {
        result.modern += 0.03;
        result.resolution += 0.03;
    } else if (cues.lighting === "dim") {
        result.opener += 0.05;
        result.wasteland += 0.03;
    }

    // Movement
    if (cues.movement === "chaotic" || cues.movement === "fast") {
        result.wasteland += 0.05;
        result.modern += 0.03;
        result.resolution -= 0.05;
    } else if (cues.movement === "static" || cues.movement === "slow") {
        result.opener += 0.03;
        result.resolution += 0.03;
    }

    // Normalize to sum to ~1
    const total = result.opener + result.wasteland + result.modern + result.resolution;
    if (total > 0) {
        result.opener /= total;
        result.wasteland /= total;
        result.modern /= total;
        result.resolution /= total;
    }

    return result;
}

function argmaxZone(affinity: EmotionalVector["zoneAffinity"]): ZoneType {
    const entries: [string, number][] = [
        ["opener", affinity.opener],
        ["wasteland", affinity.wasteland],
        ["modern", affinity.modern],
        ["resolution", affinity.resolution],
    ];
    entries.sort((a, b) => b[1] - a[1]);
    const zoneMap: Record<string, ZoneType> = {
        opener: ZoneType.OPENER,
        wasteland: ZoneType.WASTELAND,
        modern: ZoneType.MODERN_WORLD,
        resolution: ZoneType.RESOLUTION,
    };
    return zoneMap[entries[0][0]] || ZoneType.UNKNOWN;
}

function vectorToMotivation(valence: number, arousal: number, dominance: number): MotivationLayer {
    // Map VAD space to motivation layers (ethically safe subset)
    if (arousal > 0.6 && dominance < 0.3) return MotivationLayer.PRIMITIVE;      // High arousal, low control = survival
    if (valence > 0.3 && arousal < 0.4) return MotivationLayer.TRANSCENDENT;     // Pleasant, calm = transcendent
    if (Math.abs(valence) < 0.3 && arousal > 0.3) return MotivationLayer.COGNITIVE; // Neutral valence, active = curious
    if (valence < -0.3 && dominance > 0.5) return MotivationLayer.SELF_IMAGE;    // Negative but in control = identity crisis
    return MotivationLayer.COGNITIVE; // Default safe layer
}

function computeCoherence(sentiment: VLMSentimentOutput): number {
    let score = sentiment.confidence;

    // Boost coherence if visual cues align with emotion
    const emotion = sentiment.emotion;
    const cues = sentiment.visualCues;

    // Warm colors + peaceful/hopeful/joyful = coherent
    if (cues.colorTemperature === "warm" && ["peaceful", "hopeful", "joyful", "intimate"].includes(emotion)) {
        score += 0.1;
    }
    // Cool colors + tense/fearful/ominous = coherent
    if (cues.colorTemperature === "cool" && ["tense", "fearful", "ominous", "somber"].includes(emotion)) {
        score += 0.1;
    }
    // Fast movement + energetic/chaotic = coherent
    if ((cues.movement === "fast" || cues.movement === "chaotic") && ["energetic", "chaotic", "tense"].includes(emotion)) {
        score += 0.1;
    }
    // Static/slow + peaceful/serene/intimate = coherent
    if ((cues.movement === "static" || cues.movement === "slow") && ["peaceful", "serene", "intimate", "somber"].includes(emotion)) {
        score += 0.1;
    }

    return Math.min(1, score);
}
