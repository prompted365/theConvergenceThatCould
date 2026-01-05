# Task: Implement Weekly Meta-Learning Analyzer

## Objective
Build production system that analyzes audit feedback and calculates accuracy metrics over 7-day windows. Proposes pattern weight adjustments and anchor refinements.

## Location
`/Users/breydentaylor/operationTorque/src/webhook/meta-learning.ts`

## Requirements

### 1. Weekly Analysis Function
```typescript
interface WeeklyAnalysis {
  period: { start: string; end: string };
  signals_processed: number;
  claude_audits: number;
  accuracy_by_category: {
    content_vectors: number;
    mission_alignment: number;
    actor_assessment: number;
    pattern_prediction: number;
    routing: number;
  };
  systematic_errors: Array<{
    pattern: string;
    frequency: number;
    recommendation: string;
  }>;
  proposed_adjustments: Array<{
    type: string;
    current_value: any;
    proposed_value: any;
    reasoning: string;
  }>;
}
```

### 2. Load Feedback Data
Read from `audit-logs/feedback-database.jsonl` (last 7 days)

### 3. Calculate Category Accuracy
- Group feedback by category
- Calculate avg accuracy per category
- Identify categories < 85% threshold

### 4. Detect Systematic Errors
Find patterns that appear 3+ times:
- "governance urgency underestimated"
- "missing implicit threats"
- "actor reliability miscalculated"

### 5. Propose Adjustments
Based on errors, generate:
- Pattern weight changes
- Mission anchor keyword additions
- Urgency threshold adjustments
- Confidence gate modifications

### 6. Generate Meta-Learning Prompt
Create markdown file in `audit-logs/meta-learning/weekly-YYYY-MM-DD.md` with:
- Analysis summary
- Accuracy scores
- Systematic errors
- Proposed adjustments
- Approval workflow

## Integration Points
- Reads: `audit-logs/feedback-database.jsonl`
- Reads: `audit-logs/audit-database.jsonl`
- Writes: `audit-logs/meta-learning/weekly-*.md`
- Exports: `async function generateWeeklyAnalysis(): Promise<WeeklyAnalysis>`

## Success Criteria
- Analyzes all audits from last 7 days
- Calculates accurate category scores
- Detects 3+ occurrence patterns
- Proposes concrete adjustments
- Generates actionable prompt

## No Stubs
Full implementation. Production ready.
