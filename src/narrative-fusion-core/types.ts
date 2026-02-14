/**
 * Narrative Fusion Core - Type Definitions
 *
 * Combines AudioX narrative awareness with Fusion Core signal processing
 * Integrates with Boris Strike, Epitaph System, and Kafka telemetry
 */

// ============================================================================
// CORE SIGNAL TYPES (From canon_fusion.md)
// ============================================================================

export enum SignalSource {
  MEETGEEK = 'meetgeek',
  WEBHOOK = 'webhook',
  AUDIT_SYSTEM = 'audit',
  BORIS = 'boris',
  SCREENPIPE = 'screenpipe',
  EESYSTEM = 'eesystem',
  AUDIOX = 'audiox',          // New: AudioX generation
  MANUAL = 'manual',
  EXAMPLE = 'example',        // Example/demo signals
  TEST = 'test',              // Test signals
  ZONE_FUSION = 'zone-fusion', // Zone fusion pipeline
  CRAWLSET = 'crawlset',      // Web intelligence crawlset
}

export enum SignalType {
  MEETING_TRANSCRIPT = 'meeting_transcript',
  WEBHOOK_EVENT = 'webhook_event',
  AUDIT_LOG = 'audit_log',
  METRIC = 'metric',
  CODE_CHANGE = 'code_change',
  USER_ACTION = 'user_action',
  AUDIO_GENERATED = 'audio_generated',  // New: AudioX output
  VIDEO_SIGNAL = 'video_signal',        // New: Video input
  NARRATIVE_BEAT = 'narrative_beat',    // New: Story beat
}

export interface SignalMetadata {
  venture?: string;
  confidence: number;
  processingStage: 'raw' | 'deduplicated' | 'correlated' | 'enriched';
  epitaphId?: string;
  entities?: string[];
  topics?: string[];
  sentiment?: number;
  actions?: string[];
}

export interface Anchor {
  id: string;
  type: AnchorType;
  label: string;
  metadata: Record<string, unknown>;
}

export enum AnchorType {
  ACTOR = 'actor',
  MISSION = 'mission',
  PATTERN = 'pattern',
  LOCATION = 'location',
  TIME = 'time',
  VENTURE = 'venture',
  ZONE = 'zone',              // New: Narrative zone
  MOTIVATION = 'motivation',  // New: Motivation layer
}

export interface Signal {
  id: string;
  timestamp: Date;
  source: SignalSource;
  type: SignalType;
  payload: unknown;
  metadata: SignalMetadata;
  anchors: Anchor[];
}

// ============================================================================
// NARRATIVE EXTENSIONS (From AudioX)
// ============================================================================

export enum ZoneType {
  OPENER = 'opener',           // Intimate, warm, establishing
  WASTELAND = 'wasteland',     // Tension, action, threat
  MODERN_WORLD = 'modern',     // Urban, educational, informational
  RESOLUTION = 'resolution',    // Hope, warmth, resolution
  CUSTOM = 'custom',           // User-defined zones
  UNKNOWN = 'unknown',         // Not yet classified
}

export enum MotivationLayer {
  PRIMITIVE = 'primitive',     // Survival, comfort, safety
  COGNITIVE = 'cognitive',     // Curiosity, learning, understanding
  SELF_IMAGE = 'self_image',   // Identity, meaning, purpose
  SOCIAL = 'social',           // BLOCKED - prevents manipulation
  PRESTIGE = 'prestige',       // BLOCKED - prevents coercion
  TRANSCENDENT = 'transcendent', // Beyond self - universal connection
}

export interface VolumeLayer {
  level: number;               // dB relative to reference
  elements: string[];
  motivationMap?: MotivationLayer;
  density?: number;            // Alternative to motivationMap for numeric density
}

export interface VolumeHierarchy {
  background: VolumeLayer;
  midground: VolumeLayer;
  foreground: VolumeLayer;
}

export interface SpatialConfig {
  position: 'left' | 'center' | 'right' | 'wide' | 'custom';
  movement?: string;           // E.g., "pan left to right"
  depth?: 'close' | 'mid' | 'far' | number;
  width?: number;              // Stereo spread width
}

export interface NarrativeGrammar {
  soundDesign: string[];       // Positive audio elements
  volumeLayers: VolumeHierarchy;
  spatial: SpatialConfig;
  narrative: string;           // Emotional/story beat
  exclude: string[];           // Hard negative boundaries
}

export interface NarrativeConstraint {
  type: 'ethical' | 'technical' | 'aesthetic';
  rule: string;
  enforced: boolean;
  violationSeverity: 'critical' | 'high' | 'medium' | 'low';
}

export interface EmissionSpec {
  duration?: number;           // Seconds
  sampleRate?: number;         // Hz
  channels?: number;           // 1=mono, 2=stereo
  format?: 'wav' | 'mp3' | 'flac';
  bitDepth?: number;
}

export interface NarrativeSignal extends Signal {
  narrative: {
    zone: ZoneType;
    motivationLayer: MotivationLayer;
    intent: string;            // Why this moment exists
    constraints: NarrativeConstraint[];
    emission: EmissionSpec;
  };
  grammar: NarrativeGrammar;
}

