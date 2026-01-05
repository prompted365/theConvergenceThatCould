# Task: Build Monitoring and Alerting System

## Objective
Production monitoring for webhook server, audit system, and signal processing. Real-time alerts for failures.

## Location
`/Users/breydentaylor/operationTorque/src/webhook/monitoring.ts`

## Requirements

### 1. Health Check System
```typescript
interface HealthStatus {
  webhook_server: {
    status: "healthy" | "degraded" | "down";
    uptime_seconds: number;
    requests_per_minute: number;
    error_rate: number;
  };
  fusion_core: {
    status: "healthy" | "degraded" | "down";
    queue_depth: number;
    processing_rate: number;
  };
  audit_system: {
    status: "healthy" | "degraded" | "down";
    pending_audits: number;
    avg_accuracy: number;
  };
  overall: "healthy" | "degraded" | "down";
}
```

### 2. Metrics Collection
Track every minute:
- Webhook requests received
- Signals processed
- Errors encountered
- Average processing time
- Audit completion rate
- Category accuracy scores

Store in `monitoring-logs/metrics-YYYY-MM-DD.jsonl`

### 3. Alert Conditions
```typescript
const ALERT_CONDITIONS = {
  error_rate_high: {
    threshold: 0.05, // 5% error rate
    severity: "high",
    message: "Webhook error rate exceeds 5%"
  },
  queue_depth_critical: {
    threshold: 100,
    severity: "critical",
    message: "Queue depth > 100 signals"
  },
  accuracy_degraded: {
    threshold: 0.75, // Below 75%
    severity: "high",
    message: "Audit accuracy dropped below 75%"
  },
  webhook_down: {
    threshold: 60, // 60 seconds no requests
    severity: "critical",
    message: "Webhook server appears down"
  }
};
```

### 4. Alert Delivery
When condition met:
- Write to `monitoring-logs/alerts.jsonl`
- macOS notification (if available)
- Write to `claude-wake-needed.jsonl` if critical

### 5. Dashboard Data Export
Export hourly summary:
```typescript
interface HourlySummary {
  timestamp: string;
  signals_processed: number;
  audits_completed: number;
  avg_accuracy: number;
  error_count: number;
  alerts_triggered: string[];
}
```

Write to `monitoring-logs/hourly-summary.jsonl`

### 6. Monitoring Loop
```typescript
export async function startMonitoring(intervalMs: number = 60000) {
  // Run every minute
  // Collect metrics
  // Check alert conditions
  // Export summaries
}
```

## Integration Points
- Reads: Webhook server stats
- Reads: Fusion core stats
- Reads: Audit system stats
- Writes: `monitoring-logs/*.jsonl`
- Exports: `startMonitoring()`, `getHealthStatus()`, `getMetrics()`

## Success Criteria
- Collects all key metrics
- Detects alert conditions accurately
- Delivers alerts via multiple channels
- Exports dashboard data
- Runs continuously without crashes

## No Stubs
Full implementation. Production ready. Must be able to run as daemon.
