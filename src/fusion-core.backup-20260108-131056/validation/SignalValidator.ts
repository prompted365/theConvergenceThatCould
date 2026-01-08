/**
 * operationTorque Signal Validator
 *
 * Validates signal quality from all streams (MeetGeek, Screenpipe, Filesystem, GitHub).
 * Ensures data completeness, consistency, and quality before processing.
 *
 * Validation Rules:
 * - Schema validation (all required fields present)
 * - Content quality (non-empty, meaningful data)
 * - Consistency (no contradictions)
 * - Source reliability (track source quality over time)
 * - Temporal validity (timestamps make sense)
 */

import { RawSignal } from '../types/fusion-core.js';
import { StreamSignal, StreamSource } from '../correlate/types.js';
import {
  SignalValidationResult,
  ValidationCheck,
  SignalQualityMetrics,
  EnrichmentStatus,
} from './types.js';

export class SignalValidator {
  private sourceReliability: Map<StreamSource, number> = new Map();
  private validationCount: Map<StreamSource, { total: number; passed: number }> = new Map();

  constructor() {
    // Initialize source reliability scores
    this.sourceReliability.set('meetgeek', 0.95);
    this.sourceReliability.set('screenpipe', 0.85);
    this.sourceReliability.set('filesystem', 0.9);
    this.sourceReliability.set('github', 0.98);
  }

  /**
   * Validate a RawSignal from fusion-core
   */
  async validateRawSignal(signal: RawSignal): Promise<SignalValidationResult> {
    const checks: ValidationCheck[] = [];
    const startTime = Date.now();

    // 1. Schema validation
    checks.push(await this.validateSchema(signal));

    // 2. Content validation
    checks.push(await this.validateContent(signal));

    // 3. Temporal validation
    checks.push(await this.validateTemporal(signal));

    // 4. Participant validation
    checks.push(await this.validateParticipants(signal));

    // 5. Metadata validation
    checks.push(await this.validateMetadata(signal));

    // Calculate quality metrics
    const qualityMetrics = this.calculateQualityMetrics(signal, checks);
    const enrichmentStatus = this.checkEnrichmentStatus(signal);

    const passed = checks.every(c => c.passed || c.severity === 'low');
    const qualityScore = this.calculateQualityScore(qualityMetrics, checks);
    const completeness = this.calculateCompleteness(signal);

    // Update source reliability
    this.updateSourceReliability(signal.source as StreamSource, passed);

    return {
      passed,
      gateId: 'signal_validation',
      timestamp: new Date(),
      checks,
      signalId: signal.id,
      source: signal.source,
      qualityScore,
      completeness,
      consistency: this.checkConsistency(signal, checks),
      enrichmentStatus,
      metrics: {
        validation_duration_ms: Date.now() - startTime,
        check_count: checks.length,
        ...qualityMetrics,
      },
    };
  }

  /**
   * Validate a StreamSignal from correlation engine
   */
  async validateStreamSignal(signal: StreamSignal): Promise<SignalValidationResult> {
    const checks: ValidationCheck[] = [];
    const startTime = Date.now();

    // 1. Schema validation
    checks.push(await this.validateStreamSchema(signal));

    // 2. Content validation
    checks.push(await this.validateStreamContent(signal));

    // 3. Temporal validation
    checks.push(await this.validateStreamTemporal(signal));

    // 4. Context validation
    checks.push(await this.validateStreamContext(signal));

    // 5. Metadata validation
    checks.push(await this.validateStreamMetadata(signal));

    // 6. Correlation hints validation
    checks.push(await this.validateCorrelationHints(signal));

    // Calculate quality metrics
    const qualityMetrics = this.calculateStreamQualityMetrics(signal, checks);
    const enrichmentStatus = this.checkStreamEnrichmentStatus(signal);

    const passed = checks.every(c => c.passed || c.severity === 'low');
    const qualityScore = this.calculateQualityScore(qualityMetrics, checks);
    const completeness = this.calculateStreamCompleteness(signal);

    // Update source reliability
    this.updateSourceReliability(signal.source, passed);

    return {
      passed,
      gateId: 'stream_signal_validation',
      timestamp: new Date(),
      checks,
      signalId: signal.id,
      source: signal.source,
      qualityScore,
      completeness,
      consistency: this.checkStreamConsistency(signal, checks),
      enrichmentStatus,
      metrics: {
        validation_duration_ms: Date.now() - startTime,
        check_count: checks.length,
        ...qualityMetrics,
      },
    };
  }

