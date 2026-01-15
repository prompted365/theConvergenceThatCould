# operationTorque Governance Model

**Canonical Governance for Audit-First AI Operations**

This document defines the governance framework, security model, audit requirements, and operational principles for operationTorque.

---

## 🎯 Core Principles

### 1. **Covenant-First Execution**
All operations begin with explicit covenants (agreements) that define:
- Current reality state
- Desired target state
- Execution strategy and mode
- Success criteria
- Boundary constraints

### 2. **Boundary-Based Security**
Every operation runs within defined boundaries:
- **within**: Inside a specific scope (repo, tool, venture)
- **without**: Outside specific scopes (no file system access)
- **around**: Observing without modifying
- **through**: Coordinating across multiple scopes

### 3. **Audit-First Architecture**
- 90% automation with 10% human oversight
- Complete audit trail for all decisions
- Confidence-based routing to automation or review
- Meta-learning from human corrections

### 4. **Theory of Mind**
- Actor behavior modeling and reliability scoring
- Historical authority tracking
- Trust-weighted decision making
- Relationship continuity across ventures

### 5. **Defend Meaning**
- Fixed reference points (4-year mission) instead of arbitrary metrics
- Mission alignment scoring for all signals
- Pattern recognition across ventures
- "Solve once, apply everywhere" knowledge reuse

---

## 🔒 Security Model

### Permission System

#### Tool Registry
```typescript
interface ToolManifest {
  name: string;
  version: string;
  capabilities: string[];        // e.g., ["filesystem:read", "network:http"]
  requiredPermissions: Permission[];
  boundaries: BorisBoundary;
  modes: BorisMode[];           // Which modes can use this tool
}
```

#### Pipeline Boundaries
```typescript
interface PipelineBoundary {
  scope: {
    repositories?: string[];    // Allowed repos
    tools?: string[];          // Available tools
    ventures?: string[];       // Accessible ventures
    filesystem?: string[];     // Allowed paths
  };
  isolation: {
    filesystem: boolean;       // Can access filesystem
    network: boolean;         // Can make network calls
    spawn: boolean;           // Can create subagents
    modify: boolean;          // Can modify infrastructure
  };
}
```

#### Mode Constraints
| Mode | Filesystem | Network | Spawn | Modify |
|------|------------|---------|-------|--------|
| **Constructor** | Write | Yes | Yes | Yes |
| **Infrastructure** | Read/Write | Yes | Limited | No |
| **Governor** | Read | Limited | No | No |
| **Hybrid** | Inherited | Inherited | Yes | Inherited |

###Spawn Control

Child agents inherit parent boundaries with additional constraints:

```typescript
const childBoundaries = constrainBoundaries({
  parent: parentBoundaries,
  additional: {
    scope: { repositories: ['operationTorque'] },
    isolation: { spawn: false }  // Child cannot spawn grandchildren
  }
});
```

---

## 📊 Audit Requirements

### Complete Audit Trail

All operations are logged with:
- **Covenant ID**: What agreement governed this operation
- **Mode**: Constructor/Infrastructure/Governor/Hybrid
- **Boundaries**: What scopes and permissions were active
- **Actor**: Who initiated the operation
- **Timestamp**: When it occurred
- **Result**: Success/failure and any side effects
- **Confidence**: Automated confidence score
- **Human Review**: If applicable, who reviewed and what corrections were made

### Audit Log Structure

```
audit-logs/
├── operations/
│   ├── 2026-01-13/
│   │   ├── covenant-abc123.json     # Covenant definition
│   │   ├── execution-abc123.json    # Execution results
│   │   └── review-abc123.md         # Human review (if applicable)
│   └── 2026-01-14/
├── meta-learning/
│   ├── weekly/
│   │   └── 2026-01-13.md           # Weekly analysis
│   └── adjustments/
│       └── 2026-01-13-approved.json # Approved changes
└── confidence/
    └── accuracy-history.json        # Historical accuracy by category
```

### Audit Frequency

