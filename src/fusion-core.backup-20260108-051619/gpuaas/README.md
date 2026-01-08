# operationTorque GPUaaS Module

GPU orchestration layer for Hosted.AI infrastructure integration.

## Overview

The GPUaaS module provides a complete orchestration layer for managing GPU workloads through Prompted LLC's Hosted.AI partnership. It handles:

- **Job Queue**: Priority-based routing of GPU jobs to pools
- **Pool Management**: Create, monitor, and manage GPU pools
- **Quota Enforcement**: Track and limit customer GPU usage
- **Billing**: Meter costs and generate invoices
- **Customer Connectors**: Specialized interfaces (e.g., Sunlink)

## Architecture

```
gpuaas/
├── index.ts                    # GpuaasOrchestrator (main interface)
├── admin-client.ts             # Hosted.AI Admin API wrapper
├── user-client.ts              # Hosted.AI User API wrapper
├── job-queue.ts                # Job routing and prioritization
├── pool-manager.ts             # Pool lifecycle management
├── quota-enforcer.ts           # Usage limits and quotas
├── billing-tracker.ts          # Cost metering and billing
├── sunlink-connector.ts        # Sunlink solar image enhancement
└── types.ts                    # TypeScript interfaces
```

## Quick Start

### 1. Environment Setup

```bash
# Admin API credentials (Prompted LLC)
export HOSTED_AI_ADMIN_URL="https://admin-sandbox2.hostedai.dev/api"
export HOSTED_AI_ADMIN_TOKEN="your-admin-token"

# User API credentials (Customer)
export HOSTED_AI_USER_URL="https://user-sandbox2.hostedai.dev/api"
export HOSTED_AI_USER_TOKEN="your-user-token"
export HOSTED_AI_TEAM_ID="team-sunlink"

# Sunlink connector
export SUNLINK_CUSTOMER_ID="team-sunlink"
```

### 2. Initialize Orchestrator

```typescript
import { getGpuaasOrchestrator } from "./fusion-core/gpuaas/index.js";

const orchestrator = await getGpuaasOrchestrator();
```

### 3. Submit GPU Job

```typescript
const result = await orchestrator.submitJob({
  customer_id: "team-sunlink",
  job_type: "image_processing",
  workload: {
    model: "RealESRGAN_x4plus",
    input_data: {
      image_url: "s3://sunlink-solar/assessments/abc123/rgb.png",
      scale_factor: 4,
    },
    parameters: {},
  },
  resource_requirements: {
    gpu_memory_mb: 8192,
    estimated_duration_sec: 10,
    priority: "high",
  },
});

console.log(`Job ${result.job_id} completed: $${result.cost_usd}`);
```

## Sunlink Integration

The Sunlink connector provides a specialized interface for solar image enhancement:

### Enhance Single Image

```typescript
import { getSunlinkConnector } from "./fusion-core/gpuaas/sunlink-connector.js";

const connector = await getSunlinkConnector({
  customerId: "team-sunlink",
});

const enhanced = await connector.enhanceImage({
  assessmentId: "solar-xyz789",
  imageUrl: "s3://sunlink-solar/assessments/xyz789/rgb.png",
  imageType: "rgb",
  scaleFactor: 4,
  model: "RealESRGAN_x4plus",
});

console.log(`Enhanced image: ${enhanced.enhancedUrl}`);
console.log(`Cost: $${enhanced.costUsd}`);
```

### Batch Enhance Assessment

```typescript
const results = await connector.enhanceAssessmentImages(
  "solar-xyz789",
  {
    rgbUrl: "s3://sunlink-solar/assessments/xyz789/rgb.png",
    fluxUrl: "s3://sunlink-solar/assessments/xyz789/flux.png",
    dsmUrl: "s3://sunlink-solar/assessments/xyz789/dsm.png",
  },
  4 // scale factor
);

console.log(`Total cost: $${results.totalCostUsd}`);
console.log(`RGB enhanced: ${results.rgb?.enhancedUrl}`);
console.log(`Flux enhanced: ${results.flux?.enhancedUrl}`);
console.log(`DSM enhanced: ${results.dsm?.enhancedUrl}`);
```

### Track Monthly Usage

```typescript
const usage = await connector.getMonthlyUsage(2026, 1);

console.log(`January 2026 usage:`);
console.log(`  Assessments: ${usage.assessmentsProcessed}`);
console.log(`  Images: ${usage.imagesEnhanced}`);
console.log(`  GPU hours: ${usage.totalGpuHours.toFixed(2)}`);
console.log(`  Cost: $${usage.totalCostUsd.toFixed(2)}`);
```

## Admin Operations

### Create GPU Pool

```typescript
import { getAdminClient } from "./fusion-core/gpuaas/admin-client.js";

const admin = await getAdminClient();

const pool = await admin.createPool(1, {
  pool_name: "sunlink-solar-enhancement",
  gpuaas_id: 1,
  security_level: "medium",
  sharing_ratio: 4,
  time_quantum_in_sec: 5,
  attach_gpu_ids: ["GPU-abc123", "GPU-xyz789"],
});

console.log(`Pool created: ${pool.id}`);
```

### Monitor Node Health

```typescript
const node = await admin.getNode(123);

console.log(`Node: ${node.name}`);
console.log(`Driver: ${node.nvidia_driver_version}`);
console.log(`GPUs: ${node.gpus.length}`);

for (const gpu of node.gpus) {
  console.log(`  ${gpu.gpu_model}: ${gpu.assignment_status}`);
}
```

### View Node Logs

