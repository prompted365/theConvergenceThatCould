# ghl-oauth2-redis-postgres GPU Integration Guide

Drop-in SDK for adding GPU image enhancement to Sunlink solar assessments.

---

## Quick Install (5 minutes)

### 1. Copy SDK File

```bash
# In ghl-oauth2-redis-postgres repo
mkdir -p src/services/gpu

# Copy from operationTorque
cp /path/to/operationTorque/src/sunlink-adapter/integrations/ghl-oauth2/sunlink-gpu-service.ts \
   src/services/gpu/sunlink-gpu-service.ts

# Copy generic client
cp /path/to/operationTorque/src/sunlink-adapter/client.ts \
   src/services/gpu/client.ts
```

### 2. Configure Environment

```bash
# Add to .env
SUNLINK_GPU_API_URL=http://localhost:3001

# Or for production
SUNLINK_GPU_API_URL=https://gpuaas.sunlink.ai
```

### 3. Initialize in Your Code

```typescript
// src/index.ts or src/app.ts

import { getSunlinkGpuService } from './services/gpu/sunlink-gpu-service';
import { supabase } from './lib/supabase';
import { ghlApi } from './lib/ghl-api';

// Initialize GPU service on startup
getSunlinkGpuService({
  apiUrl: process.env.SUNLINK_GPU_API_URL,
  supabase,
  ghlApi,
});

console.log('✓ GPU service initialized');
```

---

## Usage in Webhook Handler

### Before (Original Code)

```typescript
// src/routes/sunlink/webhooks/createReportUrl.ts

export async function handleSolarAssessment(req, res) {
  const { contactId, address } = req.body;

  // Geocode
  const { lat, lng } = await geocodeAddress(address);

  // Google Solar API
  const solarData = await callGoogleSolarAPI(lat, lng);
  const { rgbUrl, fluxUrl, dsmUrl } = extractImageUrls(solarData);

  // Create assessment
  const assessment = await createAssessment({
    contact_id: contactId,
    address,
    lat,
    lng,
    rgb_url: rgbUrl,
    flux_url: fluxUrl,
    dsm_url: dsmUrl,
    status: 'processing',
  });

  // Generate report
  const reportUrl = await generateReport(assessment);

  // Send to customer
  await sendReportEmail(contactId, reportUrl);

  res.json({ success: true, reportUrl });
}
```

### After (With GPU Enhancement)

```typescript
// src/routes/sunlink/webhooks/createReportUrl.ts

import { getSunlinkGpuService } from '../../services/gpu/sunlink-gpu-service';

export async function handleSolarAssessment(req, res) {
  const { contactId, address } = req.body;

  // Geocode
  const { lat, lng } = await geocodeAddress(address);

  // Google Solar API
  const solarData = await callGoogleSolarAPI(lat, lng);
  const { rgbUrl, fluxUrl, dsmUrl } = extractImageUrls(solarData);

  // Create assessment
  const assessment = await createAssessment({
    contact_id: contactId,
    address,
    lat,
    lng,
    rgb_url: rgbUrl,
    flux_url: fluxUrl,
    dsm_url: dsmUrl,
    status: 'processing',
  });

  // ========== NEW: GPU ENHANCEMENT ==========
  const gpuService = getSunlinkGpuService();
  const result = await gpuService.enhanceAssessment(assessment);

  console.log(`GPU enhancement: ${result.enhanced ? 'SUCCESS' : 'FALLBACK'}`);
  if (result.cost) {
    console.log(`  Cost: $${result.cost.toFixed(6)}`);
  }

  // Use enhanced URLs (falls back to originals if enhancement failed)
  const finalUrls = result.urls;
  // ========================================

  // Generate report with enhanced images
  const reportUrl = await generateReport({
    ...assessment,
    rgb_url: finalUrls.rgb,
    flux_url: finalUrls.flux,
    dsm_url: finalUrls.dsm,
  });

  // Send to customer
  await sendReportEmail(contactId, reportUrl);

  res.json({
    success: true,
    reportUrl,
    gpuEnhanced: result.enhanced,
    gpuCost: result.cost,
  });
}
```

**That's it!** 4 lines added, automatic database/GHL updates, graceful fallback.

---

## API Reference

### enhanceAssessment()

Enhance all images for assessment (recommended)

```typescript
const gpuService = getSunlinkGpuService();

const result = await gpuService.enhanceAssessment(assessment);

// Result:
// {
//   success: true,
//   assessmentId: "solar-xyz789",
//   enhanced: true,
//   urls: {
//     rgb: "s3://sunlink-solar-enhanced/solar-xyz789/rgb_4x.png",
//     flux: "s3://sunlink-solar-enhanced/solar-xyz789/flux_4x.png",
//     dsm: "s3://sunlink-solar-enhanced/solar-xyz789/dsm_4x.png"
//   },
//   cost: 0.0036
// }

// Use enhanced URLs in report
const reportUrl = await generateReport(result.urls.rgb);
```

