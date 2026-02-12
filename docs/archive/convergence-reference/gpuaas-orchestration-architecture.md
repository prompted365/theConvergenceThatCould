# operationTorque GPUaaS Orchestration Architecture

**Version**: 1.0.0
**Date**: 2026-01-05
**Status**: Design Phase

---

## 🎯 Strategic Overview

**operationTorque** becomes the **central orchestration layer** for Prompted LLC's GPUaaS business:

1. **Prompted (Provider)** - Manages GPU infrastructure via Hosted.AI Admin API
2. **Customers (Sunlink, etc.)** - Consume GPU via operationTorque abstraction
3. **Billing & Metering** - Tracks costs per customer, per job
4. **Quality of Service** - Routes jobs based on priority, quota, cost

```
┌─────────────────────────────────────────────────────────────┐
│                     operationTorque                         │
│                   Fusion Core + GPUaaS                      │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐    │
│  │   Sunlink    │  │   Client B   │  │   Client C   │    │
│  │  Solar Viz   │  │  Model Train │  │  Inference   │    │
│  └──────────────┘  └──────────────┘  └──────────────┘    │
│         │                 │                  │             │
│         └─────────────────┴──────────────────┘             │
│                           │                                │
│              ┌────────────▼────────────┐                   │
│              │   Job Queue Router      │                   │
│              │  (Priority, Quota, $)   │                   │
│              └────────────┬────────────┘                   │
│                           │                                │
│         ┌─────────────────┼─────────────────┐             │
│         │                 │                 │             │
│  ┌──────▼──────┐  ┌──────▼──────┐  ┌──────▼──────┐      │
│  │   Pool 1    │  │   Pool 2    │  │   Pool 3    │      │
│  │ (Sunlink)   │  │ (ClientB)   │  │ (Shared)    │      │
│  │  2x H100    │  │  4x H100    │  │  8x H100    │      │
│  └─────────────┘  └─────────────┘  └─────────────┘      │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│                    Hosted.AI Platform                       │
│        (Prompted's Physical H100 Servers)                   │
└─────────────────────────────────────────────────────────────┘
```

---

## 📁 Module Structure

```
operationTorque/
├── src/
│   ├── fusion-core/
│   │   └── gpuaas/
│   │       ├── index.ts                    # Main GPUaaS orchestrator
│   │       ├── admin-client.ts             # Hosted.AI Admin API wrapper
│   │       ├── user-client.ts              # Hosted.AI User API wrapper
│   │       ├── job-queue.ts                # Job queueing and routing
│   │       ├── pool-manager.ts             # Pool lifecycle management
│   │       ├── billing-tracker.ts          # Cost metering per customer
│   │       ├── quota-enforcer.ts           # Usage limits
│   │       └── types/
│   │           ├── gpuaas-types.ts         # Core interfaces
│   │           └── billing-types.ts        # Billing schemas
│   │
│   ├── tools/
│   │   └── gpuaas-tools.ts                 # MCP tools for GPU management
│   │
│   └── services/
│       └── customer-connectors/
│           ├── sunlink-connector.ts        # Sunlink-specific integration
│           └── generic-connector.ts        # Template for new customers
│
├── logs/
│   └── gpuaas/
│       ├── jobs/                           # Job execution logs
│       ├── billing/                        # Daily billing snapshots
│       └── admin/                          # Infrastructure operations
│
└── docs/
    ├── hosted-ai-admin-api-reference.md    # ✓ Complete
    ├── hosted-ai-user-api-reference.md     # ✓ Complete
    ├── gpuaas-orchestration-architecture.md # ← This file
    └── customer-integration-guide.md       # TODO
```

---

## 🏗️ Core Components

### 1. GPUaaS Orchestrator

**File**: `src/fusion-core/gpuaas/index.ts`

**Responsibilities**:
- Accept GPU job requests from customers
- Route to appropriate pool
- Track execution and costs
- Report billing data
- Handle failures and retries