- **Real-time**: All operations logged immediately
- **Daily**: Digest generated with key decisions and patterns
- **Weekly**: Meta-learning analysis and proposed adjustments
- **Monthly**: Compliance report with accuracy metrics

---

## 🎯 Confidence System

### Confidence Calculation

```typescript
function calculateConfidence(signal: Signal): number {
  const categoryAccuracy = historicalAccuracy[signal.category] || 0.5;
  const missionAlignmentAccuracy = historicalMissionAccuracy || 0.5;
  const actorAuthorityConfidence = getActorReliability(signal.actor) || 0.5;
  
  return (
    categoryAccuracy * 0.4 +
    missionAlignmentAccuracy * 0.4 +
    actorAuthorityConfidence * 0.2
  );
}
```

### Confidence Gates

| Confidence Level | Action | Review Required |
|------------------|--------|-----------------|
| ≥90% | Auto-execute | No (audit after) |
| 70-90% | Queue for review | Yes (structured audit) |
| <70% | Immediate review | Yes (high priority) |
| Governance + <80% | Immediate review | Yes (governance override) |

### Historical Accuracy Tracking

```typescript
interface CategoryAccuracy {
  category: 'governance' | 'operations' | 'technical' | 'strategic';
  totalAudits: number;
  correctPredictions: number;
  accuracy: number;  // correctPredictions / totalAudits
  lastUpdated: Date;
}

// Example:
{
  "governance": {
    "totalAudits": 42,
    "correctPredictions": 39,
    "accuracy": 0.928,
    "lastUpdated": "2026-01-13T00:00:00Z"
  }
}
```

---

## 🔄 Meta-Learning System

### Weekly Analysis Cycle

Every 7 days:
1. **Collect audits** from last 7 days
2. **Analyze patterns**:
   - Which categories have accuracy <70%?
   - Which patterns are misclassifying?
   - Has actor reliability changed?
3. **Propose adjustments**:
   - Pattern weight changes
   - Mission keyword updates
   - Confidence threshold tuning
4. **Generate report** for human approval
5. **Apply approved adjustments**

### Adjustment Types

#### Pattern Weight Changes
```json
{
  "type": "pattern_weight",
  "category": "governance",
  "pattern": "decision_keywords",
  "currentWeight": 0.70,
  "proposedWeight": 0.85,
  "reason": "34.7% misclassification rate on 'decision to X' phrases"
}
```

#### Mission Keyword Updates
```json
{
  "type": "mission_keywords",
  "action": "add",
  "keywords": ["architectural decision", "strategic pivot"],
  "reason": "High-alignment signals consistently use these terms"
}
```

#### Threshold Tuning
```json
{
  "type": "confidence_threshold",
  "category": "governance",
  "currentThreshold": 0.80,
  "proposedThreshold": 0.85,
  "reason": "Governance decisions require higher confidence"
}
```

### Human Approval Required

All meta-learning adjustments require explicit human approval via:
```
> getMetaLearningReport()
> approveAdjustments({
  patternWeights: true,
  missionKeywords: true,
  confidenceThresholds: false
})
```

---

## 👥 Actor Authority System

### Authority Scoring

Each actor (stakeholder) has a reliability score based on:
- **Decision History**: Track record of correct decisions
- **Domain Expertise**: Technical/governance/operations authority
- **Venture Role**: Founder/stakeholder/contributor weight
- **Interaction Frequency**: How often they're involved

```typescript
interface ActorProfile {
  name: string;
  ventures: string[];                    // Which ventures they're in
  authority: {
    governance: number;                  // 0-1 score
    operations: number;
    technical: number;
    strategic: number;
  };
  reliability: number;                   // 0-1 overall score
  decisionHistory: {
    total: number;
    correct: number;
    accuracy: number;
  };
  lastUpdated: Date;
}
```

### Authority Weighting

When multiple actors contribute to a signal:
```typescript
function calculateWeightedAuthority(actors: ActorProfile[], category: string): number {
  const weighted = actors.map(actor => ({
    authority: actor.authority[category],
    reliability: actor.reliability
  }));
  
  const totalWeight = weighted.reduce((sum, w) => 
    sum + (w.authority * w.reliability), 0
  );
  
  return totalWeight / actors.length;
}
```