**What it does:**
1. Checks if already enhanced (skips if yes)
2. Calls GPU API with all images
3. Updates Supabase: `rgb_url_4k`, `flux_url_4k`, `gpu_cost_usd`, etc.
4. Updates GHL custom fields: `gpu_enhanced`, `gpu_cost`
5. Returns enhanced URLs or originals on error

### enhanceSingleImage()

Enhance only RGB (faster, cheaper)

```typescript
const result = await gpuService.enhanceSingleImage(assessment, 'rgb');

// Result:
// {
//   success: true,
//   enhanced: true,
//   urls: { rgb: "s3://...enhanced..." },
//   cost: 0.0012
// }
```

**Use when:** Only RGB matters for your reports

### getAssessmentCosts()

Get GPU costs for specific assessment

```typescript
const cost = await gpuService.getAssessmentCosts('solar-xyz789');
// → 0.0036
```

### getMonthlyUsage()

Get monthly GPU usage summary

```typescript
const usage = await gpuService.getMonthlyUsage(2026, 1);

console.log(`January 2026 GPU Usage:`);
console.log(`  Total Cost: $${usage.totalCost}`);
console.log(`  Assessments: ${usage.assessments}`);
console.log(`  Images: ${usage.images}`);
console.log(`  GPU Hours: ${usage.gpuHours}`);
console.log(`  Avg/Assessment: $${usage.avgCostPerAssessment}`);
```

**Use for:** Monthly billing reports, cost tracking

### checkHealth()

Check GPU service health

```typescript
const health = await gpuService.checkHealth();

if (!health.healthy) {
  console.error('GPU service down, using original images');
}

console.log(`Provider: ${health.provider}`); // cloudflare or hostedai
```

---

## Error Handling

SDK handles errors gracefully:

```typescript
// If GPU API fails:
const result = await gpuService.enhanceAssessment(assessment);

if (!result.enhanced) {
  console.log('Enhancement failed, using originals');
  console.log(`Reason: ${result.error}`);
}

// result.urls always contains valid URLs (enhanced or original)
const reportUrl = await generateReport(result.urls.rgb);
// → Report generates successfully either way
```

**Behavior on failure:**
- Returns original URLs
- Logs error
- Updates database: `status: 'enhancement_failed'`
- Continues processing (non-blocking)

---

## Database Updates (Automatic)

SDK automatically updates Supabase:

**On success:**
```typescript
{
  rgb_url_4k: "s3://enhanced...",
  flux_url_4k: "s3://enhanced...",
  dsm_url_4k: "s3://enhanced...",
  gpu_cost_usd: 0.0036,
  gpu_seconds: 7.5,
  gpu_provider: "cloudflare",
  enhanced_at: "2026-01-05T12:00:00Z",
  status: "enhanced"
}
```

**On failure:**
```typescript
{
  status: "enhancement_failed"
}
```

**GHL custom fields:**
```typescript
{
  gpu_enhanced: "yes",
  gpu_cost: "0.0036"
}
```

---

## Cost Tracking

### Per Assessment

```typescript
// In your report generation
const assessment = await getAssessment(id);

if (assessment.gpu_cost_usd) {
  console.log(`GPU cost for ${id}: $${assessment.gpu_cost_usd}`);
}
```

### Monthly Reports

```typescript
// Create scheduled job (cron/EventBridge)
async function monthlyGpuReport() {
  const gpuService = getSunlinkGpuService();
  const usage = await gpuService.getMonthlyUsage();

  // Send to billing
  await sendBillingEmail({
    period: usage.period,
    cost: usage.totalCost,
    assessments: usage.assessments,
  });

  // Store in database
  await storeBillingRecord({
    period: usage.period,
    provider: 'prompted_gpuaas',
    cost_usd: usage.totalCost,
    gpu_hours: usage.gpuHours,
  });
}
```

### Database Queries

```sql
-- Total GPU cost this month
SELECT SUM(gpu_cost_usd) as monthly_cost
FROM assessments
WHERE enhanced_at >= DATE_TRUNC('month', CURRENT_DATE);

-- Average cost per assessment
SELECT AVG(gpu_cost_usd) as avg_cost
FROM assessments
WHERE gpu_cost_usd IS NOT NULL;

-- Assessments enhanced today
SELECT COUNT(*) as enhanced_today
FROM assessments
WHERE enhanced_at::date = CURRENT_DATE;
```

---

## Advanced Usage

### Selective Enhancement

Enhance only high-value assessments:

```typescript
const shouldEnhance = (assessment) => {
  // Only enhance if roof area > 500 sqft
  return assessment.roof_area_sqft > 500;
};

if (shouldEnhance(assessment)) {
  const result = await gpuService.enhanceAssessment(assessment);
  finalUrls = result.urls;
} else {
  finalUrls = {
    rgb: assessment.rgb_url,
    flux: assessment.flux_url,
  };
}
```

### Retry Logic

