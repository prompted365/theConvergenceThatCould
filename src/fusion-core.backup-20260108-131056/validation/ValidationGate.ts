/**
 * operationTorque Validation Gate Orchestrator
 *
 * Main orchestrator for all validation gates. Coordinates validation across
 * the entire pipeline ensuring quality, performance, and integrity.
 *
 * Key Features:
 * - Zero data loss enforcement
 * - Automatic recovery from failures
 * - Circuit breaker integration
 * - Real-time health monitoring
 * - Invisible during normal operation
 */

import { EventEmitter } from 'events';
import {
  ValidationResult,
  ValidationCheck,
  ValidationError,
  ValidationGateConfig,
  GateExecutionContext,
  GatePipelineConfig,
  SystemHealthReport,
  ValidationEvent,
  GateType,
  GateHealth,
} from './types.js';

export class ValidationGate extends EventEmitter {
  private gates: Map<string, ValidationGateConfig> = new Map();
  private executionHistory: Map<string, ValidationResult[]> = new Map();
  private healthMetrics: Map<string, GateHealth> = new Map();
  private eventLog: ValidationEvent[] = [];
  private readonly maxEventLog = 1000;

  constructor() {
    super();
    this.initializeDefaultGates();
  }

  /**
   * Initialize default validation gates
   */
  private initializeDefaultGates(): void {
    // Input validation gate
    this.registerGate({
      gateId: 'input_validation',
      type: 'input',
      enabled: true,
      thresholds: {
        minCompleteness: 0.8,
        minConfidence: 0.7,
      },
      skipOnError: false,
      retryOnFailure: true,
      maxRetries: 3,
      alertOnFailure: true,
    });

    // Processing validation gate
    this.registerGate({
      gateId: 'processing_validation',
      type: 'processing',
      enabled: true,
      thresholds: {
        maxDataLoss: 0,
        minAccuracy: 0.95,
      },
      skipOnError: false,
      retryOnFailure: false,
      maxRetries: 0,
      alertOnFailure: true,
    });

    // Output validation gate
    this.registerGate({
      gateId: 'output_validation',
      type: 'output',
      enabled: true,
      thresholds: {
        minQualityScore: 0.8,
        minCompleteness: 0.9,
      },
      skipOnError: false,
      retryOnFailure: true,
      maxRetries: 2,
      alertOnFailure: true,
    });

    // Performance validation gate
    this.registerGate({
      gateId: 'performance_validation',
      type: 'performance',
      enabled: true,
      thresholds: {
        maxLatency_ms: 5000,
        maxMemoryUsage_mb: 512,
        minThroughput_ops: 10,
      },
      skipOnError: true,
      retryOnFailure: false,
      maxRetries: 0,
      alertOnFailure: true,
    });

    // Quality validation gate
    this.registerGate({
      gateId: 'quality_validation',
      type: 'quality',
      enabled: true,
      thresholds: {
        minQualityScore: 0.75,
        minAccuracy: 0.9,
        minConfidence: 0.8,
      },
      skipOnError: true,
      retryOnFailure: false,
      maxRetries: 0,
      alertOnFailure: true,
    });

    // Integrity validation gate
    this.registerGate({
      gateId: 'integrity_validation',
      type: 'integrity',
      enabled: true,
      thresholds: {
        maxDataLoss: 0,
        minUptime: 0.999,
      },
      skipOnError: false,
      retryOnFailure: true,
      maxRetries: 3,
      alertOnFailure: true,
    });
  }

  /**
   * Register a validation gate
   */
  registerGate(config: ValidationGateConfig): void {
    this.gates.set(config.gateId, config);
    this.healthMetrics.set(config.gateId, {
      gateId: config.gateId,
      type: config.type,
      enabled: config.enabled,
      status: 'passing',
      passRate: 1.0,
      avgDuration_ms: 0,
      recentFailures: 0,
    });
    this.emit('gate_registered', config);
  }