---

## 🚦 Operational Modes

### Constructor Mode

**Purpose**: Building and parallel compilation

**Permissions**:
- ✅ Filesystem write
- ✅ Network access
- ✅ Spawn subagents
- ✅ Modify infrastructure

**Use Cases**:
- Building new features
- Parallel compilation tasks
- Multi-tool pipeline coordination
- New venture setup

**Governance**:
- Requires covenant with build targets
- Success criteria must be measurable
- Rollback plan required
- Human approval for production changes

---

### Infrastructure Mode

**Purpose**: Real-time processing and analysis

**Permissions**:
- ✅ Filesystem read/write (data only)
- ✅ Network access
- ⚠️ Limited spawn (data processing only)
- ❌ No infrastructure modifications

**Use Cases**:
- Webhook signal processing
- Real-time data analysis
- Meeting transcript processing
- Image enhancement requests

**Governance**:
- Confidence gates enforced
- Audit trail required
- No infrastructure changes without approval
- Automatic fallback on failures

---

### Governor Mode

**Purpose**: Monitoring and compliance

**Permissions**:
- ✅ Filesystem read (logs/audits only)
- ⚠️ Limited network (monitoring APIs)
- ❌ No spawn
- ❌ No modifications

**Use Cases**:
- Audit log analysis
- Compliance monitoring
- Accuracy tracking
- Meta-learning analysis

**Governance**:
- Read-only by design
- Cannot make changes without escalation
- Reports findings to humans
- Proposes adjustments (requires approval)

---

### Hybrid Mode

**Purpose**: Multiple modes simultaneously

**Permissions**:
- Inherited from parent
- Each child has mode-specific constraints
- Cross-child communication allowed
- Parent coordinates overall execution

**Use Cases**:
- Complex multi-step operations
- Cross-venture coordination
- Parallel builds + monitoring
- Staged deployments

**Governance**:
- Parent covenant governs all children
- Each child has explicit boundaries
- Parent aggregates results
- Failures in one child don't cascade

---

## 📋 Compliance Features

### Regulatory-Safe AI Operations

**90% Automation / 10% Human Oversight**:
- Meets regulatory requirements for AI decision-making
- Human-in-the-loop for edge cases
- Complete audit trail for compliance

**Explainability**:
- All decisions include reasoning
- Confidence scores are transparent
- Historical accuracy is tracked
- Meta-learning adjustments are documented

**Data Privacy**:
- No external data sharing without explicit permission
- Actor profiles anonymized in non-secure contexts
- Audit logs contain only necessary information
- GDPR/CCPA compliant data handling

### Compliance Reporting

```typescript
interface ComplianceReport {
  period: { start: Date; end: Date };
  totalOperations: number;
  automated: number;                    // Count of auto-executed
  humanReviewed: number;                // Count of human audits
  accuracy: {
    overall: number;
    byCategory: Record<string, number>;
  };
  adjustments: {
    proposed: number;
    approved: number;
    rejected: number;
  };
  incidents: {
    failures: number;
    escalations: number;
    securityEvents: number;
  };
}
```

Generate monthly:
```bash
> generateComplianceReport({ month: '2026-01' })
```

---

## 🎯 Mission Alignment

### Fixed Reference Points

operationTorque uses your **4-year mission** as the fixed reference point for all evaluations. This defends against:
- Metric drift
- Vanity metrics
- Short-term thinking
- Misaligned priorities

### Mission Scoring

```typescript
interface MissionAnchors {
  keywords: string[];                   // Key terms from mission
  themes: string[];                     // Core themes
  stakeholders: string[];               // Key people
  milestones: { date: Date; description: string }[];
}

function scoreMissionAlignment(signal: Signal, anchors: MissionAnchors): number {
  const keywordMatch = calculateKeywordOverlap(signal.content, anchors.keywords);
  const themeMatch = calculateThemeAlignment(signal, anchors.themes);
  const stakeholderRelevance = calculateStakeholderAuthority(signal.actors, anchors.stakeholders);
  
  return (keywordMatch * 0.4) + (themeMatch * 0.4) + (stakeholderRelevance * 0.2);
}
```

