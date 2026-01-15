# Webhook Intelligence System

**Audit-First Real-Time Signal Processing**

The Webhook Intelligence system provides real-time event ingestion with supervised learning, confidence gates, and meta-learning for autonomous signal processing.

---

## Overview

### Purpose
Process real-time signals from MeetGeek (and future sources) with 90% automation and 10% human oversight for regulatory-safe AI operations.

### Key Benefits
- **90% Automation**: High-confidence signals auto-process
- **10% Human Audit**: Edge cases get structured review
- **Theory of Mind**: Actor behavior modeling and reliability tracking
- **Meta-Learning**: Weekly self-analysis and system improvements
- **Complete Audit Trail**: All decisions tracked for governance

---

## Architecture

```
┌─────────────────┐
│   MeetGeek      │ (meeting.completed, transcript.ready)
└────────┬────────┘
         │ HTTPS Webhook
         ↓
┌─────────────────────────────────────┐
│  Webhook Server (Port 3000)         │
│  ┌───────────────────────────────┐  │
│  │  Signature Validation         │  │
│  └───────────────────────────────┘  │
         │
         ↓
┌─────────────────────────────────────┐
│       Fusion Core                    │
│  ┌───────────────────────────────┐  │
│  │  Signal Classification        │  │
│  │  - governance                 │  │
│  │  - operations                 │  │
│  │  - technical                  │  │
│  │  - strategic                  │  │
│  └───────────────────────────────┘  │
│  ┌───────────────────────────────┐  │
│  │  Mission Alignment Scoring    │  │
│  └───────────────────────────────┘  │
│  ┌───────────────────────────────┐  │
│  │  Actor Authority Assessment   │  │
│  └───────────────────────────────┘  │
└─────────────────────────────────────┘
         │
         ↓
┌─────────────────────────────────────┐
│    Confidence Gates                  │
│  ┌───────────────────────────────┐  │
│  │  Historical Accuracy Check    │  │
│  │  ≥90% → Auto-Execute          │  │
│  │  <90% → Human Audit           │  │
│  └───────────────────────────────┘  │
└─────────────────────────────────────┘
         │
         ├──────────────┬──────────────┐
         ↓              ↓              ↓
   High Confidence  Low Confidence  Immediate Review
         │              │              │
         ↓              ↓              ↓
   Auto-Execute    Claude Audit   Urgent Notification
         │              │              │
         ↓              ↓              ↓
      Complete    Feedback Loop   Complete + Learn
                       │
                       ↓
              ┌─────────────────┐
              │  Meta-Learning  │
              │  (Weekly)       │
              └─────────────────┘
```

---

## Quick Start

### 1. Start Webhook Server

```bash
cd /path/to/operationTorque
npm run webhook:start
```

Server runs on http://localhost:3000

### 2. Configure MeetGeek Webhook

1. Log in to MeetGeek
2. Settings → Integrations → Webhooks
3. Add webhook:
   - **URL**: `https://your-domain.com/webhook/meetgeek`
   - **Secret**: Same as `MEETGEEK_WEBHOOK_SECRET` in `.env`
   - **Events**: `meeting.completed`, `transcript.ready`, `summary.ready`

### 3. Test Webhook

```bash
curl http://localhost:3000/health
# {"status":"healthy","uptime":1234}
```

---

## Signal Processing Flow

### 1. Ingestion
- Webhook received from MeetGeek
- Signature validated (HMAC-SHA256)
- Raw signal created

### 2. Classification
Automatic categorization:
- **governance**: Decision-making, policy changes, strategic direction
- **operations**: Daily execution, tactical updates, process changes
- **technical**: Code, architecture, infrastructure, technical debt
- **strategic**: Long-term planning, vision, market positioning

### 3. Evaluation
- **Mission Alignment**: Scored against 4-year reference points (0-1)
- **Actor Authority**: Stakeholder reliability and decision weight
- **Pattern Matching**: Historical behavior and recurring themes

### 4. Confidence Gating

**Auto-Execute (≥90% confidence)**:
- Overall accuracy ≥90% AND
- All category accuracies ≥85%
- Action routed to automation

**Human Audit (<90% confidence)**:
- Generate structured audit prompt
- Side-by-side comparison (automated vs manual)
- Wait for Claude review via MCP tools

