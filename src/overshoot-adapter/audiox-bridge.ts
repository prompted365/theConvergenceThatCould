/**
 * AudioX Bridge
 *
 * Couples the real-time sentiment system to AudioX for sonic mood response.
 * When the emotional state shifts zones, AudioX can respond with matching audio —
 * crossfades, ambient layers, dynamic accents.
 *
 * THREE ACTIVATION MODES:
 *
 *   "passive"  — No audio response. Sentiment overlay only.
 *   "reactive" — AudioX responds to zone transitions with crossfade triggers.
 *   "modulate" — Continuous modulation: emotional vector drives audio parameters
 *                in real-time (experimental, behind feature flag).
 *
 * ACTIVATION RULES (environment-optimal):
 *   - Only fires when zone transition is confirmed (N consecutive readings)
 *   - Respects ethical constraints (no audio on suppressed vectors)
 *   - Debounces rapid transitions (min interval between triggers)
 *   - Only active when coherence > threshold (don't react to noise)
 */

import { ZoneType, MotivationLayer } from "../narrative-fusion-core/types.js";
import type { NarrativeSignal, NarrativeGrammar } from "../narrative-fusion-core/types.js";
import type { EmotionalVector } from "./emotional-vector.js";
import type { SentimentArc } from "./sentiment-engine.js";
import {
    ZONE_CROSSFADE_MATRIX,
    type ZoneCrossfadeSpec,
    type CrossfadeCurveType,
} from "../narrative-fusion-core/audio/zone-crossfades.js";

// ============= TYPES =============

export type AudioXActivationMode = "passive" | "reactive" | "modulate";

export interface AudioXBridgeConfig {
    /** Activation mode */
    mode?: AudioXActivationMode;
    /** Minimum coherence to trigger any audio response (0-1) */
    minCoherence?: number;
    /** Minimum time between audio triggers (ms) */
    debounceMs?: number;
    /** Modulation depth: how much the emotional vector affects audio params (0-1) */
    modulationDepth?: number;
    /** Volume ceiling for generated audio (dB, negative) */
    maxVolume?: number;
    /** Callback: fired when a crossfade should be triggered */
    onCrossfadeTrigger?: (trigger: CrossfadeTrigger) => void;
    /** Callback: fired on continuous modulation updates */
    onModulationUpdate?: (params: ModulationParams) => void;
    /** Callback: fired when a NarrativeSignal is generated for the pipeline */
    onNarrativeSignal?: (signal: NarrativeSignal) => void;
}

export interface CrossfadeTrigger {
    fromZone: ZoneType;
    toZone: ZoneType;
    crossfadeSpec: ZoneCrossfadeSpec;
    emotionalVector: EmotionalVector;
    sentimentArc: SentimentArc;
    narrativeShift: string;
    /** Generated grammar for AudioX to realize */
    grammar: NarrativeGrammar;
    timestamp: number;
}

export interface ModulationParams {
    /** Background layer volume modulation (dB offset from base) */
    backgroundVolumeOffset: number;
    /** Midground density multiplier (0.5-2.0) */
    midgroundDensity: number;
    /** Foreground intensity (0-1) */
    foregroundIntensity: number;
    /** Spatial width modulation (0-1) */
    spatialWidth: number;
    /** Tempo modifier (0.5 = half speed, 2.0 = double speed) */
    tempoModifier: number;
    /** Tension level (maps to harmonic dissonance) */
    tension: number;
    /** Warmth level (maps to timbral brightness) */
    warmth: number;
    /** Active zone */
    zone: ZoneType;
    timestamp: number;
}

// ============= BRIDGE =============

const DEFAULT_BRIDGE_CONFIG: Required<Omit<AudioXBridgeConfig, "onCrossfadeTrigger" | "onModulationUpdate" | "onNarrativeSignal">> = {
    mode: "passive",
    minCoherence: 0.4,
    debounceMs: 3000,
    modulationDepth: 0.5,
    maxVolume: -6,
};

export class AudioXBridge {
    private config: Required<Omit<AudioXBridgeConfig, "onCrossfadeTrigger" | "onModulationUpdate" | "onNarrativeSignal">> & AudioXBridgeConfig;
    private lastTriggerTime = 0;
    private lastZone: ZoneType = ZoneType.UNKNOWN;
    private triggerHistory: CrossfadeTrigger[] = [];

