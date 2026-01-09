# Ubiquity Harpoon Usage-Based Pricing Calculator
*Transparent Pricing for AI Workloads*

---

## Quick Calculator

### Your Monthly Usage Estimate

| Input Your Usage | Your Value | Calculation |
|------------------|------------|-------------|
| **Inference Volume** |
| Small Models (<3B params) | _____ inferences | × $0.0001 = $_____ |
| Medium Models (3-15B) | _____ inferences | × $0.00015 = $_____ |
| Large Models (15-70B) | _____ inferences | × $0.00025 = $_____ |
| Custom Models | _____ inferences | × $0.0003 = $_____ |
| **GPU Time** |
| T4 Hours (16GB) | _____ hours | × $0.50 = $_____ |
| V100 Hours (32GB) | _____ hours | × $2.00 = $_____ |
| A100 Hours (40GB) | _____ hours | × $3.00 = $_____ |
| A100 Hours (80GB) | _____ hours | × $4.00 = $_____ |
| H100 Hours (80GB) | _____ hours | × $5.00 = $_____ |
| **Data & Storage** |
| Fragment Cache (GB) | _____ GB | × $0.10 = $_____ |
| Model Storage (GB) | _____ GB | × $0.05 = $_____ |
| Data Transfer (GB) | _____ GB | × $0.08 = $_____ |
| **Monthly Usage Total** | | **$_____** |

### Recommended Tier
Based on your usage:
- If total < $10,000: **Starter Tier** ($10,000/month)
- If total < $50,000: **Pro Tier** ($50,000/month)  
- If total > $50,000: **Enterprise Tier** (custom pricing)

---

## Detailed Pricing Breakdown

### Inference Pricing

#### What Counts as an Inference?
- One API call that processes a fragment
- Each fragment processed separately
- Batch requests count per fragment
- Failed inferences not charged

#### Model Categories

**Small Models (< 3B parameters)**
- Examples: Gemma-2B, GPT-2, DistilBERT
- Price: $0.10 per 1,000 inferences
- Typical latency: 50-200ms
- Use cases: Classification, simple generation

**Medium Models (3-15B parameters)**
- Examples: Mistral-7B, Llama-13B, GPT-J
- Price: $0.15 per 1,000 inferences
- Typical latency: 200-1000ms
- Use cases: General AI, code generation

**Large Models (15-70B parameters)**
- Examples: Llama-70B, Falcon-40B
- Price: $0.25 per 1,000 inferences
- Typical latency: 1-5 seconds
- Use cases: Complex reasoning, analysis

**Custom/Fine-tuned Models**
- Your models hosted on platform
- Price: $0.30 per 1,000 inferences
- Includes optimization services
- Custom caching strategies

---

### GPU Time Pricing

#### When Do You Pay for GPU Time?

**Included in Inference Pricing:**
- Standard batch processing
- Queue-based workloads
- Preemptible allocations

**Charged Separately:**
- Dedicated GPU reservations
- Long-running processes (>5 min)
- Exclusive pool access
- Real-time guarantees

#### GPU Pricing Table

| GPU Model | VRAM | TFLOPS | Hourly | Monthly Commit | Use Cases |
|-----------|------|--------|--------|----------------|-----------|
| T4 | 16GB | 8.1 | $0.50 | $300 | Inference, small models |
| V100 | 32GB | 15.7 | $2.00 | $1,200 | Training, medium models |
| A100 (40GB) | 40GB | 19.5 | $3.00 | $1,800 | Large models, batch |
| A100 (80GB) | 80GB | 19.5 | $4.00 | $2,400 | Very large models |
| H100 | 80GB | 60.0 | $5.00 | $3,000 | Cutting-edge models |

**Volume Discounts:**
- 100+ hours/month: 10% discount
- 500+ hours/month: 20% discount
- 1000+ hours/month: 30% discount

---

### Storage Pricing

#### Fragment Cache
- **Purpose**: Store processed fragments for reuse
- **Price**: $0.10/GB/month
- **Retention**: 30 days default (configurable)
- **Deduplication**: Automatic via content hash

#### Model Storage
- **Purpose**: Host custom models
- **Price**: $0.05/GB/month
- **Formats**: ONNX, TensorFlow, PyTorch
- **Versioning**: Included

#### Backup Storage
- **Purpose**: Disaster recovery
- **Price**: $0.02/GB/month
- **Retention**: 90 days
- **Locations**: Cross-region replication

---

### Data Transfer Pricing