**Interface**:
```typescript
export class GpuaasOrchestrator {
  // Submit GPU job
  async submitJob(request: GpuJobRequest): Promise<GpuJobResult>

  // Get job status
  async getJobStatus(jobId: string): Promise<GpuJobStatus>

  // List customer jobs
  async listJobs(customerId: string, filter?: JobFilter): Promise<GpuJob[]>

  // Get customer usage
  async getUsage(customerId: string, period: DateRange): Promise<UsageReport>

  // Manage pools (admin only)
  async createPool(config: PoolConfig): Promise<Pool>
  async deletePool(poolId: string): Promise<void>
  async scalePool(poolId: string, targetGpus: number): Promise<void>
}
```

---

### 2. Admin Client

**File**: `src/fusion-core/gpuaas/admin-client.ts`

Wraps Hosted.AI Admin API for Prompted's operations.

```typescript
export class HostedAiAdminClient {
  private baseUrl = 'https://admin-sandbox2.hostedai.dev/api';
  private apiKey: string;

  // Node management
  async addNode(config: NodeConfig): Promise<GpuNode>
  async initializeNode(nodeId: number): Promise<InitJob>
  async scanGpus(nodeId: number): Promise<Gpu[]>
  async getNodeLogs(nodeId: number, page: number): Promise<LogPage>

  // Pool management
  async createPool(config: PoolConfig): Promise<Pool>
  async deletePool(poolId: number): Promise<void>
  async listPools(): Promise<Pool[]>

  // Region management
  async createRegion(config: RegionConfig): Promise<Region>
  async listRegions(): Promise<Region[]>

  // Service exposure
  async getExposedServices(gpuaasId: number, teamId: string): Promise<Service[]>
}
```

**Use Case**: Prompted uses this to provision infrastructure.

---

### 3. User Client

**File**: `src/fusion-core/gpuaas/user-client.ts`

Wraps Hosted.AI User API for customer operations.

```typescript
export class HostedAiUserClient {
  private baseUrl = 'https://user-sandbox2.hostedai.dev/api';
  private token: string;
  private teamId: string;

  // Authentication
  async createOtl(email: string, config: OnboardConfig): Promise<OtlToken>
  async login(email: string, password: string): Promise<AuthToken>

  // Billing
  async getTeamBilling(period: DateRange, interval: string): Promise<BillingData>
  async getPoolBilling(poolId: number, period: DateRange): Promise<PoolBilling>
  async getWorkspaceBilling(wsId: string, period: DateRange): Promise<WsBilling>

  // Workload (inferred - not in API extract)
  async deployWorkload(config: DeploymentConfig): Promise<Deployment>
  async scaleDeployment(deployId: string, replicas: number): Promise<void>
  async getDeploymentLogs(deployId: string): Promise<string[]>
}
```

**Use Case**: operationTorque uses this on behalf of customers.

---

### 4. Job Queue Router

**File**: `src/fusion-core/gpuaas/job-queue.ts`

**Responsibilities**:
- Queue incoming GPU jobs
- Route based on: customer, priority, quota, cost, pool availability
- Retry failed jobs
- Load balancing across pools

```typescript
export interface GpuJobRequest {
  customerId: string;              // "sunlink"
  jobType: string;                 // "image-enhancement"
  priority: 'low' | 'medium' | 'high' | 'urgent';
  payload: {
    imageUrl?: string;             // For enhancement jobs
    scaleFactor?: number;
    model?: string;
    [key: string]: any;
  };
  maxCostUsd?: number;             // Budget cap
  timeoutSec?: number;             // Max execution time
  metadata?: Record<string, any>;
}

export interface GpuJobResult {
  jobId: string;
  status: 'queued' | 'running' | 'completed' | 'failed';
  result?: any;                    // Job output
  costUsd: number;
  gpuSeconds: number;
  poolId: string;
  nodeId: string;
  gpuId: string;
  startedAt?: string;
  completedAt?: string;
  error?: string;
}

export class JobQueueRouter {
  async enqueue(request: GpuJobRequest): Promise<string>  // Returns jobId
  async route(jobId: string): Promise<PoolAssignment>
  async execute(jobId: string, pool: Pool): Promise<GpuJobResult>
  async retry(jobId: string): Promise<void>
  async cancel(jobId: string): Promise<void>
}
```

