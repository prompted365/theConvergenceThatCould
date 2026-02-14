# Sunlink GPUaaS Integration - Complete Deployment Guide

End-to-end guide for integrating Sunlink solar assessments with Prompted LLC's GPUaaS infrastructure via operationTorque.

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                    Sunlink Solar Assessment Flow                    │
└─────────────────────────────────────────────────────────────────────┘

Customer submits address
         │
         ▼
┌─────────────────────┐
│ Sunlink Backend     │  (Python Lambda / Node.js / PHP / etc.)
│ - Geocode address   │
│ - Google Solar API  │
│ - Extract RGB/flux  │
└──────────┬──────────┘
           │
           │ HTTP POST /enhance/assessment
           ▼
┌─────────────────────┐
│ operationTorque     │  (Sunlink GPUaaS Adapter API)
│ Adapter API         │  Port 3001
│ - Route to provider │
│ - Track costs       │
└──────────┬──────────┘
           │
           │ Submit GPU job
           ▼
┌─────────────────────┐
│ GpuProviderManager  │  (Auto-selects provider)
│ - Try Hosted.AI     │
│ - Fall back to CF   │
└──────────┬──────────┘
           │
    ┌──────┴──────┐
    │             │
    ▼             ▼
┌─────────┐  ┌──────────┐
│Hosted.AI│  │Cloudflare│  (GPU providers)
│$39/mo   │  │$0.45/mo  │
│Real-ESR │  │Stable-D  │
└────┬────┘  └────┬─────┘
     │            │
     └──────┬─────┘
            │ Enhanced image URLs
            ▼
┌─────────────────────┐
│ Sunlink Backend     │
│ - Store URLs        │
│ - Generate report   │
│ - Send to customer  │
└─────────────────────┘
```

---

## Deployment Steps

### Phase 1: Deploy operationTorque Adapter (1 hour)

**1.1. Clone and configure**

```bash
cd /Users/breydentaylor/operationTorque

# Configure environment
cp .env.example .env

# Edit .env:
nano .env
```

**Required env vars:**
```bash
# Start with Cloudflare (development)
GPU_PROVIDER=cloudflare
GPU_ENABLE_FALLBACK=true

# Cloudflare credentials
CLOUDFLARE_ACCOUNT_ID=your_account_id_here
CLOUDFLARE_GATEWAY_SLUG=operationtorque
CLOUDFLARE_API_TOKEN=your_api_token_here

# Sunlink adapter
SUNLINK_ADAPTER_PORT=3001
SUNLINK_CUSTOMER_ID=team-sunlink
```

**1.2. Build and test**

```bash
# Install dependencies
npm install

# Build TypeScript
npm run build

# Start adapter
./scripts/start-sunlink-adapter.sh

# Test (in new terminal)
curl http://localhost:3001/health
# → {"success":true,"status":"healthy","provider":"cloudflare"}
```

**1.3. Test image enhancement**

```bash
curl -X POST http://localhost:3001/enhance/image \
  -H "Content-Type: application/json" \
  -d '{
    "assessmentId": "test-001",
    "imageUrl": "https://example.com/test.png",
    "imageType": "rgb",
    "scaleFactor": 4
  }'

# Expected response:
# {
#   "success": true,
#   "data": {
#     "enhancedUrl": "...",
#     "costUsd": 0.00001,
#     "processingTimeMs": 100
#   }
# }
```

**1.4. Production deployment**

Option A: **Docker** (recommended)

```bash
# Build
docker build -t sunlink-gpuaas-adapter .

# Run
docker run -d \
  --name sunlink-gpuaas-adapter \
  -p 3001:3001 \
  --env-file .env \
  --restart unless-stopped \
  sunlink-gpuaas-adapter

# Check logs
docker logs -f sunlink-gpuaas-adapter
```

Option B: **PM2**

```bash
pm2 start dist/src/sunlink-adapter/api-server.js \
  --name sunlink-gpuaas-adapter \
  --env production

pm2 save
pm2 startup  # Enable on boot
```

Option C: **systemd**

```bash
sudo cp deploy/sunlink-adapter.service /etc/systemd/system/
sudo systemctl enable sunlink-adapter
sudo systemctl start sunlink-adapter
sudo systemctl status sunlink-adapter
```

---

### Phase 2: Database Migration (15 minutes)

**2.1. Run migration in Supabase**

Go to Supabase SQL editor and run:

```sql
-- From: src/sunlink-adapter/migrations/001_add_gpu_columns.sql