  /**
   * Get source reliability score
   */
  getSourceReliability(source: StreamSource): number {
    return this.sourceReliability.get(source) || 0.5;
  }

  /**
   * Get validation statistics
   */
  getStats(): Record<string, any> {
    const stats: Record<string, any> = {
      sources: {},
    };

    for (const [source, reliability] of this.sourceReliability.entries()) {
      const counts = this.validationCount.get(source) || { total: 0, passed: 0 };
      stats.sources[source] = {
        reliability,
        total_validations: counts.total,
        passed_validations: counts.passed,
        pass_rate: counts.total > 0 ? counts.passed / counts.total : 0,
      };
    }

    return stats;
  }

  // ============================================================================
  // RAW SIGNAL VALIDATION
  // ============================================================================

  private async validateSchema(signal: RawSignal): Promise<ValidationCheck> {
    const errors: string[] = [];

    if (!signal.id) errors.push('Missing signal ID');
    if (!signal.timestamp) errors.push('Missing timestamp');
    if (!signal.source) errors.push('Missing source');
    if (!signal.source_id) errors.push('Missing source_id');
    if (!Array.isArray(signal.participants)) errors.push('Invalid participants field');
    if (!signal.raw_data) errors.push('Missing raw_data');

    return {
      checkId: 'schema_validation',
      name: 'Schema Validation',
      passed: errors.length === 0,
      severity: 'critical',
      message: errors.length === 0 ? 'Schema is valid' : `Schema validation failed: ${errors.join(', ')}`,
      data: { errors },
    };
  }

  private async validateContent(signal: RawSignal): Promise<ValidationCheck> {
    const issues: string[] = [];

    // Check if raw_data has content
    if (!signal.raw_data || typeof signal.raw_data !== 'object') {
      return {
        checkId: 'content_validation',
        name: 'Content Validation',
        passed: false,
        severity: 'high',
        message: 'Raw data is empty or invalid',
        data: { type: typeof signal.raw_data },
      };
    }

    // Extract content based on source
    let contentLength = 0;
    const data = signal.raw_data;

    if (data.transcript) contentLength += data.transcript.length;
    if (data.summary) contentLength += data.summary.length;
    if (data.body) contentLength += data.body.length;
    if (data.text) contentLength += data.text.length;
    if (data.content) contentLength += data.content.length;

    if (contentLength < 10) {
      issues.push('Content is too short (< 10 characters)');
    }

    if (contentLength > 1000000) {
      issues.push('Content is suspiciously long (> 1MB)');
    }

    return {
      checkId: 'content_validation',
      name: 'Content Validation',
      passed: issues.length === 0,
      severity: issues.length > 0 ? 'medium' : 'low',
      message: issues.length === 0 ? 'Content is valid' : `Content issues: ${issues.join(', ')}`,
      data: { content_length: contentLength, issues },
    };
  }

  private async validateTemporal(signal: RawSignal): Promise<ValidationCheck> {
    const errors: string[] = [];
    const now = Date.now();
    const timestamp = new Date(signal.timestamp).getTime();

    // Check if timestamp is valid
    if (isNaN(timestamp)) {
      errors.push('Invalid timestamp format');
    } else {
      // Check if timestamp is in the future
      if (timestamp > now + 60000) {
        // Allow 1 min clock skew
        errors.push('Timestamp is in the future');
      }

      // Check if timestamp is too old (> 1 year)
      if (timestamp < now - 365 * 24 * 60 * 60 * 1000) {
        errors.push('Timestamp is more than 1 year old');
      }
    }

    // Validate duration if present
    if (signal.metadata?.duration !== undefined) {
      const duration = signal.metadata.duration;
      if (duration < 0) {
        errors.push('Duration is negative');
      }
      if (duration > 24 * 60 * 60) {
        // More than 24 hours
        errors.push('Duration is suspiciously long (> 24 hours)');
      }
    }

    return {
      checkId: 'temporal_validation',
      name: 'Temporal Validation',
      passed: errors.length === 0,
      severity: 'high',
      message: errors.length === 0 ? 'Temporal data is valid' : `Temporal issues: ${errors.join(', ')}`,
      data: { timestamp: signal.timestamp, errors },
    };
  }

