# operationTorque Production Deployment Guide

Complete audit-first intelligence system with webhook ingestion and supervised learning.

## Architecture Overview

```
MeetGeek Webhook → Webhook Server → Fusion Core → Signal Evaluator
                                          ↓
                                    Audit System
                                          ↓
                                  [Confidence Gate]
                                          ↓
                        ┌─────────────────┴─────────────────┐
                        ↓                                   ↓
                  High Confidence                    Low Confidence
                        ↓                                   ↓
                  Auto-Execute                      Claude Audit
                  (Action Router)                   (Human Review)
                        ↓                                   ↓
                  Complete                          Feedback Loop
                                                            ↓
                                                    Meta-Learning
                                                    (Weekly Analysis)
```

## Components

### 1. Webhook Server (`src/webhook/webhook-server.ts`)
- Real-time event ingestion from MeetGeek
- Signature validation
- Event processing (meeting.completed, transcript.ready, summary.ready)
- Claude wake condition detection
- Metrics and monitoring

**Endpoints:**
- `POST /webhook/meetgeek` - MeetGeek webhook receiver
- `POST /manual/signal` - Manual signal submission (testing)
- `GET /health` - Health check
- `GET /metrics` - System metrics

### 2. Audit System (`src/webhook/audit-system.ts`)
- Creates audit records for all signals
- Generates structured audit prompts for Claude
- Records Claude's corrections
- Calculates accuracy scores by category
- Tracks feedback for meta-learning

**Audit Flow:**
1. Signal processed → Audit record created
2. If needs Claude → Audit prompt generated (`audit-logs/pending/{signal_id}.md`)
3. Claude audits via MCP tool `getAuditPrompt` + `submitAudit`
4. Corrections recorded → Accuracy calculated → Feedback logged
5. Prompt moved to `audit-logs/completed/`

### 3. Confidence Gates (`src/webhook/confidence-gates.ts`)
- Calculates confidence from historical audit accuracy
- Gates automated actions based on thresholds
- Auto-act only when confidence ≥ 90%
- Generates review prompts for low-confidence signals

**Thresholds:**
- **Auto-act**: Overall ≥ 90% AND all categories ≥ 85%
- **Human review**: 70% ≤ confidence < 90%
- **Immediate review**: confidence < 70% OR (governance signal AND < 80%)

### 4. Meta-Learning (`src/webhook/meta-learning.ts`)
- Weekly analysis of audit feedback (last 7 days)
- Detects systematic errors (accuracy < 70% in any category)
- Proposes concrete adjustments:
  - Pattern weight changes
  - Mission anchor keyword additions
  - Confidence threshold modifications
- Generates meta-learning prompts for approval

### 5. Monitoring (`src/webhook/monitoring.ts`)
- Health checks every 60 seconds
- Metrics collection (requests, errors, processing times)
- Alert detection (error rate, queue depth, accuracy degradation)
- Multi-channel alerts (logs, macOS notifications, Claude wake file)
- Hourly summaries for dashboards

## MCP Tools

Claude interacts with the system via 16 MCP tools:

### Signal Processing
- `processQueue` - Batch process recent meetings
- `fusionStats` - View fusion core statistics
- `generateDailyDigest` - Create daily signal summary
- `generateWeeklyDigest` - Create weekly analysis

### Audit System
- `getPendingAudits` - List signals awaiting audit
- `getAuditPrompt` - Get structured audit prompt for signal
- `submitAudit` - Submit corrections and accuracy scores
- `getAuditStats` - View audit system statistics
- `getMetaLearningReport` - Generate meta-learning analysis
- `approveAdjustments` - Apply approved system refinements

### Meeting Data
- `meetings` - List meetings
- `meetingDetails` - Get meeting metadata
- `transcript` - Get transcript (with optional fusion processing)
- `highlights` - Get AI highlights
- `summary` - Get AI summary
- `teamMeetings` - List team meetings

## Installation

### Prerequisites
- Node.js 18+ and npm
- MeetGeek account with API key
- MeetGeek webhook configured (see MeetGeek docs)

