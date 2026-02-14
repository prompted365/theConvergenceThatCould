/**
 * Overlay Controller
 *
 * Manages the togglable real-time sentiment overlay.
 * Three modes, three use cases, one system:
 *
 * MODES:
 *   "radar"   — Emotional Radar (radial with 4 zone quadrants, moving dot)
 *   "veil"    — Sentiment Heat Veil (semi-transparent color wash)
 *   "hud"     — HUD Strip (professional metrics bar)
 *
 * USE CASES:
 *   Creator Tool   — Full HUD for editing decisions
 *   Live Broadcast — Minimal veil or radar for audience
 *   Governance     — HUD + ethical constraint status
 *
 * The controller is UI-framework-agnostic. It emits OverlayState objects
 * that any renderer (React, Canvas, TUI, WebGL) can consume.
 */

import { ZoneType, MotivationLayer } from "../narrative-fusion-core/types.js";
import type { EmotionalVector } from "./emotional-vector.js";
import { smoothVector, vectorDistance } from "./emotional-vector.js";

// ============= OVERLAY TYPES =============

export type OverlayMode = "radar" | "veil" | "hud";
export type OverlayPurpose = "creator" | "broadcast" | "governance";

export interface OverlayConfig {
    /** Initial visibility */
    visible?: boolean;
    /** Display mode */
    mode?: OverlayMode;
    /** Use case context */
    purpose?: OverlayPurpose;
    /** EMA smoothing alpha (0-1, default 0.3) */
    smoothingAlpha?: number;
    /** Minimum vector distance to trigger re-render (prevents micro-jitter) */
    renderThreshold?: number;
    /** Opacity of the overlay (0-1) */
    opacity?: number;
    /** Position on screen */
    position?: "top-left" | "top-right" | "bottom-left" | "bottom-right" | "center";
}

/** Zone color palette — the visual language of narrative */
export const ZONE_COLORS: Record<string, { primary: string; secondary: string; glow: string }> = {
    [ZoneType.OPENER]:       { primary: "#4A90D9", secondary: "#2C5F8A", glow: "rgba(74, 144, 217, 0.3)" },   // Blue
    [ZoneType.WASTELAND]:    { primary: "#D94A4A", secondary: "#8A2C2C", glow: "rgba(217, 74, 74, 0.3)" },    // Red
    [ZoneType.MODERN_WORLD]: { primary: "#E8E8E8", secondary: "#B0B0B0", glow: "rgba(232, 232, 232, 0.3)" },  // White
    [ZoneType.RESOLUTION]:     { primary: "#D4AA4A", secondary: "#8A7030", glow: "rgba(212, 170, 74, 0.3)" },   // Gold
    [ZoneType.UNKNOWN]:      { primary: "#808080", secondary: "#505050", glow: "rgba(128, 128, 128, 0.2)" },  // Gray
    [ZoneType.CUSTOM]:       { primary: "#9B59B6", secondary: "#6C3483", glow: "rgba(155, 89, 182, 0.3)" },   // Purple
};

/**
 * The full state snapshot emitted to any UI renderer.
 * Contains everything needed to draw the overlay in any mode.
 */
export interface OverlayState {
    // ---- Visibility ----
    visible: boolean;
    mode: OverlayMode;
    purpose: OverlayPurpose;
    opacity: number;
    position: OverlayConfig["position"];

    // ---- Emotional Vector (smoothed) ----
    vector: EmotionalVector;
    /** Raw (unsmoothed) vector for precise readings */
    rawVector: EmotionalVector;

    // ---- Zone ----
    zone: ZoneType;
    zoneColor: { primary: string; secondary: string; glow: string };
    zoneTransitionActive: boolean;

    // ---- Metrics (for HUD mode) ----
    metrics: {
        valence: { value: number; bar: number; label: string };
        arousal: { value: number; bar: number; label: string };
        dominance: { value: number; bar: number; label: string };
        coherence: { value: number; bar: number; label: string };
        zone: { name: string; confidence: number };
        motivation: { layer: string; safe: boolean };
    };