ALTER TABLE assessments
ADD COLUMN IF NOT EXISTS rgb_url_4k TEXT,
ADD COLUMN IF NOT EXISTS flux_url_4k TEXT,
ADD COLUMN IF NOT EXISTS dsm_url_4k TEXT,
ADD COLUMN IF NOT EXISTS gpu_cost_usd DECIMAL(10, 6),
ADD COLUMN IF NOT EXISTS gpu_seconds DECIMAL(10, 2),
ADD COLUMN IF NOT EXISTS gpu_provider TEXT,
ADD COLUMN IF NOT EXISTS enhanced_at TIMESTAMP WITH TIME ZONE;

CREATE TABLE IF NOT EXISTS gpu_usage (
    id SERIAL PRIMARY KEY,
    date DATE NOT NULL,
    period TEXT NOT NULL,
    provider TEXT NOT NULL,
    cost_usd DECIMAL(10, 6) NOT NULL,
    gpu_hours DECIMAL(10, 2) NOT NULL,
    assessments_processed INTEGER NOT NULL DEFAULT 0,
    images_enhanced INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(date, provider)
);

-- ... (rest of migration from file)
```

**2.2. Verify migration**

```sql
-- Check columns exist
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'assessments'
AND column_name LIKE '%gpu%';

-- Check tables
SELECT * FROM gpu_usage LIMIT 1;
```

---

### Phase 3: Backend Integration (1-2 hours)

#### Option A: TypeScript/Node.js Backend

**3.1. Install client**

If using npm package (once published):
```bash
npm install @operationtorque/sunlink-adapter
```

Or copy files directly:
```bash
cp /Users/breydentaylor/operationTorque/src/sunlink-adapter/client.ts \
   your-backend/src/lib/sunlink-gpu-client.ts
```

**3.2. Update webhook handler**

```typescript
// In your existing webhook: src/routes/sunlink/webhooks/createReportUrl.ts

import { getGpuAdapterClient } from './src/gpu-adapter/client.js';

export async function handleSolarAssessment(req, res) {
    // ... existing geocoding and Google Solar API code ...

    const { rgbUrl, fluxUrl, dsmUrl } = extractImageUrls(solarData);

    // Create assessment
    const assessmentId = await createAssessment({
        address,
        lat, lng,
        rgb_url: rgbUrl,
        flux_url: fluxUrl,
        dsm_url: dsmUrl,
        status: 'processing',
    });

    // ========== NEW: GPU ENHANCEMENT ==========
    try {
        const gpuClient = getGpuAdapterClient({
            baseUrl: process.env.SUNLINK_GPU_API_URL || 'http://localhost:3001',
        });

        const enhanced = await gpuClient.enhanceAssessment({
            assessmentId,
            images: { rgbUrl, fluxUrl, dsmUrl },
            scaleFactor: 4,
        });

        // Update with enhanced URLs
        await updateAssessment(assessmentId, {
            rgb_url_4k: enhanced.rgb?.enhancedUrl,
            flux_url_4k: enhanced.flux?.enhancedUrl,
            dsm_url_4k: enhanced.dsm?.enhancedUrl,
            gpu_cost_usd: enhanced.totalCostUsd,
            gpu_seconds: enhanced.totalGpuSeconds,
            gpu_provider: 'cloudflare',  // or 'hostedai'
            enhanced_at: new Date(),
            status: 'enhanced',
        });

        console.log(`✓ Assessment ${assessmentId} enhanced: $${enhanced.totalCostUsd}`);
    } catch (error) {
        console.error('GPU enhancement failed, using originals:', error);
        // Graceful degradation - proceed with original images
    }

    // ... existing report generation with enhanced images ...
}
```

**3.3. Use enhanced images in report**

```typescript
// In: src/services/assessments/template.js

function generateReport(assessment) {
    const rgbUrl = assessment.rgb_url_4k || assessment.rgb_url;
    const fluxUrl = assessment.flux_url_4k || assessment.flux_url;

    return `
        <img src="${rgbUrl}" alt="High-res RGB" />
        <img src="${fluxUrl}" alt="High-res Flux" />
        <small>Enhanced with AI (cost: $${assessment.gpu_cost_usd?.toFixed(4)})</small>
    `;
}
```

#### Option B: Python Lambda Backend

**3.1. Add client to Lambda**

```bash
# Copy client to Lambda layer
mkdir -p lambda-layer/python/sunlink_adapter
cp /Users/breydentaylor/operationTorque/src/sunlink-adapter/client.py \
   lambda-layer/python/sunlink_adapter/client.py

# Package layer
cd lambda-layer
zip -r sunlink-gpu-layer.zip python/