| Transfer Type | Price | Notes |
|--------------|-------|-------|
| Ingress (upload) | Free | No limits |
| Same-region | Free | Within availability zone |
| Cross-region | $0.02/GB | Between our regions |
| Internet egress | $0.08/GB | To external services |
| CDN cache hit | Free | For cached content |

**Free Allowances:**
- Starter: 100GB/month egress
- Pro: 1TB/month egress
- Enterprise: 10TB/month egress

---

## Example Scenarios

### Scenario 1: Startup AI Application
```
Daily Usage:
- 10,000 small model inferences
- 5,000 medium model inferences
- 100GB fragment cache
- 50GB model storage

Monthly Cost:
- Small inferences: 300K × $0.0001 = $30
- Medium inferences: 150K × $0.00015 = $22.50
- Fragment cache: 100GB × $0.10 = $10
- Model storage: 50GB × $0.05 = $2.50
- Total: $65 (included in Starter)

Recommended: Starter Tier ($10,000/month)
```

### Scenario 2: Enterprise Deployment
```
Daily Usage:
- 1M small model inferences
- 500K medium model inferences
- 100K large model inferences
- 500 GPU hours (A100)
- 1TB fragment cache

Monthly Cost:
- Small inferences: 30M × $0.0001 = $3,000
- Medium inferences: 15M × $0.00015 = $2,250
- Large inferences: 3M × $0.00025 = $750
- GPU hours: 500 × $3.00 = $1,500
- Fragment cache: 1000GB × $0.10 = $100
- Total: $7,600 (well within Pro tier)

Recommended: Pro Tier ($50,000/month)
```

### Scenario 3: AI-First Organization
```
Daily Usage:
- 10M mixed inferences
- 2,000 GPU hours
- 10TB storage
- Multi-region deployment

Monthly Cost:
- Inferences: ~$45,000
- GPU time: ~$120,000
- Storage: ~$1,000
- Transfer: ~$2,000
- Total: ~$168,000

Recommended: Enterprise (custom pricing)
```

---

## Cost Optimization Tips

### 1. Fragment Caching
- Enable deduplication: 30-50% reduction
- Set appropriate TTLs
- Monitor cache hit rates

### 2. Model Selection
- Use smallest model that meets needs
- Batch similar requests
- Implement request coalescing

### 3. GPU Utilization
- Use preemptible for batch jobs (70% savings)
- Reserve only for guaranteed needs
- Monitor actual vs. allocated usage

### 4. Intelligent Routing
- Route by complexity, not model size
- Use fallback strategies
- Implement cost-aware routing

---

## Billing Examples

### Example Invoice (Pro Tier)

```
Ubiquity Harpoon - Invoice #2025-001
Period: January 1-31, 2025

Base Subscription:               $50,000.00
  Includes: 1M inferences

Usage Charges:
  Additional Inferences:
    Small (2.3M @ $0.10/1K):      $230.00
    Medium (1.1M @ $0.15/1K):     $165.00
    Large (0.3M @ $0.25/1K):       $75.00
  
  GPU Time:
    A100 (125 hrs @ $3/hr):       $375.00
  
  Storage:
    Fragment Cache (500GB):         $50.00
    Model Storage (200GB):          $10.00
  
  Data Transfer:
    Cross-region (100GB):           $2.00

Subtotal:                       $50,907.00
Credits Applied:                    $0.00
Tax (if applicable):                $0.00

Total Due:                      $50,907.00
Due Date: February 15, 2025
```

---

## Commitment Discounts

### Annual Commitments
Save more with longer commitments:

| Commitment Level | Annual Spend | Discount | Effective Rate |
|-----------------|--------------|----------|----------------|
| Standard | < $100K | 0% | List price |
| Silver | $100K - $500K | 10% | 90% of list |
| Gold | $500K - $1M | 20% | 80% of list |
| Platinum | $1M - $5M | 30% | 70% of list |
| Diamond | > $5M | Custom | Negotiated |

### Prepayment Discounts
- Annual prepay: Additional 5% off
- 2-year prepay: Additional 10% off
- 3-year prepay: Additional 15% off

---

## Free Tier Allowances

Every account includes:
- 10,000 inferences/month
- 10 GPU hours (T4)
- 10GB storage
- 100GB transfer
- Community support

Perfect for:
- Proof of concepts
- Development testing
- Small applications

---

## Get Your Custom Quote

For usage over 10M inferences/month:
1. Email: sales@promptedllc.com
2. Include your estimated usage
3. Receive custom pricing within 24 hours

Or use our interactive calculator:
- Web: ubiquity-harpoon.ai/pricing
- API: api.ubiquity-harpoon.ai/quote

---

*All prices in USD. Subject to applicable taxes.*  
*Volume discounts available. Contact sales for details.*