**Immediate Review (<70% OR governance <80%)**:
- Urgent notification
- High-priority audit queue
- Governance signals get extra scrutiny

### 5. Feedback Loop
- Claude submits corrections
- Accuracy recalculated by category
- System learns patterns
- Meta-learning triggered weekly

---

## MCP Tools for Auditing

Available in Claude Desktop:

### Signal Processing
- **processQueue**: Batch process recent meetings
- **fusionStats**: View fusion core statistics
- **generateDailyDigest**: Daily signal summary
- **generateWeeklyDigest**: Weekly analysis

### Audit System
- **getPendingAudits**: List signals awaiting audit
- **getAuditPrompt**: Structured audit prompt with side-by-side comparison
- **submitAudit**: Submit corrections and accuracy scores (1-5 per category)
- **getAuditStats**: Audit system statistics and accuracy trends

### Meta-Learning
- **getMetaLearningReport**: Weekly error analysis with proposed adjustments
- **approveAdjustments**: Apply approved system improvements

### Example Usage

**Get Pending Audits**:
```
> getPendingAudits()

[
  {
    "signalId": "sig-abc123",
    "timestamp": "2026-01-13T01:00:00Z",
    "category": "governance",
    "missionAlignment": 0.92,
    "needsAudit": true,
    "reason": "High mission alignment, needs verification"
  }
]
```

**Audit a Signal**:
```
> getAuditPrompt("sig-abc123")

# Audit Prompt for sig-abc123

## Automated Analysis
- Category: governance
- Mission Alignment: 0.92 (High)
- Actor Authority: Dylan (0.85)
- Proposed Action: Update mission anchor keywords

## Original Content
[Meeting transcript excerpt]

## Your Task
Review the automated analysis and provide:
1. Category accuracy (1-5)
2. Mission alignment accuracy (1-5)
3. Corrections if needed
```

**Submit Audit**:
```
> submitAudit({
  signalId: "sig-abc123",
  categoryAccuracy: 5,
  missionAlignmentAccuracy: 4,
  corrections: {
    category: "governance",
    missionAlignment: 0.88
  }
})

✅ Audit submitted. Overall accuracy: 94.2%
```

---

## Configuration

### Environment Variables

```bash
# MeetGeek API
MEETGEEK_API_KEY=your_meetgeek_api_key
MEETGEEK_BASE_URL=https://api.meetgeek.ai

# Webhook Server
MEETGEEK_WEBHOOK_SECRET=your_webhook_secret
WEBHOOK_PORT=3000

# Confidence Thresholds
CONFIDENCE_AUTO_ACT_THRESHOLD=0.90
CONFIDENCE_HUMAN_REVIEW_THRESHOLD=0.70
CONFIDENCE_IMMEDIATE_REVIEW_THRESHOLD=0.70
GOVERNANCE_CONFIDENCE_THRESHOLD=0.80

# Meta-Learning
META_LEARNING_WINDOW_DAYS=7
META_LEARNING_ACCURACY_THRESHOLD=0.70
```

### Audit Log Structure

```
audit-logs/
├── pending/          # Awaiting Claude review
│   └── sig-abc123.md
├── completed/        # Reviewed and actioned
│   └── sig-abc123.md
└── meta-learning/    # Weekly analysis
    └── 2026-01-13.md
```

---

## Confidence Calculation

### Formula

```typescript
overallConfidence = (
  categoryAccuracy +
  missionAlignmentAccuracy +
  actorAuthorityConfidence
) / 3

// Weighted by historical performance:
categoryAccuracy = historicalAccuracy[category] || 0.5
```

### Historical Accuracy Tracking

```typescript
{
  "governance": {
    "totalAudits": 42,
    "correctPredictions": 39,
    "accuracy": 0.928
  },
  "operations": {
    "totalAudits": 156,
    "correctPredictions": 147,
    "accuracy": 0.942
  },
  "technical": {
    "totalAudits": 89,
    "correctPredictions": 85,
    "accuracy": 0.955
  }
}
```

---

## Meta-Learning System

### Weekly Analysis

Every 7 days, the system analyzes:
1. **Category Accuracy**: Which categories need improvement?
2. **Pattern Effectiveness**: Which patterns are misclassifying?
3. **Threshold Tuning**: Should confidence gates be adjusted?
4. **Actor Reliability**: Has stakeholder authority changed?

