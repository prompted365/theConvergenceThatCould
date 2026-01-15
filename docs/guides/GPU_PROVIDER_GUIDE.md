# GPU Provider Configuration Guide

operationTorque supports multiple GPU backends with automatic fallback and manual switching.

## Architecture

```
GpuaasOrchestrator
      ↓
GpuProviderManager
      ↓
    ┌─┴─┐
    │   │
Hosted.AI  Cloudflare
(primary)  (fallback)
```

---

## Provider Options

### 1. Hosted.AI (Primary - When Live)

**Status**: Documentation received, APIs not yet live
**Best for**: Production with dedicated GPU pools
**Capabilities**:
- Real-ESRGAN image enhancement
- Dedicated H100 GPU pools
- Time-slicing (4:1 sharing ratio)
- Full pool management
- Detailed billing tracking

**Cost**: ~$1.25/hour per 1/4 GPU slice

**Configuration**:
```bash
GPU_PROVIDER=hostedai
HOSTED_AI_ADMIN_URL=https://admin-sandbox2.hostedai.dev/api
HOSTED_AI_ADMIN_TOKEN=your_admin_token
HOSTED_AI_USER_URL=https://user-sandbox2.hostedai.dev/api
HOSTED_AI_USER_TOKEN=your_user_token
HOSTED_AI_TEAM_ID=team-sunlink
```

### 2. Cloudflare AI Gateway (Fallback)

**Status**: Live and ready
**Best for**: Development and fallback
**Capabilities**:
- Stable Diffusion XL (image generation/upscaling)
- Llama 3, Mistral (text inference)
- Universal AI gateway
- Pay-per-request pricing

**Cost**: ~$0.00001 per request (~1000x cheaper but less specialized)

**Configuration**:
```bash
GPU_PROVIDER=cloudflare
CLOUDFLARE_ACCOUNT_ID=your_account_id
CLOUDFLARE_GATEWAY_SLUG=operationtorque
CLOUDFLARE_API_TOKEN=your_api_token
```

---

## Quick Start

### 1. Development (Cloudflare)

While Hosted.AI APIs are being finalized, use Cloudflare:

```bash
# .env
GPU_PROVIDER=cloudflare
GPU_ENABLE_FALLBACK=false  # Don't try Hosted.AI yet

CLOUDFLARE_ACCOUNT_ID=your_account_id
CLOUDFLARE_GATEWAY_SLUG=operationtorque
CLOUDFLARE_API_TOKEN=your_api_token
```

Test:
```typescript
import { getGpuaasOrchestrator } from "./fusion-core/gpuaas/index.js";

const orchestrator = await getGpuaasOrchestrator();

console.log(`Current provider: ${orchestrator.getCurrentProvider()}`);
// → Current provider: cloudflare

const health = await orchestrator.checkProviderHealth();
console.log(health);
// → { cloudflare: { healthy: true, message: "Cloudflare AI Gateway healthy" } }
```

### 2. Production (Hosted.AI + Cloudflare Fallback)

When Hosted.AI goes live:

```bash
# .env
GPU_PROVIDER=hostedai
GPU_ENABLE_FALLBACK=true  # Fall back to Cloudflare if Hosted.AI fails

# Hosted.AI (primary)
HOSTED_AI_ADMIN_URL=https://admin-sandbox2.hostedai.dev/api
HOSTED_AI_ADMIN_TOKEN=your_admin_token
HOSTED_AI_USER_URL=https://user-sandbox2.hostedai.dev/api
HOSTED_AI_USER_TOKEN=your_user_token
HOSTED_AI_TEAM_ID=team-sunlink

# Cloudflare (fallback)
CLOUDFLARE_ACCOUNT_ID=your_account_id
CLOUDFLARE_GATEWAY_SLUG=operationtorque
CLOUDFLARE_API_TOKEN=your_api_token
```

Behavior:
- Try Hosted.AI first
- If Hosted.AI fails → automatically fall back to Cloudflare
- Log fallbacks for monitoring

---

## Manual Provider Switching

Switch providers at runtime:

```typescript
const orchestrator = await getGpuaasOrchestrator();

// Check current provider
console.log(orchestrator.getCurrentProvider());
// → hostedai

// Switch to Cloudflare
await orchestrator.switchProvider("cloudflare");
console.log(`Switched to: ${orchestrator.getCurrentProvider()}`);
// → Switched to: cloudflare

// Switch back to Hosted.AI
await orchestrator.switchProvider("hostedai");
```

---

## Health Monitoring

Check provider health:

```typescript
const health = await orchestrator.checkProviderHealth();

console.log(health);
// {
//   hostedai: { healthy: false, message: "Hosted.AI APIs not yet live" },
//   cloudflare: { healthy: true, message: "Cloudflare AI Gateway healthy" }
// }
```

Auto-switch on unhealthy primary:
```typescript
// Provider manager automatically switches if primary is unhealthy
await orchestrator.checkProviderHealth();
// ⚠️ Primary provider hostedai unhealthy, switching to cloudflare

console.log(orchestrator.getCurrentProvider());
// → cloudflare
```

---

## Usage Statistics

Track provider usage:

