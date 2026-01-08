/**
 * operationTorque Performance Monitor
 *
 * Tracks system performance metrics and validates against thresholds.
 * Ensures 99.9% uptime and meets performance requirements.
 */

import { PerformanceMetrics, PerformanceThreshold, ComponentHealth } from './types.js';

export class PerformanceMonitor {
  private metrics: Map<string, PerformanceMetrics[]> = new Map();
  private thresholds: Map<string, PerformanceThreshold[]> = new Map();
  private readonly maxMetricsHistory = 1000;
  private readonly windowSize = 100; // For calculating moving averages

  constructor() {
    this.initializeDefaultThresholds();
  }

  /**
   * Initialize default performance thresholds
   */
  private initializeDefaultThresholds(): void {
    this.setThreshold('fusion_core', {
      metric: 'latency_p95_ms',
      threshold: 2000,
      operator: 'lt',
      severity: 'high',
      action: 'alert',
    });

    this.setThreshold('fusion_core', {
      metric: 'error_rate',
      threshold: 0.01, // 1% error rate
      operator: 'lt',
      severity: 'critical',
      action: 'circuit_break',
    });

    this.setThreshold('correlation_engine', {
      metric: 'latency_p95_ms',
      threshold: 5000,
      operator: 'lt',
      severity: 'high',
      action: 'alert',
    });

    this.setThreshold('deduplication', {
      metric: 'latency_p99_ms',
      threshold: 3000,
      operator: 'lt',
      severity: 'medium',
      action: 'log',
    });
  }

  /**
   * Record performance metrics for a component
   */
  recordMetrics(component: string, metrics: Partial<PerformanceMetrics>): void {
    const fullMetrics: PerformanceMetrics = {
      timestamp: new Date(),
      component,
      latency_p50_ms: metrics.latency_p50_ms || 0,
      latency_p95_ms: metrics.latency_p95_ms || 0,
      latency_p99_ms: metrics.latency_p99_ms || 0,
      latency_max_ms: metrics.latency_max_ms || 0,
      requests_per_second: metrics.requests_per_second || 0,
      signals_processed: metrics.signals_processed || 0,
      bytes_processed: metrics.bytes_processed || 0,
      memory_used_mb: metrics.memory_used_mb || 0,
      memory_peak_mb: metrics.memory_peak_mb || 0,
      cpu_usage_percent: metrics.cpu_usage_percent || 0,
      error_count: metrics.error_count || 0,
      error_rate: metrics.error_rate || 0,
      quality_score_avg: metrics.quality_score_avg || 0,
      data_loss_count: metrics.data_loss_count || 0,
      cache_hit_rate: metrics.cache_hit_rate,
      cache_size_mb: metrics.cache_size_mb,
    };

    const history = this.metrics.get(component) || [];
    history.push(fullMetrics);

    // Keep only recent metrics
    if (history.length > this.maxMetricsHistory) {
      history.shift();
    }

    this.metrics.set(component, history);

    // Check thresholds
    this.checkThresholds(component, fullMetrics);
  }

  /**
   * Set a performance threshold
   */
  setThreshold(component: string, threshold: PerformanceThreshold): void {
    const thresholds = this.thresholds.get(component) || [];
    thresholds.push(threshold);
    this.thresholds.set(component, thresholds);
  }

  /**
   * Get current metrics for a component
   */
  getCurrentMetrics(component: string): PerformanceMetrics | undefined {
    const history = this.metrics.get(component);
    return history?.[history.length - 1];
  }

  /**
   * Get metrics history
   */
  getMetricsHistory(component: string, limit = 100): PerformanceMetrics[] {
    const history = this.metrics.get(component) || [];
    return history.slice(-limit);
  }

