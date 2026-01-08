/**
 * operationTorque Validation Gates - Example Usage
 *
 * Demonstrates how to use the validation gates system in your code.
 */

import {
  getValidationGate,
  getSignalValidator,
  getContextValidator,
  getPerformanceMonitor,
  getCircuitBreaker,
  getQualityScorer,
} from './index.js';

import type {
  ValidationResult,
  GateExecutionContext,
  SignalValidationResult,
  ContextValidationResult,
  SystemHealthReport,
} from './types.js';

// ============================================================================
// Example 1: Basic Validation Gate Usage
// ============================================================================

async function example1_BasicGateUsage() {
  const gate = getValidationGate();

  // Define your validation logic
  const context: GateExecutionContext = {
    executionId: 'test-001',
    startTime: new Date(),
    data: { foo: 'bar' },
    metadata: { source: 'test' },
  };

  // Execute a gate with custom validation checks
  const result = await gate.executeGate(
    'input_validation',
    context,
    async (ctx) => {
      // Your validation checks here
      const checks = [
        {
          checkId: 'data_present',
          name: 'Data Present Check',
          passed: !!ctx.data,
          severity: 'critical' as const,
          message: ctx.data ? 'Data is present' : 'Data is missing',
        },
        {
          checkId: 'metadata_valid',
          name: 'Metadata Validation',
          passed: !!ctx.metadata?.source,
          severity: 'high' as const,
          message: ctx.metadata?.source ? 'Metadata is valid' : 'Metadata is invalid',
        },
      ];
      return checks;
    }
  );

  console.log('Gate Result:', result.passed);
  console.log('Checks:', result.checks);
}

// ============================================================================
// Example 2: Signal Validation
// ============================================================================

async function example2_SignalValidation() {
  const validator = getSignalValidator();

  // Validate a raw signal
  const rawSignal = {
    id: 'signal-123',
    timestamp: new Date().toISOString(),
    source: 'meetgeek' as const,
    source_id: 'meeting-456',
    participants: ['alice@example.com', 'bob@example.com'],
    raw_data: {
      title: 'Team Standup',
      transcript: 'Discussion about project progress...',
      duration: 1800,
    },
    metadata: {
      duration: 1800,
      platform: 'zoom',
    },
  };

  const validationResult: SignalValidationResult = await validator.validateRawSignal(rawSignal);

  console.log('Signal Validation:', validationResult.passed);
  console.log('Quality Score:', validationResult.qualityScore.toFixed(2));
  console.log('Completeness:', (validationResult.completeness * 100).toFixed(1) + '%');

  if (!validationResult.passed) {
    console.log('Errors:', validationResult.errors);
  }

  // Get source reliability
  const reliability = validator.getSourceReliability('meetgeek');
  console.log('MeetGeek Reliability:', (reliability * 100).toFixed(1) + '%');
}

// ============================================================================
// Example 3: Context Validation
// ============================================================================

async function example3_ContextValidation() {
  const validator = getContextValidator();

  // Mock context data
  const contextData = {
    immediate: new Map(),
    working: new Map(),
    contextual: new Map(),
    pattern: new Map(),
    ventureIndex: new Map(),
    stakeholderIndex: new Map(),
    relationships: new Map(),
  };

  const scope = {
    venture: 'sunlink' as const,
  };

  const result: ContextValidationResult = await validator.validateContext(
    contextData,
    'context-123',
    scope
  );

  console.log('Context Validation:', result.passed);
  console.log('Integrity Score:', result.integrityScore.toFixed(2));
  console.log('Memory Pool Health:');
  result.memoryPoolHealth.forEach(health => {
    console.log(`  ${health.poolName}: ${health.healthStatus} (${health.signalCount} signals)`);
  });
}

// ============================================================================
// Example 4: Performance Monitoring
// ============================================================================

async function example4_PerformanceMonitoring() {
  const monitor = getPerformanceMonitor();

  // Record metrics for a component
  monitor.recordMetrics('fusion_core', {
    latency_p50_ms: 150,
    latency_p95_ms: 280,
    latency_p99_ms: 450,
    latency_max_ms: 800,
    requests_per_second: 25,
    signals_processed: 100,
    bytes_processed: 1024 * 1024,
    memory_used_mb: 128,
    memory_peak_mb: 156,
    cpu_usage_percent: 45,
    error_count: 1,
    error_rate: 0.01,
    quality_score_avg: 0.85,
    data_loss_count: 0,
  });

  // Get component health
  const health = monitor.getComponentHealth('fusion_core');
  console.log('Component Health:', health.status);
  console.log('Uptime:', health.uptime_percent.toFixed(2) + '%');
  console.log('Error Rate:', (health.errorRate * 100).toFixed(2) + '%');

  // Get all stats
  const stats = monitor.getStats();
  console.log('Performance Stats:', stats);
}

