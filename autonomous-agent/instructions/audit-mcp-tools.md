# Task: Create Audit MCP Tools

## Objective
Add MCP tools for Claude to interact with audit system: submit audits, view pending, get accuracy stats.

## Location
Update `/Users/breydentaylor/operationTorque/src/tools/meeting-tools.ts`

## Requirements

### 1. Tool: getPendingAudits
```typescript
this.mcpServer.tool(
  "getPendingAudits",
  {
    limit: z.number().optional().default(10)
  },
  async (args) => {
    // Get pending audit records
    // Return formatted list with signal IDs and wake reasons
  }
);
```

Returns:
```json
{
  "pending_audits": [
    {
      "signal_id": "...",
      "created_at": "...",
      "wake_reason": "Governance opportunity",
      "automated_urgency": "high",
      "participants": ["..."]
    }
  ],
  "total": 5
}
```

### 2. Tool: getAuditPrompt
```typescript
this.mcpServer.tool(
  "getAuditPrompt",
  {
    signalId: z.string()
  },
  async (args) => {
    // Read audit prompt markdown file
    // Return full prompt content
  }
);
```

Returns the generated audit prompt markdown.

### 3. Tool: submitAudit
```typescript
this.mcpServer.tool(
  "submitAudit",
  {
    signalId: z.string(),
    corrections: z.object({
      content_vectors: z.object({ ... }).optional(),
      mission_alignment: z.object({ ... }).optional(),
      actor_assessment: z.record(z.any()).optional(),
      routing: z.object({ ... }).optional()
    }),
    audit_scores: z.object({
      content_vectors_accuracy: z.number(),
      mission_alignment_accuracy: z.number(),
      actor_assessment_accuracy: z.number(),
      pattern_prediction_accuracy: z.number(),
      routing_accuracy: z.number()
    }),
    strategic_analysis: z.string(),
    learning_feedback: z.array(z.string())
  },
  async (args) => {
    // Calculate overall accuracy
    // Submit to audit system
    // Return confirmation
  }
);
```

### 4. Tool: getAuditStats
```typescript
this.mcpServer.tool(
  "getAuditStats",
  {},
  async () => {
    // Get audit system statistics
    // Return accuracy by category, pending count, etc.
  }
);
```

### 5. Tool: getMetaLearningReport
```typescript
this.mcpServer.tool(
  "getMetaLearningReport",
  {
    days: z.number().optional().default(7)
  },
  async (args) => {
    // Generate meta-learning analysis
    // Return systematic errors, proposed adjustments
  }
);
```

### 6. Tool: approveAdjustments
```typescript
this.mcpServer.tool(
  "approveAdjustments",
  {
    adjustments: z.array(z.object({
      type: z.string(),
      approved: z.boolean(),
      modified_value: z.any().optional()
    }))
  },
  async (args) => {
    // Apply approved pattern weight changes
    // Update mission anchor keywords
    // Adjust confidence thresholds
  }
);
```

## Integration
All tools must:
- Import and use `getAuditSystem()`
- Handle errors gracefully
- Return structured JSON
- Log actions

Add to existing `registerFusionCoreTools()` method.

## Success Criteria
- 6 new MCP tools registered
- Full CRUD on audit system
- Proper error handling
- Type-safe with Zod schemas

## No Stubs
Full implementation. Production ready.