// ============================================================================
// ZONE FUSION
// ============================================================================

export interface CrossfadeStrategy {
  duration: number;            // Milliseconds
  curve: 'linear' | 'smooth' | 'sharp';
}

export interface ZoneTransition {
  from: NarrativeSignal;
  to: NarrativeSignal;
  fromZone: ZoneType;
  toZone: ZoneType;
  crossfade: CrossfadeStrategy;
  narrativeShift: {
    motivationChange: boolean;
    intensityDelta: number;    // -1.0 to 1.0
    spatialChange: boolean;
  };
}

export interface ZoneFusion {
  zone: ZoneType;
  signals: NarrativeSignal[];
  coherence: number;           // 0.0-1.0
  transitions: ZoneTransition[];
  crossfadeStrategy: CrossfadeStrategy;
}

// ============================================================================
// CORRELATION (From canon_fusion.md)
// ============================================================================

export enum CorrelationType {
  ACTOR_OVERLAP = 'actor_overlap',
  MISSION_RELATED = 'mission_related',
  PATTERN_MATCH = 'pattern_match',
  TEMPORAL_PROXIMITY = 'temporal_proximity',
  CAUSAL = 'causal',
  VENTURE_BRIDGE = 'venture_bridge',
  ZONE_COHERENCE = 'zone_coherence',         // New: Same zone
  MOTIVATION_ALIGNED = 'motivation_aligned', // New: Same motivation
}

export interface Correlation {
  signal1: string;
  signal2: string;
  type: CorrelationType;
  confidence: number;
  metadata: Record<string, unknown>;
}

// ============================================================================
// MOTIVATION CONSTRAINT CHECKING
// ============================================================================

export interface ManipulationIndicators {
  music: boolean;
  melody: boolean;
  prestige_language: boolean;
  social_triggers: boolean;
  coercion_patterns: boolean;
}

export interface MotivationViolation {
  type: string;
  layer: MotivationLayer;
  severity: 'critical' | 'high' | 'medium' | 'low';
  remediation: string;
}

export interface ConstraintCheckResult {
  passed: boolean;
  violations: MotivationViolation[];
  allowedLayers: MotivationLayer[];
}

// ============================================================================
// DEDUPLICATION
// ============================================================================

export interface DedupeResult {
  isDuplicate: boolean;
  canonical: NarrativeSignal;
  merged?: NarrativeSignal;
}

// ============================================================================
// PROCESSING RESULTS
// ============================================================================

export interface ProcessedSignal {
  signal: NarrativeSignal;
  correlations: Correlation[];
  zoneFusion?: ZoneFusion;
  ethicalCheck: ConstraintCheckResult;
}

// ============================================================================
// FUSION DECISION (For Epitaph Logging)
// ============================================================================

export interface FusionDecision {
  signalId: string;
  zone: ZoneType;
  motivationLayer: MotivationLayer;
  correlations: Correlation[];
  zoneFusion?: ZoneFusion;
  ethicalCheck: ConstraintCheckResult;
  reasoning: string;
  confidence: number;
  action: 'generate' | 'block' | 'review' | 'archive';
}

// ============================================================================
// KAFKA TELEMETRY (New: Sentinel emit helper)
// ============================================================================

export interface TelemetryEvent {
  timestamp: Date;
  eventType: 'signal_ingested' | 'zone_classified' | 'grammar_extracted' |
             'correlation_detected' | 'ethical_violation' | 'audio_generated' |
             'manifold_operator_applied' | 'persistence_alert' |
             'audio_pipeline_initialized' | 'audio_sequence_generated' |
             'audio_file_saved' | 'model_loaded' |
             'boris_strike_complete' | 'boris_strike_scaled';
  metadata: Record<string, unknown>;
  severity: 'info' | 'warning' | 'error' | 'critical';
  venture?: string;
}

export interface KafkaTelemetryConfig {
  brokers: string[];
  topic: string;
  clientId: string;
  enableBatching: boolean;
  batchSize?: number;
  batchTimeoutMs?: number;
}

// ============================================================================
// MANIFOLD OPERATORS (New: Operator simulation)
// ============================================================================

export interface ManifoldOperator {
  id: string;
  name: string;
  type: 'transformation' | 'projection' | 'filtering' | 'fusion';
  apply: (signal: NarrativeSignal) => NarrativeSignal;
  predict: (signal: NarrativeSignal) => ManifoldPrediction;
}

export interface ManifoldPrediction {
  before: ManifoldState;
  after: ManifoldState;
  expectedDelta: {
    zone?: ZoneType;
    motivationLayer?: MotivationLayer;
    coherence?: number;
  };
  confidence: number;
}

export interface ManifoldState {
  zone: ZoneType;
  motivationLayer: MotivationLayer;
  coherence: number;
  position: number[];          // N-dimensional embedding
}

// ============================================================================
// RENDER-STAGE METRICS (New: Observed metrics emitter)
// ============================================================================

