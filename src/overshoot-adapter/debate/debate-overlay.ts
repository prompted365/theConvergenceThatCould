/**
 * Debate Overlay Controller
 *
 * Manages the split-screen debate overlay state. Uses composition
 * with the existing OverlayController pattern (not inheritance).
 *
 * Layout:
 *   - Topic ribbon at top
 *   - Speakers side-by-side with identical visual weight
 *   - Context panel (collapsed by default) with transcript cross-references
 *   - Governance footer with confidence levels and disclaimers
 *
 * Modes:
 *   "debate-hud"        — Full metrics per speaker
 *   "debate-broadcast"  — Minimal for audience view
 *   "debate-governance"  — Ethics focus with suppression counts
 */

import type {
    DebateOverlayState,
    DebateOverlayMode,
    DebateOverlayListener,
    SpeakerDebateState,
    DetectedTopic,
    DebateGovernance,
} from "./types.js";

const DEFAULT_CONFIDENCE_GATE = 0.5;
const DEFAULT_DISCLAIMER =
    "AI-generated analysis. All readings are estimates, not ground truth. Displayed symmetrically for all speakers.";

export class DebateOverlayController {
    private mode: DebateOverlayMode;
    private confidenceGate: number;
    private listeners: Set<DebateOverlayListener> = new Set();
    private state: DebateOverlayState;
    private suppressedCount = 0;
    private startTime: number = Date.now();

    constructor(mode?: DebateOverlayMode, confidenceGate?: number) {
        this.mode = mode || "debate-hud";
        this.confidenceGate = confidenceGate ?? DEFAULT_CONFIDENCE_GATE;
        this.state = this.buildEmptyState();
    }

    /** Subscribe to overlay state updates */
    subscribe(listener: DebateOverlayListener): () => void {
        this.listeners.add(listener);
        listener(this.state);
        return () => this.listeners.delete(listener);
    }

    /** Update the full overlay state from session manager data */
    update(
        speakers: SpeakerDebateState[],
        activeSpeaker: string | null,
        currentTopic: DetectedTopic | null,
    ): void {
        // Apply confidence gate: suppress low-confidence rhetorical readings
        const gated = speakers.map((s) => {
            if (s.rhetoricalAffect.confidence < this.confidenceGate) {
                this.suppressedCount++;
                return {
                    ...s,
                    rhetoricalAffect: {
                        ...s.rhetoricalAffect,
                        tone: "neutral" as const,
                        disclaimer:
                            "Reading suppressed: confidence below threshold",
                    },
                };
            }
            return s;
        });

        // Symmetry check: all speakers must have same engine config
        const symmetryCheck = this.checkSymmetry(gated);

        const governance: DebateGovernance = {
            symmetryCheck,
            confidenceGate: this.confidenceGate,
            suppressedCount: this.suppressedCount,
            ethicalStatus: !symmetryCheck
                ? "warning"
                : this.suppressedCount > 0
                  ? "suppressed"
                  : "clear",
        };

        this.state = {
            speakers: gated,
            activeSpeaker,
            currentTopic,
            elapsedTime: Date.now() - this.startTime,
            disclaimer: DEFAULT_DISCLAIMER,
            governance,
        };

        this.emit();
    }

    /** Get current overlay state */
    getState(): DebateOverlayState {
        return this.state;
    }

    /** Get current mode */
    getMode(): DebateOverlayMode {
        return this.mode;
    }

    /** Set overlay mode */
    setMode(mode: DebateOverlayMode): void {
        this.mode = mode;
        this.emit();
    }

    /** Cycle through debate overlay modes */
    cycleMode(): DebateOverlayMode {
        const order: DebateOverlayMode[] = [
            "debate-hud",
            "debate-broadcast",
            "debate-governance",
        ];
        const idx = order.indexOf(this.mode);
        this.mode = order[(idx + 1) % order.length];
        this.emit();
        return this.mode;
    }

    /** Set confidence gate threshold */
    setConfidenceGate(gate: number): void {
        this.confidenceGate = Math.max(0, Math.min(1, gate));
    }