```typescript
const stats = await orchestrator.getStats();

console.log(stats.provider);
// {
//   current_provider: "cloudflare",
//   jobs_by_provider: {
//     hostedai: 0,
//     cloudflare: 47
//   },
//   fallbacks: 0,
//   last_health_check: "2026-01-05T01:00:00Z"
// }
```

---

## Sunlink Integration

The Sunlink connector automatically uses whichever provider is active:

```typescript
import { getSunlinkConnector } from "./fusion-core/gpuaas/sunlink-connector.js";

const connector = await getSunlinkConnector();

// Uses current provider (Cloudflare in dev, Hosted.AI in prod)
const enhanced = await connector.enhanceImage({
  assessmentId: "solar-xyz789",
  imageUrl: "s3://sunlink-solar/rgb.png",
  imageType: "rgb",
  scaleFactor: 4,
});

console.log(`Enhanced via: ${enhanced.provider}`);
// → Enhanced via: cloudflare (or hostedai)
```

---

## Deployment Scenarios

### Scenario 1: Development (Now)

```bash
GPU_PROVIDER=cloudflare
GPU_ENABLE_FALLBACK=false
```

**Result**: All jobs run on Cloudflare

### Scenario 2: Hosted.AI Testing (When Live)

```bash
GPU_PROVIDER=hostedai
GPU_ENABLE_FALLBACK=false
```

**Result**: All jobs run on Hosted.AI (fail if unavailable)

### Scenario 3: Production (Recommended)

```bash
GPU_PROVIDER=hostedai
GPU_ENABLE_FALLBACK=true
```

**Result**:
- Primary: Hosted.AI (better quality, specialized models)
- Fallback: Cloudflare (if Hosted.AI fails)
- Best of both worlds

---

## Cost Comparison

### Sunlink Scenario: 500 assessments/day, 3 images each

**Hosted.AI** (primary):
- 1,500 images/day × 2.5 sec = 1.04 GPU hours/day
- $1.25/hour × 1.04 = **$1.30/day** = **$39/month**

**Cloudflare** (fallback):
- 1,500 images/day × $0.00001/request = **$0.015/day** = **$0.45/month**

**Hybrid** (95% Hosted.AI, 5% fallback):
- $1.30 × 0.95 = $1.24/day
- $0.015 × 0.05 = $0.0008/day
- **Total: $1.24/day** = **$37/month**

Hosted.AI is more expensive but delivers:
- Real-ESRGAN (specialized for image enhancement)
- Dedicated GPU pools
- Higher quality output

Cloudflare is cheaper but:
- Stable Diffusion (not specialized for enhancement)
- Shared infrastructure
- Good for development/fallback

---

## Switching from Cloudflare to Hosted.AI

When Hosted.AI APIs go live:

1. **Update environment**:
```bash
# Change primary provider
GPU_PROVIDER=hostedai
GPU_ENABLE_FALLBACK=true

# Add Hosted.AI credentials
HOSTED_AI_ADMIN_TOKEN=your_token
HOSTED_AI_USER_TOKEN=your_token
```

2. **Restart service**:
```bash
./scripts/setup-webhook-service.sh
```

3. **Verify switch**:
```bash
curl http://localhost:3000/metrics | grep provider
# → current_provider: hostedai
```

4. **Monitor logs**:
```bash
tail -f ~/Library/Logs/operationtorque-webhook.log
# GPU Provider: hostedai
# Job gpu-job-123 completed on hostedai: $0.001200
```

No code changes needed. Just flip the environment variable.

---

## Troubleshooting

### Provider not available

```
Error: Provider hostedai not available
```

**Fix**: Check credentials in `.env`

```bash
# Verify Hosted.AI config
echo $HOSTED_AI_ADMIN_TOKEN
echo $HOSTED_AI_USER_TOKEN

# Or use Cloudflare
GPU_PROVIDER=cloudflare
```

### Fallback not working

```
Primary provider hostedai failed
Fallback provider cloudflare also failed
```

**Fix**: Check Cloudflare config

```bash
# Verify Cloudflare config
echo $CLOUDFLARE_ACCOUNT_ID
echo $CLOUDFLARE_API_TOKEN

# Test Cloudflare directly
curl -X POST https://gateway.ai.cloudflare.com/v1/$CLOUDFLARE_ACCOUNT_ID/operationtorque/@cf/meta/llama-3-8b-instruct \
  -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"prompt": "test", "max_tokens": 1}'
```

### High fallback rate

```
fallbacks: 47 (too many!)
```

**Diagnosis**: Primary provider (Hosted.AI) is unreliable

**Fix**:
1. Check Hosted.AI status
2. Temporarily switch to Cloudflare as primary:
   ```bash
   GPU_PROVIDER=cloudflare
   ```
3. Contact Hosted.AI support

---

## Next Steps

1. **Now**: Use Cloudflare for development
2. **When Hosted.AI launches**: Switch primary to Hosted.AI
3. **Production**: Use Hosted.AI primary + Cloudflare fallback

**Monitoring**:
- Dashboard: http://localhost:3000/metrics
- Logs: `~/Library/Logs/operationtorque-webhook.log`
- Stats: `await orchestrator.getStats()`

**Switch providers anytime**:
```bash
# Edit .env
GPU_PROVIDER=cloudflare  # or hostedai

# Restart
./scripts/setup-webhook-service.sh
```

Zero code changes. Total flexibility.
