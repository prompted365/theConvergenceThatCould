# Canon Audit: Epitaph System & Meta-Learning

**Version**: 1.0.0
**Date**: 2026-01-09
**Scope**: Audit system, epitaphs, confidence gates, meta-learning
**Parent**: `canon_global.md`

---

## Purpose

The Audit System provides **supervised learning with human-in-the-loop** for all AI decisions in operationTorque. Every decision is logged as an epitaph, creating an audit trail that feeds meta-learning.

---

## Core Concepts

### Epitaph

An **epitaph** is a logged decision point that can be audited:

```typescript
// From: src/tools/audit-tools.ts
interface Epitaph {
  id: string;
  timestamp: Date;
  decision: string;          // What decision was made
  context: unknown;          // Input data that informed decision
  rationale: string;         // Why this decision was made
  confidence: number;        // 0.0-1.0
  outcome: 'pending' | 'approved' | 'rejected' | 'adjusted';
  humanReviewer?: string;    // Who reviewed (if applicable)
  adjustments?: Adjustment[];
  anchors: Anchor[];         // Connection to actors, missions, patterns
}
```

### Confidence Gates

```typescript
interface ConfidenceGate {
  threshold: number;         // 0.0-1.0
  action: 'auto-process' | 'require-audit' | 'block';
  category: string;          // e.g., 'meeting-classification', 'action-extraction'
}

// Example gates
const defaultGates: ConfidenceGate[] = [
  { threshold: 0.95, action: 'auto-process', category: '*' },
  { threshold: 0.70, action: 'require-audit', category: '*' },
  { threshold: 0.00, action: 'block', category: '*' },
];
```

**Philosophy**: 90% auto-process, 10% human audit

---

## Epitaph Lifecycle

### 1. Creation

```typescript
// Every AI decision creates an epitaph
class DecisionLogger {
  async logDecision(decision: Decision): Promise<Epitaph> {
    const epitaph: Epitaph = {
      id: uuidv4(),
      timestamp: new Date(),
      decision: decision.action,
      context: decision.inputData,
      rationale: decision.reasoning,
      confidence: decision.confidence,
      outcome: 'pending',
      anchors: decision.anchors,
    };

    // Store in pending audit queue
    await this.auditStore.savePending(epitaph);

    // Check confidence gates
    const gate = this.findApplicableGate(epitaph);
    if (gate.action === 'auto-process' && epitaph.confidence >= gate.threshold) {
      // Auto-approve high-confidence decisions
      epitaph.outcome = 'approved';
      await this.auditStore.moveToCompleted(epitaph);
    } else if (gate.action === 'require-audit') {
      // Flag for human review
      await this.notifyAuditors(epitaph);
    } else {
      // Block low-confidence decisions
      epitaph.outcome = 'rejected';
      await this.auditStore.moveToCompleted(epitaph);
    }

    return epitaph;
  }
}
```

### 2. Human Audit

```typescript
// MCP tools for human auditors
class AuditMCPTools {
  async getPendingAudits(category?: string): Promise<Epitaph[]> {
    return this.auditStore.findPending({ category, limit: 50 });
  }

  async submitAudit(epitaphId: string, outcome: 'approved' | 'rejected', adjustments?: Adjustment[]): Promise<void> {
    const epitaph = await this.auditStore.findById(epitaphId);

    epitaph.outcome = outcome;
    epitaph.humanReviewer = this.getCurrentUser();
    epitaph.adjustments = adjustments || [];

    await this.auditStore.moveToCompleted(epitaph);

    // Trigger meta-learning
    await this.metaLearningEngine.learn(epitaph);
  }
}
```

### 3. Meta-Learning

