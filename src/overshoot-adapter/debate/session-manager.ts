/**
 * Debate Session Manager
 *
 * Orchestrates the full debate analysis pipeline:
 *   - Creates per-speaker SentimentEngine instances (reuses existing class)
 *   - Routes VLM results to the correct speaker's engine via SpeakerTracker
 *   - Manages TopicDetector, DebateContextCache, DebateOverlayController
 *   - Enforces symmetry: identical config for all speaker engines
 *
 * Data flow:
 *   VLM result → SpeakerTracker → per-speaker SentimentEngine
 *             → TopicDetector → DebateContextCache cross-ref
 *             → DebateOverlayController → DebateOverlayState → subscribers
 */

import { SentimentEngine } from "../sentiment-engine.js";
import { computeEmotionalVector } from "../emotional-vector.js";
import type { EmotionalVector } from "../emotional-vector.js";
import type { AnalysisResult } from "../types.js";
import { ZoneType, MotivationLayer } from "../../narrative-fusion-core/types.js";

import { SpeakerTracker } from "./speaker-tracker.js";
import { TopicDetector } from "./topic-detector.js";
import { DebateContextCache } from "./context-cache.js";
import { DebateOverlayController } from "./debate-overlay.js";
import type {
    DebateSessionConfig,
    DebateSpeaker,
    SpeakerDebateState,
    RhetoricalAffect,
    DebateOverlayState,
    DebateOverlayListener,
} from "./types.js";

/** Default disclaimer for all rhetorical affect readings */
const RHETORICAL_DISCLAIMER = "AI-generated rhetorical tone estimate";

/** Map emotion keywords to rhetorical tone */
const EMOTION_TO_RHETORIC: Record<string, RhetoricalAffect["tone"]> = {
    tense: "defensive",
    fearful: "defensive",
    ominous: "aggressive",
    chaotic: "aggressive",
    energetic: "passionate",
    triumphant: "assertive",
    hopeful: "passionate",
    peaceful: "conciliatory",
    serene: "measured",
    intimate: "conciliatory",
    joyful: "passionate",
    melancholic: "measured",
    somber: "measured",
    mysterious: "evasive",
    neutral: "neutral",
};

export class DebateSessionManager {
    private running = false;
    private config: Required<DebateSessionConfig>;

    // Sub-systems
    private speakerTracker: SpeakerTracker;
    private topicDetector: TopicDetector;
    private contextCache: DebateContextCache;
    private overlayController: DebateOverlayController;

    // Per-speaker sentiment engines (symmetrical config)
    private speakerEngines: Map<string, SentimentEngine> = new Map();
    private speakerStates: Map<string, SpeakerDebateState> = new Map();
    private speakingTimers: Map<string, number> = new Map();

    constructor() {
        this.config = {
            speakers: [],
            transcriptPath: "",
            confidenceGate: 0.5,
            sentimentWindowSize: 30,
            overlayMode: "debate-hud",
            analysisPreset: "debate_rhetorical_affect",
        };

        this.speakerTracker = new SpeakerTracker();
        this.contextCache = new DebateContextCache();
        this.topicDetector = new TopicDetector(this.contextCache);
        this.overlayController = new DebateOverlayController(
            this.config.overlayMode,
            this.config.confidenceGate,
        );

        // Wire speaker change events
        this.speakerTracker.onSpeakerChange((_prev, next) => {
            this.ensureSpeakerEngine(next);
        });
    }

    /** Whether a debate session is currently running */
    isRunning(): boolean {
        return this.running;
    }

    /**
     * Start a debate analysis session.
     * Pre-registers speakers, loads transcript cache, resets state.
     */
    async startDebate(config?: Partial<DebateSessionConfig>): Promise<void> {
        if (this.running) {
            throw new Error("Debate session already running. Call stopDebate() first.");
        }

        // Merge config
        this.config = { ...this.config, ...config } as Required<DebateSessionConfig>;
        this.overlayController = new DebateOverlayController(
            this.config.overlayMode,
            this.config.confidenceGate,
        );
        this.topicDetector = new TopicDetector(this.contextCache);

        // Load transcript cache
        if (this.config.transcriptPath) {
            await this.contextCache.loadTranscripts(this.config.transcriptPath);
        }

        // Pre-register speakers
        for (const name of this.config.speakers) {
            const speaker = this.speakerTracker.assignSpeaker(name);
            this.ensureSpeakerEngine(speaker);
        }

        this.running = true;
        console.log(
            `[debate] Session started. Speakers: ${this.config.speakers.join(", ") || "(detecting)"}. ` +
                `Cache: ${this.contextCache.size} entries.`,
        );
    }

    /** Stop the debate session and clean up */
    stopDebate(): void {
        this.running = false;
        this.speakerEngines.clear();
        this.speakerStates.clear();
        this.speakingTimers.clear();
        this.speakerTracker.reset();
        this.topicDetector.reset();
        this.overlayController.resetSession();
        console.log("[debate] Session stopped.");
    }

    /** Manually add a speaker mid-debate */
    addSpeaker(name: string, label?: string): DebateSpeaker {
        const speaker = this.speakerTracker.assignSpeaker(name, label);
        this.ensureSpeakerEngine(speaker);
        return speaker;
    }

