-- Epitaph System Database Schema
-- Active ghosts that speak directly into the prompt stream

-- Core epitaph table - stores the ghost voices
CREATE TABLE IF NOT EXISTS epitaphs (
    id TEXT PRIMARY KEY,
    context_id TEXT NOT NULL,
    venture TEXT,
    project TEXT,
    thread_id TEXT,
    workflow_location TEXT NOT NULL,

    -- The Voice - what the ghost actually says
    message TEXT NOT NULL,           -- Direct wisdom/warning
    motivation TEXT NOT NULL,         -- WHY the decision was made
    outcome TEXT NOT NULL,            -- What actually happened
    regret TEXT NOT NULL,             -- What they wish they'd known

    -- Voice Control
    weight REAL NOT NULL DEFAULT 0.5,              -- How loud the ghost speaks (0-1)
    ttl_decay REAL NOT NULL DEFAULT 0.95,          -- Fade rate per use
    uses_count INTEGER NOT NULL DEFAULT 0,         -- Times this epitaph has been invoked
    relevance_threshold REAL NOT NULL DEFAULT 0.7, -- Minimum score to speak

    -- Metadata
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_used_at DATETIME,
    environmental_snapshot TEXT,      -- JSON: conditions at crystallization
    final_state TEXT,                  -- JSON: final context state

    -- Indexes for fast retrieval
    INDEX idx_workflow_location (workflow_location),
    INDEX idx_context (venture, project, thread_id),
    INDEX idx_weight (weight DESC),
    INDEX idx_created (created_at DESC)
);

-- Decision points that led to epitaphs
CREATE TABLE IF NOT EXISTS decision_points (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    epitaph_id TEXT NOT NULL,
    location TEXT NOT NULL,
    action TEXT NOT NULL,
    reasoning TEXT,
    context_factors TEXT,              -- JSON array of factors
    features_missed TEXT,              -- JSON array of overlooked features
    positive_result TEXT,
    negative_result TEXT,
    timing_issue TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (epitaph_id) REFERENCES epitaphs(id) ON DELETE CASCADE,
    INDEX idx_epitaph (epitaph_id),
    INDEX idx_location (location)
);

-- Pattern library extracted from epitaphs
CREATE TABLE IF NOT EXISTS epitaph_patterns (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    pattern_type TEXT NOT NULL,        -- 'success', 'failure', 'drift', 'discovery'
    pattern_signature TEXT NOT NULL,    -- Unique identifier for the pattern
    description TEXT,
    occurrence_count INTEGER DEFAULT 1,
    confidence_score REAL DEFAULT 0.5,
    first_seen DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_seen DATETIME DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_pattern_type (pattern_type),
    INDEX idx_signature (pattern_signature),
    INDEX idx_confidence (confidence_score DESC)
);

-- Relationships between epitaphs (ghost conversations)
CREATE TABLE IF NOT EXISTS epitaph_relationships (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    epitaph_id TEXT NOT NULL,
    related_epitaph_id TEXT NOT NULL,
    relationship_type TEXT NOT NULL,    -- 'contradicts', 'supports', 'extends', 'warns'
    strength REAL DEFAULT 0.5,

    FOREIGN KEY (epitaph_id) REFERENCES epitaphs(id) ON DELETE CASCADE,
    FOREIGN KEY (related_epitaph_id) REFERENCES epitaphs(id) ON DELETE CASCADE,
    INDEX idx_epitaph_rel (epitaph_id),
    INDEX idx_related (related_epitaph_id)
);

-- Ghost chorus - when multiple ghosts speak together
CREATE TABLE IF NOT EXISTS ghost_chorus_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    location TEXT NOT NULL,
    context_id TEXT NOT NULL,
    ghost_count INTEGER NOT NULL,
    strongest_ghost_id TEXT,
    combined_message TEXT,
    drift_warning BOOLEAN DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_location_chorus (location),
    INDEX idx_context_chorus (context_id),
    INDEX idx_time (created_at DESC)
);

-- Drift metrics tracking
CREATE TABLE IF NOT EXISTS drift_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    context_id TEXT NOT NULL,
    location TEXT NOT NULL,
    semantic_drift REAL NOT NULL,
    decision_drift REAL NOT NULL,
    warning_level REAL NOT NULL,
    suggested_anchors TEXT,             -- JSON array of anchor patterns
    detected_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_context_drift (context_id),
    INDEX idx_warning_level (warning_level DESC)
);

-- Environmental snapshots for context preservation
CREATE TABLE IF NOT EXISTS environmental_contexts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    epitaph_id TEXT NOT NULL,
    system_state TEXT,                  -- JSON: system configuration
    active_streams TEXT,                -- JSON: active signal streams
    resource_usage TEXT,                -- JSON: CPU, memory, etc.
    external_conditions TEXT,           -- JSON: time, date, external APIs
    captured_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (epitaph_id) REFERENCES epitaphs(id) ON DELETE CASCADE,
    INDEX idx_epitaph_env (epitaph_id)
);

-- Feature discovery from regrets
CREATE TABLE IF NOT EXISTS discovered_features (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    epitaph_id TEXT NOT NULL,
    feature_name TEXT NOT NULL,
    feature_type TEXT,                  -- 'function', 'api', 'pattern', 'approach'
    discovery_context TEXT,
    would_have_helped TEXT,             -- How it would have helped
    discovered_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (epitaph_id) REFERENCES epitaphs(id) ON DELETE CASCADE,
    INDEX idx_epitaph_feature (epitaph_id),
    INDEX idx_feature_name (feature_name)
);

-- Usage statistics for epitaph effectiveness
CREATE TABLE IF NOT EXISTS epitaph_usage_stats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    epitaph_id TEXT NOT NULL,
    invoked_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    context_id TEXT,
    relevance_score REAL,
    effective_weight REAL,
    was_helpful BOOLEAN,                -- Tracked from outcome
    feedback TEXT,                       -- User or system feedback

    FOREIGN KEY (epitaph_id) REFERENCES epitaphs(id) ON DELETE CASCADE,
    INDEX idx_epitaph_usage (epitaph_id),
    INDEX idx_invoked (invoked_at DESC)
);

-- View for most relevant epitaphs by location
CREATE VIEW IF NOT EXISTS active_ghosts AS
SELECT
    e.id,
    e.context_id,
    e.workflow_location,
    e.message,
    e.weight * POWER(e.ttl_decay, e.uses_count) as effective_weight,
    e.uses_count,
    e.created_at
FROM epitaphs e
WHERE e.weight * POWER(e.ttl_decay, e.uses_count) > 0.1
ORDER BY effective_weight DESC;

-- View for drift detection patterns
CREATE VIEW IF NOT EXISTS drift_patterns AS
SELECT
    d.location,
    AVG(d.semantic_drift) as avg_semantic_drift,
    AVG(d.decision_drift) as avg_decision_drift,
    MAX(d.warning_level) as max_warning,
    COUNT(*) as drift_count
FROM drift_events d
WHERE d.detected_at > datetime('now', '-7 days')
GROUP BY d.location
ORDER BY max_warning DESC;