### Mission Updates

Mission anchors can be updated, but require:
1. Explicit covenant with reasoning
2. Historical context of changes
3. Impact analysis on existing signals
4. Human approval
5. Audit trail of changes

---

## 🔗 Cross-Venture Governance

### Pattern Recognition

Patterns discovered in one venture can be applied to others:
```typescript
interface Pattern {
  id: string;
  name: string;
  sourceVenture: string;               // Where it was discovered
  applicableVentures: string[];        // Where it can be applied
  confidence: number;                  // How reliable is this pattern
  examples: Signal[];                  // Supporting evidence
  createdAt: Date;
  lastApplied: Date;
}
```

### Knowledge Reuse

"Solve once, apply everywhere":
1. Pattern discovered in Venture A
2. Validated through audits (confidence ≥90%)
3. Proposed for Venture B
4. Human reviews applicability
5. Applied with monitoring
6. Confidence tracked separately per venture

### Venture Boundaries

Each venture has explicit boundaries:
```typescript
interface VentureBoundaries {
  name: string;
  allowedPatterns: string[];           // Which patterns can be applied
  excludedCategories: string[];        // Which signal types to ignore
  customThresholds: {
    governance?: number;
    operations?: number;
    technical?: number;
    strategic?: number;
  };
}
```

---

## 📖 Canon Compliance

operationTorque follows the Canonical Governance Framework defined in:
- `canon_global.md` - Core principles (MANDATORY for all agents)
- `canon_boris.md` - Boris orchestration patterns
- `canon_fusion.md` - Signal processing & correlation
- `canon_audit.md` - Epitaphs & meta-learning
- `canon_quivers.md` - QQ-Map structure & navigation

See [CANON_INDEX.md](./CANON_INDEX.md) for complete details.

---

## 🚀 Getting Started with Governance

### 1. Review Core Principles
Read this document and understand the audit-first approach.

### 2. Configure Confidence Thresholds
Set appropriate thresholds for your use case:
```bash
CONFIDENCE_AUTO_ACT_THRESHOLD=0.90
CONFIDENCE_HUMAN_REVIEW_THRESHOLD=0.70
GOVERNANCE_CONFIDENCE_THRESHOLD=0.80
```

### 3. Define Actor Profiles
Create profiles for key stakeholders:
```bash
> createActorProfile({
  name: "Dylan",
  ventures: ["sunlink", "voicelens"],
  authority: {
    governance: 0.95,
    operations: 0.85,
    technical: 0.75,
    strategic: 0.90
  }
})
```

### 4. Set Mission Anchors
Define your 4-year reference points:
```bash
> setMissionAnchors({
  keywords: ["solar", "assessment", "automation"],
  themes: ["cost optimization", "quality improvement"],
  stakeholders: ["Dylan", "Michael Scalar"],
  milestones: [
    { date: "2027-06-01", description: "Reach 10k assessments/month" }
  ]
})
```

### 5. Enable Audit Trail
Configure logging:
```bash
AUDIT_LOG_PATH=./audit-logs
AUDIT_LOG_LEVEL=info
META_LEARNING_ENABLED=true
```

### 6. Start with High Oversight
Begin with conservative thresholds:
```bash
CONFIDENCE_AUTO_ACT_THRESHOLD=0.95  # Very conservative
```

Gradually reduce as accuracy improves.

---

## 📚 Related Documentation

- [Features & Capabilities](./FEATURES.md)
- [Canon Index](./CANON_INDEX.md)
- [Boris Architecture](./docs/architecture/HOMESKILLET_BORIS_V1_ARCHITECTURE.md)
- [Webhook Intelligence](./docs/adapters/WEBHOOK_INTELLIGENCE.md)
- [Production Deployment](./docs/guides/PRODUCTION_DEPLOYMENT.md)

---

**Governance Version**: 1.0.0  
**Last Updated**: 2026-01-13  
**Status**: ✅ Production-ready
