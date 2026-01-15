# Sunlink GPU Adapter

**Backend-Agnostic Image Enhancement API**

The Sunlink Adapter is a production-ready REST API for GPU-powered image enhancement with multi-provider support, cost optimization, and zero vendor lock-in.

---

## Overview

### Purpose
Provide 4x resolution enhancement for solar assessment imagery while minimizing costs through intelligent provider fallback.

### Key Benefits
- **$0.00/month**: Free Real-ESRGAN via Hugging Face Spaces
- **Smart Fallback**: Automatic provider switching (HuggingFace → Cloudflare → Hosted.AI)
- **Backend-Agnostic**: Works with any HTTP client (Python, Node.js, PHP, cURL)
- **Cost Tracking**: Per-image and per-assessment GPU cost monitoring
- **Database Integration**: Automatic Supabase and GHL custom field updates

---

## Architecture

```
┌─────────────────┐
│  Client App     │ (ghl-oauth2, Python, Node.js, etc.)
└────────┬────────┘
         │ HTTP REST
         ↓
┌─────────────────────────────────────┐
│     Sunlink Adapter (Port 3001)     │
│  ┌───────────────────────────────┐  │
│  │  GPU Provider Orchestration   │  │
│  │  ┌─────┐ ┌──────┐ ┌─────────┐│  │
│  │  │ HF  │→│ CF   │→│Hosted.AI││  │
│  │  │(Free│ │($0.45│ │ ($54)   ││  │
│  │  └─────┘ └──────┘ └─────────┘│  │
│  └───────────────────────────────┘  │
│  ┌───────────────────────────────┐  │
│  │   Cost Tracking & Monitoring  │  │
│  └───────────────────────────────┘  │
└─────────────────────────────────────┘
         │
         ↓
┌─────────────────────────────────────┐
│  Storage (S3, Supabase, etc.)       │
└─────────────────────────────────────┘
```

---

## Quick Start

### 1. Start the Adapter

```bash
cd /path/to/operationTorque
./scripts/start-sunlink-adapter.sh
```

Server runs on http://localhost:3001

### 2. Enhance an Image

**TypeScript/Node.js**:
```typescript
import { SunlinkGpuClient } from './src/sunlink-adapter/client.js';

const client = new SunlinkGpuClient({
  baseUrl: 'http://localhost:3001'
});

const result = await client.enhanceImage({
  assessmentId: 'solar-001',
  imageUrl: 's3://bucket/image.png',
  imageType: 'rgb',
  scaleFactor: 4
});

console.log(result.enhancedUrl);  // s3://bucket/image_4x.png
console.log(result.costUsd);       // 0.00 (free via HuggingFace)
```

**Python**:
```python
from sunlink_adapter.client import SunlinkGpuClient

client = SunlinkGpuClient(base_url='http://localhost:3001')

result = client.enhance_image(
    assessment_id='solar-001',
    image_url='s3://bucket/image.png',
    image_type='rgb',
    scale_factor=4
)

print(result['enhanced_url'])  # s3://bucket/image_4x.png
print(result['cost_usd'])       # 0.00
```

**cURL**:
```bash
curl -X POST http://localhost:3001/enhance/image \
  -H "Content-Type: application/json" \
  -d '{
    "assessmentId": "solar-001",
    "imageUrl": "s3://bucket/image.png",
    "imageType": "rgb",
    "scaleFactor": 4
  }'
```

---

## API Endpoints

### Image Enhancement

**POST** `/enhance/image`

Enhance a single image with 4x resolution.

**Request**:
```json
{
  "assessmentId": "solar-001",
  "imageUrl": "s3://bucket/original.png",
  "imageType": "rgb",
  "scaleFactor": 4
}
```

**Response**:
```json
{
  "jobId": "job-abc123",
  "status": "completed",
  "enhancedUrl": "s3://bucket/original_4x.png",
  "costUsd": 0.00,
  "provider": "huggingface",
  "processingTimeMs": 3421
}
```

---