# Upload to Lambda layer
aws lambda publish-layer-version \
  --layer-name sunlink-gpu-client \
  --zip-file fileb://sunlink-gpu-layer.zip \
  --compatible-runtimes python3.9 python3.10
```

**3.2. Update Lambda handler**

```python
# In your Lambda function

from sunlink_adapter.client import get_sunlink_gpu_client

def lambda_handler(event, context):
    # ... existing geocoding and Google Solar API code ...

    # Create assessment
    assessment_id = create_assessment({
        'address': address,
        'lat': lat, 'lng': lng,
        'rgb_url': rgb_url,
        'status': 'processing',
    })

    # ========== NEW: GPU ENHANCEMENT ==========
    try:
        gpu_client = get_sunlink_gpu_client(
            base_url=os.getenv('SUNLINK_GPU_API_URL', 'http://localhost:3001')
        )

        enhanced = gpu_client.enhance_assessment(
            assessment_id=assessment_id,
            images={'rgbUrl': rgb_url, 'fluxUrl': flux_url},
            scale_factor=4
        )

        # Update with enhanced URLs
        update_assessment(assessment_id, {
            'rgb_url_4k': enhanced.rgb.enhanced_url,
            'gpu_cost_usd': enhanced.total_cost_usd,
            'enhanced_at': datetime.now(),
            'status': 'enhanced',
        })

        print(f"✓ Assessment {assessment_id} enhanced: ${enhanced.total_cost_usd}")
    except Exception as e:
        print(f"GPU enhancement failed: {e}")
        # Proceed with originals

    # ... existing report generation ...
```

**3.3. Add dependency**

```bash
# requirements.txt
requests>=2.31.0
```

---

### Phase 4: Testing (30 minutes)

**4.1. End-to-end test**

```bash
# Trigger assessment webhook
curl -X POST https://your-backend.com/webhooks/solar-assessment \
  -H "Content-Type: application/json" \
  -d '{
    "contactId": "test-contact-123",
    "address": "123 Main St, San Francisco, CA"
  }'
```

**4.2. Verify database**

```sql
-- Check assessment was enhanced
SELECT id, address, rgb_url, rgb_url_4k, gpu_cost_usd, enhanced_at
FROM assessments
WHERE id = 'your-assessment-id';

-- Check daily stats
SELECT * FROM gpu_usage ORDER BY date DESC LIMIT 7;
```

**4.3. Check adapter logs**

```bash
# Docker
docker logs -f sunlink-gpuaas-adapter

# PM2
pm2 logs sunlink-gpuaas-adapter

# Expected output:
# Job gpu-job-123 completed on cloudflare: $0.000010
# ✓ Assessment solar-xyz789 enhanced
```

**4.4. Verify cost tracking**

```bash
# Get monthly usage
curl http://localhost:3001/usage/monthly?year=2026&month=1

# Get assessment costs
curl http://localhost:3001/assessments/solar-xyz789/costs
```

---

### Phase 5: Production Monitoring (ongoing)

**5.1. Health checks**

```bash
# Add to load balancer
Health check URL: http://adapter:3001/health
Expected: 200 OK, {"success":true}

# Monitoring service (Datadog, New Relic, etc.)
Endpoint: /health
Frequency: Every 60 seconds
Alert if: 3 consecutive failures
```

**5.2. Cost alerts**

```sql
-- Daily cost check (run via cron)
SELECT date, SUM(cost_usd) as daily_cost
FROM gpu_usage
WHERE date = CURRENT_DATE
GROUP BY date;

-- Alert if daily_cost > $2.00 (abnormal for 500 assessments/day)
```

**5.3. Usage dashboard**

Create Supabase dashboard with:

```sql
-- Monthly costs
SELECT * FROM gpu_usage_monthly ORDER BY period DESC LIMIT 12;

-- Assessments processed today
SELECT COUNT(*) FROM assessments WHERE enhanced_at::date = CURRENT_DATE;

-- Average cost per assessment
SELECT AVG(gpu_cost_usd) FROM assessments WHERE gpu_cost_usd IS NOT NULL;