```typescript
// From: autonomous-agent/instructions/meta-learning-analyzer.md
class MetaLearningEngine {
  async learn(epitaph: Epitaph): Promise<void> {
    // 1. If outcome doesn't match confidence, adjust gates
    if (epitaph.outcome === 'rejected' && epitaph.confidence > 0.7) {
      // Model was overconfident
      await this.adjustConfidenceGate(epitaph.category, -0.05);
    } else if (epitaph.outcome === 'approved' && epitaph.confidence < 0.9) {
      // Model was underconfident
      await this.adjustConfidenceGate(epitaph.category, +0.02);
    }

    // 2. Extract patterns from adjustments
    if (epitaph.adjustments && epitaph.adjustments.length > 0) {
      await this.extractCorrectionPatterns(epitaph);
    }

    // 3. Update training data for future models
    await this.addToTrainingSet(epitaph);
  }

  async extractCorrectionPatterns(epitaph: Epitaph): Promise<void> {
    // Find similar past epitaphs
    const similar = await this.findSimilarEpitaphs(epitaph);

    // If same mistake repeated, create pattern anchor
    if (similar.length >= 3) {
      const pattern: PatternAnchor = {
        id: uuidv4(),
        type: 'pattern',
        label: `Recurring mistake: ${epitaph.decision}`,
        category: 'anomaly',
        frequency: similar.length,
        confidence: 0.8,
        examples: [epitaph, ...similar],
        metadata: { correctionType: epitaph.adjustments![0].type },
      };

      await this.patternStore.save(pattern);

      // Alert developers
      await this.notifyDevelopers({
        type: 'recurring-mistake',
        pattern,
        recommendation: 'Update model or add validation rule',
      });
    }
  }
}
```

---

## Integration with Fusion Core

```typescript
// Epitaphs generate signals for Fusion Core
class EpitaphSignalGenerator {
  async onEpitaphCompleted(epitaph: Epitaph): Promise<void> {
    const signal: Signal = {
      id: epitaph.id,
      timestamp: epitaph.timestamp,
      source: SignalSource.AUDIT_SYSTEM,
      type: SignalType.AUDIT_LOG,
      payload: epitaph,
      metadata: {
        confidence: epitaph.confidence,
        processingStage: 'enriched',
        epitaphId: epitaph.id,
      },
      anchors: epitaph.anchors,
    };

    await this.fusionCore.ingest(signal);

    // Correlate with other audit logs
    const correlations = await this.fusionCore.correlate(signal);

    // Detect systemic issues
    if (correlations.some(c => c.type === CorrelationType.PATTERN_MATCH)) {
      await this.alertSystemicIssue(correlations);
    }
  }
}
```

---

## Autonomous Agent Integration

### Continuous Audit Workflow

```bash
# From: autonomous-agent/cron-workflow.sh
#!/bin/bash

# 1. Check pending audits
pending_count=$(node -e "
  const { AuditStore } = require('./src/tools/audit-tools');
  const store = new AuditStore();
  store.countPending().then(count => console.log(count));
")

if [ "$pending_count" -gt 100 ]; then
  echo "High pending audit backlog: $pending_count"
  # Alert human auditors
fi

# 2. Run meta-learning analysis
node autonomous-agent/autonomous-processor.js --mode meta-learning

# 3. Generate weekly report
node autonomous-agent/autonomous-processor.js --mode report
```

### Audit MCP Tools

```markdown
# From: autonomous-agent/instructions/audit-mcp-tools.md

You have access to the following audit MCP tools:

1. **getPendingAudits(category?: string)**: Fetch audits awaiting review
2. **getAuditPrompt(epitaphId: string)**: Get formatted prompt for specific audit
3. **submitAudit(epitaphId: string, outcome: 'approved' | 'rejected', adjustments?: Adjustment[])**: Submit audit decision
4. **getAuditStats()**: Get overall audit statistics
5. **getMetaLearningReport()**: Get meta-learning insights
6. **approveAdjustments(recommendations: Recommendation[])**: Apply meta-learning recommendations

## Workflow

1. Call `getPendingAudits()` to see what needs review
2. For each audit, call `getAuditPrompt(epitaphId)` to get context
3. Review the decision, context, and rationale
4. Submit audit with adjustments if needed
5. Periodically call `getMetaLearningReport()` to see patterns
```

---

## EESystem Integration

### Scheduled Audit Review