  private async validateParticipants(signal: RawSignal): Promise<ValidationCheck> {
    const warnings: string[] = [];

    if (signal.participants.length === 0) {
      warnings.push('No participants specified');
    }

    if (signal.participants.length > 100) {
      warnings.push('Suspiciously large number of participants (> 100)');
    }

    // Check for duplicate participants
    const unique = new Set(signal.participants);
    if (unique.size !== signal.participants.length) {
      warnings.push('Duplicate participants detected');
    }

    // Check for empty participant names
    const emptyParticipants = signal.participants.filter(p => !p || p.trim() === '');
    if (emptyParticipants.length > 0) {
      warnings.push(`${emptyParticipants.length} empty participant names`);
    }

    return {
      checkId: 'participant_validation',
      name: 'Participant Validation',
      passed: warnings.length === 0,
      severity: 'medium',
      message: warnings.length === 0 ? 'Participants are valid' : `Participant issues: ${warnings.join(', ')}`,
      data: { participant_count: signal.participants.length, warnings },
    };
  }

  private async validateMetadata(signal: RawSignal): Promise<ValidationCheck> {
    const warnings: string[] = [];

    if (!signal.metadata || typeof signal.metadata !== 'object') {
      warnings.push('Metadata is missing or invalid');
    }

    return {
      checkId: 'metadata_validation',
      name: 'Metadata Validation',
      passed: warnings.length === 0,
      severity: 'low',
      message: warnings.length === 0 ? 'Metadata is valid' : `Metadata issues: ${warnings.join(', ')}`,
      data: { metadata: signal.metadata, warnings },
    };
  }

  // ============================================================================
  // STREAM SIGNAL VALIDATION
  // ============================================================================

  private async validateStreamSchema(signal: StreamSignal): Promise<ValidationCheck> {
    const errors: string[] = [];

    if (!signal.id) errors.push('Missing signal ID');
    if (!signal.timestamp) errors.push('Missing timestamp');
    if (!signal.source) errors.push('Missing source');
    if (!signal.metadata) errors.push('Missing metadata');
    if (!signal.content) errors.push('Missing content');
    if (!signal.context) errors.push('Missing context');
    if (!signal.temporal) errors.push('Missing temporal');
    if (!signal.correlation_hints) errors.push('Missing correlation_hints');

    return {
      checkId: 'stream_schema_validation',
      name: 'Stream Schema Validation',
      passed: errors.length === 0,
      severity: 'critical',
      message: errors.length === 0 ? 'Stream schema is valid' : `Schema validation failed: ${errors.join(', ')}`,
      data: { errors },
    };
  }

  private async validateStreamContent(signal: StreamSignal): Promise<ValidationCheck> {
    const issues: string[] = [];

    if (!signal.content.text && !signal.content.entities?.length) {
      issues.push('No text or entities extracted');
    }

    if (signal.content.text && signal.content.text.length < 5) {
      issues.push('Content text is too short');
    }

    if (signal.content.entities && signal.content.entities.length > 1000) {
      issues.push('Suspiciously large number of entities');
    }

    return {
      checkId: 'stream_content_validation',
      name: 'Stream Content Validation',
      passed: issues.length === 0,
      severity: 'high',
      message: issues.length === 0 ? 'Stream content is valid' : `Content issues: ${issues.join(', ')}`,
      data: { issues },
    };
  }