// ============================================================================
// Example 5: Circuit Breaker Protection
// ============================================================================

async function example5_CircuitBreakerProtection() {
  const breaker = getCircuitBreaker();

  // Register a circuit breaker
  breaker.register('external_api', {
    failureThreshold: 5,
    successThreshold: 2,
    timeout_ms: 60000,
    resetTimeout_ms: 300000,
    monitorInterval_ms: 10000,
  });

  // Execute with circuit breaker protection
  try {
    const result = await breaker.execute('external_api', async () => {
      // Your potentially failing operation
      const response = await fetch('https://api.example.com/data');
      if (!response.ok) throw new Error('API request failed');
      return await response.json();
    });

    console.log('API call succeeded:', result);
  } catch (error: any) {
    console.error('API call failed:', error.message);

    // Check circuit state
    const state = breaker.getState('external_api');
    console.log('Circuit State:', state?.state);
    console.log('Failure Count:', state?.failureCount);
    console.log('Error Rate:', ((state?.errorRate || 0) * 100).toFixed(2) + '%');
  }

  // Get metrics
  const metrics = breaker.getMetrics('external_api');
  if (metrics) {
    console.log('Total Requests:', metrics.totalRequests);
    console.log('Successful:', metrics.successfulRequests);
    console.log('Failed:', metrics.failedRequests);
    console.log('Rejected:', metrics.rejectedRequests);
    console.log('Uptime:', metrics.uptime_percent.toFixed(2) + '%');
  }
}

// ============================================================================
// Example 6: Quality Scoring
// ============================================================================

async function example6_QualityScoring() {
  const scorer = getQualityScorer();

  // Score signal quality
  const signalMetrics = {
    completeness: 0.9,
    confidence: 0.85,
    freshness_hours: 2,
    source_reliability: 0.95,
    content_length: 500,
    entity_count: 5,
    correlation_count: 3,
  };

  const qualityScore = scorer.scoreSignal(signalMetrics);

  console.log('Overall Quality:', (qualityScore.overall * 100).toFixed(1) + '%');
  console.log('Dimensions:');
  console.log('  Completeness:', (qualityScore.dimensions.completeness * 100).toFixed(1) + '%');
  console.log('  Accuracy:', (qualityScore.dimensions.accuracy * 100).toFixed(1) + '%');
  console.log('  Timeliness:', (qualityScore.dimensions.timeliness * 100).toFixed(1) + '%');

  console.log('\nRecommendation:');
  console.log('  Action:', qualityScore.recommendation.action);
  console.log('  Priority:', qualityScore.recommendation.priority);

  if (qualityScore.recommendation.issues.length > 0) {
    console.log('  Issues:');
    qualityScore.recommendation.issues.forEach(issue => console.log(`    - ${issue}`));
  }

  if (qualityScore.recommendation.suggestions.length > 0) {
    console.log('  Suggestions:');
    qualityScore.recommendation.suggestions.forEach(suggestion => console.log(`    - ${suggestion}`));
  }
}

// ============================================================================
// Example 7: System Health Report
// ============================================================================

async function example7_SystemHealthReport() {
  const gate = getValidationGate();

  // Get comprehensive health report
  const report: SystemHealthReport = await gate.getHealthReport();

  console.log('=== System Health Report ===');
  console.log('Overall Health:', report.overallHealth);
  console.log('Timestamp:', report.timestamp);

  console.log('\nValidation Gates:');
  report.gates.forEach(gateHealth => {
    console.log(`  ${gateHealth.gateId}:`);
    console.log(`    Status: ${gateHealth.status}`);
    console.log(`    Pass Rate: ${(gateHealth.passRate * 100).toFixed(1)}%`);
    console.log(`    Avg Duration: ${gateHealth.avgDuration_ms.toFixed(1)}ms`);
    if (gateHealth.recentFailures > 0) {
      console.log(`    Recent Failures: ${gateHealth.recentFailures}`);
    }
  });

  if (report.recommendations.length > 0) {
    console.log('\nRecommendations:');
    report.recommendations.forEach(rec => console.log(`  - ${rec}`));
  }

  // Get recent events
  const recentEvents = gate.getRecentEvents(10);
  console.log('\nRecent Events:');
  recentEvents.forEach(event => {
    console.log(`  [${event.severity}] ${event.type}: ${event.message}`);
  });
}

