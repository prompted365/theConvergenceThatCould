# Monitoring System Logs

This directory contains all monitoring, metrics, and alert data for operationTorque.

## Files

### Metrics
- `metrics-YYYY-MM-DD.jsonl` - Minute-by-minute metrics snapshots
  - Webhook requests received
  - Signals processed
  - Errors encountered
  - Average processing time
  - Audit completion rate
  - Category accuracy scores

### Alerts
- `alerts.jsonl` - All alerts triggered by the monitoring system
  - Severity levels: critical, high, medium, low
  - Conditions: error_rate_high, queue_depth_critical, accuracy_degraded, webhook_down

### Claude Notifications
- `claude-wake-needed.jsonl` - Critical alerts requiring immediate attention
  - Only written when severity is "critical"
  - Triggers macOS notification if available

### Summaries
- `hourly-summary.jsonl` - Hourly aggregated statistics
  - Signals processed in the hour
  - Audits completed
  - Average accuracy
  - Error count
  - Alerts triggered

## Alert Conditions

### Error Rate High
- **Threshold**: 5% error rate
- **Severity**: High
- **Triggers**: When webhook error rate exceeds 5%

### Queue Depth Critical
- **Threshold**: 100 signals
- **Severity**: Critical
- **Triggers**: When unprocessed signal queue exceeds 100

### Accuracy Degraded
- **Threshold**: 75% accuracy
- **Severity**: High
- **Triggers**: When audit accuracy drops below 75%

### Webhook Down
- **Threshold**: 60 seconds
- **Severity**: Critical
- **Triggers**: When webhook server stops responding

## Usage

### Start Monitoring Daemon
```bash
node dist/webhook/monitoring.js
```

### Get Current Health Status
```typescript
import { getMonitoringSystem } from './webhook/monitoring.js';

const monitoring = getMonitoringSystem();
const health = await monitoring.getHealthStatus();
console.log(health);
```

### Get Latest Metrics
```typescript
const metrics = await monitoring.getMetrics();
console.log(metrics);
```

## Integration

The monitoring system integrates with:
- **Webhook Server** (`/health` and `/metrics` endpoints)
- **Fusion Core** (stats from getFusionCore().getStats())
- **Audit System** (stats from getAuditSystem().getStats())

All data is stored in JSONL format for easy parsing and analysis.