```typescript
// From: cron/CLAUDE.md (originally EESYSTEM_CRON_11AM_EDT.md, now archived)
// Daily at 11am EDT, run audit review
class EESystemAuditJob {
  async runDailyAudit(): Promise<void> {
    // 1. Get pending audits from last 24 hours
    const pending = await this.auditStore.findPending({
      since: new Date(Date.now() - 86400000),
    });

    // 2. Group by category
    const grouped = this.groupByCategory(pending);

    // 3. For each category, analyze patterns
    for (const [category, epitaphs] of grouped) {
      const patterns = await this.detectPatterns(epitaphs);

      if (patterns.length > 0) {
        // Generate report
        await this.generateCategoryReport(category, patterns);
      }
    }

    // 4. Send daily digest
    await this.sendDigestEmail();
  }
}
```

---

## Monitoring & Alerting

### Key Metrics

```typescript
// From: autonomous-agent/instructions/monitoring-alerting.md
interface AuditMetrics {
  pendingCount: number;
  averageConfidence: number;
  autoProcessRate: number;  // % of decisions auto-approved
  humanAuditRate: number;   // % requiring human review
  rejectionRate: number;    // % of decisions rejected
  averageReviewTime: number; // Minutes from creation to review
}

class AuditMonitor {
  async getMetrics(timeWindow: '1h' | '24h' | '7d' = '24h'): Promise<AuditMetrics> {
    const epitaphs = await this.auditStore.findCompleted({ since: this.getWindowStart(timeWindow) });

    return {
      pendingCount: await this.auditStore.countPending(),
      averageConfidence: this.mean(epitaphs.map(e => e.confidence)),
      autoProcessRate: epitaphs.filter(e => !e.humanReviewer).length / epitaphs.length,
      humanAuditRate: epitaphs.filter(e => e.humanReviewer).length / epitaphs.length,
      rejectionRate: epitaphs.filter(e => e.outcome === 'rejected').length / epitaphs.length,
      averageReviewTime: this.mean(epitaphs.map(e => e.reviewedAt - e.timestamp)),
    };
  }
}
```

### Alerts

```typescript
class AuditAlerter {
  async checkAlertConditions(): Promise<void> {
    const metrics = await this.monitor.getMetrics('1h');

    // Alert if pending backlog too high
    if (metrics.pendingCount > 100) {
      await this.alert('High pending audit backlog', metrics);
    }

    // Alert if rejection rate spikes
    if (metrics.rejectionRate > 0.2) {
      await this.alert('High rejection rate - model quality issue?', metrics);
    }

    // Alert if auto-process rate drops
    if (metrics.autoProcessRate < 0.85) {
      await this.alert('Low auto-process rate - confidence gates too strict?', metrics);
    }
  }
}
```

---

## Agent Guidelines

### When to Create Epitaphs
1. **All AI decisions** - Classification, extraction, generation, routing
2. **High-impact actions** - Deployments, data mutations, external API calls
3. **User-facing outputs** - Any content shown to users
4. **Automated workflows** - Cron jobs, webhook handlers, autonomous agents

### When NOT to Create Epitaphs
1. **Deterministic operations** - Math calculations, lookups, formatting
2. **Read-only queries** - Database reads, file reads
3. **Low-impact internal** - Logging, metrics, cache operations

### Best Practices
1. **Accurate confidence** - Don't over- or under-estimate
2. **Clear rationale** - Explain decision so humans can audit
3. **Meaningful context** - Include enough data to reproduce decision
4. **Proper anchors** - Link to actors, missions, patterns for correlation
5. **Learn from feedback** - Implement adjustments from human audits

---

## Related Canon Documents

- `canon_global.md` - Parent document with governance principles
- `canon_fusion.md` - Epitaph signals in Fusion Core
- `canon_boris.md` - Boris pipeline auditing
- `autonomous-agent/` - Autonomous audit processors

---

**Authority**: This document defines the audit system for operationTorque.

**Updates**: Version 1.0.0 (2026-01-09) - Initial audit canonical documentation
