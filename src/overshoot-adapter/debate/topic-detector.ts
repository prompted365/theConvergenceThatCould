/**
 * Topic Detector
 *
 * Real-time topic classification using weighted keyword matching.
 * Pre-defined debate topic profiles with primary (high-weight) and
 * secondary (low-weight) keywords. Includes debounce to prevent
 * topic flicker during transitions.
 */

import type { DetectedTopic, TopicProfile, TranscriptEntry } from "./types.js";
import type { DebateContextCache } from "./context-cache.js";

/** Pre-defined debate topic profiles */
const TOPIC_PROFILES: TopicProfile[] = [
    {
        topic: "economy",
        primaryKeywords: [
            "economy", "inflation", "jobs", "unemployment", "gdp", "deficit",
            "taxes", "tariffs", "trade", "wages", "recession", "debt",
        ],
        secondaryKeywords: [
            "cost", "price", "money", "budget", "spending", "growth",
            "market", "stock", "business", "worker", "income", "poverty",
        ],
    },
    {
        topic: "healthcare",
        primaryKeywords: [
            "healthcare", "health care", "insurance", "medicare", "medicaid",
            "obamacare", "aca", "affordable care", "prescription", "drug prices",
        ],
        secondaryKeywords: [
            "hospital", "doctor", "medical", "patient", "coverage", "premium",
            "pandemic", "vaccine", "mental health", "public health",
        ],
    },
    {
        topic: "foreign-policy",
        primaryKeywords: [
            "foreign policy", "nato", "china", "russia", "ukraine", "iran",
            "middle east", "israel", "allies", "diplomacy", "sanctions",
        ],
        secondaryKeywords: [
            "war", "military", "troops", "nuclear", "weapons", "treaty",
            "international", "global", "terrorist", "defense", "intelligence",
        ],
    },
    {
        topic: "immigration",
        primaryKeywords: [
            "immigration", "border", "migrants", "asylum", "deportation",
            "undocumented", "visa", "citizenship", "daca", "refugees",
        ],
        secondaryKeywords: [
            "wall", "crossing", "detention", "sanctuary", "pathway",
            "legal", "illegal", "enforcement", "separation", "caravan",
        ],
    },
    {
        topic: "education",
        primaryKeywords: [
            "education", "schools", "teachers", "students", "college",
            "tuition", "student loans", "curriculum", "university",
        ],
        secondaryKeywords: [
            "classroom", "degree", "scholarship", "learning", "charter",
            "public school", "test", "literacy", "graduation", "funding",
        ],
    },
    {
        topic: "climate",
        primaryKeywords: [
            "climate", "climate change", "global warming", "emissions",
            "carbon", "paris agreement", "renewable", "fossil fuel", "green",
        ],
        secondaryKeywords: [
            "energy", "oil", "gas", "solar", "wind", "electric", "pollution",
            "environment", "conservation", "sustainability", "wildfire",
        ],
    },
    {
        topic: "defense",
        primaryKeywords: [
            "defense", "military", "pentagon", "veterans", "armed forces",
            "national security", "homeland", "cyber", "intelligence",
        ],
        secondaryKeywords: [
            "army", "navy", "marines", "air force", "troops", "base",
            "spending", "equipment", "readiness", "service members",
        ],
    },
    {
        topic: "social-issues",
        primaryKeywords: [
            "abortion", "gun control", "second amendment", "roe", "lgbtq",
            "racial justice", "police reform", "voting rights", "civil rights",
        ],
        secondaryKeywords: [
            "freedom", "rights", "equality", "discrimination", "bias",
            "protest", "reform", "justice", "community", "diversity",
        ],
    },
    {
        topic: "governance",
        primaryKeywords: [
            "democracy", "constitution", "supreme court", "congress",
            "executive order", "filibuster", "electoral", "impeachment",
        ],
        secondaryKeywords: [
            "bipartisan", "legislation", "regulation", "corruption",
            "accountability", "transparency", "oversight", "institution",
        ],
    },
    {
        topic: "infrastructure",
        primaryKeywords: [
            "infrastructure", "roads", "bridges", "broadband", "internet",
            "water", "transportation", "rail", "airports",
        ],
        secondaryKeywords: [
            "construction", "rebuild", "investment", "project", "highway",
            "transit", "commute", "repair", "modernize", "grid",
        ],
    },
];