Built-in retry with exponential backoff:

```typescript
async function enhanceWithRetry(assessment, maxRetries = 3) {
  for (let i = 0; i < maxRetries; i++) {
    const result = await gpuService.enhanceAssessment(assessment);

    if (result.success) {
      return result;
    }

    if (i < maxRetries - 1) {
      await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1)));
    }
  }

  // All retries failed, use originals
  return {
    success: false,
    enhanced: false,
    urls: {
      rgb: assessment.rgb_url,
      flux: assessment.flux_url,
    },
  };
}
```

### Parallel Enhancement

Enhance multiple assessments concurrently:

```typescript
const assessments = await getUnenhancedAssessments(100);

const results = await Promise.all(
  assessments.map(a => gpuService.enhanceAssessment(a))
);

console.log(`Enhanced: ${results.filter(r => r.enhanced).length}/${results.length}`);
```

---

## Testing

### Unit Test

```typescript
// tests/services/gpu/sunlink-gpu-service.test.ts

import { getSunlinkGpuService } from '../../../services/gpu/sunlink-gpu-service';

describe('SunlinkGpuService', () => {
  it('should enhance assessment', async () => {
    const gpuService = getSunlinkGpuService({
      apiUrl: 'http://localhost:3001',
      supabase: mockSupabase,
      ghlApi: mockGhlApi,
    });

    const assessment = {
      id: 'test-001',
      contact_id: 'contact-123',
      rgb_url: 's3://test/rgb.png',
    };

    const result = await gpuService.enhanceAssessment(assessment);

    expect(result.success).toBe(true);
    expect(result.enhanced).toBe(true);
    expect(result.urls.rgb).toContain('_4x');
  });
});
```

### Integration Test

```bash
# Start GPU adapter
cd /path/to/operationTorque
./scripts/start-sunlink-adapter.sh &

# Run your webhook test
curl -X POST http://localhost:3000/webhooks/solar-assessment \
  -d '{"contactId":"test-123","address":"123 Main St"}'

# Check database
psql $DATABASE_URL -c "SELECT id, rgb_url_4k, gpu_cost_usd FROM assessments ORDER BY created_at DESC LIMIT 1;"
```

---

## Troubleshooting

### Issue: "SunlinkGpuService not initialized"

```
Error: SunlinkGpuService not initialized. Call with supabase and ghlApi first.
```

**Fix:** Initialize on startup

```typescript
// In src/index.ts
import { getSunlinkGpuService } from './services/gpu/sunlink-gpu-service';

getSunlinkGpuService({ supabase, ghlApi });
```

### Issue: Enhancement fails silently

**Check logs:**
```bash
# Look for [GPU] prefix
grep "\[GPU\]" logs/app.log

# Should see:
# [GPU] Enhancing assessment solar-xyz789...
# [GPU] ✓ Assessment solar-xyz789 enhanced in 2500ms
```

**Check adapter health:**
```bash
curl http://localhost:3001/health
```

### Issue: High costs

**Analyze usage:**
```typescript
const usage = await gpuService.getMonthlyUsage();
console.log(`Cost: $${usage.totalCost}`);
console.log(`Avg/assessment: $${usage.avgCostPerAssessment}`);

// If avgCostPerAssessment > $0.005:
// - Reduce scale factor: 4x → 2x
// - Enhance only RGB: enhanceSingleImage()
// - Switch provider: cloudflare ($0.00001/img) vs hostedai ($0.0012/img)
```

---

## Performance

**Enhancement time:**
- Single image (RGB): ~2.5 seconds
- All images (RGB + flux + DSM): ~7.5 seconds

**Optimization:**
- Enhance only RGB: 3x faster, 3x cheaper
- Reduce scale factor: 4x → 2x (50% faster, 50% cheaper)
- Cache enhanced images: Check `rgb_url_4k` before enhancing

---

## Migration Path

### Phase 1: Soft Launch (Week 1)

Enhance only 10% of assessments:

```typescript
const shouldEnhance = () => Math.random() < 0.1; // 10%

if (shouldEnhance()) {
  const result = await gpuService.enhanceAssessment(assessment);
  finalUrls = result.urls;
} else {
  finalUrls = { rgb: assessment.rgb_url };
}
```

Monitor costs, quality, errors.

### Phase 2: Selective Enhancement (Week 2-3)

Enhance based on criteria:

```typescript
const shouldEnhance = (assessment) => {
  return assessment.roof_area_sqft > 500 || assessment.tier === 'premium';
};
```

### Phase 3: Full Rollout (Week 4+)

Enhance all assessments:

```typescript
const result = await gpuService.enhanceAssessment(assessment);
```

---

## Support

**GPU Adapter Issues:** Check `http://localhost:3001/health`
**Integration Issues:** Check `[GPU]` logs in your app
**Cost Questions:** Run `gpuService.getMonthlyUsage()`

**Repository:** https://github.com/prompted365/operationTorque

**Crush it.**