### Assessment Enhancement

**POST** `/enhance/assessment`

Enhance all images for a solar assessment (RGB, Flux, DSM).

**Request**:
```json
{
  "assessmentId": "solar-001",
  "images": {
    "rgb": "s3://bucket/rgb.png",
    "flux": "s3://bucket/flux.png",
    "dsm": "s3://bucket/dsm.png"
  },
  "scaleFactor": 4
}
```

**Response**:
```json
{
  "assessmentId": "solar-001",
  "enhancedImages": {
    "rgb": "s3://bucket/rgb_4x.png",
    "flux": "s3://bucket/flux_4x.png",
    "dsm": "s3://bucket/dsm_4x.png"
  },
  "totalCostUsd": 0.00,
  "processingTimeMs": 9845
}
```

---

### Job Status

**GET** `/jobs/:jobId`

Check status of enhancement job.

---

### Cost Tracking

**GET** `/assessments/:id/costs`

Get GPU costs for specific assessment.

**GET** `/usage/monthly`

Monthly usage summary with cost breakdown.

---

### Provider Info

**GET** `/provider`

Current active provider and fallback status.

---

### Health Check

**GET** `/health`

Service health and provider availability.

---

## Provider Configuration

### Environment Variables

```bash
# Default provider (huggingface, cloudflare, hostedai)
GPU_PROVIDER=huggingface

# Enable automatic fallback
GPU_ENABLE_FALLBACK=true

# Hugging Face Spaces (free tier)
HUGGINGFACE_API_TOKEN=hf_xxxxx
HUGGINGFACE_DEFAULT_SPACE=philz1337x/clarity-upscaler

# Cloudflare AI Gateway (fallback)
CLOUDFLARE_ACCOUNT_ID=your_account_id
CLOUDFLARE_GATEWAY_SLUG=operationtorque
CLOUDFLARE_API_TOKEN=your_token

# Hosted.AI (when APIs are live)
HOSTED_AI_ADMIN_URL=https://admin-sandbox2.hostedai.dev/api
HOSTED_AI_ADMIN_TOKEN=your_token
HOSTED_AI_USER_URL=https://user-sandbox2.hostedai.dev/api
HOSTED_AI_USER_TOKEN=your_token
HOSTED_AI_TEAM_ID=team-sunlink
```

### Provider Priority

1. **Hosted.AI** - Custom H100 GPU ($54/mo @ 45k images) - APIs pending
2. **Hugging Face Spaces** ⭐ - Real-ESRGAN ($0/mo) - DEFAULT & LIVE
3. **Cloudflare AI Gateway** - Stable Diffusion ($0.45/mo) - FALLBACK & LIVE

**Toggle providers**: See [GPU Provider Guide](../guides/GPU_PROVIDER_GUIDE.md)

---

## Integration Guides

### ghl-oauth2-redis-postgres

Drop-in SDK for Sunlink integration (5-minute install).

**Full guide**: [ghl-oauth2 Integration](../../src/sunlink-adapter/integrations/ghl-oauth2/INTEGRATION_GUIDE.md)

**Quick Install**:
```bash
# In ghl-oauth2-redis-postgres repo
cp operationTorque/src/sunlink-adapter/integrations/ghl-oauth2/sunlink-gpu-service.ts \
   src/services/gpu/
```

**Usage** (4 lines):
```typescript
import { getSunlinkGpuService } from './services/gpu/sunlink-gpu-service';

const gpuService = getSunlinkGpuService({ supabase, ghlApi });
const result = await gpuService.enhanceAssessment(assessment);
// Automatically updates Supabase + GHL custom fields
```

---

## Cost Tracking & Monitoring

### Database Schema