    // ---- Radar (for radar mode) ----
    radar: {
        /** Dot position: x,y in [-1, 1] space */
        dotX: number;
        dotY: number;
        /** Trail of recent positions for motion trace */
        trail: Array<{ x: number; y: number; age: number }>;
        /** Quadrant intensities for the radar background */
        quadrants: {
            opener: number;
            wasteland: number;
            modern: number;
            resolution: number;
        };
    };

    // ---- Veil (for veil mode) ----
    veil: {
        /** RGBA color for the full-screen wash */
        color: string;
        /** Intensity of the wash (0-1) */
        intensity: number;
        /** Gradient direction based on movement */
        gradientAngle: number;
    };

    // ---- Governance ----
    governance: {
        ethicalStatus: "clear" | "warning" | "suppressed";
        suppressionReason?: string;
        motivationLayer: MotivationLayer;
        constraintViolations: number;
    };

    // ---- Meta ----
    frameCount: number;
    lastUpdateMs: number;
    fps: number;
}

// ============= OVERLAY CONTROLLER =============

type OverlayListener = (state: OverlayState) => void;

export class OverlayController {
    private config: Required<OverlayConfig>;
    private listeners: Set<OverlayListener> = new Set();
    private state: OverlayState;
    private previousVector: EmotionalVector | null = null;
    private radarTrail: Array<{ x: number; y: number; age: number }> = [];
    private frameCount = 0;
    private lastFrameTime = Date.now();
    private fpsSamples: number[] = [];

    constructor(config: OverlayConfig = {}) {
        this.config = {
            visible: config.visible ?? false,
            mode: config.mode ?? "hud",
            purpose: config.purpose ?? "creator",
            smoothingAlpha: config.smoothingAlpha ?? 0.3,
            renderThreshold: config.renderThreshold ?? 0.02,
            opacity: config.opacity ?? 0.85,
            position: config.position ?? "top-right",
        };

        // Initialize with empty state
        const emptyVector: EmotionalVector = {
            valence: 0, arousal: 0, dominance: 0, coherence: 0,
            zoneAffinity: { opener: 0.25, wasteland: 0.25, modern: 0.25, resolution: 0.25 },
            dominantZone: ZoneType.UNKNOWN,
            motivationLayer: MotivationLayer.COGNITIVE,
            suppressed: false,
            timestamp: Date.now(),
        };

        this.state = this.buildState(emptyVector, emptyVector);
    }

    // ============= PUBLIC API =============

    /** Subscribe to state updates */
    subscribe(listener: OverlayListener): () => void {
        this.listeners.add(listener);
        // Immediately emit current state
        listener(this.state);
        return () => this.listeners.delete(listener);
    }

    /** Toggle overlay visibility */
    toggle(): boolean {
        this.config.visible = !this.config.visible;
        this.state = { ...this.state, visible: this.config.visible };
        this.emit();
        return this.config.visible;
    }

    /** Set visibility explicitly */
    setVisible(visible: boolean): void {
        this.config.visible = visible;
        this.state = { ...this.state, visible };
        this.emit();
    }

    /** Switch display mode */
    setMode(mode: OverlayMode): void {
        this.config.mode = mode;
        this.state = { ...this.state, mode };
        this.emit();
    }

    /** Cycle through modes: hud → radar → veil → hud */
    cycleMode(): OverlayMode {
        const order: OverlayMode[] = ["hud", "radar", "veil"];
        const idx = order.indexOf(this.config.mode);
        const next = order[(idx + 1) % order.length];
        this.setMode(next);
        return next;
    }

    /** Set use case context (changes what's shown) */
    setPurpose(purpose: OverlayPurpose): void {
        this.config.purpose = purpose;
        this.state = { ...this.state, purpose };
        this.emit();
    }

    /** Set overlay opacity */
    setOpacity(opacity: number): void {
        this.config.opacity = Math.max(0, Math.min(1, opacity));
        this.state = { ...this.state, opacity: this.config.opacity };
        this.emit();
    }

