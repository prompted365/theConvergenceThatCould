/**
 * operationTorque Fusion Core Types
 * Grounded signal evaluation against concrete mission objectives
 */

// ============================================================================
// MISSION ANCHORS - Fixed Reference Points
// ============================================================================

export interface MissionAnchor {
    id: string;
    phase: "governance" | "enterprise" | "defense" | "business";
    patterns: string[];
    actors?: string[];
    proof_required: boolean;
    weight: number; // Importance to current phase (Year 4: governance focus)
}

export interface MissionAnchors {
    governance_indicators: MissionAnchor;
    enterprise_consolidation: MissionAnchor;
    defense_actions: MissionAnchor;
    business_foundation: MissionAnchor;
}

// ============================================================================
// ACTOR AUTHORITY GRAPH
// ============================================================================

export interface Action {
    id: string;
    timestamp: string;
    type: "commitment" | "delivery" | "blocker" | "resource_provision";
    description: string;
    commitment_id?: string; // Links delivery to original commitment
    verified: boolean;
    outcome: "kept" | "broken" | "pending" | "unknown";
}

export interface ActorNode {
    id: string;
    name?: string;
    authority_domains: string[]; // What they can actually affect
    historical_actions: Action[];
    relationship_to_mission: {
        co_owner: boolean;
        stakeholder: boolean;
        blocker: boolean;
        unknown: boolean;
    };
    signal_history: {
        commitments_made: number;
        commitments_kept: number;
        commitments_broken: number;
        reliability_ratio: number; // kept / made
        avg_response_time_hours: number;
        last_interaction: string;
    };
    first_seen: string;
    metadata: Record<string, any>;
}

export interface ActorGraph {
    nodes: Map<string, ActorNode>;
    relationships: Map<string, string[]>; // actor_id -> [related_actor_ids]
}

// ============================================================================
// PATTERN ANCHORS - Self-Calibrating
// ============================================================================

export interface PatternOccurrence {
    signal_id: string;
    timestamp: string;
    predicted_outcome: string;
    actual_outcome: string | null; // null if not yet resolved
    accuracy: boolean | null;
    resolution_date: string | null;
}

export interface PatternAnchor {
    pattern_id: string;
    description: string;
    category: "timing" | "commitment" | "resource" | "threat" | "blocker";
    historical_occurrences: PatternOccurrence[];
    current_weight: number; // Auto-adjusted based on accuracy
    confidence_interval: number;
    accuracy_rate: number; // % of correct predictions
    last_updated: string;
}

// ============================================================================
// CONTENT CLASSIFICATION - Binary Anchors
// ============================================================================

export interface ContentVectors {
    contains_commitment: boolean;
    commitment_details?: {
        actor: string;
        action: string;
        deadline?: string;
        verifiable: boolean;
    };

    contains_blocker: boolean;
    blocker_details?: {
        type: string;
        severity: "critical" | "high" | "medium" | "low";
        affected_phase: string;
    };

    contains_resource: boolean;
    resource_details?: {
        type: "funding" | "access" | "capability" | "connection";
        amount?: string;
        provider: string;
    };

    contains_threat: boolean;
    threat_details?: {
        type: "malicious" | "careless" | "competitive" | "regulatory";
        target: string;
        urgency: "immediate" | "near_term" | "long_term";
    };

    contains_timeline: boolean;
    timeline_details?: {
        deadline: string;
        event: string;
        flexibility: "hard" | "soft";
    };

    contains_new_actor: boolean;
    new_actor_details?: {
        name: string;
        introduced_by: string;
        context: string;
    };

    contains_contradiction: boolean;
    contradiction_details?: {
        conflicts_with_signal_id: string;
        description: string;
    };
}

export interface VerificationState {
    can_verify: boolean;
    verified: boolean | null;
    verification_method: string | null;
    verification_deadline?: string;
    verification_source?: string;
}

// ============================================================================
// SIGNAL EVALUATION - Grounded Measurement
// ============================================================================

export interface MissionAlignment {
    relevant_anchors: string[]; // Which mission objectives this touches
    distance_from_target: {
        governance: number; // # of steps to governance objective
        enterprise: number;
        defense: number;
        business: number;
    };
    phase_impact: {
        phase: string;
        impact_type: "advances" | "blocks" | "neutral";
        magnitude: number; // 0-10
    }[];
}

export interface SignalEvaluation {
    // Not a score - a measurement
    mission_alignment: MissionAlignment;

    actor_authority: {
        known_actor: boolean;
        primary_actor: ActorNode | null;
        historical_reliability: number;
        domain_authority: string[];
        relationship_strength: number;
    };

    content_vectors: ContentVectors;

    verification_state: VerificationState;

    pattern_matches: {
        pattern_id: string;
        confidence: number;
        predicted_outcome: string;
    }[];

    // Computed properties
    requires_action: boolean;
    action_urgency: "immediate" | "daily" | "weekly" | "archive";
    action_type?: "alert" | "digest" | "verify" | "track";

    reasoning: string; // Why this evaluation was made
}

// ============================================================================
// RAW DATA STRUCTURES
// ============================================================================

export interface RawSignal {
    id: string;
    timestamp: string;
    source: "meetgeek" | "email" | "slack" | "manual";
    source_id: string; // meeting_id, email_id, etc.
    participants: string[];
    raw_data: any; // Complete source data
    metadata: {
        duration?: number;
        platform?: string;
        tags?: string[];
    };
}

export interface EnrichedSignal {
    raw_id: string;
    raw_signal: RawSignal;
    evaluation: SignalEvaluation;
    processed_at: string;
    processing_version: string; // Track which evaluation logic was used
}

export interface ActionableSignal {
    enriched_id: string;
    action_type: "immediate_alert" | "daily_digest" | "weekly_review" | "verification_required";
    trigger_reason: string;
    payload: {
        summary: string;
        details: any;
        required_response?: string;
        deadline?: string;
    };
    created_at: string;
    resolved: boolean;
    resolution_note?: string;
}

// ============================================================================
// CONFIGURATION
// ============================================================================

export interface FusionCoreConfig {
    mission_anchors: MissionAnchors;
    action_thresholds: {
        immediate_alert_conditions: string[];
        daily_digest_min_signals: number;
        pattern_alert_occurrences: number;
        pattern_alert_window_days: number;
    };
    verification: {
        auto_verify: boolean;
        verification_timeout_days: number;
    };
    llm: {
        provider: "openai" | "anthropic" | "local";
        model: string;
        temperature: number;
    };
}
