import { PatternAnchor, PatternOccurrence } from "../types/fusion-core.js";
import { promises as fs } from "fs";
import path from "path";

/**
 * Pattern Anchors - Self-Calibrating
 *
 * Tracks pattern accuracy over time. Auto-adjusts weights.
 * Example: "Stakeholder X says 'next week'" historically means 3 weeks → auto-calibrate
 */

const PATTERN_ANCHORS_PATH = path.join(process.cwd(), "src/fusion-core/logs/pattern-anchors.json");

export class PatternAnchorsSystem {
    private patterns: Map<string, PatternAnchor>;

    constructor() {
        this.patterns = new Map<string, PatternAnchor>();
        this.initializeDefaultPatterns();
    }

    /**
     * Initialize common patterns to watch for
     */
    private initializeDefaultPatterns(): void {
        const defaultPatterns: PatternAnchor[] = [
            {
                pattern_id: "timeline_commitment",
                description: "Actor commits to timeline (e.g., 'next week', 'by Friday')",
                category: "timing",
                historical_occurrences: [],
                current_weight: 1.0,
                confidence_interval: 0.5,
                accuracy_rate: 0,
                last_updated: new Date().toISOString(),
            },
            {
                pattern_id: "resource_promise",
                description: "Actor promises resources (funding, access, capability)",
                category: "resource",
                historical_occurrences: [],
                current_weight: 1.0,
                confidence_interval: 0.5,
                accuracy_rate: 0,
                last_updated: new Date().toISOString(),
            },
            {
                pattern_id: "blocker_identified",
                description: "Blocker or obstacle mentioned",
                category: "blocker",
                historical_occurrences: [],
                current_weight: 1.0,
                confidence_interval: 0.5,
                accuracy_rate: 0,
                last_updated: new Date().toISOString(),
            },
            {
                pattern_id: "threat_signal",
                description: "Threat to meaning or mission integrity",
                category: "threat",
                historical_occurrences: [],
                current_weight: 1.0,
                confidence_interval: 0.5,
                accuracy_rate: 0,
                last_updated: new Date().toISOString(),
            },
            {
                pattern_id: "commitment_hedging",
                description: "Actor uses hedging language around commitments ('hopefully', 'try to', 'should')",
                category: "commitment",
                historical_occurrences: [],
                current_weight: 0.7, // Start lower - hedge language = lower reliability
                confidence_interval: 0.5,
                accuracy_rate: 0,
                last_updated: new Date().toISOString(),
            },
        ];

        defaultPatterns.forEach(p => this.patterns.set(p.pattern_id, p));
    }

    /**
     * Load patterns from persistent storage
     */
    async load(): Promise<void> {
        try {
            const data = await fs.readFile(PATTERN_ANCHORS_PATH, "utf-8");
            const parsed = JSON.parse(data);

            this.patterns = new Map(Object.entries(parsed));
        } catch (error) {
            console.log("Pattern anchors not found, using defaults");
        }
    }

    /**
     * Save patterns to persistent storage
     */
    async save(): Promise<void> {
        const serialized = Object.fromEntries(this.patterns);

        await fs.mkdir(path.dirname(PATTERN_ANCHORS_PATH), { recursive: true });
        await fs.writeFile(PATTERN_ANCHORS_PATH, JSON.stringify(serialized, null, 2));
    }

    /**
     * Record a pattern occurrence with prediction
     */
    recordOccurrence(
        patternId: string,
        signalId: string,
        predictedOutcome: string
    ): void {
        const pattern = this.patterns.get(patternId);
        if (!pattern) return;

        const occurrence: PatternOccurrence = {
            signal_id: signalId,
            timestamp: new Date().toISOString(),
            predicted_outcome: predictedOutcome,
            actual_outcome: null, // Will be updated when verified
            accuracy: null,
            resolution_date: null,
        };

        pattern.historical_occurrences.push(occurrence);
        this.patterns.set(patternId, pattern);
    }

    /**
     * Update pattern occurrence with actual outcome
     * Triggers weight recalibration
     */
    resolveOccurrence(
        patternId: string,
        signalId: string,
        actualOutcome: string
    ): void {
        const pattern = this.patterns.get(patternId);
        if (!pattern) return;

        const occurrence = pattern.historical_occurrences.find(
            o => o.signal_id === signalId
        );

        if (!occurrence) return;

        occurrence.actual_outcome = actualOutcome;
        occurrence.resolution_date = new Date().toISOString();
        occurrence.accuracy = occurrence.predicted_outcome === actualOutcome;

        // Recalibrate pattern weight
        this.recalibratePattern(patternId);

        this.patterns.set(patternId, pattern);
    }