export interface RenderStageMetrics {
  stageId: string;
  stageName: string;
  targetMetrics: {
    coherence: number;
    latency: number;
    throughput: number;
  };
  observedMetrics: {
    coherence: number;
    latency: number;
    throughput: number;
  };
  delta: {
    coherence: number;
    latency: number;
    throughput: number;
  };
  timestamp: Date;
}

// ============================================================================
// PERSISTENCE & COUPLING ALERTS (New: Rail envelope tracking)
// ============================================================================

export interface PersistenceWindow {
  startTime: Date;
  endTime: Date;
  signals: NarrativeSignal[];
  avgCoherence: number;
  avgRMS: number;             // Audio RMS level
}

export interface CouplingAlert {
  type: 'rail_divergence' | 'rms_anomaly' | 'coherence_drift';
  severity: 'warning' | 'critical';
  description: string;
  railEnvelope: {
    min: number;
    max: number;
    current: number;
  };
  rmsTrajectory: {
    expected: number;
    actual: number;
    deviation: number;
  };
  timestamp: Date;
  remediation?: string;
}

// ============================================================================
// CIVILIZATION PRIOR INDEX (Extended for text ingestion)
// ============================================================================

export interface CivilizationPrior {
  id: string;
  source: 'aesops_fables' | 'the_prophet' | 'custom';
  text: string;
  embedding: number[];
  archetype?: string;
  narrativePattern?: string;
  motivationMapping?: MotivationLayer[];
}

export interface AnalogIndex {
  priors: CivilizationPrior[];
  search: (query: string, k: number) => CivilizationPrior[];
  ingest: (text: string, source: string) => Promise<void>;
}

// ============================================================================
// TEXT CLASSIFIER (Upgraded from heuristics)
// ============================================================================

export interface ArchetypeClassifier {
  train: (examples: TrainingExample[]) => Promise<void>;
  classify: (text: string) => Promise<ClassificationResult>;
  baselines: ArchetypeBaseline[];
}

export interface TrainingExample {
  text: string;
  archetype: string;
  motivationLayer: MotivationLayer;
  zone: ZoneType;
}

export interface ClassificationResult {
  archetype: string;
  confidence: number;
  motivationLayer: MotivationLayer;
  zone: ZoneType;
  reasoning: string;
}

export interface ArchetypeBaseline {
  archetype: string;
  examples: string[];
  features: number[];
  motivationMapping: MotivationLayer[];
}

// ============================================================================
// PIPELINE CONFIGURATION
// ============================================================================

export interface FusionPipelineConfig {
  batchWindow: number;        // Milliseconds
  batchSize: number;          // Max signals per batch
  enableKafka: boolean;
  kafkaConfig?: KafkaTelemetryConfig;
  enableManifoldPrediction: boolean;
  enablePersistenceTracking: boolean;
  persistenceWindowMs: number;
  couplingAlertThreshold: number;
}

// ============================================================================
// STATE MANAGEMENT
// ============================================================================

export interface FusionState {
  activeSignals: Map<string, NarrativeSignal>;
  currentZones: Map<string, ZoneState>;
  actorGraph: ActorGraph;
  patterns: Map<string, PatternAnchor>;
  recentCorrelations: Map<string, Correlation>;
  fingerprints: Map<string, string>;
  violations: ViolationHistory;
  persistenceWindows: PersistenceWindow[];
  couplingAlerts: CouplingAlert[];
}

export interface ZoneState {
  zone: ZoneType;
  activeSignals: string[];
  coherence: number;
  lastTransition?: ZoneTransition;
  transitionHistory: ZoneTransition[];
}

export interface ActorGraph {
  nodes: Map<string, ActorNode>;
  relationships: Map<string, string[]>;
}

export interface ActorNode {
  id: string;
  name?: string;
  authority_domains: string[];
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
    reliability_ratio: number;
    avg_response_time_hours: number;
    last_interaction: string;
  };
  first_seen: string;
  metadata: Record<string, unknown>;
}

export interface Action {
  id: string;
  timestamp: string;
  type: 'commitment' | 'delivery' | 'blocker' | 'resource_provision';
  description: string;
  commitment_id?: string;
  verified: boolean;
  outcome: 'kept' | 'broken' | 'pending' | 'unknown';
}

export interface PatternAnchor {
  pattern_id: string;
  description: string;
  category: 'timing' | 'commitment' | 'resource' | 'threat' | 'blocker' |
            'narrative_beat' | 'zone_transition';
  historical_occurrences: PatternOccurrence[];
  current_weight: number;
  confidence_interval: number;
  accuracy_rate: number;
  last_updated: string;
}

export interface PatternOccurrence {
  signal_id: string;
  timestamp: string;
  predicted_outcome: string;
  actual_outcome: string | null;
  accuracy: boolean | null;
  resolution_date: string | null;
}

export interface ViolationHistory {
  violations: MotivationViolation[];
  totalCount: number;
  criticalCount: number;
  lastViolation?: {
    timestamp: Date;
    violation: MotivationViolation;
    signal: NarrativeSignal;
  };
}
