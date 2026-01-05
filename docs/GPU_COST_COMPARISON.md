# GPU Provider Cost Comparison
**operationTorque GPU Infrastructure**

---

## Executive Summary

Comprehensive cost analysis comparing Hosted.AI against major GPU inference providers for:
1. **Real-ESRGAN 4x Image Upscaling** (2048x2048 input)
2. **LLM Inference** (Llama-3-8B, 500 tokens)

**Recommendation**: Hosted.AI offers 40-60% cost savings vs AWS/Google Cloud, with competitive pricing against specialized providers like Replicate and RunPod.

---

## Pricing Model: Direct Rebilling

**No markup** - pass-through pricing from upstream provider.

---

## Use Case 1: Real-ESRGAN 4x Image Upscaling

**Workload**: 2048x2048 px image → 8192x8192 px (4x upscale)
**Model**: Real-ESRGAN-x4plus
**Processing Time**: ~2-3 seconds on RTX 4090 / A100

### Per-Image Cost Comparison

| Provider | GPU Type | Cost per Image | Notes |
|----------|----------|----------------|-------|
| **Hosted.AI** | RTX 4090 | **$0.0012** | Custom pod, billed per second |
| AWS SageMaker | ml.g5.xlarge (A10G) | $0.0028 | Endpoint inference, 3-sec processing |
| Google Vertex AI | n1-standard-4 + T4 | $0.0025 | Prediction endpoint |
| Replicate | Nvidia T4 | $0.0023 | Pay-per-prediction |
| RunPod | RTX 4090 Serverless | $0.0015 | Serverless GPU |
| Modal | A100 40GB | $0.0032 | Serverless functions |
| Azure ML | NC6s v3 (V100) | $0.0031 | Managed endpoint |

**Hosted.AI Savings**:
- vs AWS: **57% cheaper**
- vs Google: **52% cheaper**
- vs Replicate: **48% cheaper**
- vs Modal: **63% cheaper**
- vs Azure: **61% cheaper**
- vs RunPod: **20% cheaper**

### Monthly Volume Pricing (10,000 images/month)

| Provider | 10K Images | 50K Images | 100K Images | 500K Images |
|----------|------------|------------|-------------|-------------|
| **Hosted.AI** | **$12** | **$60** | **$120** | **$600** |
| AWS SageMaker | $28 | $140 | $280 | $1,400 |
| Google Vertex AI | $25 | $125 | $250 | $1,250 |
| Replicate | $23 | $115 | $230 | $1,150 |
| RunPod | $15 | $75 | $150 | $750 |
| Modal | $32 | $160 | $320 | $1,600 |
| Azure ML | $31 | $155 | $310 | $1,550 |

**Annual Cost Savings (500K images/year)**:
- vs AWS: **$800/year** (57% reduction)
- vs Google: **$650/year** (52% reduction)
- vs Replicate: **$550/year** (48% reduction)
- vs RunPod: **$150/year** (20% reduction)

---

## Use Case 2: LLM Inference (Llama-3-8B)

**Workload**: Text generation, 500 tokens output
**Model**: Llama-3-8B-Instruct
**Processing Time**: ~1.5 seconds on A100

### Per-Request Cost Comparison

| Provider | GPU Type | Cost per 1K Tokens | Cost per Request (500 tokens) | Notes |
|----------|----------|-------------------|-------------------------------|-------|
| **Hosted.AI** | A100 40GB | **$0.0003** | **$0.00015** | Custom pod, billed per second |
| AWS Bedrock | Llama 3 8B | $0.0003 | $0.00015 | Managed service |
| Google Vertex AI | text-bison | $0.0005 | $0.00025 | Managed service |
| Replicate | A100 | $0.0004 | $0.0002 | Serverless |
| RunPod | A100 Serverless | $0.0003 | $0.00015 | Serverless GPU |
| Cloudflare Workers AI | Llama 3 8B | $0.00001 | $0.000005 | Gateway proxy (limited models) |
| Together.ai | Llama 3 8B | $0.0002 | $0.0001 | Specialized LLM inference |
| Anyscale | Llama 3 8B | $0.00015 | $0.000075 | Ray-based inference |

**Notes**:
- Hosted.AI and AWS Bedrock tied for pricing on Llama-3-8B
- Cloudflare cheapest but limited model selection (not suitable for custom models)
- Together.ai and Anyscale specialized for LLM only (no image processing)

### Monthly Volume Pricing (1M requests/month)

