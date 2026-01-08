/**
 * operationTorque Circuit Breaker
 *
 * Prevents cascade failures by opening circuits when components fail.
 * Implements automatic recovery and health monitoring.
 *
 * States:
 * - CLOSED: Normal operation, requests pass through
 * - OPEN: Circuit broken, requests fail fast
 * - HALF_OPEN: Testing if component recovered
 */

import { EventEmitter } from 'events';
import {
  CircuitState,
  CircuitBreakerConfig,
  CircuitBreakerState,
  CircuitBreakerMetrics,
} from './types.js';

export class CircuitBreaker extends EventEmitter {
  private circuits: Map<string, CircuitBreakerState> = new Map();
  private configs: Map<string, CircuitBreakerConfig> = new Map();
  private metrics: Map<string, CircuitBreakerMetrics> = new Map();
  private monitorIntervals: Map<string, NodeJS.Timeout> = new Map();

  constructor() {
    super();
  }

  /**
   * Register a circuit breaker for a component
   */
  register(
    component: string,
    config: Partial<CircuitBreakerConfig> = {}
  ): void {
    const fullConfig: CircuitBreakerConfig = {
      failureThreshold: config.failureThreshold || 5,
      successThreshold: config.successThreshold || 2,
      timeout_ms: config.timeout_ms || 60000, // 1 minute
      resetTimeout_ms: config.resetTimeout_ms || 300000, // 5 minutes
      monitorInterval_ms: config.monitorInterval_ms || 10000, // 10 seconds
    };

    this.configs.set(component, fullConfig);

    const circuitId = `circuit_${component}`;
    this.circuits.set(circuitId, {
      circuitId,
      component,
      state: 'closed',
      failureCount: 0,
      successCount: 0,
      lastStateChange: new Date(),
      errorRate: 0,
    });

    this.metrics.set(circuitId, {
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      rejectedRequests: 0,
      stateChanges: 0,
      currentState: 'closed',
      uptime_percent: 100,
    });

    // Start monitoring
    this.startMonitoring(component);

    this.emit('circuit_registered', { component, circuitId });
  }

  /**
   * Execute a function with circuit breaker protection
   */
  async execute<T>(
    component: string,
    fn: () => Promise<T>
  ): Promise<T> {
    const circuitId = `circuit_${component}`;
    const state = this.circuits.get(circuitId);
    const config = this.configs.get(component);
    const metrics = this.metrics.get(circuitId);

    if (!state || !config || !metrics) {
      throw new Error(`Circuit breaker not registered for ${component}`);
    }

    metrics.totalRequests++;

    // Check if circuit is open
    if (state.state === 'open') {
      // Check if timeout has passed
      const now = Date.now();
      const openedAt = state.openedAt?.getTime() || 0;
      if (now - openedAt >= config.timeout_ms) {
        // Try half-open
        this.transitionToHalfOpen(circuitId);
      } else {
        // Reject request
        metrics.rejectedRequests++;
        throw new Error(`Circuit breaker is open for ${component}`);
      }
    }

    try {
      const result = await fn();
      this.recordSuccess(circuitId);
      metrics.successfulRequests++;
      return result;
    } catch (error) {
      this.recordFailure(circuitId);
      metrics.failedRequests++;
      throw error;
    }
  }

  /**
   * Get circuit state
   */
  getState(component: string): CircuitBreakerState | undefined {
    const circuitId = `circuit_${component}`;
    return this.circuits.get(circuitId);
  }

  /**
   * Get circuit metrics
   */
  getMetrics(component: string): CircuitBreakerMetrics | undefined {
    const circuitId = `circuit_${component}`;
    return this.metrics.get(circuitId);
  }

  /**
   * Get all circuit states
   */
  getAllStates(): CircuitBreakerState[] {
    return Array.from(this.circuits.values());
  }

  /**
   * Force circuit to close (manual recovery)
   */
  forceClose(component: string): void {
    const circuitId = `circuit_${component}`;
    const state = this.circuits.get(circuitId);
    if (!state) return;

    state.state = 'closed';
    state.failureCount = 0;
    state.successCount = 0;
    state.lastStateChange = new Date();
    state.errorRate = 0;

    this.circuits.set(circuitId, state);
    this.emit('circuit_closed', { component, circuitId, manual: true });
  }

  /**
   * Force circuit to open (manual intervention)
   */
  forceOpen(component: string): void {
    const circuitId = `circuit_${component}`;
    const state = this.circuits.get(circuitId);
    if (!state) return;

    state.state = 'open';
    state.openedAt = new Date();
    state.lastStateChange = new Date();

    this.circuits.set(circuitId, state);
    this.emit('circuit_opened', { component, circuitId, manual: true });
  }

  /**
   * Cleanup and stop monitoring
   */
  cleanup(): void {
    for (const interval of this.monitorIntervals.values()) {
      clearInterval(interval);
    }
    this.monitorIntervals.clear();
  }