    /**
     * Process a VLM analysis result (called per frame/clip).
     * Routes to the correct speaker's SentimentEngine.
     */
    onFrame(result: AnalysisResult): void {
        if (!this.running || !result.ok || !result.result) return;

        // Extract text for speaker identification and topic detection
        const text = result.result;

        // Identify speaker from text
        const speaker = this.speakerTracker.processText(text);
        if (speaker) {
            this.updateSpeakingTime(speaker.id);
        }

        // Detect topic
        this.topicDetector.classify(text);

        // Route to speaker's engine
        const targetId = speaker?.id || this.speakerTracker.getActiveSpeaker()?.id;
        if (targetId && this.speakerEngines.has(targetId)) {
            const engine = this.speakerEngines.get(targetId)!;
            const point = engine.processResult(result);

            if (point) {
                const vector = computeEmotionalVector({
                    emotion: point.emotion,
                    intensity: point.intensity,
                    visualCues: point.visualCues,
                    environment: point.environment,
                    confidence: point.confidence,
                });

                this.updateSpeakerState(targetId, vector, engine);
            }
        }

        // Update overlay
        this.refreshOverlay();
    }

    /** Get the full current debate state */
    getState(): DebateOverlayState {
        return this.overlayController.getState();
    }

    /** Get per-speaker sentiment arcs */
    getSpeakerArcs(): Array<{ speaker: DebateSpeaker; arc: ReturnType<SentimentEngine["getArc"]> }> {
        const result: Array<{ speaker: DebateSpeaker; arc: ReturnType<SentimentEngine["getArc"]> }> = [];
        for (const [id, engine] of this.speakerEngines) {
            const speaker = this.speakerTracker.getSpeaker(id);
            if (speaker) {
                result.push({ speaker, arc: engine.getArc() });
            }
        }
        return result;
    }

    /** Subscribe to overlay state updates */
    subscribe(listener: DebateOverlayListener): () => void {
        return this.overlayController.subscribe(listener);
    }

    /** Get the topic detector for direct access */
    getTopicDetector(): TopicDetector {
        return this.topicDetector;
    }

    /** Get the context cache for direct access */
    getContextCache(): DebateContextCache {
        return this.contextCache;
    }

    /** Get the overlay controller */
    getOverlayController(): DebateOverlayController {
        return this.overlayController;
    }

    /** Get the speaker tracker */
    getSpeakerTracker(): SpeakerTracker {
        return this.speakerTracker;
    }

    // ============= PRIVATE =============

    /** Ensure a SentimentEngine exists for a speaker (symmetrical config) */
    private ensureSpeakerEngine(speaker: DebateSpeaker): void {
        if (this.speakerEngines.has(speaker.id)) return;

        // All engines use identical config (symmetry enforcement)
        const engine = new SentimentEngine({
            windowSize: this.config.sentimentWindowSize,
            minConfidence: 0.3,
            transitionThreshold: 3,
        });

        this.speakerEngines.set(speaker.id, engine);

        // Initialize speaker state
        const emptyVector: EmotionalVector = {
            valence: 0,
            arousal: 0,
            dominance: 0,
            coherence: 0,
            zoneAffinity: { opener: 0.25, wasteland: 0.25, modern: 0.25, resolution: 0.25 },
            dominantZone: ZoneType.UNKNOWN,
            motivationLayer: MotivationLayer.COGNITIVE,
            suppressed: false,
            timestamp: Date.now(),
        };

        this.speakerStates.set(speaker.id, {
            speaker,
            arc: engine.getArc(),
            vector: emptyVector,
            currentTopic: null,
            speakingNow: false,
            totalSpeakingTime: 0,
            rhetoricalAffect: {
                tone: "neutral",
                confidence: 0,
                estimate: true,
                disclaimer: RHETORICAL_DISCLAIMER,
            },
        });

        console.log(`[debate] Engine created for speaker: ${speaker.name} (${speaker.id})`);
    }

    /** Update a speaker's state from a new emotional vector */
    private updateSpeakerState(
        speakerId: string,
        vector: EmotionalVector,
        engine: SentimentEngine,
    ): void {
        const existing = this.speakerStates.get(speakerId);
        if (!existing) return;

        const arc = engine.getArc();
        const latestEmotion = arc.points.length > 0
            ? arc.points[arc.points.length - 1].emotion
            : "neutral";

        const rhetoricalAffect: RhetoricalAffect = {
            tone: EMOTION_TO_RHETORIC[latestEmotion] || "neutral",
            confidence: vector.coherence,
            estimate: true,
            disclaimer: RHETORICAL_DISCLAIMER,
        };

        const currentTopic = this.topicDetector.getCurrentTopic();

        this.speakerStates.set(speakerId, {
            ...existing,
            arc,
            vector,
            currentTopic,
            speakingNow: this.speakerTracker.getActiveSpeaker()?.id === speakerId,
            rhetoricalAffect,
        });
    }

    /** Track speaking time for the active speaker */
    private updateSpeakingTime(speakerId: string): void {
        const now = Date.now();

        // Mark all speakers as not speaking
        for (const [id, state] of this.speakerStates) {
            if (id !== speakerId && state.speakingNow) {
                this.speakerStates.set(id, { ...state, speakingNow: false });
            }
        }

        // Accumulate time for active speaker
        const lastTime = this.speakingTimers.get(speakerId) || now;
        const delta = (now - lastTime) / 1000; // seconds

        const state = this.speakerStates.get(speakerId);
        if (state) {
            this.speakerStates.set(speakerId, {
                ...state,
                speakingNow: true,
                totalSpeakingTime: state.totalSpeakingTime + delta,
            });
        }

        this.speakingTimers.set(speakerId, now);
    }

    /** Push current state to the overlay controller */
    private refreshOverlay(): void {
        const speakers = Array.from(this.speakerStates.values());
        const activeSpeaker = this.speakerTracker.getActiveSpeaker()?.id || null;
        const currentTopic = this.topicDetector.getCurrentTopic();

        this.overlayController.update(speakers, activeSpeaker, currentTopic);
    }
}
