/**
 * operationTorque Validation Gates Types
 *
 * Type system for comprehensive validation framework that ensures quality
 * across all components with zero data loss and automatic recovery.
 */

// ============================================================================
// VALIDATION GATE RESULTS
// ============================================================================

export interface ValidationResult {
  passed: boolean;
  gateId: string;
  timestamp: Date;
  checks: ValidationCheck[];
  metrics?: Record<string, number>;
  errors?: ValidationError[];
  warnings?: ValidationWarning[];
}

export interface ValidationCheck {
  checkId: string;
  name: string;
  passed: boolean;
  severity: 'critical' | 'high' | 'medium' | 'low';
  message: string;
  data?: any;
  duration_ms?: number;
}

export interface ValidationError {
  code: string;
  message: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  context?: Record<string, any>;
  recoverable: boolean;
  recoveryAction?: string;
}

export interface ValidationWarning {
  code: string;
  message: string;
  recommendation: string;
  context?: Record<string, any>;
}

// ============================================================================
// VALIDATION GATES
// ============================================================================

export type GateType =
  | 'input'           // Validate incoming data
  | 'processing'      // Validate during processing
  | 'output'          // Validate output before persistence
  | 'performance'     // Validate system performance
  | 'quality'         // Validate data quality
  | 'integrity';      // Validate data integrity

export interface ValidationGateConfig {
  gateId: string;
  type: GateType;
  enabled: boolean;
  thresholds: ValidationThresholds;
  skipOnError: boolean;    // Continue pipeline on validation error
  retryOnFailure: boolean;
  maxRetries: number;
  alertOnFailure: boolean;
}

export interface ValidationThresholds {
  // Quality thresholds
  minQualityScore?: number;         // 0-1
  minConfidence?: number;           // 0-1
  minCompleteness?: number;         // 0-1, % of required fields present

  // Performance thresholds
  maxLatency_ms?: number;
  maxMemoryUsage_mb?: number;
  minThroughput_ops?: number;

  // Data thresholds
  maxDataLoss?: number;             // 0-1, acceptable loss rate
  minAccuracy?: number;             // 0-1

  // Health thresholds
  minUptime?: number;               // 0-1, % uptime required
  maxErrorRate?: number;            // 0-1, acceptable error rate
}

// ============================================================================
// SIGNAL VALIDATION
// ============================================================================

export interface SignalValidationResult extends ValidationResult {
  signalId: string;
  source: string;
  qualityScore: number;           // 0-1
  completeness: number;           // 0-1, % of expected fields present
  consistency: boolean;           // No contradictions with existing data
  enrichmentStatus: EnrichmentStatus;
}

export interface EnrichmentStatus {
  entities_extracted: boolean;
  keywords_extracted: boolean;
  sentiment_analyzed: boolean;
  correlations_computed: boolean;
  context_linked: boolean;
}

export interface SignalQualityMetrics {
  completeness: number;           // 0-1
  confidence: number;             // 0-1
  freshness_hours: number;        // How old is the data
  source_reliability: number;     // 0-1, historical reliability of source
  content_length: number;         // Character count
  entity_count: number;
  correlation_count: number;
}

// ============================================================================
// CONTEXT VALIDATION
// ============================================================================

export interface ContextValidationResult extends ValidationResult {
  contextId: string;
  scope: string;
  integrityScore: number;         // 0-1
  consistency: boolean;
  indexIntegrity: boolean;
  relationshipIntegrity: boolean;
  memoryPoolHealth: MemoryPoolHealth[];
}

export interface MemoryPoolHealth {
  poolName: 'immediate' | 'working' | 'contextual' | 'pattern';
  signalCount: number;
  healthStatus: 'healthy' | 'degraded' | 'critical';
  issues?: string[];
  lastCompaction?: Date;
  fragmentationRatio?: number;    // 0-1
}

// ============================================================================
// PERFORMANCE MONITORING
// ============================================================================

export interface PerformanceMetrics {
  timestamp: Date;
  component: string;

  // Latency metrics
  latency_p50_ms: number;
  latency_p95_ms: number;
  latency_p99_ms: number;
  latency_max_ms: number;

  // Throughput metrics
  requests_per_second: number;
  signals_processed: number;
  bytes_processed: number;

  // Resource metrics
  memory_used_mb: number;
  memory_peak_mb: number;
  cpu_usage_percent: number;

  // Error metrics
  error_count: number;
  error_rate: number;           // 0-1

  // Quality metrics
  quality_score_avg: number;    // 0-1
  data_loss_count: number;

  // Cache metrics
  cache_hit_rate?: number;      // 0-1
  cache_size_mb?: number;
}

export interface PerformanceThreshold {
  metric: keyof PerformanceMetrics;
  threshold: number;
  operator: 'gt' | 'lt' | 'eq' | 'gte' | 'lte';
  severity: 'critical' | 'high' | 'medium' | 'low';
  action: 'alert' | 'throttle' | 'circuit_break' | 'log';
}

// ============================================================================
// CIRCUIT BREAKER
// ============================================================================

export type CircuitState = 'closed' | 'open' | 'half_open';