    constructor(config: AudioXBridgeConfig = {}) {
        this.config = { ...DEFAULT_BRIDGE_CONFIG, ...config };
    }

    // ============= PUBLIC API =============

    /** Set activation mode */
    setMode(mode: AudioXActivationMode): void {
        this.config.mode = mode;
    }

    /** Get current mode */
    getMode(): AudioXActivationMode {
        return this.config.mode;
    }

    /** Get trigger history */
    getTriggerHistory(): CrossfadeTrigger[] {
        return [...this.triggerHistory];
    }

    /**
     * Process a zone transition from the sentiment engine.
     * Called by the SentimentEngine's onZoneTransition callback.
     *
     * In "reactive" mode: fires a crossfade trigger.
     * In "passive" mode: no-op.
     */
    handleZoneTransition(
        fromZone: ZoneType,
        toZone: ZoneType,
        arc: SentimentArc,
        vector: EmotionalVector,
    ): CrossfadeTrigger | null {
        if (this.config.mode === "passive") return null;

        // Ethical constraint: don't generate audio for suppressed vectors
        if (vector.suppressed) return null;

        // Coherence gate: don't react to noisy readings
        if (arc.coherence < this.config.minCoherence) return null;

        // Debounce: don't fire too rapidly
        const now = Date.now();
        if (now - this.lastTriggerTime < this.config.debounceMs) return null;

        // Look up the crossfade spec from the zone crossfade matrix
        const key = `${fromZone}→${toZone}`;
        const crossfadeSpec: ZoneCrossfadeSpec = ZONE_CROSSFADE_MATRIX[key] || {
            fromZone,
            toZone,
            duration: 3.0,
            curve: "equal-power" as CrossfadeCurveType,
            parameters: {},
            narrative: `Transition from ${fromZone} to ${toZone}`,
        };

        // Generate grammar from the emotional vector
        const grammar = this.vectorToGrammar(vector, toZone);

        const trigger: CrossfadeTrigger = {
            fromZone,
            toZone,
            crossfadeSpec,
            emotionalVector: vector,
            sentimentArc: arc,
            narrativeShift: crossfadeSpec.narrative,
            grammar,
            timestamp: now,
        };

        this.lastTriggerTime = now;
        this.lastZone = toZone;
        this.triggerHistory.push(trigger);
        if (this.triggerHistory.length > 50) this.triggerHistory.shift();

        // Fire callback
        this.config.onCrossfadeTrigger?.(trigger);

        return trigger;
    }

    /**
     * Continuous modulation: compute audio parameter offsets from emotional vector.
     * Called on every frame when mode = "modulate".
     *
     * Returns null if mode is not "modulate" or conditions aren't met.
     */
    computeModulation(vector: EmotionalVector): ModulationParams | null {
        if (this.config.mode !== "modulate") return null;
        if (vector.suppressed) return null;
        if (vector.coherence < this.config.minCoherence) return null;

        const depth = this.config.modulationDepth;

        // Map emotional vector dimensions to audio parameters
        const params: ModulationParams = {
            // Background gets quieter when arousal is high (focus shifts to foreground)
            backgroundVolumeOffset: -3 * vector.arousal * depth,

            // Midground density tracks arousal (more active = more layers)
            midgroundDensity: 0.5 + vector.arousal * 1.5 * depth,

            // Foreground intensity follows the overall intensity
            foregroundIntensity: Math.max(0, Math.min(1,
                (Math.abs(vector.valence) * 0.5 + vector.arousal * 0.5) * depth
            )),

            // Spatial width: low dominance = narrow/claustrophobic, high = wide/open
            spatialWidth: 0.3 + vector.dominance * 0.7 * depth,

            // Tempo: arousal drives tempo, dominance stabilizes it
            tempoModifier: 0.7 + vector.arousal * 0.6 * depth,

            // Tension: negative valence + high arousal = tension
            tension: Math.max(0, (-vector.valence * 0.5 + vector.arousal * 0.5) * depth),

            // Warmth: positive valence = warm timbre, negative = cold/harsh
            warmth: (vector.valence + 1) / 2 * depth,

            zone: vector.dominantZone,
            timestamp: Date.now(),
        };

        this.config.onModulationUpdate?.(params);
        return params;
    }