-- Provider distribution
SELECT gpu_provider, COUNT(*), SUM(gpu_cost_usd)
FROM assessments
WHERE enhanced_at IS NOT NULL
GROUP BY gpu_provider;
```

---

## Cost Management

### Expected Costs (500 assessments/day × 3 images)

| Provider | Per Image | Per Assessment | Daily | Monthly |
|----------|-----------|----------------|-------|---------|
| **Cloudflare** | $0.00001 | $0.00003 | $0.015 | **$0.45** |
| **Hosted.AI** | $0.0012 | $0.0036 | $1.80 | **$54** |

### Cost Optimization

**1. Cache enhanced images**

```typescript
// Check if already enhanced
const existing = await getAssessment(assessmentId);
if (existing.rgb_url_4k) {
    console.log('Already enhanced, skipping GPU');
    return existing;
}
```

**2. Reduce scale factor**

```typescript
// 2x instead of 4x (4x cheaper)
scaleFactor: 2  // vs 4
```

**3. Selective enhancement**

```typescript
// Only enhance RGB (most important)
images: { rgbUrl }  // Skip flux and DSM
```

**4. Set budget limits**

```sql
-- Daily cost trigger
CREATE OR REPLACE FUNCTION check_daily_budget()
RETURNS TRIGGER AS $$
BEGIN
    IF (SELECT SUM(cost_usd) FROM gpu_usage WHERE date = CURRENT_DATE) > 2.00 THEN
        RAISE EXCEPTION 'Daily GPU budget exceeded ($2.00)';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
```

---

## Provider Migration

### When Hosted.AI Goes Live

**1. Update .env**

```bash
# Change from Cloudflare to Hosted.AI
GPU_PROVIDER=hostedai  # was: cloudflare
GPU_ENABLE_FALLBACK=true  # Keep Cloudflare as backup

# Add Hosted.AI credentials
HOSTED_AI_ADMIN_TOKEN=your_actual_token
HOSTED_AI_USER_TOKEN=your_actual_token
HOSTED_AI_TEAM_ID=team-sunlink
```

**2. Restart adapter**

```bash
# Docker
docker restart sunlink-gpuaas-adapter

# PM2
pm2 restart sunlink-gpuaas-adapter

# Check provider switched
curl http://localhost:3001/provider
# → {"current":"hostedai","health":{"hostedai":{"healthy":true}}}
```

**3. Monitor quality**

Compare image quality:
- Cloudflare: Stable Diffusion (general upscaling)
- Hosted.AI: Real-ESRGAN (specialized for aerial imagery)

If Hosted.AI quality is worth 100x cost increase, keep it.
Otherwise, switch back to Cloudflare.

---

## Troubleshooting

### Issue: Adapter won't start

```
Error: Provider not available
```

**Fix:**
```bash
# Check credentials
grep CLOUDFLARE .env

# Verify API key
curl -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
  https://api.cloudflare.com/client/v4/user/tokens/verify
```

### Issue: Images not enhancing

**Check:**
1. Adapter running: `curl http://localhost:3001/health`
2. Provider healthy: `curl http://localhost:3001/provider`
3. Backend can reach adapter: `telnet adapter-host 3001`
4. Error logs: `docker logs sunlink-gpuaas-adapter`

### Issue: High costs

**Analyze:**
```sql
-- Check daily usage
SELECT date, cost_usd, assessments_processed
FROM gpu_usage
WHERE date >= CURRENT_DATE - 7
ORDER BY date DESC;

-- Find expensive assessments
SELECT id, gpu_cost_usd
FROM assessments
WHERE gpu_cost_usd > 0.01
ORDER BY gpu_cost_usd DESC
LIMIT 10;
```

**Fix:** See "Cost Optimization" above

---

## Rollback Plan

If GPU enhancement causes issues:

**1. Disable enhancement in code**

```typescript
// Comment out GPU call
// const enhanced = await gpuClient.enhanceAssessment(...);

// Use originals
const rgbUrl = assessment.rgb_url;  // Not rgb_url_4k
```

**2. Keep adapter running** (for historical cost tracking)

**3. Fall back to Google's imagery** (lower quality but free)

---

## Success Metrics

**Week 1:**
- [ ] Adapter deployed and healthy
- [ ] 10+ test assessments enhanced
- [ ] Database migration complete
- [ ] Cost tracking verified

**Month 1:**
- [ ] 10,000+ assessments enhanced
- [ ] Monthly cost < $50 (Cloudflare) or < $100 (Hosted.AI)
- [ ] Zero downtime
- [ ] Customer feedback positive on image quality

**Quarter 1:**
- [ ] Provider switched to Hosted.AI (if quality justifies cost)
- [ ] Auto-scaling implemented
- [ ] Cost optimization delivering 20%+ savings
- [ ] Integration with 3+ Sunlink backends

---

## Support

**Issues:** https://github.com/prompted365/operationTorque/issues
**Provider status:** `curl http://localhost:3001/provider`
**Cost reports:** `curl http://localhost:3001/usage/monthly`

**Crush it.**