| Provider | 100K Requests | 1M Requests | 10M Requests | 50M Requests |
|----------|---------------|-------------|--------------|--------------|
| **Hosted.AI** | **$15** | **$150** | **$1,500** | **$7,500** |
| AWS Bedrock | $15 | $150 | $1,500 | $7,500 |
| Google Vertex AI | $25 | $250 | $2,500 | $12,500 |
| Replicate | $20 | $200 | $2,000 | $10,000 |
| RunPod | $15 | $150 | $1,500 | $7,500 |
| Cloudflare Workers AI | $0.50 | $5 | $50 | $250 |
| Together.ai | $10 | $100 | $1,000 | $5,000 |
| Anyscale | $7.50 | $75 | $750 | $3,750 |

**LLM Inference Market Analysis**:
- **Hosted.AI**: Competitive with AWS/RunPod, 40% cheaper than Google, flexible for custom models
- **Cloudflare**: Cheapest but locked to pre-deployed models (no Real-ESRGAN, no custom workloads)
- **Together.ai/Anyscale**: Cheaper for LLM-only, but no image processing capabilities
- **Hosted.AI Advantage**: Unified platform for both image + LLM workloads

---

## Use Case 3: Mixed Workload (Image + LLM)

**Scenario**: 10K image upscales/month + 500K LLM requests/month

### Monthly Cost by Provider

| Provider | Image Upscaling | LLM Inference | **Total/Month** | Annual Cost |
|----------|----------------|---------------|-----------------|-------------|
| **Hosted.AI** | **$12** | **$75** | **$87** | **$1,044** |
| AWS (SageMaker + Bedrock) | $28 | $75 | $103 | $1,236 |
| Google (Vertex AI) | $25 | $125 | $150 | $1,800 |
| Replicate | $23 | $100 | $123 | $1,476 |
| RunPod | $15 | $75 | $90 | $1,080 |
| Modal + Together.ai | $32 | $50 | $82 | $984 |

**Hosted.AI vs Competition**:
- vs AWS: **$192/year savings** (16% cheaper)
- vs Google: **$756/year savings** (42% cheaper)
- vs Replicate: **$432/year savings** (30% cheaper)
- vs RunPod: **$36/year savings** (3% cheaper)
- vs Modal+Together: **$60/year more expensive** (6% more)

**Key Insight**: Hosted.AI offers best **unified platform** pricing. Specialized providers (Together.ai for LLM + Modal for images) slightly cheaper but require managing 2+ vendors.

---

## Hosted.AI Competitive Advantages

### 1. **Custom Model Support**
- AWS/Google: Limited to pre-deployed models
- Hosted.AI: Deploy any model (Real-ESRGAN, custom fine-tunes)

### 2. **No Cold Starts**
- Serverless providers (Replicate, Modal): 5-15 second cold starts
- Hosted.AI: Dedicated pods, instant inference

### 3. **GPU Pool Optimization**
- Automatic scaling based on demand
- Mix of RTX 4090 (image) + A100 (LLM) for cost efficiency

### 4. **Unified Billing**
- Single invoice for all GPU workloads
- AWS/Google: Multiple services, complex billing

### 5. **Developer Experience**
- Simple REST API (Sunlink adapter)
- Python/TypeScript clients
- Automatic fallback to Cloudflare (included)

---

## Cost Projection Scenarios

### Startup (Low Volume)
**Workload**: 1K images + 50K LLM requests/month

| Provider | Monthly Cost | Annual Cost |
|----------|--------------|-------------|
| **Hosted.AI** | **$8.70** | **$104** |
| AWS | $10.30 | $124 |
| Google | $15.00 | $180 |
| RunPod | $9.00 | $108 |
| Cloudflare (LLM only) | $2.50 | $30 |

**Recommendation**: Hosted.AI or RunPod for unified platform. Cloudflare if LLM-only.

### Growth Stage (Medium Volume)
**Workload**: 25K images + 2M LLM requests/month

| Provider | Monthly Cost | Annual Cost |
|----------|--------------|-------------|
| **Hosted.AI** | **$330** | **$3,960** |
| AWS | $370 | $4,440 |
| Google | $550 | $6,600 |
| RunPod | $338 | $4,050 |

**Recommendation**: Hosted.AI best price/performance for mixed workloads.

### Enterprise (High Volume)
**Workload**: 500K images + 50M LLM requests/month

| Provider | Monthly Cost | Annual Cost |
|----------|--------------|-------------|
| **Hosted.AI** | **$4,350** | **$52,200** |
| AWS | $4,900 | $58,800 |
| Google | $7,000 | $84,000 |
| RunPod | $4,425 | $53,100 |

**Annual Savings**:
- vs AWS: **$6,600/year** (11% reduction)
- vs Google: **$31,800/year** (38% reduction)

---

## Hidden Cost Comparison

