# Task: Implement Confidence-Gated Automation

## Objective
Build system that only auto-acts when accuracy is high enough. Low confidence signals go to human review.

## Location
`/Users/breydentaylor/operationTorque/src/webhook/confidence-gates.ts`

## Requirements

### 1. Confidence Calculator
```typescript
interface ConfidenceAssessment {
  signal_id: string;
  category_confidence: {
    content_vectors: number;
    mission_alignment: number;
    actor_assessment: number;
    routing: number;
  };
  overall_confidence: number;
  can_auto_act: boolean;
  requires_human_review: boolean;
  reasoning: string;
}
```

### 2. Historical Accuracy Lookup
For each category, get accuracy from last 30 days of audits:
- Load `audit-logs/audit-database.jsonl`
- Filter completed audits (last 30 days)
- Calculate avg accuracy per category
- Use as confidence proxy

### 3. Confidence Thresholds
```typescript
const CONFIDENCE_THRESHOLDS = {
  auto_act: 0.90,        // Can take action automatically
  human_review: 0.70,    // Needs review but not urgent
  immediate_review: 0.50 // Low confidence, flag immediately
};
```

### 4. Decision Logic
```typescript
function shouldAutoAct(confidence: ConfidenceAssessment, evaluation: SignalEvaluation): {
  decision: "auto_act" | "human_review" | "immediate_review";
  reasoning: string;
}
```

Rules:
- **Auto-act** if: overall_confidence >= 0.90 AND all categories >= 0.85
- **Immediate review** if: any category < 0.50 OR (governance signal AND confidence < 0.80)
- **Human review** otherwise

### 5. Action Execution with Confidence
```typescript
async function executeWithConfidence(
  signalId: string,
  evaluation: SignalEvaluation
): Promise<{
  executed: boolean;
  action_taken?: string;
  held_for_review?: boolean;
}>
```

If confidence low:
- Don't route to action queue
- Mark for human review
- Generate review prompt

### 6. Confidence Reporting
Daily summary:
- Signals auto-acted: X
- Signals held for review: Y
- Avg confidence: Z%

## Integration Points
- Reads: `audit-logs/audit-database.jsonl` (historical accuracy)
- Integrates with: `fusion-core/automate/action-router.ts`
- Exports: `assessConfidence()`, `shouldAutoAct()`, `executeWithConfidence()`

## Success Criteria
- Calculates confidence from historical data
- Gates actions based on thresholds
- Generates review prompts for low confidence
- Reports confidence metrics

## No Stubs
Full implementation. Production ready.