```sql
-- Assessments table (Supabase)
ALTER TABLE assessments ADD COLUMN gpu_cost_usd DECIMAL(10,4);
ALTER TABLE assessments ADD COLUMN enhanced_at TIMESTAMP;
ALTER TABLE assessments ADD COLUMN rgb_url_4k TEXT;
ALTER TABLE assessments ADD COLUMN flux_url_4k TEXT;
ALTER TABLE assessments ADD COLUMN dsm_url_4k TEXT;

-- GPU usage tracking
CREATE TABLE gpu_usage (
  id SERIAL PRIMARY KEY,
  date DATE NOT NULL,
  provider TEXT NOT NULL,
  images_processed INT NOT NULL,
  cost_usd DECIMAL(10,4) NOT NULL,
  gpu_hours DECIMAL(10,4),
  created_at TIMESTAMP DEFAULT NOW()
);
```

### Monthly Cost Query

```sql
SELECT
  DATE_TRUNC('month', enhanced_at) AS month,
  COUNT(*) AS assessments_enhanced,
  SUM(gpu_cost_usd) AS total_cost,
  AVG(gpu_cost_usd) AS avg_cost_per_assessment
FROM assessments
WHERE enhanced_at >= DATE_TRUNC('month', CURRENT_DATE)
GROUP BY month;
```

---

## Deployment

### Development

```bash
npm run build
./scripts/start-sunlink-adapter.sh
```

### Production (PM2)

```bash
pm2 start dist/src/sunlink-adapter/api-server.js --name sunlink-adapter
pm2 save
pm2 startup
```

### Production (Docker)

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN npm install -g pnpm && pnpm install
COPY . .
RUN pnpm run build
EXPOSE 3001
CMD ["node", "dist/src/sunlink-adapter/api-server.js"]
```

```bash
docker build -t sunlink-adapter .
docker run -p 3001:3001 --env-file .env sunlink-adapter
```

---

## Troubleshooting

### Enhancement Fails

```bash
# Check provider health
curl http://localhost:3001/provider

# Check logs
tail -f logs/sunlink-adapter.log | grep "\[GPU\]"

# Try manual provider switch
export GPU_PROVIDER=cloudflare
./scripts/start-sunlink-adapter.sh
```

### High Costs

```bash
# Check monthly usage
curl http://localhost:3001/usage/monthly

# If avgCostPerAssessment > $0.005:
# 1. Switch to HuggingFace (free): GPU_PROVIDER=huggingface
# 2. Reduce scale factor: 4x → 2x
# 3. Enhance only RGB (skip flux/dsm)
```

### Provider Unavailable

Adapter automatically falls back:
1. Tries Hosted.AI (if configured)
2. Falls back to HuggingFace (free)
3. Falls back to Cloudflare ($0.45/mo)

Check fallback status: `GET /provider`

---

## Performance Benchmarks

### Image Enhancement Times

| Provider | 512×512 → 2048×2048 | Cost per Image |
|----------|---------------------|----------------|
| Hosted.AI (H100) | 1-2s | ~$0.0012 |
| HuggingFace Spaces | 3-5s | $0.00 |
| Cloudflare Workers AI | 2-4s | ~$0.00001 |

### Assessment Enhancement (3 images)

- **Serial Processing**: 9-15s (3 × 3-5s)
- **Parallel Processing**: 5-8s (with Boris orchestration)

---

## Component READMEs

- **Full Adapter Documentation**: [src/sunlink-adapter/README.md](../../src/sunlink-adapter/README.md)
- **Client Libraries**: See `src/sunlink-adapter/client.ts` and `client.py`
- **Integration Examples**: `src/sunlink-adapter/examples/`
- **Database Migrations**: `src/sunlink-adapter/migrations/`

---

## Related Documentation

- [Sunlink Deployment Guide](../guides/SUNLINK_DEPLOYMENT_GUIDE.md)
- [GPU Cost Comparison](../guides/GPU_COST_COMPARISON.md)
- [GPU Provider Guide](../guides/GPU_PROVIDER_GUIDE.md)
- [ghl-oauth2 Integration Guide](../../src/sunlink-adapter/integrations/ghl-oauth2/INTEGRATION_GUIDE.md)

---

**Status**: ✅ Production-ready | **Port**: 3001 | **Cost**: $0.00/month
