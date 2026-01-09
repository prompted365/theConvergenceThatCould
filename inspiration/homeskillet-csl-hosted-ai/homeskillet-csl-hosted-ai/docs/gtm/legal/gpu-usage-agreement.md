# GPU Usage Agreement
*Ubiquity Harpoon by Prompted LLC*

**Effective Date**: [DATE]  
**Agreement Version**: 1.0

This GPU Usage Agreement ("Agreement") is entered into between Prompted LLC, a Delaware corporation ("Provider"), and the entity identified in the Order Form ("Customer"), collectively referred to as the "Parties."

---

## 1. DEFINITIONS

1.1 **"GPU Resources"** means the graphics processing unit computational resources made available through the Ubiquity Harpoon platform, including but not limited to NVIDIA T4, V100, A100, and H100 processors.

1.2 **"Fragment"** means a discrete unit of computational work processed by the platform, uniquely identified by SHA3-256 hash.

1.3 **"Inference"** means a single request processed through the platform resulting in GPU utilization.

1.4 **"Pool"** means a logical grouping of GPU resources with similar characteristics and pricing.

1.5 **"Allocation"** means the temporary assignment of GPU resources to process Customer workloads.

1.6 **"Covenant"** means a contractual agreement defining resource requirements, constraints, and guarantees for workload execution.

---

## 2. GPU RESOURCE ALLOCATION

### 2.1 Resource Pools
Provider maintains multiple GPU pools with varying characteristics:

- **Standard Pool**: Shared resources with fair scheduling
- **Premium Pool**: Dedicated capacity with guaranteed availability  
- **Preemptible Pool**: Cost-optimized resources subject to interruption
- **Enterprise Pool**: Isolated resources for Customer exclusive use

### 2.2 Allocation Process
a) Customer requests GPU allocation through API or interface
b) Platform validates request against Covenant requirements
c) Resources allocated based on availability and Customer tier
d) Allocation maintained for processing duration only
e) Automatic release upon completion or timeout

### 2.3 Resource Guarantees
Based on Customer's service tier:
- **Starter**: Best-effort allocation
- **Pro**: Priority allocation with 99% availability
- **Enterprise**: Guaranteed allocation with reserved capacity

---

## 3. USAGE LIMITS AND QUOTAS

### 3.1 Tier-Based Limits
| Tier | Concurrent Allocations | Max Allocation Duration | Max VRAM per Allocation |
|------|----------------------|------------------------|------------------------|
| Starter | 10 | 5 minutes | 24GB |
| Pro | 50 | 30 minutes | 48GB |
| Enterprise | Unlimited | Unlimited | Unlimited |

### 3.2 Rate Limits
- API calls: As specified in service tier
- Inference requests: Based on subscription level
- Burst capacity: 2x sustained rate for 60 seconds

### 3.3 Fair Use Policy
Customer agrees to:
- Not monopolize shared resources
- Implement reasonable retry logic
- Respect platform rate limits
- Report abnormal usage patterns

---

## 4. BILLING AND CHARGES

### 4.1 Pricing Components
a) **Base Subscription**: Monthly platform access fee per tier
b) **Inference Charges**: Per 1,000 inferences processed
c) **GPU Time**: Hourly charges for dedicated allocations
d) **Overage Fees**: Usage beyond included amounts

### 4.2 Billing Calculation
```
Monthly Bill = Base Subscription 
             + (Total Inferences - Included Inferences) × Overage Rate
             + Dedicated GPU Hours × Hourly Rate
             + Data Transfer Charges
```

### 4.3 Payment Terms
- Invoiced monthly in arrears (Starter)
- Quarterly in advance (Pro)
- As agreed in contract (Enterprise)
- Payment due net 30 days

### 4.4 Disputed Charges
Customer may dispute charges within 60 days by providing:
- Specific line items disputed
- Reason for dispute
- Supporting documentation

---

## 5. ACCEPTABLE USE

### 5.1 Permitted Uses
Customer may use GPU resources for:
- Machine learning inference
- Model serving and deployment
- Data processing and analytics
- Research and development
- Any lawful business purpose

### 5.2 Prohibited Uses
Customer shall NOT use GPU resources for:
- Cryptocurrency mining
- Password cracking or hacking
- Illegal content generation
- Denial of service attacks
- Violating third-party rights
- Circumventing platform security

### 5.3 Workload Requirements
All workloads must:
- Complete within allocation timeouts
- Respect memory limits
- Handle preemption gracefully
- Implement proper error handling

---

## 6. PERFORMANCE AND AVAILABILITY

### 6.1 Service Level Agreement
Availability targets by tier:
- Starter: 99.5% monthly uptime
- Pro: 99.9% monthly uptime  
- Enterprise: 99.99% monthly uptime

### 6.2 Performance Metrics
Provider commits to:
- Allocation latency < 200ms (p95)
- Inference latency per model specifications
- Network bandwidth per region standards
- GPU utilization > 80% efficiency

### 6.3 Exclusions
SLA excludes downtime due to:
- Customer application errors
- Scheduled maintenance (with notice)
- Force majeure events
- Customer exceeding quotas
- Network issues beyond Provider control

---

## 7. DATA AND SECURITY

### 7.1 Data Isolation
- Fragment-based isolation between customers
- No data persistence between allocations
- Cryptographic verification of workloads
- Memory clearing after each use

