

# Sunlink GPUaaS Adapter

Production adapter for Sunlink to consume GPU image enhancement via Prompted LLC's GPUaaS infrastructure.

---

## Architecture

```
Sunlink Backend                operationTorque              Prompted LLC
(Python/Node.js)               (Adapter API)                (GPUaaS)
     │                              │                           │
     │  POST /enhance/assessment    │                           │
     ├─────────────────────────────>│                           │
     │                              │  Submit GPU job           │
     │                              ├──────────────────────────>│
     │                              │                           │
     │                              │  Execute (Real-ESRGAN)    │
     │                              │<──────────────────────────│
     │  { enhancedUrls, cost }      │                           │
     │<─────────────────────────────┤                           │
     │                              │                           │
     │  Generate report             │                           │
     │  with enhanced images        │                           │
     │                              │                           │
```

**Backend-agnostic**: Works with Python Lambda, Node.js, PHP, or any HTTP client

---

## Quick Start

### 1. Deploy Adapter API

```bash
cd /Users/breydentaylor/operationTorque

# Configure
cp .env.example .env
# Edit: Set GPU_PROVIDER, CLOUDFLARE_* or HOSTED_AI_* credentials

# Build
npm run build

# Start
./scripts/start-sunlink-adapter.sh
```

**Adapter runs on**: `http://localhost:3001`

### 2. Test API

```bash
# Health check
curl http://localhost:3001/health

# Enhance single image
curl -X POST http://localhost:3001/enhance/image \
  -H "Content-Type: application/json" \
  -d '{
    "assessmentId": "solar-test-001",
    "imageUrl": "s3://sunlink-solar/test/rgb.png",
    "imageType": "rgb",
    "scaleFactor": 4
  }'

# Response:
# {
#   "success": true,
#   "data": {
#     "enhancedUrl": "s3://sunlink-solar-enhanced/solar-test-001/rgb_4x.png",
#     "costUsd": 0.0012,
#     "gpuSeconds": 2.5,
#     "jobId": "gpu-job-123"
#   }
# }
```

### 3. Integrate into Sunlink Backend

#### Option A: TypeScript/Node.js

```typescript
import { getSunlinkGpuClient } from "@operationtorque/sunlink-adapter";

const gpuClient = getSunlinkGpuClient({
  baseUrl: "http://localhost:3001",
});

// In your webhook handler
const enhanced = await gpuClient.enhanceAssessment({
  assessmentId: "solar-xyz789",
  images: {
    rgbUrl: "s3://sunlink-solar/assessments/xyz789/rgb.png",
    fluxUrl: "s3://sunlink-solar/assessments/xyz789/flux.png",
  },
  scaleFactor: 4,
});

// Update database
await updateAssessment(assessmentId, {
  rgb_url_4k: enhanced.rgb?.enhancedUrl,
  flux_url_4k: enhanced.flux?.enhancedUrl,
  gpu_cost_usd: enhanced.totalCostUsd,
});
```

**Full example**: `examples/typescript-webhook.ts`

#### Option B: Python Lambda

```python
from sunlink_adapter.client import get_sunlink_gpu_client

gpu_client = get_sunlink_gpu_client(
    base_url="http://localhost:3001"
)

# In your Lambda handler
enhanced = gpu_client.enhance_assessment(
    assessment_id="solar-xyz789",
    images={
        'rgbUrl': "s3://sunlink-solar/assessments/xyz789/rgb.png",
        'fluxUrl': "s3://sunlink-solar/assessments/xyz789/flux.png",
    },
    scale_factor=4
)

# Update database
update_assessment(assessment_id, {
    'rgb_url_4k': enhanced.rgb.enhanced_url,
    'flux_url_4k': enhanced.flux.enhanced_url,
    'gpu_cost_usd': enhanced.total_cost_usd,
})
```

**Full example**: `examples/python_lambda.py`

#### Option C: HTTP (Any Language)

```bash
# cURL / PHP / Ruby / Go / etc.
curl -X POST http://localhost:3001/enhance/assessment \
  -H "Content-Type: application/json" \
  -d '{
    "assessmentId": "solar-xyz789",
    "images": {
      "rgbUrl": "s3://sunlink-solar/assessments/xyz789/rgb.png",
      "fluxUrl": "s3://sunlink-solar/assessments/xyz789/flux.png"
    },
    "scaleFactor": 4
  }'
```

---

## API Reference

### POST /enhance/image

Enhance single solar image

**Request:**
```json
{
  "assessmentId": "solar-xyz789",
  "imageUrl": "s3://sunlink-solar/assessments/xyz789/rgb.png",
  "imageType": "rgb",
  "scaleFactor": 4,
  "model": "RealESRGAN_x4plus"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "assessmentId": "solar-xyz789",
    "imageType": "rgb",
    "originalUrl": "s3://...",
    "enhancedUrl": "s3://..._4x.png",
    "scaleFactor": 4,
    "processingTimeMs": 2500,
    "costUsd": 0.0012,
    "gpuSeconds": 2.5,
    "jobId": "gpu-job-123"
  }
}
```