    /**
     * Feed a new EmotionalVector into the overlay.
     * This is the main ingestion point - called by the sentiment engine on every frame.
     */
    ingest(vector: EmotionalVector): void {
        // EMA smooth
        const smoothed = this.previousVector
            ? smoothVector(vector, this.previousVector, this.config.smoothingAlpha)
            : vector;

        // Check render threshold (skip if change is too small)
        if (this.previousVector && vectorDistance(smoothed, this.previousVector) < this.config.renderThreshold) {
            return;
        }

        this.previousVector = smoothed;
        this.frameCount++;

        // Calculate FPS
        const now = Date.now();
        const delta = now - this.lastFrameTime;
        this.lastFrameTime = now;
        this.fpsSamples.push(delta);
        if (this.fpsSamples.length > 30) this.fpsSamples.shift();
        const avgDelta = this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length;

        // Update radar trail
        this.updateRadarTrail(smoothed);

        // Build and emit new state
        this.state = {
            ...this.buildState(smoothed, vector),
            frameCount: this.frameCount,
            lastUpdateMs: delta,
            fps: avgDelta > 0 ? Math.round(1000 / avgDelta) : 0,
        };
        this.emit();
    }

    /** Get current state snapshot (for polling instead of subscribing) */
    getState(): OverlayState {
        return this.state;
    }

    /** Get current config */
    getConfig(): Required<OverlayConfig> {
        return { ...this.config };
    }

    // ============= PRIVATE =============

    private buildState(smoothed: EmotionalVector, raw: EmotionalVector): OverlayState {
        const zone = smoothed.dominantZone;
        const zoneColor = ZONE_COLORS[zone] || ZONE_COLORS[ZoneType.UNKNOWN];

        return {
            visible: this.config.visible,
            mode: this.config.mode,
            purpose: this.config.purpose,
            opacity: this.config.opacity,
            position: this.config.position,

            vector: smoothed,
            rawVector: raw,

            zone,
            zoneColor,
            zoneTransitionActive: raw.dominantZone !== smoothed.dominantZone,

            metrics: {
                valence: {
                    value: smoothed.valence,
                    bar: (smoothed.valence + 1) / 2, // Normalize -1..1 to 0..1
                    label: smoothed.valence > 0.3 ? "Positive" : smoothed.valence < -0.3 ? "Negative" : "Neutral",
                },
                arousal: {
                    value: smoothed.arousal,
                    bar: smoothed.arousal,
                    label: smoothed.arousal > 0.6 ? "High" : smoothed.arousal < 0.3 ? "Low" : "Medium",
                },
                dominance: {
                    value: smoothed.dominance,
                    bar: smoothed.dominance,
                    label: smoothed.dominance > 0.6 ? "In Control" : smoothed.dominance < 0.3 ? "Overwhelmed" : "Balanced",
                },
                coherence: {
                    value: smoothed.coherence,
                    bar: smoothed.coherence,
                    label: smoothed.coherence > 0.7 ? "Strong" : smoothed.coherence < 0.4 ? "Weak" : "Moderate",
                },
                zone: {
                    name: zone,
                    confidence: smoothed.zoneAffinity[
                        zone === ZoneType.OPENER ? "opener"
                        : zone === ZoneType.WASTELAND ? "wasteland"
                        : zone === ZoneType.MODERN_WORLD ? "modern"
                        : "resolution"
                    ] || 0,
                },
                motivation: {
                    layer: smoothed.motivationLayer,
                    safe: !smoothed.suppressed,
                },
            },

            radar: {
                // Map valence → X, arousal → Y
                dotX: smoothed.valence,
                dotY: smoothed.arousal * 2 - 1, // 0..1 → -1..1
                trail: this.radarTrail.slice(-20),
                quadrants: smoothed.zoneAffinity,
            },

            veil: {
                color: this.computeVeilColor(smoothed),
                intensity: smoothed.arousal * 0.4 + smoothed.coherence * 0.2,
                gradientAngle: this.computeGradientAngle(smoothed),
            },

            governance: {
                ethicalStatus: smoothed.suppressed
                    ? "suppressed"
                    : smoothed.coherence < 0.3
                        ? "warning"
                        : "clear",
                suppressionReason: smoothed.suppressed
                    ? `Blocked: ${smoothed.motivationLayer} layer detected`
                    : undefined,
                motivationLayer: smoothed.motivationLayer,
                constraintViolations: smoothed.suppressed ? 1 : 0,
            },

            frameCount: this.frameCount,
            lastUpdateMs: 0,
            fps: 0,
        };
    }