// ============================================================================
// Example 8: Complete Pipeline with Validation
// ============================================================================

async function example8_CompletePipeline() {
  const breaker = getCircuitBreaker();
  const validator = getSignalValidator();
  const monitor = getPerformanceMonitor();
  const scorer = getQualityScorer();

  // Register circuit breaker
  breaker.register('signal_pipeline', {
    failureThreshold: 5,
    timeout_ms: 60000,
  });

  const startTime = Date.now();

  try {
    // Execute with circuit breaker protection
    const result = await breaker.execute('signal_pipeline', async () => {
      // 1. Receive signal
      const rawSignal = {
        id: 'sig-' + Date.now(),
        timestamp: new Date().toISOString(),
        source: 'meetgeek' as const,
        source_id: 'meeting-' + Date.now(),
        participants: ['user@example.com'],
        raw_data: { title: 'Test Meeting', transcript: 'Test content...' },
        metadata: { duration: 1800 },
      };

      // 2. Validate signal
      const validationResult = await validator.validateRawSignal(rawSignal);
      if (!validationResult.passed) {
        throw new Error('Signal validation failed');
      }

      // 3. Score quality
      const qualityScore = scorer.scoreSignal(validationResult.metrics);
      if (qualityScore.overall < 0.6) {
        console.warn('Low quality signal:', qualityScore.recommendation);
      }

      // 4. Process signal (mock)
      await new Promise(resolve => setTimeout(resolve, 100));

      return {
        signalId: rawSignal.id,
        qualityScore: qualityScore.overall,
        processed: true,
      };
    });

    // Record success metrics
    const duration = Date.now() - startTime;
    monitor.recordMetrics('signal_pipeline', {
      latency_p95_ms: duration,
      signals_processed: 1,
      error_count: 0,
      error_rate: 0,
      quality_score_avg: result.qualityScore,
      data_loss_count: 0,
    });

    console.log('Pipeline Success:', result);
  } catch (error: any) {
    // Record failure metrics
    const duration = Date.now() - startTime;
    monitor.recordMetrics('signal_pipeline', {
      latency_p95_ms: duration,
      signals_processed: 0,
      error_count: 1,
      error_rate: 1.0,
      quality_score_avg: 0,
      data_loss_count: 1,
    });

    console.error('Pipeline Failed:', error.message);

    // Check circuit breaker state
    const state = breaker.getState('signal_pipeline');
    if (state?.state === 'open') {
      console.error('Circuit breaker opened! Component is unhealthy.');
    }
  }
}

// ============================================================================
// Run All Examples
// ============================================================================

async function runAllExamples() {
  console.log('\n=== Example 1: Basic Gate Usage ===');
  await example1_BasicGateUsage();

  console.log('\n=== Example 2: Signal Validation ===');
  await example2_SignalValidation();

  console.log('\n=== Example 3: Context Validation ===');
  await example3_ContextValidation();

  console.log('\n=== Example 4: Performance Monitoring ===');
  await example4_PerformanceMonitoring();

  console.log('\n=== Example 5: Circuit Breaker Protection ===');
  await example5_CircuitBreakerProtection();

  console.log('\n=== Example 6: Quality Scoring ===');
  await example6_QualityScoring();

  console.log('\n=== Example 7: System Health Report ===');
  await example7_SystemHealthReport();

  console.log('\n=== Example 8: Complete Pipeline ===');
  await example8_CompletePipeline();
}

// Run if executed directly
if (require.main === module) {
  runAllExamples().catch(console.error);
}

export {
  example1_BasicGateUsage,
  example2_SignalValidation,
  example3_ContextValidation,
  example4_PerformanceMonitoring,
  example5_CircuitBreakerProtection,
  example6_QualityScoring,
  example7_SystemHealthReport,
  example8_CompletePipeline,
};