### POST /enhance/assessment

Enhance all images for assessment (batch)

**Request:**
```json
{
  "assessmentId": "solar-xyz789",
  "images": {
    "rgbUrl": "s3://sunlink-solar/assessments/xyz789/rgb.png",
    "fluxUrl": "s3://sunlink-solar/assessments/xyz789/flux.png",
    "dsmUrl": "s3://sunlink-solar/assessments/xyz789/dsm.png"
  },
  "scaleFactor": 4
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "rgb": { "enhancedUrl": "...", "costUsd": 0.0012 },
    "flux": { "enhancedUrl": "...", "costUsd": 0.0012 },
    "dsm": { "enhancedUrl": "...", "costUsd": 0.0012 },
    "totalCostUsd": 0.0036,
    "totalGpuSeconds": 7.5
  }
}
```

### GET /jobs/:jobId

Get job status

**Response:**
```json
{
  "success": true,
  "data": {
    "job_id": "gpu-job-123",
    "status": "completed",
    "progress": 100,
    "cost_usd_so_far": 0.0012
  }
}
```

### GET /assessments/:id/costs

Get GPU costs for assessment

**Query params:** `startDate`, `endDate` (optional)

**Response:**
```json
{
  "success": true,
  "data": {
    "assessmentId": "solar-xyz789",
    "totalCostUsd": 0.0036,
    "jobs": 3
  }
}
```

### GET /usage/monthly

Get monthly usage summary

**Query params:** `year`, `month`

**Response:**
```json
{
  "success": true,
  "data": {
    "period": "2026-01",
    "totalCostUsd": 39.50,
    "totalGpuHours": 31.6,
    "assessmentsProcessed": 15000,
    "imagesEnhanced": 45000
  }
}
```

### GET /provider

Get current GPU provider info

**Response:**
```json
{
  "success": true,
  "data": {
    "current": "cloudflare",
    "health": {
      "cloudflare": { "healthy": true, "message": "..." },
      "hostedai": { "healthy": false, "message": "APIs not yet live" }
    }
  }
}
```

### GET /health

Health check

**Response:**
```json
{
  "success": true,
  "status": "healthy",
  "provider": "cloudflare",
  "uptime": 3600
}
```

---

## Database Migration

Run this in Supabase SQL editor or your database:

```bash
cat migrations/001_add_gpu_columns.sql | psql $DATABASE_URL
```

**Adds:**
- `assessments.rgb_url_4k`, `flux_url_4k`, `dsm_url_4k` (enhanced image URLs)
- `assessments.gpu_cost_usd`, `gpu_seconds` (cost tracking)
- `gpu_usage` table (daily aggregated stats)
- `gpu_jobs` table (optional, for debugging)
- Automatic triggers to update daily stats

**Query monthly costs:**
```sql
SELECT * FROM gpu_usage_monthly ORDER BY period DESC;
```

---

## Cost Tracking

### Per Assessment

```typescript
const costs = await gpuClient.getAssessmentCosts("solar-xyz789");
console.log(`Cost: $${costs.totalCostUsd}`);
```

### Monthly Totals

```typescript
const usage = await gpuClient.getMonthlyUsage(2026, 1);
console.log(`January 2026: $${usage.totalCostUsd}`);
console.log(`  Assessments: ${usage.assessmentsProcessed}`);
console.log(`  GPU hours: ${usage.totalGpuHours}`);
```

### Database Query

```sql
-- Total cost this month
SELECT SUM(cost_usd) as monthly_cost
FROM gpu_usage
WHERE date >= DATE_TRUNC('month', CURRENT_DATE);

-- Average cost per assessment
SELECT AVG(gpu_cost_usd) as avg_cost
FROM assessments
WHERE gpu_cost_usd IS NOT NULL;
```

---

## Provider Configuration

### Development (Cloudflare)

```bash
# .env
GPU_PROVIDER=cloudflare
CLOUDFLARE_ACCOUNT_ID=your_account_id
CLOUDFLARE_GATEWAY_SLUG=operationtorque
CLOUDFLARE_API_TOKEN=your_token
```

**Cost:** ~$0.00001 per image = **$0.45/month** @ 500 assessments/day

### Production (Hosted.AI)

```bash
# .env
GPU_PROVIDER=hostedai
GPU_ENABLE_FALLBACK=true  # Falls back to Cloudflare if Hosted.AI fails

HOSTED_AI_ADMIN_TOKEN=your_token
HOSTED_AI_USER_TOKEN=your_token
HOSTED_AI_TEAM_ID=team-sunlink
```