    /**
     * Generate a full NarrativeSignal from a crossfade trigger.
     * Feeds into the narrative-fusion-core pipeline for AudioX generation.
     */
    triggerToNarrativeSignal(trigger: CrossfadeTrigger): NarrativeSignal {
        const signal: NarrativeSignal = {
            id: `audiox-bridge-${trigger.timestamp}-${Math.random().toString(36).slice(2, 8)}`,
            timestamp: new Date(trigger.timestamp),
            source: "audiox" as any,
            type: "audio_generated" as any,
            payload: {
                crossfadeTrigger: trigger.fromZone + "→" + trigger.toZone,
                narrative: trigger.narrativeShift,
                emotionalVector: {
                    valence: trigger.emotionalVector.valence,
                    arousal: trigger.emotionalVector.arousal,
                    dominance: trigger.emotionalVector.dominance,
                },
            },
            metadata: {
                confidence: trigger.emotionalVector.coherence,
                processingStage: "enriched",
                sentiment: trigger.emotionalVector.valence,
                venture: "overshoot-vision",
                topics: [trigger.fromZone, trigger.toZone, "zone-transition"],
            },
            anchors: [
                {
                    id: `zone-from-${trigger.fromZone}`,
                    type: "zone" as any,
                    label: `from:${trigger.fromZone}`,
                    metadata: {},
                },
                {
                    id: `zone-to-${trigger.toZone}`,
                    type: "zone" as any,
                    label: `to:${trigger.toZone}`,
                    metadata: {},
                },
            ],
            narrative: {
                zone: trigger.toZone,
                motivationLayer: trigger.emotionalVector.motivationLayer,
                intent: trigger.narrativeShift,
                constraints: [
                    {
                        type: "ethical",
                        rule: "No SOCIAL/PRESTIGE exploitation in audio response",
                        enforced: true,
                        violationSeverity: "critical",
                    },
                    {
                        type: "aesthetic",
                        rule: `Max volume ${this.config.maxVolume} dB`,
                        enforced: true,
                        violationSeverity: "medium",
                    },
                ],
                emission: {
                    duration: trigger.crossfadeSpec.duration,
                    sampleRate: 44100,
                    channels: 2,
                    format: "wav",
                },
            },
            grammar: trigger.grammar,
        };

        this.config.onNarrativeSignal?.(signal);
        return signal;
    }

    // ============= PRIVATE =============

    /**
     * Generate AudioX grammar from an emotional vector and target zone.
     * This is the creative translation layer — emotion becomes sound design instructions.
     */
    private vectorToGrammar(vector: EmotionalVector, zone: ZoneType): NarrativeGrammar {
        return {
            soundDesign: this.vectorToSoundDesign(vector, zone),
            volumeLayers: {
                background: {
                    level: Math.max(this.config.maxVolume - 12, -24),
                    elements: this.zoneBackgroundElements(zone),
                    density: 0.3 + vector.arousal * 0.3,
                },
                midground: {
                    level: Math.max(this.config.maxVolume - 6, -18),
                    elements: this.zoneMidgroundElements(zone, vector),
                    density: 0.4 + vector.arousal * 0.4,
                },
                foreground: {
                    level: this.config.maxVolume,
                    elements: this.zoneForegroundElements(zone, vector),
                    density: Math.abs(vector.valence) * 0.5 + vector.arousal * 0.5,
                },
            },
            spatial: {
                position: vector.dominance > 0.6 ? "wide" : "center",
                movement: vector.arousal > 0.6 ? "sweep left to right" : "static",
                depth: vector.arousal > 0.5 ? "close" : "mid",
                width: 0.3 + vector.dominance * 0.6,
            },
            narrative: this.vectorToNarrativeBeat(vector, zone),
            exclude: this.zoneExclusions(zone),
        };
    }