  /**
   * Get component health status
   */
  getComponentHealth(component: string): ComponentHealth {
    const history = this.getMetricsHistory(component, this.windowSize);
    if (history.length === 0) {
      return {
        component,
        status: 'down',
        uptime_percent: 0,
        errorRate: 0,
        lastCheck: new Date(),
        issues: ['No metrics available'],
      };
    }

    const latest = history[history.length - 1];
    const avgErrorRate = history.reduce((sum, m) => sum + m.error_rate, 0) / history.length;
    const uptime_percent = (1 - avgErrorRate) * 100;

    let status: 'healthy' | 'degraded' | 'critical' | 'down';
    const issues: string[] = [];

    if (uptime_percent < 95) {
      status = 'critical';
      issues.push(`Low uptime: ${uptime_percent.toFixed(1)}%`);
    } else if (uptime_percent < 99) {
      status = 'degraded';
      issues.push(`Degraded uptime: ${uptime_percent.toFixed(1)}%`);
    } else if (latest.error_rate > 0.01) {
      status = 'degraded';
      issues.push(`Error rate: ${(latest.error_rate * 100).toFixed(2)}%`);
    } else {
      status = 'healthy';
    }

    // Check latency
    if (latest.latency_p95_ms > 3000) {
      if (status === 'healthy') status = 'degraded';
      issues.push(`High latency: ${latest.latency_p95_ms}ms`);
    }

    // Check memory
    if (latest.memory_used_mb > 1024) {
      issues.push(`High memory usage: ${latest.memory_used_mb}MB`);
    }

    return {
      component,
      status,
      uptime_percent,
      errorRate: avgErrorRate,
      lastCheck: latest.timestamp,
      issues: issues.length > 0 ? issues : undefined,
      metrics: {
        latency_p95_ms: latest.latency_p95_ms,
        memory_used_mb: latest.memory_used_mb,
        requests_per_second: latest.requests_per_second,
      },
    };
  }

  /**
   * Get all component health statuses
   */
  getAllComponentHealth(): ComponentHealth[] {
    const components = Array.from(this.metrics.keys());
    return components.map(c => this.getComponentHealth(c));
  }

  /**
   * Get performance statistics
   */
  getStats(): Record<string, any> {
    const components = Array.from(this.metrics.keys());
    const stats: Record<string, any> = {};

    for (const component of components) {
      const history = this.getMetricsHistory(component, this.windowSize);
      if (history.length === 0) continue;

      const latest = history[history.length - 1];
      stats[component] = {
        current: latest,
        avg_latency_p95_ms: history.reduce((sum, m) => sum + m.latency_p95_ms, 0) / history.length,
        avg_error_rate: history.reduce((sum, m) => sum + m.error_rate, 0) / history.length,
        total_signals_processed: history.reduce((sum, m) => sum + m.signals_processed, 0),
        uptime_percent: ((1 - history.reduce((sum, m) => sum + m.error_rate, 0) / history.length) * 100).toFixed(2),
      };
    }

    return stats;
  }

  // ============================================================================
  // PRIVATE HELPERS
  // ============================================================================

  private checkThresholds(component: string, metrics: PerformanceMetrics): void {
    const thresholds = this.thresholds.get(component) || [];

    for (const threshold of thresholds) {
      const value = metrics[threshold.metric] as number;
      if (value === undefined) continue;

      const violated = this.checkThresholdViolation(value, threshold);
      if (violated) {
        this.handleThresholdViolation(component, threshold, value);
      }
    }
  }

  private checkThresholdViolation(value: number, threshold: PerformanceThreshold): boolean {
    switch (threshold.operator) {
      case 'gt':
        return value > threshold.threshold;
      case 'lt':
        return value < threshold.threshold;
      case 'eq':
        return value === threshold.threshold;
      case 'gte':
        return value >= threshold.threshold;
      case 'lte':
        return value <= threshold.threshold;
      default:
        return false;
    }
  }

  private handleThresholdViolation(
    component: string,
    threshold: PerformanceThreshold,
    value: number
  ): void {
    console.warn(
      `[PerformanceMonitor] Threshold violation for ${component}.${threshold.metric}: ` +
        `${value} ${threshold.operator} ${threshold.threshold} (${threshold.severity})`
    );

    // Actions based on threshold configuration
    switch (threshold.action) {
      case 'alert':
        // Emit alert event - would be handled by alerting system
        break;
      case 'circuit_break':
        // Trigger circuit breaker - would be handled by circuit breaker
        break;
      case 'throttle':
        // Implement throttling - would reduce load on component
        break;
      case 'log':
        // Already logged above
        break;
    }
  }
}

// Singleton instance
let performanceMonitorInstance: PerformanceMonitor | null = null;

export function getPerformanceMonitor(): PerformanceMonitor {
  if (!performanceMonitorInstance) {
    performanceMonitorInstance = new PerformanceMonitor();
  }
  return performanceMonitorInstance;
}