    /**
     * Recalibrate pattern weight based on historical accuracy
     */
    private recalibratePattern(patternId: string): void {
        const pattern = this.patterns.get(patternId);
        if (!pattern) return;

        const resolvedOccurrences = pattern.historical_occurrences.filter(
            o => o.accuracy !== null
        );

        if (resolvedOccurrences.length === 0) return;

        const accurateCount = resolvedOccurrences.filter(o => o.accuracy === true).length;
        pattern.accuracy_rate = accurateCount / resolvedOccurrences.length;

        // Adjust weight based on accuracy
        // High accuracy (>80%) → increase weight up to 1.5
        // Low accuracy (<50%) → decrease weight down to 0.3
        if (pattern.accuracy_rate >= 0.8) {
            pattern.current_weight = 1.0 + (pattern.accuracy_rate - 0.8) * 2.5; // Up to 1.5
        } else if (pattern.accuracy_rate < 0.5) {
            pattern.current_weight = 0.3 + pattern.accuracy_rate * 0.7; // 0.3 to 0.65
        } else {
            pattern.current_weight = 0.5 + pattern.accuracy_rate; // 0.5 to 1.3
        }

        // Calculate confidence interval (shrinks with more data)
        const n = resolvedOccurrences.length;
        pattern.confidence_interval = 1.96 * Math.sqrt(
            (pattern.accuracy_rate * (1 - pattern.accuracy_rate)) / n
        );

        pattern.last_updated = new Date().toISOString();

        this.patterns.set(patternId, pattern);
    }

    /**
     * Get pattern weight (for signal evaluation)
     */
    getPatternWeight(patternId: string): number {
        const pattern = this.patterns.get(patternId);
        return pattern?.current_weight || 0;
    }

    /**
     * Get pattern accuracy rate
     */
    getPatternAccuracy(patternId: string): number {
        const pattern = this.patterns.get(patternId);
        return pattern?.accuracy_rate || 0;
    }

    /**
     * Find patterns that match content
     */
    findMatchingPatterns(content: string, category?: string): PatternAnchor[] {
        const lowerContent = content.toLowerCase();
        const allPatterns = Array.from(this.patterns.values());

        return allPatterns.filter(pattern => {
            if (category && pattern.category !== category) return false;

            // Simple keyword matching for now
            // TODO: Use LLM for semantic pattern matching
            const keywords = pattern.description.toLowerCase().split(' ');
            return keywords.some(kw => lowerContent.includes(kw));
        });
    }

    /**
     * Get pattern statistics
     */
    getPatternStats(patternId: string): {
        total_occurrences: number;
        resolved_occurrences: number;
        accuracy_rate: number;
        current_weight: number;
        confidence_interval: number;
    } | null {
        const pattern = this.patterns.get(patternId);
        if (!pattern) return null;

        const resolvedCount = pattern.historical_occurrences.filter(
            o => o.accuracy !== null
        ).length;

        return {
            total_occurrences: pattern.historical_occurrences.length,
            resolved_occurrences: resolvedCount,
            accuracy_rate: pattern.accuracy_rate,
            current_weight: pattern.current_weight,
            confidence_interval: pattern.confidence_interval,
        };
    }

    /**
     * Export all patterns
     */
    export(): Map<string, PatternAnchor> {
        return new Map(this.patterns);
    }

    /**
     * Get patterns needing resolution (>7 days old, unresolved)
     */
    getStalePatterns(): Array<{
        pattern_id: string;
        occurrences: PatternOccurrence[];
    }> {
        const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
        const stale: Array<{ pattern_id: string; occurrences: PatternOccurrence[] }> = [];

        this.patterns.forEach((pattern, patternId) => {
            const staleOccurrences = pattern.historical_occurrences.filter(
                o =>
                    o.actual_outcome === null &&
                    new Date(o.timestamp).getTime() < sevenDaysAgo
            );

            if (staleOccurrences.length > 0) {
                stale.push({
                    pattern_id: patternId,
                    occurrences: staleOccurrences,
                });
            }
        });

        return stale;
    }
}

// Singleton instance
let patternAnchorsInstance: PatternAnchorsSystem | null = null;

export async function getPatternAnchors(): Promise<PatternAnchorsSystem> {
    if (!patternAnchorsInstance) {
        patternAnchorsInstance = new PatternAnchorsSystem();
        await patternAnchorsInstance.load();
    }
    return patternAnchorsInstance;
}