### Step 1: Clone and Install
```bash
cd /Users/breydentaylor/operationTorque
npm install
npm run build
```

### Step 2: Configure Environment
```bash
cp .env.example .env
# Edit .env with your credentials:
#   MEETGEEK_API_KEY=your_api_key
#   MEETGEEK_WEBHOOK_SECRET=your_webhook_secret
#   WEBHOOK_PORT=3000
```

### Step 3: Test Webhook Server
```bash
./scripts/start-webhook-server.sh
```

Visit http://localhost:3000/health to verify.

### Step 4: Install as Service (Optional)
```bash
./scripts/setup-webhook-service.sh
```

This configures the webhook server to run automatically on startup via launchd.

## MeetGeek Webhook Configuration

1. Log in to MeetGeek
2. Navigate to Settings → Integrations → Webhooks
3. Add webhook:
   - **URL**: `https://your-domain.com/webhook/meetgeek` (or use ngrok for dev)
   - **Secret**: Same as `MEETGEEK_WEBHOOK_SECRET` in `.env`
   - **Events**: Select `meeting.completed`, `transcript.ready`, `summary.ready`
4. Save and test

### Local Development with ngrok
```bash
ngrok http 3000
# Use ngrok URL as webhook URL in MeetGeek settings
```

## Workflow: Signal to Action

### 1. Signal Arrives (Webhook)
```
MeetGeek sends webhook → Webhook server validates signature → Creates raw signal
```

### 2. Fusion Core Processing
```
Extract content vectors → Calculate mission distances → Assess actor authority →
Match patterns → Route based on evaluation
```

### 3. Audit Record Created
```
Store automated analysis → Determine if Claude audit needed
```

### 4A. High Confidence Path (90%+)
```
Confidence gates approve → Execute action automatically → Complete
```

### 4B. Low Confidence Path (<90%)
```
Generate audit prompt → Notify Claude → Wait for audit → Apply corrections →
Update accuracy → Feed back to meta-learning
```

### 5. Weekly Meta-Learning
```
Analyze last 7 days of audits → Detect systematic errors → Propose adjustments →
Generate meta-learning prompt → Claude approves → System improves
```

## Monitoring

### Health Check
```bash
curl http://localhost:3000/health
```

Response:
```json
{
  "status": "healthy",
  "uptime": 3600,
  "requests": 142,
  "errors": 2,
  "timestamp": "2026-01-05T00:00:00.000Z"
}
```

### Metrics
```bash
curl http://localhost:3000/metrics
```

Returns:
- Webhook statistics
- Fusion core queue status
- Audit system accuracy
- Monitoring alerts

### Logs
```
webhook-logs/
├── requests-YYYY-MM-DD.jsonl       # All HTTP requests
├── errors-YYYY-MM-DD.jsonl         # Errors
├── events-YYYY-MM-DD.jsonl         # Processing events
├── service-stdout.log              # Service output
└── service-stderr.log              # Service errors

audit-logs/
├── audit-database.jsonl            # All audits
├── feedback-database.jsonl         # Learning feedback
├── adjustments.jsonl               # Applied adjustments
├── pending/{signal_id}.md          # Pending audit prompts
├── completed/{signal_id}.md        # Completed audits
└── meta-learning/weekly-*.md       # Weekly analysis

monitoring-logs/
├── metrics-YYYY-MM-DD.jsonl        # Minute-by-minute metrics
├── alerts.jsonl                    # Triggered alerts
└── hourly-summary.jsonl            # Aggregated summaries
```

## Claude Audit Workflow

### 1. Check for Pending Audits
```typescript
// MCP tool
getPendingAudits({ limit: 10 })
```

### 2. Get Audit Prompt
```typescript
// MCP tool
getAuditPrompt({ signalId: "meetgeek-abc123" })
```

This returns a structured markdown prompt with:
- Raw signal data
- Automated analysis (unverified)
- Specific audit questions
- JSON schema for corrections