  // ============================================================================
  // PRIVATE METHODS
  // ============================================================================

  private recordSuccess(circuitId: string): void {
    const state = this.circuits.get(circuitId);
    const config = this.configs.get(state?.component || '');
    if (!state || !config) return;

    if (state.state === 'half_open') {
      state.successCount++;
      if (state.successCount >= config.successThreshold) {
        this.transitionToClosed(circuitId);
      }
    } else if (state.state === 'closed') {
      // Reset failure count on success in closed state
      state.failureCount = 0;
    }

    state.lastSuccess = new Date();
    this.circuits.set(circuitId, state);
  }

  private recordFailure(circuitId: string): void {
    const state = this.circuits.get(circuitId);
    const config = this.configs.get(state?.component || '');
    if (!state || !config) return;

    state.failureCount++;
    state.lastFailure = new Date();

    if (state.state === 'half_open') {
      // Any failure in half-open goes back to open
      this.transitionToOpen(circuitId);
    } else if (state.state === 'closed') {
      // Check if we should open
      if (state.failureCount >= config.failureThreshold) {
        this.transitionToOpen(circuitId);
      }
    }

    this.circuits.set(circuitId, state);
  }

  private transitionToOpen(circuitId: string): void {
    const state = this.circuits.get(circuitId);
    const metrics = this.metrics.get(circuitId);
    if (!state || !metrics) return;

    state.state = 'open';
    state.openedAt = new Date();
    state.lastStateChange = new Date();
    state.successCount = 0;

    metrics.stateChanges++;
    metrics.currentState = 'open';

    this.circuits.set(circuitId, state);
    this.emit('circuit_opened', { component: state.component, circuitId, state });

    console.error(
      `[CircuitBreaker] Circuit OPENED for ${state.component} ` +
        `(failures: ${state.failureCount}, error rate: ${(state.errorRate * 100).toFixed(2)}%)`
    );
  }

  private transitionToHalfOpen(circuitId: string): void {
    const state = this.circuits.get(circuitId);
    const metrics = this.metrics.get(circuitId);
    if (!state || !metrics) return;

    state.state = 'half_open';
    state.halfOpenedAt = new Date();
    state.lastStateChange = new Date();
    state.successCount = 0;
    state.failureCount = 0;

    metrics.stateChanges++;
    metrics.currentState = 'half_open';

    this.circuits.set(circuitId, state);
    this.emit('circuit_half_open', { component: state.component, circuitId, state });

    console.warn(`[CircuitBreaker] Circuit HALF-OPEN for ${state.component}, testing recovery...`);
  }

  private transitionToClosed(circuitId: string): void {
    const state = this.circuits.get(circuitId);
    const metrics = this.metrics.get(circuitId);
    if (!state || !metrics) return;

    const wasOpen = state.state === 'open' || state.state === 'half_open';

    state.state = 'closed';
    state.lastStateChange = new Date();
    state.failureCount = 0;
    state.successCount = 0;
    state.errorRate = 0;

    metrics.stateChanges++;
    metrics.currentState = 'closed';

    this.circuits.set(circuitId, state);
    this.emit('circuit_closed', { component: state.component, circuitId, state });

    if (wasOpen) {
      console.log(`[CircuitBreaker] Circuit CLOSED for ${state.component}, component recovered`);
    }
  }

  private startMonitoring(component: string): void {
    const config = this.configs.get(component);
    if (!config) return;

    const circuitId = `circuit_${component}`;
    const interval = setInterval(() => {
      this.monitorCircuit(circuitId);
    }, config.monitorInterval_ms);

    this.monitorIntervals.set(component, interval);
  }

  private monitorCircuit(circuitId: string): void {
    const state = this.circuits.get(circuitId);
    const config = this.configs.get(state?.component || '');
    const metrics = this.metrics.get(circuitId);
    if (!state || !config || !metrics) return;

    // Calculate error rate
    if (metrics.totalRequests > 0) {
      state.errorRate = metrics.failedRequests / metrics.totalRequests;
    }

    // Calculate uptime
    const uptime = metrics.totalRequests > 0 ? (metrics.successfulRequests / metrics.totalRequests) * 100 : 100;
    metrics.uptime_percent = uptime;

    // Auto-reset failure count if enough time has passed without failures
    if (state.state === 'closed' && state.lastFailure) {
      const timeSinceLastFailure = Date.now() - state.lastFailure.getTime();
      if (timeSinceLastFailure >= config.resetTimeout_ms) {
        state.failureCount = 0;
      }
    }

    this.circuits.set(circuitId, state);
    this.metrics.set(circuitId, metrics);
  }
}

// Singleton instance
let circuitBreakerInstance: CircuitBreaker | null = null;

export function getCircuitBreaker(): CircuitBreaker {
  if (!circuitBreakerInstance) {
    circuitBreakerInstance = new CircuitBreaker();
  }
  return circuitBreakerInstance;
}