const PRIMARY_WEIGHT = 3;
const SECONDARY_WEIGHT = 1;
const DEBOUNCE_READINGS = 3;

export class TopicDetector {
    private contextCache: DebateContextCache | null;
    private topicHistory: DetectedTopic[] = [];
    private currentTopic: DetectedTopic | null = null;
    private pendingTopic: DetectedTopic | null = null;
    private pendingCount = 0;

    constructor(contextCache?: DebateContextCache) {
        this.contextCache = contextCache || null;
    }

    /** Classify text into a topic with confidence score */
    classify(text: string): DetectedTopic | null {
        const lowerText = text.toLowerCase();
        const scores: Array<{
            profile: TopicProfile;
            score: number;
            matchedKeywords: string[];
        }> = [];

        for (const profile of TOPIC_PROFILES) {
            let score = 0;
            const matchedKeywords: string[] = [];

            for (const kw of profile.primaryKeywords) {
                if (lowerText.includes(kw)) {
                    score += PRIMARY_WEIGHT;
                    matchedKeywords.push(kw);
                }
            }

            for (const kw of profile.secondaryKeywords) {
                if (lowerText.includes(kw)) {
                    score += SECONDARY_WEIGHT;
                    matchedKeywords.push(kw);
                }
            }

            if (score > 0) {
                scores.push({ profile, score, matchedKeywords });
            }
        }

        if (scores.length === 0) return null;

        // Sort by score descending
        scores.sort((a, b) => b.score - a.score);
        const best = scores[0];

        // Normalize confidence: best score relative to max possible
        const maxPossible =
            best.profile.primaryKeywords.length * PRIMARY_WEIGHT +
            best.profile.secondaryKeywords.length * SECONDARY_WEIGHT;
        const confidence = Math.min(1, best.score / (maxPossible * 0.3));

        // Cross-reference with cache
        let relatedTranscripts: TranscriptEntry[] = [];
        if (this.contextCache) {
            relatedTranscripts = this.contextCache.getByTopic(best.profile.topic);
        }

        const detected: DetectedTopic = {
            topic: best.profile.topic,
            confidence,
            keywords: best.matchedKeywords,
            relatedTranscripts,
        };

        // Debounce: topic must persist for N readings before switching
        return this.applyDebounce(detected);
    }

    /** Get topic history (all topics detected so far) */
    getTopicHistory(): DetectedTopic[] {
        return [...this.topicHistory];
    }

    /** Get the current stable topic */
    getCurrentTopic(): DetectedTopic | null {
        return this.currentTopic;
    }

    /** Reset state */
    reset(): void {
        this.topicHistory = [];
        this.currentTopic = null;
        this.pendingTopic = null;
        this.pendingCount = 0;
    }

    // ============= PRIVATE =============

    private applyDebounce(detected: DetectedTopic): DetectedTopic | null {
        // Same topic as current: just update confidence/keywords
        if (this.currentTopic && detected.topic === this.currentTopic.topic) {
            this.currentTopic = {
                ...this.currentTopic,
                confidence: detected.confidence,
                keywords: detected.keywords,
                relatedTranscripts: detected.relatedTranscripts,
            };
            this.pendingTopic = null;
            this.pendingCount = 0;
            return this.currentTopic;
        }

        // Different topic: accumulate debounce counter
        if (this.pendingTopic && detected.topic === this.pendingTopic.topic) {
            this.pendingCount++;
        } else {
            this.pendingTopic = detected;
            this.pendingCount = 1;
        }

        // Transition if debounce threshold met
        if (this.pendingCount >= DEBOUNCE_READINGS) {
            this.currentTopic = this.pendingTopic;
            this.topicHistory.push(this.currentTopic!);
            this.pendingTopic = null;
            this.pendingCount = 0;
            return this.currentTopic;
        }

        // Not yet stable: return current topic (or null if first)
        return this.currentTopic;
    }
}