### 7.2 Security Measures
Provider implements:
- Encryption in transit (TLS 1.3)
- Access control and authentication
- Network isolation between tenants
- Security monitoring and alerting
- Regular security assessments

### 7.3 Customer Responsibilities
Customer must:
- Secure API credentials
- Implement proper authentication
- Encrypt sensitive data
- Monitor for anomalies
- Report security incidents

---

## 8. INTELLECTUAL PROPERTY

### 8.1 Customer Data
- Customer retains all rights to input data
- Customer retains all rights to inference results
- Provider claims no ownership of Customer content

### 8.2 Platform Technology
- Provider retains all rights to platform
- Customer receives license to use during term
- No reverse engineering permitted

### 8.3 Models
- Customer responsible for model licensing
- Provider facilitates but doesn't license models
- Custom models remain Customer property

---

## 9. WARRANTIES AND DISCLAIMERS

### 9.1 Provider Warranties
Provider warrants that:
- Services will perform materially as documented
- Platform will be available per SLA
- Security measures will be maintained
- Compliance with applicable laws

### 9.2 Disclaimers
EXCEPT AS EXPRESSLY PROVIDED, SERVICES ARE PROVIDED "AS IS" WITHOUT WARRANTY OF ANY KIND. PROVIDER DISCLAIMS ALL WARRANTIES, EXPRESS OR IMPLIED, INCLUDING MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE.

### 9.3 Limitation of Liability
PROVIDER'S TOTAL LIABILITY SHALL NOT EXCEED THE AMOUNTS PAID BY CUSTOMER IN THE 12 MONTHS PRECEDING THE CLAIM. NEITHER PARTY LIABLE FOR INDIRECT, CONSEQUENTIAL, OR PUNITIVE DAMAGES.

---

## 10. TERM AND TERMINATION

### 10.1 Term
- Starter: Month-to-month
- Pro: Annual with auto-renewal
- Enterprise: As specified in Order Form

### 10.2 Termination for Convenience
- Starter: 30 days notice
- Pro: 90 days notice
- Enterprise: Per contract terms

### 10.3 Termination for Cause
Either party may terminate immediately for:
- Material breach not cured within 30 days
- Insolvency or bankruptcy
- Violation of Acceptable Use Policy

### 10.4 Effect of Termination
Upon termination:
- Access disabled immediately
- Final invoice for usage
- Customer data available for 30 days
- Licenses terminated

---

## 11. GENERAL PROVISIONS

### 11.1 Governing Law
This Agreement governed by Delaware law, excluding conflicts provisions.

### 11.2 Dispute Resolution
Disputes resolved through binding arbitration under AAA rules.

### 11.3 Entire Agreement
This Agreement and Order Form constitute entire agreement between parties.

### 11.4 Assignment
Neither party may assign without written consent, except for acquisitions.

### 11.5 Force Majeure
Neither party liable for delays due to circumstances beyond reasonable control.

### 11.6 Notices
Notices must be in writing to addresses specified in Order Form.

### 11.7 Amendments
Amendments must be in writing signed by both parties.

---

## 12. SPECIFIC POOL TERMS

### 12.1 Preemptible Pool
- 70% cost reduction versus standard
- 2-minute warning before preemption
- No SLA guarantees
- Automatic job restart options

### 12.2 Enterprise Pool
- Dedicated hardware allocation
- Custom configuration options
- Direct vendor support
- Compliance certifications

### 12.3 Burst Pool
- 10x normal capacity for 5 minutes
- 2x pricing during burst
- Subject to availability
- Automatic fallback to standard

---

## EXHIBIT A: TECHNICAL SPECIFICATIONS

### Supported GPU Types
| Model | VRAM | TFLOPS | Hourly Rate |
|-------|------|--------|-------------|
| T4 | 16GB | 8.1 | $0.50 |
| V100 | 32GB | 15.7 | $2.00 |
| A100 | 40GB | 19.5 | $3.00 |
| A100 | 80GB | 19.5 | $4.00 |
| H100 | 80GB | 60.0 | $5.00 |

### Network Specifications
- Intra-region: 25 Gbps
- Inter-region: 10 Gbps
- Internet egress: 1 Gbps

### API Limits
- Starter: 1,000 requests/minute
- Pro: 10,000 requests/minute
- Enterprise: Unlimited

---

## EXHIBIT B: SERVICE LEVEL CREDITS

### Availability Credits
| Monthly Uptime | Service Credit |
|----------------|----------------|
| 99.0% - 99.5% | 5% |
| 98.0% - 99.0% | 10% |
| 95.0% - 98.0% | 25% |
| < 95.0% | 50% |

### Performance Credits
If allocation latency exceeds committed levels:
- 2x SLA: 5% credit
- 5x SLA: 10% credit
- 10x SLA: 25% credit

Credits applied to next invoice, not to exceed monthly charges.

---

**ACCEPTANCE**

By using GPU resources, Customer acknowledges reading, understanding, and agreeing to this Agreement.

**Customer**: _______________________  
**Name**: _______________________  
**Title**: _______________________  
**Date**: _______________________  

**Prompted LLC**: _______________________  
**Name**: _______________________  
**Title**: _______________________  
**Date**: _______________________

---

*GPU Usage Agreement v1.0 - January 2025*  
*Ubiquity Harpoon - Where consciousness meets computation*