  private async validateStreamTemporal(signal: StreamSignal): Promise<ValidationCheck> {
    const errors: string[] = [];
    const now = Date.now();
    const timestamp = signal.timestamp.getTime();

    if (isNaN(timestamp)) {
      errors.push('Invalid timestamp');
    } else {
      if (timestamp > now + 60000) {
        errors.push('Timestamp in future');
      }
      if (timestamp < now - 365 * 24 * 60 * 60 * 1000) {
        errors.push('Timestamp too old');
      }
    }

    if (signal.temporal.start_time && signal.temporal.end_time) {
      const start = signal.temporal.start_time.getTime();
      const end = signal.temporal.end_time.getTime();
      if (start > end) {
        errors.push('Start time after end time');
      }
    }

    return {
      checkId: 'stream_temporal_validation',
      name: 'Stream Temporal Validation',
      passed: errors.length === 0,
      severity: 'high',
      message: errors.length === 0 ? 'Temporal data valid' : `Temporal issues: ${errors.join(', ')}`,
      data: { errors },
    };
  }

  private async validateStreamContext(signal: StreamSignal): Promise<ValidationCheck> {
    const warnings: string[] = [];

    if (!signal.context.participants?.length && !signal.context.artifacts?.length) {
      warnings.push('No participants or artifacts in context');
    }

    return {
      checkId: 'stream_context_validation',
      name: 'Stream Context Validation',
      passed: warnings.length === 0,
      severity: 'medium',
      message: warnings.length === 0 ? 'Context is valid' : `Context issues: ${warnings.join(', ')}`,
      data: { warnings },
    };
  }

  private async validateStreamMetadata(signal: StreamSignal): Promise<ValidationCheck> {
    const errors: string[] = [];

    if (signal.metadata.confidence < 0 || signal.metadata.confidence > 1) {
      errors.push('Invalid confidence value (must be 0-1)');
    }

    if (!signal.metadata.sourceId) {
      errors.push('Missing sourceId in metadata');
    }

    return {
      checkId: 'stream_metadata_validation',
      name: 'Stream Metadata Validation',
      passed: errors.length === 0,
      severity: 'medium',
      message: errors.length === 0 ? 'Metadata valid' : `Metadata issues: ${errors.join(', ')}`,
      data: { errors },
    };
  }

  private async validateCorrelationHints(signal: StreamSignal): Promise<ValidationCheck> {
    const warnings: string[] = [];

    if (
      !signal.correlation_hints.project_markers?.length &&
      !signal.correlation_hints.thread_markers?.length &&
      !signal.correlation_hints.related_signals?.length
    ) {
      warnings.push('No correlation hints provided');
    }

    return {
      checkId: 'correlation_hints_validation',
      name: 'Correlation Hints Validation',
      passed: warnings.length === 0,
      severity: 'low',
      message: warnings.length === 0 ? 'Correlation hints valid' : `Hints issues: ${warnings.join(', ')}`,
      data: { warnings },
    };
  }

  // ============================================================================
  // QUALITY METRICS
  // ============================================================================

  private calculateQualityMetrics(signal: RawSignal, checks: ValidationCheck[]): SignalQualityMetrics {
    const completeness = this.calculateCompleteness(signal);
    const confidence = checks.filter(c => c.passed).length / checks.length;
    const now = Date.now();
    const signalTime = new Date(signal.timestamp).getTime();
    const freshness_hours = (now - signalTime) / (1000 * 60 * 60);
    const source_reliability = this.sourceReliability.get(signal.source as StreamSource) || 0.5;

    // Extract content length
    let content_length = 0;
    const data = signal.raw_data;
    if (data.transcript) content_length += data.transcript.length;
    if (data.summary) content_length += data.summary.length;
    if (data.body) content_length += data.body.length;
    if (data.text) content_length += data.text.length;

    return {
      completeness,
      confidence,
      freshness_hours,
      source_reliability,
      content_length,
      entity_count: 0, // Will be populated after enrichment
      correlation_count: 0,
    };
  }

  private calculateStreamQualityMetrics(signal: StreamSignal, checks: ValidationCheck[]): SignalQualityMetrics {
    const completeness = this.calculateStreamCompleteness(signal);
    const confidence = signal.metadata.confidence;
    const now = Date.now();
    const signalTime = signal.timestamp.getTime();
    const freshness_hours = (now - signalTime) / (1000 * 60 * 60);
    const source_reliability = this.sourceReliability.get(signal.source) || 0.5;

    return {
      completeness,
      confidence,
      freshness_hours,
      source_reliability,
      content_length: signal.content.text?.length || 0,
      entity_count: signal.content.entities?.length || 0,
      correlation_count: signal.correlation_hints.related_signals?.length || 0,
    };
  }