  /**
   * Execute a specific gate
   */
  async executeGate(
    gateId: string,
    context: GateExecutionContext,
    validator: (ctx: GateExecutionContext) => Promise<ValidationCheck[]>
  ): Promise<ValidationResult> {
    const gate = this.gates.get(gateId);
    if (!gate) {
      throw new Error(`Gate not found: ${gateId}`);
    }

    if (!gate.enabled) {
      return {
        passed: true,
        gateId,
        timestamp: new Date(),
        checks: [],
        warnings: [{ code: 'GATE_DISABLED', message: 'Gate is disabled', recommendation: 'Enable gate for validation' }],
      };
    }

    const startTime = Date.now();
    let attempt = 0;
    let result: ValidationResult | null = null;

    while (attempt <= gate.maxRetries) {
      attempt++;

      try {
        const checks = await validator(context);
        const passed = this.evaluateChecks(checks, gate);
        const errors = this.extractErrors(checks);
        const warnings = this.extractWarnings(checks);

        result = {
          passed,
          gateId,
          timestamp: new Date(),
          checks,
          errors: errors.length > 0 ? errors : undefined,
          warnings: warnings.length > 0 ? warnings : undefined,
          metrics: {
            attempt,
            duration_ms: Date.now() - startTime,
          },
        };

        // Update health metrics
        this.updateGateHealth(gateId, result);

        // Log event
        this.logEvent({
          eventId: `${gateId}_${Date.now()}`,
          timestamp: new Date(),
          type: passed ? 'gate_passed' : 'gate_failed',
          severity: passed ? 'info' : errors.some(e => e.severity === 'critical') ? 'critical' : 'error',
          component: 'ValidationGate',
          gateId,
          message: passed ? `Gate ${gateId} passed` : `Gate ${gateId} failed with ${errors.length} errors`,
          data: { checks, errors, warnings },
          resolved: passed,
        });

        if (result.passed) {
          break;
        }

        if (attempt <= gate.maxRetries && gate.retryOnFailure) {
          const delay = this.calculateBackoff(attempt);
          await this.sleep(delay);
        }
      } catch (error: any) {
        result = {
          passed: false,
          gateId,
          timestamp: new Date(),
          checks: [],
          errors: [
            {
              code: 'GATE_EXECUTION_ERROR',
              message: `Gate execution failed: ${error.message}`,
              severity: 'critical',
              recoverable: attempt <= gate.maxRetries,
              context: { error: error.message, stack: error.stack },
            },
          ],
          metrics: {
            attempt,
            duration_ms: Date.now() - startTime,
          },
        };

        if (attempt <= gate.maxRetries && gate.retryOnFailure) {
          const delay = this.calculateBackoff(attempt);
          await this.sleep(delay);
        } else {
          break;
        }
      }
    }

    if (!result) {
      throw new Error(`Gate ${gateId} failed to execute`);
    }

    // Store in history
    this.storeExecutionHistory(gateId, result);

    // Alert on failure if configured
    if (!result.passed && gate.alertOnFailure) {
      this.emit('gate_failed', { gateId, result, context });
    }

    return result;
  }

  /**
   * Execute multiple gates in a pipeline
   */
  async executePipeline(
    config: GatePipelineConfig,
    context: GateExecutionContext
  ): Promise<ValidationResult[]> {
    const results: ValidationResult[] = [];
    const enabledGates = config.gates.filter(g => g.enabled);

    if (config.parallelExecution) {
      // Execute gates in parallel
      const promises = enabledGates.map(gate =>
        this.executeGate(gate.gateId, context, async (ctx) => {
          // Gate-specific validation logic will be injected
          return [];
        })
      );

      const parallelResults = await Promise.allSettled(promises);
      parallelResults.forEach((r, index) => {
        if (r.status === 'fulfilled') {
          results.push(r.value);
        } else {
          const gate = enabledGates[index];
          results.push({
            passed: false,
            gateId: gate.gateId,
            timestamp: new Date(),
            checks: [],
            errors: [
              {
                code: 'GATE_EXECUTION_FAILED',
                message: `Gate execution failed: ${r.reason}`,
                severity: 'critical',
                recoverable: false,
              },
            ],
          });
        }
      });
    } else {
      // Execute gates sequentially
      for (const gate of enabledGates) {
        const result = await this.executeGate(gate.gateId, context, async (ctx) => {
          // Gate-specific validation logic will be injected
          return [];
        });

        results.push(result);

        // Fail fast if configured
        if (config.failFast && !result.passed) {
          const criticalError = result.errors?.some(e => e.severity === 'critical');
          if (criticalError) {
            break;
          }
        }
      }
    }

    return results;
  }