### Proposed Adjustments

```markdown
# Meta-Learning Report (2026-01-13)

## Analysis Summary
- Total audits: 287
- Overall accuracy: 91.2%
- Governance accuracy: 87.4% ⚠️ (below 90%)

## Systematic Errors Detected

### 1. Governance Misclassification
- **Issue**: "decision to refactor X" misclassified as technical
- **Frequency**: 8 out of 23 (34.7%)
- **Proposed Fix**: Add "decision to" as governance keyword

### 2. Mission Alignment Over-scoring
- **Issue**: Operational updates scored too high
- **Frequency**: 12 out of 89 (13.5%)
- **Proposed Fix**: Reduce weight for "daily" and "status" keywords

## Recommended Adjustments

1. **Pattern Weights**:
   - governance.decision_keywords: +0.15
   - operations.routine_indicators: +0.10

2. **Mission Keywords**:
   - Add: ["architectural decision", "strategic pivot"]
   - Remove: ["daily update", "status report"]

3. **Confidence Thresholds**:
   - governance threshold: 0.80 → 0.85
```

### Approval Process

```
> getMetaLearningReport()
[Shows report above]

> approveAdjustments({
  patternWeights: true,
  missionKeywords: true,
  confidenceThresholds: false  // Keep current thresholds
})

✅ Adjustments applied. System updated.
```

---

## Monitoring & Metrics

### Health Check

```bash
curl http://localhost:3000/health
```

### System Metrics

```bash
curl http://localhost:3000/metrics

{
  "uptime": 86400,
  "totalWebhooks": 1542,
  "successfulProcessing": 1538,
  "failedProcessing": 4,
  "averageProcessingTimeMs": 234,
  "auditQueue": {
    "pending": 7,
    "completed": 287
  },
  "confidence": {
    "autoActRate": 0.902,
    "humanReviewRate": 0.098
  }
}
```

### Alert Conditions

Automatic alerts triggered on:
- **Error rate** > 5% (last 100 webhooks)
- **Audit queue depth** > 50 pending
- **Accuracy degradation** > 10% drop in any category
- **Webhook failures** > 3 consecutive failures

Alerts sent via:
- Console logs
- macOS notifications (development)
- Claude wake file (`/tmp/claude-wake-operationtorque`)

---

## Deployment

### Development

```bash
npm run build
npm run webhook:start
```

### Production (PM2)

```bash
pm2 start dist/src/webhook/webhook-server.js --name webhook-server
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
EXPOSE 3000
CMD ["node", "dist/src/webhook/webhook-server.js"]
```

### Serverless (Cloudflare Workers)

```bash
# Zero-cost serverless webhook processing
wrangler deploy
```

---

## Troubleshooting

### Webhooks Not Received

```bash
# Check server health
curl http://localhost:3000/health

# Verify signature secret matches MeetGeek config
echo $MEETGEEK_WEBHOOK_SECRET

# Check logs
tail -f logs/webhook.log
```

### Low Confidence Scores

```bash
# Check historical accuracy
curl http://localhost:3000/metrics | jq '.confidence'

# Review audit stats via MCP
> getAuditStats()

# If accuracy < 90%, run meta-learning
> getMetaLearningReport()
```

### High Audit Queue

```bash
# Check pending audits
> getPendingAudits()

# Batch process if needed
> processQueue({ limit: 20 })
```

---

## Component Files

- **Webhook Server**: `src/webhook/webhook-server.ts`
- **Audit System**: `src/webhook/audit-system.ts`
- **Confidence Gates**: `src/webhook/confidence-gates.ts`
- **Meta-Learning**: `src/webhook/meta-learning.ts`
- **Monitoring**: `src/webhook/monitoring.ts`
- **MCP Tools**: `src/tools/meeting-tools.ts`

---

## Related Documentation

- **Full Webhook Documentation**: [src/webhook/README.md](../../src/webhook/README.md) (if exists)
- [Production Deployment Guide](../guides/PRODUCTION_DEPLOYMENT.md)
- [Audit System Architecture](../architecture/DEDUPLICATION_SYSTEM.md)
- [Autonomous Agents](../../autonomous-agent/README.md)

---

**Status**: ✅ Production-ready | **Port**: 3000 | **Automation Rate**: 90%