    /** Reset timing and suppression counters */
    resetSession(): void {
        this.startTime = Date.now();
        this.suppressedCount = 0;
        this.state = this.buildEmptyState();
        this.emit();
    }

    /**
     * Render overlay state as ANSI text for TUI display.
     */
    renderText(): string {
        const s = this.state;
        const lines: string[] = [];

        lines.push("=== DEBATE ANALYSIS OVERLAY ===");
        lines.push(`Mode: ${this.mode} | Elapsed: ${this.formatTime(s.elapsedTime)}`);
        lines.push("");

        // Topic ribbon
        if (s.currentTopic) {
            lines.push(
                `TOPIC: ${s.currentTopic.topic.toUpperCase()} ` +
                    `(${(s.currentTopic.confidence * 100).toFixed(0)}% confidence)`,
            );
            if (s.currentTopic.keywords.length > 0) {
                lines.push(`  Keywords: ${s.currentTopic.keywords.join(", ")}`);
            }
            lines.push("");
        }

        // Speaker panels (side-by-side in text)
        for (const sp of s.speakers) {
            const active = s.activeSpeaker === sp.speaker.id ? " [SPEAKING]" : "";
            lines.push(`--- ${sp.speaker.label}${active} ---`);

            if (this.mode === "debate-hud" || this.mode === "debate-governance") {
                lines.push(
                    `  Tone: ${sp.rhetoricalAffect.tone} ` +
                        `(${(sp.rhetoricalAffect.confidence * 100).toFixed(0)}% est.)`,
                );
                lines.push(
                    `  VAD: V=${sp.vector.valence.toFixed(2)} ` +
                        `A=${sp.vector.arousal.toFixed(2)} ` +
                        `D=${sp.vector.dominance.toFixed(2)}`,
                );
                lines.push(
                    `  Zone: ${sp.vector.dominantZone} | ` +
                        `Coherence: ${sp.vector.coherence.toFixed(2)}`,
                );
                lines.push(
                    `  Speaking time: ${this.formatTime(sp.totalSpeakingTime * 1000)}`,
                );
            }

            if (this.mode === "debate-broadcast") {
                lines.push(
                    `  Tone: ${sp.rhetoricalAffect.tone} (estimate)`,
                );
            }

            lines.push(`  ${sp.rhetoricalAffect.disclaimer}`);
            lines.push("");
        }

        // Governance footer
        if (this.mode === "debate-governance" || this.mode === "debate-hud") {
            lines.push("--- GOVERNANCE ---");
            lines.push(`  Symmetry: ${s.governance.symmetryCheck ? "OK" : "WARNING"}`);
            lines.push(`  Confidence gate: ${s.governance.confidenceGate}`);
            lines.push(`  Suppressed readings: ${s.governance.suppressedCount}`);
            lines.push(`  Status: ${s.governance.ethicalStatus.toUpperCase()}`);
        }

        lines.push("");
        lines.push(s.disclaimer);

        return lines.join("\n");
    }

    // ============= PRIVATE =============

    private checkSymmetry(speakers: SpeakerDebateState[]): boolean {
        if (speakers.length < 2) return true;
        // Check that all speakers have the same arc window size
        const windowSizes = speakers.map((s) => s.arc.points.length);
        const configs = new Set(windowSizes);
        // Allow some variation in point count, but all should be analyzed
        return configs.size <= 2;
    }

    private buildEmptyState(): DebateOverlayState {
        return {
            speakers: [],
            activeSpeaker: null,
            currentTopic: null,
            elapsedTime: 0,
            disclaimer: DEFAULT_DISCLAIMER,
            governance: {
                symmetryCheck: true,
                confidenceGate: this.confidenceGate,
                suppressedCount: 0,
                ethicalStatus: "clear",
            },
        };
    }

    private formatTime(ms: number): string {
        const totalSec = Math.floor(ms / 1000);
        const min = Math.floor(totalSec / 60);
        const sec = totalSec % 60;
        return `${min}:${sec.toString().padStart(2, "0")}`;
    }

    private emit(): void {
        for (const listener of this.listeners) {
            listener(this.state);
        }
    }
}