**Routing Logic**:
```typescript
async route(jobId: string): Promise<PoolAssignment> {
  const job = await this.getJob(jobId);
  const customer = await this.getCustomer(job.customerId);

  // 1. Check quota
  const usage = await this.getMonthlyUsage(customer.id);
  if (usage.gpuHours >= customer.quotaGpuHours) {
    throw new QuotaExceededError('Monthly GPU quota exceeded');
  }

  // 2. Get customer's pools
  const pools = await this.getCustomerPools(customer.id);

  // 3. Check availability
  const availablePools = pools.filter(p => p.availableSlots > 0);
  if (availablePools.length === 0) {
    // Queue for retry
    await this.requeueWithDelay(jobId, 30); // Retry in 30 sec
    return { poolId: null, queuePosition: await this.getQueuePosition(jobId) };
  }

  // 4. Select pool (priority-based)
  const pool = job.priority === 'urgent'
    ? availablePools[0]  // First available
    : availablePools.sort((a, b) => a.costPerHour - b.costPerHour)[0]; // Cheapest

  return { poolId: pool.id, estimatedStartSec: 5 };
}
```

---

### 5. Pool Manager

**File**: `src/fusion-core/gpuaas/pool-manager.ts`

**Responsibilities**:
- Create/delete pools via Admin API
- Monitor pool health
- Auto-scale based on demand
- Assign pools to customers

```typescript
export class PoolManager {
  // Create dedicated pool for customer
  async createCustomerPool(
    customerId: string,
    gpuCount: number,
    securityLevel: 'low' | 'medium' | 'high'
  ): Promise<Pool> {
    const poolName = `${customerId}-pool`;

    // 1. Get available GPUs
    const availableGpus = await this.adminClient.scanGpus(nodeId);
    const unassigned = availableGpus.filter(g => g.assignment_status === 'UNASSIGNED');

    if (unassigned.length < gpuCount) {
      throw new InsufficientGpusError(`Need ${gpuCount}, only ${unassigned.length} available`);
    }

    // 2. Create pool
    const pool = await this.adminClient.createPool({
      gpuaas_id: this.regionId,
      pool: {
        pool_name: poolName,
        security_level: securityLevel,
        sharing_ratio: 4,  // 4 jobs can share 1 GPU
        time_quantum_in_sec: 5,
        attach_gpu_ids: unassigned.slice(0, gpuCount).map(g => g.gpu_id),
      },
    });

    // 3. Store pool metadata
    await this.db.pools.insert({
      id: pool.id,
      customer_id: customerId,
      gpu_count: gpuCount,
      created_at: new Date().toISOString(),
    });

    return pool;
  }

  // Monitor pool health
  async monitorPool(poolId: number): Promise<PoolHealth> {
    const services = await this.adminClient.getExposedServices(this.gpuaasId, poolId);
    const running = services.filter(s => s.status === 'Running').length;
    const total = services.length;

    return {
      poolId,
      healthScore: running / total,
      runningServices: running,
      totalServices: total,
      status: running === total ? 'healthy' : 'degraded',
    };
  }
}
```

---

### 6. Billing Tracker

**File**: `src/fusion-core/gpuaas/billing-tracker.ts`

**Responsibilities**:
- Track GPU usage per customer
- Calculate costs per job
- Generate daily/monthly reports
- Store billing data for invoicing

```typescript
export class BillingTracker {
  // Record job completion
  async recordJobCost(job: GpuJobResult): Promise<void> {
    const cost = this.calculateCost(job);

    await this.db.billing_events.insert({
      job_id: job.jobId,
      customer_id: job.customerId,
      timestamp: new Date().toISOString(),
      gpu_seconds: job.gpuSeconds,
      cost_usd: cost,
      pool_id: job.poolId,
      gpu_id: job.gpuId,
      job_type: job.jobType,
    });

    // Update monthly aggregate
    await this.updateMonthlyUsage(job.customerId, cost, job.gpuSeconds);
  }

  // Calculate cost based on pool rate
  private calculateCost(job: GpuJobResult): number {
    const pool = this.pools.get(job.poolId);
    const gpuHours = job.gpuSeconds / 3600;
    const ratePerHour = pool.gpuModel === 'H100' ? 5.00 : 2.50;

    // Sharing ratio discount
    const effectiveRate = ratePerHour / pool.sharing_ratio;

    return gpuHours * effectiveRate;
  }

  // Get customer invoice
  async generateInvoice(
    customerId: string,
    period: DateRange
  ): Promise<Invoice> {
    const events = await this.db.billing_events
      .where('customer_id', customerId)
      .whereBetween('timestamp', [period.start, period.end])
      .select();

    const totalCost = events.reduce((sum, e) => sum + e.cost_usd, 0);
    const totalGpuHours = events.reduce((sum, e) => sum + e.gpu_seconds / 3600, 0);

    return {
      customerId,
      period,
      totalCostUsd: totalCost,
      totalGpuHours,
      jobCount: events.length,
      breakdown: events.map(e => ({
        jobId: e.job_id,
        timestamp: e.timestamp,
        costUsd: e.cost_usd,
        gpuSeconds: e.gpu_seconds,
      })),
    };
  }
}
```