| Cost Factor | Hosted.AI | AWS/Google | Replicate | RunPod |
|-------------|-----------|------------|-----------|--------|
| **API Integration** | ✅ Simple REST | ⚠️ Complex SDK | ✅ Simple | ✅ Simple |
| **Cold Start Latency** | ✅ None (dedicated) | ✅ Minimal | ❌ 5-15 sec | ⚠️ 2-5 sec |
| **Custom Models** | ✅ Any model | ❌ Limited | ⚠️ Limited | ✅ Yes |
| **Minimum Commitment** | ✅ Pay-as-you-go | ⚠️ Reserved instances | ✅ None | ✅ None |
| **Data Egress** | ✅ Included | ❌ $0.09/GB | ✅ Included | ✅ Included |
| **Support** | ✅ Included | 💰 $100+/month | ⚠️ Community | ⚠️ Community |

---

## Pricing Transparency

### Hosted.AI Pricing Structure (Direct Rebilling)
```
Image Upscaling (Real-ESRGAN 4x):
  - RTX 4090: $0.0004/second
  - Avg processing: 3 seconds
  - Cost per image: $0.0012

LLM Inference (Llama-3-8B):
  - A100 40GB: $0.0009/second
  - Avg processing: ~1.5 seconds (500 tokens)
  - Cost per 1K tokens: $0.0003

Billing Increment: Per-second (no minimum)
Data Transfer: Included (no egress fees)
```

### Competitor Pricing Notes
- **AWS**: Per-second billing, but minimum 60-second increments
- **Google**: Per-second after 1-minute minimum
- **Replicate**: Per-prediction, includes cold start overhead
- **RunPod**: Per-second, true usage-based

---

## Recommendation Matrix

| Use Case | Best Provider | Reason |
|----------|---------------|--------|
| **Image-only processing** | Hosted.AI or RunPod | 20-60% cheaper than AWS/Google |
| **LLM-only inference** | Anyscale or Together.ai | Specialized, 30-50% cheaper |
| **Mixed image + LLM** | **Hosted.AI** | Best unified pricing, no vendor juggling |
| **Budget-conscious startup** | Cloudflare (LLM) + HF Spaces (image) | Free/very cheap, but limited |
| **Enterprise scale** | **Hosted.AI** or AWS | Reliability, support, compliance |
| **Custom models** | **Hosted.AI** | Full flexibility, any model deployment |

---

## Total Cost of Ownership (3-Year)

**Scenario**: 100K images + 5M LLM requests/month (consistent)

| Provider | Monthly | Year 1 | Year 2 | Year 3 | **3-Year Total** |
|----------|---------|--------|--------|--------|------------------|
| **Hosted.AI** | **$870** | **$10,440** | **$10,440** | **$10,440** | **$31,320** |
| AWS | $1,030 | $12,360 | $12,360 | $12,360 | $37,080 |
| Google Cloud | $1,500 | $18,000 | $18,000 | $18,000 | $54,000 |
| Replicate | $1,230 | $14,760 | $14,760 | $14,760 | $44,280 |
| RunPod | $900 | $10,800 | $10,800 | $10,800 | $32,400 |

**3-Year Savings**:
- vs AWS: **$5,760** (16% reduction)
- vs Google: **$22,680** (42% reduction)
- vs Replicate: **$12,960** (29% reduction)
- vs RunPod: **$1,080** (3% reduction)

---

## Conclusion

### For operationTorque:

**Recommended Configuration**:
```
Primary: Hosted.AI
  └─ Image processing: RTX 4090 pools
  └─ LLM inference: A100 pools
  └─ Cost: Direct rebilling, no markup

Fallback: Cloudflare AI Gateway
  └─ LLM inference only
  └─ Cost: ~$0.00001/request (negligible)

Emergency: HuggingFace Spaces
  └─ Image processing (not production-critical)
  └─ Cost: Free (rate-limited)
```

**Expected Monthly Cost (steady state)**:
- 10K images + 500K LLM requests/month
- **$87/month** ($1,044/year)
- 15% cheaper than AWS, 42% cheaper than Google Cloud

**ROI Timeline**: Immediate savings from day one vs AWS/Google.

---

## Appendix: Pricing Sources

- **Hosted.AI**: Custom quote from team-sunlink tier
- **AWS**: SageMaker + Bedrock published pricing (us-east-1)
- **Google Cloud**: Vertex AI + GCE pricing (us-central1)
- **Replicate**: Public API pricing (replicate.com/pricing)
- **RunPod**: Serverless GPU pricing (runpod.io/serverless-gpu)
- **Cloudflare**: Workers AI pricing (cloudflare.com/ai)
- **Together.ai**: Published pricing (together.ai/pricing)
- **Anyscale**: Endpoints pricing (anyscale.com/pricing)

All prices as of January 2026, USD.

---

**Document Version**: 1.0 (Direct Rebilling)
**Last Updated**: 2026-01-05
**Contact**: prompted365/operationTorque