    private vectorToSoundDesign(vector: EmotionalVector, zone: ZoneType): string[] {
        const elements: string[] = [];

        // Zone-specific base elements
        const zoneElements: Record<string, string[]> = {
            [ZoneType.OPENER]: ["piano-soft", "ambient-warm", "breath"],
            [ZoneType.WASTELAND]: ["drone-low", "tension-strings", "wind-desolate"],
            [ZoneType.MODERN_WORLD]: ["synth-pulse", "percussion-minimal", "texture-digital"],
            [ZoneType.RESOLUTION]: ["nature-ambient", "strings-warm", "water-gentle"],
        };
        elements.push(...(zoneElements[zone] || ["ambient-neutral"]));

        // Emotion-driven additions
        if (vector.arousal > 0.7) elements.push("percussion-driving");
        if (vector.valence < -0.5) elements.push("dissonance-subtle");
        if (vector.valence > 0.5) elements.push("harmony-major");
        if (vector.dominance > 0.7) elements.push("brass-subtle");

        return elements;
    }

    private zoneBackgroundElements(zone: ZoneType): string[] {
        const map: Record<string, string[]> = {
            [ZoneType.OPENER]: ["room-tone-warm", "ambient-pad"],
            [ZoneType.WASTELAND]: ["wind-howl", "silence-textured"],
            [ZoneType.MODERN_WORLD]: ["city-hum", "electronic-texture"],
            [ZoneType.RESOLUTION]: ["nature-birds", "water-distant"],
        };
        return map[zone] || ["ambient-minimal"];
    }

    private zoneMidgroundElements(zone: ZoneType, vector: EmotionalVector): string[] {
        const base: Record<string, string[]> = {
            [ZoneType.OPENER]: ["harmonic-warm", "chord-gentle"],
            [ZoneType.WASTELAND]: ["harmonic-tension", "rhythm-sparse"],
            [ZoneType.MODERN_WORLD]: ["harmonic-complex", "synth-arpeggio"],
            [ZoneType.RESOLUTION]: ["harmonic-open", "strings-sustained"],
        };
        const elements = base[zone] || ["harmonic-neutral"];
        if (vector.arousal > 0.6) elements.push("rhythm-active");
        return elements;
    }

    private zoneForegroundElements(zone: ZoneType, vector: EmotionalVector): string[] {
        if (Math.abs(vector.valence) < 0.2 && vector.arousal < 0.3) {
            return ["silence"]; // Low emotion = let it breathe
        }

        const base: Record<string, string[]> = {
            [ZoneType.OPENER]: ["melody-intimate", "voice-hum"],
            [ZoneType.WASTELAND]: ["stinger-tension", "impact-distant"],
            [ZoneType.MODERN_WORLD]: ["melody-driving", "synth-lead"],
            [ZoneType.RESOLUTION]: ["melody-soaring", "choir-soft"],
        };
        return base[zone] || ["accent-subtle"];
    }

    private vectorToNarrativeBeat(vector: EmotionalVector, zone: ZoneType): string {
        if (vector.arousal > 0.7 && vector.valence < -0.3) return "crisis-point";
        if (vector.arousal > 0.7 && vector.valence > 0.3) return "triumph-moment";
        if (vector.arousal < 0.3 && vector.valence > 0.3) return "reflection-peace";
        if (vector.arousal < 0.3 && vector.valence < -0.3) return "quiet-despair";

        const zoneBeats: Record<string, string> = {
            [ZoneType.OPENER]: "beginning-warmth",
            [ZoneType.WASTELAND]: "tension-building",
            [ZoneType.MODERN_WORLD]: "complexity-unfolding",
            [ZoneType.RESOLUTION]: "resolution-emerging",
        };
        return zoneBeats[zone] || "neutral-passage";
    }

    private zoneExclusions(zone: ZoneType): string[] {
        const map: Record<string, string[]> = {
            [ZoneType.OPENER]: ["harsh-distortion", "aggressive-drums", "loud-brass"],
            [ZoneType.WASTELAND]: ["upbeat-melody", "cheerful-ukulele", "major-key-resolution"],
            [ZoneType.MODERN_WORLD]: ["organic-nature-only", "complete-silence"],
            [ZoneType.RESOLUTION]: ["dissonance-heavy", "industrial-noise", "aggressive-synth"],
        };
        return map[zone] || [];
    }
}

// ============= SINGLETON =============

let bridgeInstance: AudioXBridge | null = null;

export function getAudioXBridge(config?: AudioXBridgeConfig): AudioXBridge {
    if (!bridgeInstance) {
        bridgeInstance = new AudioXBridge(config);
    }
    return bridgeInstance;
}