---

### 7. Quota Enforcer

**File**: `src/fusion-core/gpuaas/quota-enforcer.ts`

**Responsibilities**:
- Check quota before job submission
- Reject jobs exceeding limits
- Alert customers near quota

```typescript
export class QuotaEnforcer {
  async checkQuota(customerId: string, estimatedGpuSeconds: number): Promise<QuotaCheck> {
    const customer = await this.getCustomer(customerId);
    const usage = await this.getCurrentMonthUsage(customerId);

    const estimatedGpuHours = estimatedGpuSeconds / 3600;
    const projectedTotal = usage.gpuHours + estimatedGpuHours;

    if (projectedTotal > customer.quotaGpuHours) {
      return {
        allowed: false,
        reason: 'quota_exceeded',
        quotaGpuHours: customer.quotaGpuHours,
        usedGpuHours: usage.gpuHours,
        remainingGpuHours: Math.max(0, customer.quotaGpuHours - usage.gpuHours),
      };
    }

    // Warn if >80% quota used
    if (projectedTotal > customer.quotaGpuHours * 0.8) {
      await this.sendQuotaWarning(customerId, projectedTotal, customer.quotaGpuHours);
    }

    return {
      allowed: true,
      quotaGpuHours: customer.quotaGpuHours,
      usedGpuHours: usage.gpuHours,
      remainingGpuHours: customer.quotaGpuHours - usage.gpuHours,
    };
  }
}
```

---

## 🔌 Customer Connectors

### Sunlink Connector

**File**: `src/services/customer-connectors/sunlink-connector.ts`

**Purpose**: Bridge between Sunlink's solar pipeline and operationTorque GPUaaS.

```typescript
export class SunlinkConnector {
  private orchestrator: GpuaasOrchestrator;
  private customerId = 'sunlink';

  // Enhance solar image
  async enhanceSolarImage(request: {
    assessmentId: string;
    imageUrl: string;
    imageType: 'rgb' | 'flux' | 'dsm';
    scaleFactor: number;
  }): Promise<EnhancedImage> {
    // 1. Submit GPU job
    const jobRequest: GpuJobRequest = {
      customerId: this.customerId,
      jobType: 'solar-image-enhancement',
      priority: 'medium',
      payload: {
        imageUrl: request.imageUrl,
        scaleFactor: request.scaleFactor,
        model: this.getModelForImageType(request.imageType),
      },
      maxCostUsd: 0.05,  // Cap at 5 cents per image
      timeoutSec: 30,
      metadata: {
        assessmentId: request.assessmentId,
        imageType: request.imageType,
      },
    };

    const job = await this.orchestrator.submitJob(jobRequest);

    // 2. Wait for completion (or poll)
    const result = await this.waitForJob(job.jobId, 60000); // 60 sec timeout

    if (result.status !== 'completed') {
      throw new GpuJobError(`Job ${job.jobId} failed: ${result.error}`);
    }

    return {
      enhancedImageUrl: result.result.enhanced_url,
      originalImageUrl: request.imageUrl,
      scaleFactor: request.scaleFactor,
      processingTimeMs: result.result.processing_time_ms,
      costUsd: result.costUsd,
      gpuId: result.gpuId,
      jobId: job.jobId,
    };
  }

  private getModelForImageType(type: string): string {
    switch (type) {
      case 'rgb': return 'RealESRGAN_x4plus';
      case 'flux': return 'DiffusionSat_satellite_sr';
      case 'dsm': return 'RealESRGAN_x4plus';
      default: return 'RealESRGAN_x4plus';
    }
  }
}
```

**Integration in Sunlink's codebase**:

**File**: `ghl-oauth2-redis-postgres/src/services/hostedai/connector.ts`

```typescript
import { SunlinkConnector } from '@prompted/operation-torque/connectors/sunlink';

const sunlinkGpu = new SunlinkConnector({
  orchestratorUrl: process.env.OPERATION_TORQUE_URL,
  apiKey: process.env.SUNLINK_GPU_API_KEY,
});

// In solar assessment flow
export async function enhanceSolarImages(assessment: SolarAssessment) {
  const enhanced = await sunlinkGpu.enhanceSolarImage({
    assessmentId: assessment.id,
    imageUrl: assessment.rgb_url,
    imageType: 'rgb',
    scaleFactor: 4,
  });

  assessment.rgb_url_4k = enhanced.enhancedImageUrl;
  assessment.enhancement_cost_usd = enhanced.costUsd;

  return assessment;
}
```

---

## 📊 Data Models

### Customer

```typescript
interface Customer {
  id: string;                    // "sunlink"
  name: string;                  // "Sunlink AI"
  email: string;
  teamId: string;                // Hosted.AI team ID
  poolIds: number[];             // Assigned pools
  quotaGpuHours: number;         // Monthly quota
  billingRate: number;           // USD per GPU hour
  createdAt: string;
  status: 'active' | 'suspended' | 'trial';
}
```

### Pool

```typescript
interface Pool {
  id: number;
  name: string;
  customerId: string;
  gpuCount: number;
  sharing_ratio: number;
  security_level: 'low' | 'medium' | 'high';
  status: 'active' | 'creating' | 'deleting' | 'error';
  createdAt: string;
}
```

### GpuJob

```typescript
interface GpuJob {
  jobId: string;
  customerId: string;
  jobType: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  payload: any;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
  poolId?: string;
  nodeId?: string;
  gpuId?: string;
  costUsd: number;
  gpuSeconds: number;
  submittedAt: string;
  startedAt?: string;
  completedAt?: string;
  error?: string;
  retries: number;
}
```

---

## 🚀 Deployment

### operationTorque API Server

```bash
# Start operationTorque GPUaaS API
cd /Users/breydentaylor/operationTorque
npm run build
node dist/gpuaas-server.js

# Listens on port 8080
# Endpoints:
# - POST /gpuaas/jobs         (submit job)
# - GET /gpuaas/jobs/:id      (get status)
# - GET /gpuaas/usage         (customer usage)
# - POST /gpuaas/pools        (admin: create pool)
```

### Environment Variables

```bash
# Hosted.AI credentials
HOSTED_AI_ADMIN_URL=https://admin-sandbox2.hostedai.dev/api
HOSTED_AI_ADMIN_TOKEN=sk-admin-prompted-xxx

HOSTED_AI_USER_URL=https://user-sandbox2.hostedai.dev/api
HOSTED_AI_USER_TOKEN=sk-user-prompted-xxx

# operationTorque
OPERATION_TORQUE_PORT=8080
OPERATION_TORQUE_DB_PATH=./data/gpuaas.db

# Sunlink
SUNLINK_API_KEY=sk-sunlink-xxx
SUNLINK_POOL_ID=42
```

---

## 📈 Monitoring

### Metrics to Track

1. **Job Queue**
   - Queue depth
   - Average wait time
   - Jobs per minute

2. **Pool Health**
   - GPU utilization %
   - Failed jobs ratio
   - Average job duration

3. **Customer Usage**
   - GPU hours per day
   - Cost per day
   - Quota utilization %

4. **Billing**
   - Revenue per customer
   - Cost per GPU hour
   - Margin %

---

## 🎯 Next Implementation Steps

1. **Build core modules** (6-8 hours)
   - Admin client wrapper
   - User client wrapper
   - Job queue router
   - Billing tracker

2. **Create Sunlink connector** (2-3 hours)
   - Image enhancement API
   - Integration with ghl-oauth2-redis-postgres

3. **Deploy test pool** (1-2 hours)
   - Provision 2x H100 GPUs
   - Create Sunlink pool
   - Deploy Real-ESRGAN service

4. **End-to-end test** (1 hour)
   - Submit test job from Sunlink
   - Verify enhancement works
   - Check billing tracking

---

**Status**: Architecture complete, ready for implementation
**Next**: Build GPUaaS module in fusion-core