  private calculateQualityScore(metrics: SignalQualityMetrics, checks: ValidationCheck[]): number {
    // Weighted average of quality dimensions
    const weights = {
      completeness: 0.25,
      confidence: 0.25,
      source_reliability: 0.2,
      check_pass_rate: 0.2,
      freshness: 0.1,
    };

    const checkPassRate = checks.filter(c => c.passed).length / checks.length;
    const freshnessScore = Math.max(0, 1 - metrics.freshness_hours / (24 * 7)); // Decay over 7 days

    return (
      metrics.completeness * weights.completeness +
      metrics.confidence * weights.confidence +
      metrics.source_reliability * weights.source_reliability +
      checkPassRate * weights.check_pass_rate +
      freshnessScore * weights.freshness
    );
  }

  private calculateCompleteness(signal: RawSignal): number {
    const requiredFields = ['id', 'timestamp', 'source', 'source_id', 'participants', 'raw_data'];
    const presentFields = requiredFields.filter(field => {
      const value = (signal as any)[field];
      return value !== undefined && value !== null && value !== '';
    });

    return presentFields.length / requiredFields.length;
  }

  private calculateStreamCompleteness(signal: StreamSignal): number {
    let score = 0;
    let total = 0;

    // Core fields (required)
    const coreFields = ['id', 'timestamp', 'source', 'metadata', 'content', 'context', 'temporal', 'correlation_hints'];
    coreFields.forEach(field => {
      total++;
      if ((signal as any)[field]) score++;
    });

    // Content fields (optional but valuable)
    if (signal.content.text) score += 0.5;
    if (signal.content.entities?.length) score += 0.5;
    if (signal.content.keywords?.length) score += 0.25;
    if (signal.content.sentiment) score += 0.25;
    total += 1.5;

    // Context fields
    if (signal.context.participants?.length) score += 0.5;
    if (signal.context.artifacts?.length) score += 0.5;
    total += 1;

    return score / total;
  }

  private checkEnrichmentStatus(signal: RawSignal): EnrichmentStatus {
    // For RawSignal, enrichment hasn't happened yet
    return {
      entities_extracted: false,
      keywords_extracted: false,
      sentiment_analyzed: false,
      correlations_computed: false,
      context_linked: false,
    };
  }

  private checkStreamEnrichmentStatus(signal: StreamSignal): EnrichmentStatus {
    return {
      entities_extracted: !!signal.content.entities?.length,
      keywords_extracted: !!signal.content.keywords?.length,
      sentiment_analyzed: !!signal.content.sentiment,
      correlations_computed: !!signal.correlation_hints.related_signals?.length,
      context_linked: !!signal.context.scope,
    };
  }

  private checkConsistency(signal: RawSignal, checks: ValidationCheck[]): boolean {
    // Check for temporal consistency
    const temporalCheck = checks.find(c => c.checkId === 'temporal_validation');
    return temporalCheck ? temporalCheck.passed : true;
  }

  private checkStreamConsistency(signal: StreamSignal, checks: ValidationCheck[]): boolean {
    const temporalCheck = checks.find(c => c.checkId === 'stream_temporal_validation');
    return temporalCheck ? temporalCheck.passed : true;
  }

  private updateSourceReliability(source: StreamSource, passed: boolean): void {
    const current = this.sourceReliability.get(source) || 0.5;
    const counts = this.validationCount.get(source) || { total: 0, passed: 0 };

    counts.total++;
    if (passed) counts.passed++;

    // Update reliability with exponential moving average
    const alpha = 0.1; // Learning rate
    const newReliability = passed ? current + alpha * (1 - current) : current - alpha * current;

    this.sourceReliability.set(source, Math.max(0.1, Math.min(1.0, newReliability)));
    this.validationCount.set(source, counts);
  }
}

// Singleton instance
let signalValidatorInstance: SignalValidator | null = null;

export function getSignalValidator(): SignalValidator {
  if (!signalValidatorInstance) {
    signalValidatorInstance = new SignalValidator();
  }
  return signalValidatorInstance;
}