```typescript
const logs = await admin.getNodeLogs(123, 1, 50);

for (const log of logs.items) {
  console.log(`[${log.log_level}] ${log.raw_log}`);
}
```

## Customer Management

### Register Customer

```typescript
await orchestrator.registerCustomer({
  id: "sunlink",
  name: "Sunlink AI",
  team_id: "team-sunlink",
  email: "solar@sunlink.ai",
  pool_assignments: ["42"],
  quota_gpu_hours: 1000,
  billing_period: "monthly",
  created_at: new Date().toISOString(),
});
```

### Check Quota

```typescript
const quota = await orchestrator.getQuotaStatus("team-sunlink");

console.log(`Quota: ${quota.used_gpu_hours}/${quota.quota_gpu_hours} hours`);
console.log(`Remaining: ${quota.remaining_gpu_hours} hours`);

if (quota.is_over_quota) {
  console.warn("⚠️ Quota exceeded!");
}
```

### Get Usage Report

```typescript
const report = await orchestrator.getUsageReport(
  "team-sunlink",
  "2026-01-01",
  "2026-01-31"
);

console.log(`Total cost: $${report.total_cost_usd}`);
console.log(`GPU hours: ${report.total_gpu_hours}`);

for (const day of report.breakdown) {
  console.log(`${day.date}: ${day.gpu_hours.toFixed(2)} hours, $${day.total_cost_usd.toFixed(2)}`);
}
```

## Billing

### Set Pool Rates

```typescript
import { getBillingTracker } from "./fusion-core/gpuaas/billing-tracker.js";

const billing = await getBillingTracker();

await billing.setPoolRate(42, 5.0, "NVIDIA H100");
// Pool 42 now bills at $5/hour
```

### Export Billing Data

```typescript
const csvPath = await billing.exportBillingData(
  "team-sunlink",
  "2026-01-01",
  "2026-01-31"
);

console.log(`Billing CSV exported: ${csvPath}`);
```

## Statistics

```typescript
const stats = await orchestrator.getStats();

console.log("Jobs:", stats.jobs);
// { total_jobs: 150, pending: 2, queued: 5, running: 3, completed: 140, failed: 0 }

console.log("Pools:", stats.pools);
// { total_pools: 2, active: 2, disabled: 0, by_security_level: { medium: 2 } }

console.log("Quota:", stats.quota);
// { total_customers: 1, over_quota: 0, approaching_limit: 0 }

console.log("Billing:", stats.billing);
// { total_events: 300, total_jobs_completed: 140, total_revenue_usd: 175.50 }
```

## Error Handling

```typescript
import {
  GpuaasError,
  QuotaExceededError,
  PoolUnavailableError,
  JobExecutionError,
} from "./fusion-core/gpuaas/types.js";

try {
  await orchestrator.submitJob(request);
} catch (error) {
  if (error instanceof QuotaExceededError) {
    console.error(`Quota exceeded: ${error.details.used}/${error.details.limit}`);
  } else if (error instanceof PoolUnavailableError) {
    console.error(`Pool unavailable: ${error.details.reason}`);
  } else if (error instanceof JobExecutionError) {
    console.error(`Job failed: ${error.message}`);
  } else if (error instanceof GpuaasError) {
    console.error(`GPUaaS error [${error.code}]: ${error.message}`);
  }
}
```

## Storage

All GPUaaS data is persisted locally:

```
operationTorque/src/fusion-core/logs/gpuaas/
├── job-queue.json              # Current job queue
├── pool-cache.json             # Pool metadata cache
├── customers.json              # Customer registry
├── billing-rates.json          # Pool billing rates
├── billing-events.jsonl        # Billing event log
├── usage-log.jsonl             # Usage tracking log
└── billing-{customer}-{period}.csv  # Exported invoices
```

## Integration with ghl-oauth2-redis-postgres

To integrate Sunlink connector with solar assessment pipeline:

**File**: `ghl-oauth2-redis-postgres/src/routes/sunlink/webhooks/createReportUrl.ts`

```typescript
import { getSunlinkConnector } from "@operationtorque/fusion-core/gpuaas/sunlink-connector";

// After geocoding and solar API call
const connector = await getSunlinkConnector();

const enhanced = await connector.enhanceImage({
  assessmentId: assessment.id,
  imageUrl: assessment.rgb_url,
  imageType: "rgb",
  scaleFactor: 4,
});

// Update assessment with enhanced image
assessment.rgb_url_4k = enhanced.enhancedUrl;
assessment.gpu_cost_usd = enhanced.costUsd;

await supabase.from("assessments").update({
  rgb_url_4k: enhanced.enhancedUrl,
  gpu_cost_usd: enhanced.costUsd,
}).eq("id", assessment.id);
```

## Testing

```bash
# Run GPUaaS tests
npm test src/fusion-core/gpuaas

# Test Sunlink connector
npm test src/fusion-core/gpuaas/sunlink-connector.test.ts
```

## Roadmap

- [ ] Kubernetes pod deployment (actual GPU execution)
- [ ] Real-time job monitoring (websocket updates)
- [ ] Automatic pool scaling based on demand
- [ ] Cost alerts and notifications
- [ ] Multi-region support
- [ ] Advanced scheduling algorithms
- [ ] GPU utilization metrics

## References

- [Hosted.AI Admin API Reference](../../../docs/hosted-ai-admin-api-reference.md)
- [Hosted.AI User API Reference](../../../docs/hosted-ai-user-api-reference.md)
- [GPUaaS Orchestration Architecture](../../../docs/gpuaas-orchestration-architecture.md)