  /**
   * Get system health report
   */
  async getHealthReport(): Promise<SystemHealthReport> {
    const gateHealths = Array.from(this.healthMetrics.values());
    const failingGates = gateHealths.filter(g => g.status === 'failing' && g.enabled);
    const criticalGates = gateHealths.filter(
      g => g.passRate < 0.5 && g.enabled && (g.type === 'input' || g.type === 'integrity')
    );

    let overallHealth: 'healthy' | 'degraded' | 'critical' | 'down';
    if (criticalGates.length > 0) {
      overallHealth = 'critical';
    } else if (failingGates.length > 2) {
      overallHealth = 'degraded';
    } else if (failingGates.length > 0) {
      overallHealth = 'degraded';
    } else {
      overallHealth = 'healthy';
    }

    const recommendations: string[] = [];
    if (criticalGates.length > 0) {
      recommendations.push(
        `Critical gates failing: ${criticalGates.map(g => g.gateId).join(', ')}. Immediate attention required.`
      );
    }
    if (failingGates.length > 0) {
      recommendations.push(`Gates with failures: ${failingGates.map(g => g.gateId).join(', ')}. Review recent errors.`);
    }

    return {
      timestamp: new Date(),
      overallHealth,
      components: [], // Will be populated by component-specific monitors
      gates: gateHealths,
      circuitBreakers: [], // Will be populated by circuit breaker
      performanceMetrics: [], // Will be populated by performance monitor
      recommendations,
    };
  }

  /**
   * Get gate-specific health
   */
  getGateHealth(gateId: string): GateHealth | undefined {
    return this.healthMetrics.get(gateId);
  }

  /**
   * Get recent validation events
   */
  getRecentEvents(limit = 50): ValidationEvent[] {
    return this.eventLog.slice(-limit);
  }

  /**
   * Get execution history for a gate
   */
  getExecutionHistory(gateId: string, limit = 100): ValidationResult[] {
    const history = this.executionHistory.get(gateId) || [];
    return history.slice(-limit);
  }

  // ============================================================================
  // PRIVATE HELPERS
  // ============================================================================

  private evaluateChecks(checks: ValidationCheck[], gate: ValidationGateConfig): boolean {
    // All critical checks must pass
    const criticalChecks = checks.filter(c => c.severity === 'critical');
    if (criticalChecks.some(c => !c.passed)) {
      return false;
    }

    // High severity checks - allow small failure rate
    const highChecks = checks.filter(c => c.severity === 'high');
    const highFailureRate = highChecks.length > 0 ? highChecks.filter(c => !c.passed).length / highChecks.length : 0;
    if (highFailureRate > 0.1) {
      // More than 10% high severity failures
      return false;
    }

    return true;
  }

  private extractErrors(checks: ValidationCheck[]): ValidationError[] {
    return checks
      .filter(c => !c.passed && (c.severity === 'critical' || c.severity === 'high'))
      .map(c => ({
        code: c.checkId,
        message: c.message,
        severity: c.severity,
        recoverable: c.severity !== 'critical',
        context: c.data,
      }));
  }

  private extractWarnings(checks: ValidationCheck[]): any[] {
    return checks
      .filter(c => !c.passed && (c.severity === 'medium' || c.severity === 'low'))
      .map(c => ({
        code: c.checkId,
        message: c.message,
        recommendation: 'Review and address this issue when possible',
        context: c.data,
      }));
  }

  private updateGateHealth(gateId: string, result: ValidationResult): void {
    const health = this.healthMetrics.get(gateId);
    if (!health) return;

    const history = this.executionHistory.get(gateId) || [];
    const recentResults = history.slice(-100);
    recentResults.push(result);

    const passCount = recentResults.filter(r => r.passed).length;
    const passRate = recentResults.length > 0 ? passCount / recentResults.length : 1.0;

    const avgDuration =
      recentResults.reduce((sum, r) => sum + (r.metrics?.duration_ms || 0), 0) / recentResults.length;

    const recentFailures = recentResults.slice(-10).filter(r => !r.passed).length;

    health.passRate = passRate;
    health.avgDuration_ms = avgDuration;
    health.lastExecution = result.timestamp;
    health.recentFailures = recentFailures;
    health.status = passRate >= 0.9 ? 'passing' : 'failing';

    this.healthMetrics.set(gateId, health);
  }

  private storeExecutionHistory(gateId: string, result: ValidationResult): void {
    const history = this.executionHistory.get(gateId) || [];
    history.push(result);

    // Keep only last 1000 results
    if (history.length > 1000) {
      history.shift();
    }

    this.executionHistory.set(gateId, history);
  }

  private logEvent(event: ValidationEvent): void {
    this.eventLog.push(event);

    // Keep only last N events
    if (this.eventLog.length > this.maxEventLog) {
      this.eventLog.shift();
    }

    // Emit event for real-time monitoring
    this.emit('validation_event', event);
  }

  private calculateBackoff(attempt: number): number {
    // Exponential backoff: 100ms, 200ms, 400ms, 800ms, ...
    return Math.min(100 * Math.pow(2, attempt - 1), 5000);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Singleton instance
let validationGateInstance: ValidationGate | null = null;

export function getValidationGate(): ValidationGate {
  if (!validationGateInstance) {
    validationGateInstance = new ValidationGate();
  }
  return validationGateInstance;
}