**Cost:** ~$0.0012 per image = **$39/month** @ 500 assessments/day

**Quality:** Real-ESRGAN (specialized) vs Stable Diffusion (general)

---

## Deployment

### Local Development

```bash
./scripts/start-sunlink-adapter.sh
```

**Runs on:** `http://localhost:3001`

### Production (Docker)

```dockerfile
FROM node:20-alpine

WORKDIR /app

COPY package.json pnpm-lock.yaml ./
RUN npm install -g pnpm && pnpm install

COPY . .
RUN pnpm run build

ENV SUNLINK_ADAPTER_PORT=3001
EXPOSE 3001

CMD ["node", "dist/src/sunlink-adapter/api-server.js"]
```

```bash
docker build -t sunlink-gpuaas-adapter .
docker run -p 3001:3001 --env-file .env sunlink-gpuaas-adapter
```

### Production (PM2)

```bash
pm2 start dist/src/sunlink-adapter/api-server.js \
  --name sunlink-gpuaas-adapter \
  --env production
```

### Production (systemd)

```ini
[Unit]
Description=Sunlink GPUaaS Adapter
After=network.target

[Service]
Type=simple
User=sunlink
WorkingDirectory=/opt/operationTorque
EnvironmentFile=/opt/operationTorque/.env
ExecStart=/usr/bin/node dist/src/sunlink-adapter/api-server.js
Restart=always

[Install]
WantedBy=multi-user.target
```

---

## Monitoring

### Health Check Endpoint

```bash
curl http://localhost:3001/health
```

**Use for:** Load balancer health checks, monitoring services

### Metrics

```bash
curl http://localhost:3001/usage/monthly?year=2026&month=1
```

**Track:**
- Total cost per month
- GPU hours consumed
- Assessments processed
- Images enhanced

### Logging

```bash
# Adapter logs
tail -f logs/sunlink-adapter.log

# Provider-level logs
tail -f logs/gpuaas/*.log
```

---

## Error Handling

### Graceful Degradation

If GPU enhancement fails, fall back to original images:

```typescript
try {
  const enhanced = await gpuClient.enhanceAssessment({...});
  // Use enhanced URLs
} catch (error) {
  console.error("GPU enhancement failed, using originals:", error);
  // Use original URLs
}
```

### Retry Logic

```typescript
async function enhanceWithRetry(request, maxRetries = 3) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await gpuClient.enhanceImage(request);
    } catch (error) {
      if (i === maxRetries - 1) throw error;
      await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1)));
    }
  }
}
```

---

## Cost Projections

### Sunlink @ 500 assessments/day × 3 images

| Provider | Cost/Image | Daily | Monthly |
|----------|------------|-------|---------|
| **Cloudflare** | $0.00001 | $0.015 | $0.45 |
| **Hosted.AI** | $0.0012 | $1.30 | $39 |

**Recommendation:** Start with Cloudflare, switch to Hosted.AI when quality matters.

---

## Testing

### Unit Tests

```bash
npm test src/sunlink-adapter
```

### Integration Test

```bash
# Start adapter
./scripts/start-sunlink-adapter.sh &

# Test
curl -X POST http://localhost:3001/enhance/image \
  -H "Content-Type: application/json" \
  -d '{
    "assessmentId": "test-001",
    "imageUrl": "s3://sunlink-solar/test.png",
    "imageType": "rgb",
    "scaleFactor": 4
  }'
```

### Load Test

```bash
# 100 concurrent requests
ab -n 100 -c 10 -p test-payload.json \
  -T "application/json" \
  http://localhost:3001/enhance/image
```

---

## Troubleshooting

### Adapter won't start

```
Error: Provider not available
```

**Fix:** Check GPU provider credentials in `.env`

### Image enhancement slow

**Expected:** 2-5 seconds per image with GPU
**If slower:** Check provider health, network latency

### High costs

**Check:**
```bash
curl http://localhost:3001/usage/monthly?year=2026&month=1
```

**Optimize:**
- Reduce scale factor (4x → 2x)
- Switch to Cloudflare (cheaper)
- Cache enhanced images

---

## Security

- **API is unauthenticated** (internal service)
- Deploy behind VPC or firewall
- Add API key authentication if exposing externally
- Validate S3 URLs to prevent SSRF

---

## Roadmap

- [ ] API key authentication
- [ ] Webhook callbacks (notify on completion)
- [ ] Batch job queuing (process offline)
- [ ] Image caching (avoid re-processing)
- [ ] Cost alerts (Slack/email)
- [ ] Multi-region support

---

## Support

**Issues:** https://github.com/prompted365/operationTorque/issues
**Provider:** Switch via `GPU_PROVIDER` env var
**Monitoring:** `/health` and `/usage/monthly`

**Crush it.**