    private updateRadarTrail(vector: EmotionalVector): void {
        this.radarTrail.push({
            x: vector.valence,
            y: vector.arousal * 2 - 1,
            age: 0,
        });

        // Age existing points and prune old ones
        this.radarTrail = this.radarTrail
            .map((p) => ({ ...p, age: p.age + 1 }))
            .filter((p) => p.age < 30);
    }

    private computeVeilColor(vector: EmotionalVector): string {
        const colors = ZONE_COLORS[vector.dominantZone] || ZONE_COLORS[ZoneType.UNKNOWN];
        // Parse hex to RGB, apply opacity based on intensity
        const hex = colors.primary;
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        const a = Math.max(0.05, Math.min(0.25, vector.arousal * 0.3));
        return `rgba(${r}, ${g}, ${b}, ${a})`;
    }

    private computeGradientAngle(vector: EmotionalVector): number {
        // Map valence + arousal to a gradient angle
        const angle = Math.atan2(vector.arousal, vector.valence) * (180 / Math.PI);
        return (angle + 360) % 360;
    }

    private emit(): void {
        for (const listener of this.listeners) {
            listener(this.state);
        }
    }
}

// ============= SINGLETON =============

let overlayInstance: OverlayController | null = null;

export function getOverlayController(config?: OverlayConfig): OverlayController {
    if (!overlayInstance) {
        overlayInstance = new OverlayController(config);
    }
    return overlayInstance;
}

// ============= TEXT RENDERER (for TUI/CLI) =============

/**
 * Render overlay state as ANSI text for terminal display.
 * Used by the TUI and as a fallback renderer.
 */
export function renderOverlayText(state: OverlayState): string {
    if (!state.visible) return "";

    const m = state.metrics;
    const bar = (val: number, width: number = 12) => {
        const filled = Math.round(val * width);
        return "\u2588".repeat(filled) + "\u2591".repeat(width - filled);
    };

    const lines: string[] = [];

    if (state.mode === "hud" || state.purpose === "governance") {
        lines.push(`ZONE      ${m.zone.name.toUpperCase()} (${(m.zone.confidence * 100).toFixed(0)}%)`);
        lines.push(`VALENCE   ${bar(m.valence.bar)} ${m.valence.value.toFixed(2)} ${m.valence.label}`);
        lines.push(`AROUSAL   ${bar(m.arousal.bar)} ${m.arousal.value.toFixed(2)} ${m.arousal.label}`);
        lines.push(`DOMINANCE ${bar(m.dominance.bar)} ${m.dominance.value.toFixed(2)} ${m.dominance.label}`);
        lines.push(`COHERENCE ${bar(m.coherence.bar)} ${m.coherence.value.toFixed(2)} ${m.coherence.label}`);
        lines.push(`MOTIVE    ${m.motivation.layer} ${m.motivation.safe ? "(safe)" : "(BLOCKED)"}`);
    }

    if (state.purpose === "governance") {
        lines.push(`ETHICAL   ${state.governance.ethicalStatus.toUpperCase()}`);
        if (state.governance.suppressionReason) {
            lines.push(`WARNING   ${state.governance.suppressionReason}`);
        }
    }

    lines.push(`FPS ${state.fps} | Frame #${state.frameCount}`);

    return lines.join("\n");
}