export interface CircuitBreakerConfig {
  failureThreshold: number;       // Number of failures before opening
  successThreshold: number;       // Number of successes to close from half-open
  timeout_ms: number;             // Time to wait before trying half-open
  resetTimeout_ms: number;        // Time to wait before resetting failure count
  monitorInterval_ms: number;     // How often to check circuit health
}

export interface CircuitBreakerState {
  circuitId: string;
  component: string;
  state: CircuitState;
  failureCount: number;
  successCount: number;
  lastFailure?: Date;
  lastSuccess?: Date;
  lastStateChange: Date;
  openedAt?: Date;
  halfOpenedAt?: Date;
  errorRate: number;              // 0-1, recent error rate
  metadata?: Record<string, any>;
}

export interface CircuitBreakerMetrics {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  rejectedRequests: number;       // Rejected due to open circuit
  stateChanges: number;
  currentState: CircuitState;
  uptime_percent: number;         // 0-100
}

// ============================================================================
// QUALITY SCORING
// ============================================================================

export interface QualityScore {
  overall: number;                // 0-1, weighted average
  dimensions: QualityDimensions;
  timestamp: Date;
  recommendation: QualityRecommendation;
}

export interface QualityDimensions {
  // Data quality
  completeness: number;           // 0-1, % of expected data present
  accuracy: number;               // 0-1, correctness of data
  consistency: number;            // 0-1, no contradictions
  timeliness: number;             // 0-1, freshness of data

  // Processing quality
  enrichment: number;             // 0-1, how well data is enriched
  correlation: number;            // 0-1, quality of correlations
  deduplication: number;          // 0-1, duplicate detection accuracy

  // System quality
  reliability: number;            // 0-1, system uptime/reliability
  performance: number;            // 0-1, meets performance targets
  availability: number;           // 0-1, system availability
}

export interface QualityRecommendation {
  action: 'continue' | 'investigate' | 'remediate' | 'alert';
  priority: 'low' | 'medium' | 'high' | 'critical';
  issues: string[];
  suggestions: string[];
}

// ============================================================================
// VALIDATION GATE ORCHESTRATION
// ============================================================================

export interface GateExecutionContext {
  executionId: string;
  startTime: Date;
  data: any;
  metadata: Record<string, any>;
  previousResults?: ValidationResult[];
}

export interface GatePipelineConfig {
  pipelineId: string;
  gates: ValidationGateConfig[];
  failFast: boolean;              // Stop on first critical failure
  parallelExecution: boolean;     // Execute gates in parallel when possible
  alerting: AlertingConfig;
  recovery: RecoveryConfig;
}

export interface AlertingConfig {
  enabled: boolean;
  channels: AlertChannel[];
  minSeverity: 'critical' | 'high' | 'medium' | 'low';
  throttle_minutes: number;       // Min time between alerts for same issue
}

export type AlertChannel = 'log' | 'command_palette' | 'webhook' | 'email';

export interface RecoveryConfig {
  autoRecover: boolean;
  maxRecoveryAttempts: number;
  recoveryStrategies: RecoveryStrategy[];
}

export interface RecoveryStrategy {
  errorPattern: string;           // Regex or error code pattern
  action: 'retry' | 'skip' | 'fallback' | 'manual';
  fallbackData?: any;
  retryDelay_ms?: number;
}

// ============================================================================
// HEALTH REPORTING
// ============================================================================

export interface SystemHealthReport {
  timestamp: Date;
  overallHealth: 'healthy' | 'degraded' | 'critical' | 'down';
  components: ComponentHealth[];
  gates: GateHealth[];
  circuitBreakers: CircuitBreakerState[];
  performanceMetrics: PerformanceMetrics[];
  recommendations: string[];
}

export interface ComponentHealth {
  component: string;
  status: 'healthy' | 'degraded' | 'critical' | 'down';
  uptime_percent: number;         // 0-100
  errorRate: number;              // 0-1
  lastCheck: Date;
  issues?: string[];
  metrics?: Record<string, number>;
}

export interface GateHealth {
  gateId: string;
  type: GateType;
  enabled: boolean;
  status: 'passing' | 'failing' | 'disabled';
  passRate: number;               // 0-1
  avgDuration_ms: number;
  lastExecution?: Date;
  recentFailures: number;
}

// ============================================================================
// VALIDATION EVENTS
// ============================================================================

export interface ValidationEvent {
  eventId: string;
  timestamp: Date;
  type: ValidationEventType;
  severity: 'info' | 'warning' | 'error' | 'critical';
  component: string;
  gateId?: string;
  message: string;
  data?: any;
  resolved: boolean;
  resolvedAt?: Date;
}

export type ValidationEventType =
  | 'gate_passed'
  | 'gate_failed'
  | 'threshold_exceeded'
  | 'circuit_opened'
  | 'circuit_closed'
  | 'quality_degraded'
  | 'performance_degraded'
  | 'data_loss_detected'
  | 'recovery_initiated'
  | 'recovery_succeeded'
  | 'recovery_failed'
  | 'system_health_changed';