### 3. Submit Audit
```typescript
// MCP tool
submitAudit({
  signalId: "meetgeek-abc123",
  corrections: {
    content_vectors: {
      contains_commitment: true,  // Correct
      contains_threat: false       // Automation was wrong
    },
    mission_alignment: {
      governance_distance: 0  // Should be 0, not 1
    },
    routing: {
      urgency: "immediate"    // Should be immediate, not daily
    }
  },
  audit_scores: {
    content_vectors_accuracy: 0.85,
    mission_alignment_accuracy: 0.70,
    actor_assessment_accuracy: 0.95,
    pattern_prediction_accuracy: 0.75,
    routing_accuracy: 0.00  // Completely wrong
  },
  strategic_analysis: "This is a critical governance signal...",
  learning_feedback: [
    "governance framework = distance 0 (direct match)",
    "reliable governance actor + deadline = immediate urgency"
  ]
})
```

### 4. Review Meta-Learning (Weekly)
```typescript
// MCP tool
getMetaLearningReport({ days: 7 })
```

Returns systematic errors and proposed adjustments.

### 5. Approve Adjustments
```typescript
// MCP tool
approveAdjustments({
  adjustments: [
    {
      type: "pattern_weight",
      approved: true,
      modified_value: { weight: 0.85 }
    },
    {
      type: "mission_anchor_adjustment",
      approved: true
    }
  ]
})
```

## Accuracy Progression

**Target trajectory** (with human-in-the-loop):

- **Week 1-4**: Claude audits 80%, automation learns → 60% accuracy
- **Week 5-8**: Claude audits 50%, automation improves → 75% accuracy
- **Week 9-12**: Claude audits 30%, automation refined → 85% accuracy
- **Week 13+**: Claude audits 10% (high-value only) → 90%+ accuracy

**Always wake Claude for:**
- Immediate threats
- Governance signals (Year 4 priority)
- Pattern anomalies
- Weekly meta-learning

## Troubleshooting

### Webhook not receiving events
1. Check MeetGeek webhook configuration
2. Verify `MEETGEEK_WEBHOOK_SECRET` matches
3. Check firewall/ngrok tunnel
4. Review `webhook-logs/errors-*.jsonl`

### Low automation accuracy
1. Run `getMetaLearningReport` to see systematic errors
2. Check `audit-logs/feedback-database.jsonl` for patterns
3. More Claude audits needed to build training data
4. Review mission anchor keywords in `src/fusion-core/anchors/mission-anchors.ts`

### Service crashes
1. Check `webhook-logs/service-stderr.log`
2. Verify `.env` configuration
3. Ensure all directories exist
4. Check disk space (logs can grow)

### Confidence gates blocking everything
Early in deployment, historical accuracy data is sparse. Confidence gates may hold most signals for review. This is expected. After 20-30 audits, confidence will stabilize.

## Security

- **Webhook signatures**: Always validated via HMAC-SHA256
- **No external calls**: Except MeetGeek API
- **Local storage**: All data stored locally
- **Environment secrets**: Never committed to git
- **Input validation**: Zod schemas on all MCP tools

## Production Checklist

- [ ] `.env` configured with real credentials
- [ ] MeetGeek webhook configured and tested
- [ ] Webhook server responds to health checks
- [ ] Monitoring system running
- [ ] Log rotation configured (prevent disk fill)
- [ ] Backup strategy for `audit-logs/` and `src/fusion-core/logs/`
- [ ] Claude has access to MCP tools
- [ ] Autonomous agent cron job configured
- [ ] Alert notifications working (macOS/Slack/email)

## Support

- **GitHub**: https://github.com/prompted365/operationTorque
- **Logs**: All issues logged to respective `*-logs/` directories
- **Metrics**: http://localhost:3000/metrics

## Mission Alignment

All system components measured against operationTorque mission:

**Year 4/4**: Business → Enterprise → **Governance**

**North Star**: Defend meaning through accurate signal processing

Every signal evaluated for governance distance, threat to meaning, and mission advancement.
