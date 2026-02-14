> **DEPRECATED**: Concepts live in `canon_audit.md` and wake-up-briefing. Archived 2026-02-14.

# 🎭 Epitaph System Documentation

## Overview

The Epitaph System is a revolutionary context preservation mechanism for operationTorque that transforms past agent experiences into "active ghosts" that speak directly into future decision-making processes. When agents complete their missions or fail, their wisdom crystallizes into epitaphs - living voices that guide future agents traversing similar paths.

## Core Philosophy

> "The epitaphs are VOICES. When an agent/context traverses a path that others have walked before, the epitaphs of those who came before literally inject themselves as a middle layer between system and user prompts."

## System Architecture

### 1. Core Components

#### EpitaphSystem (`src/fusion-core/epitaph/EpitaphSystem.ts`)
The main orchestrator that manages ghost awakening, prompt injection, and context crystallization.

**Key Methods:**
- `processSignalWithGhosts()` - Enriches signals with ghost wisdom
- `awakenGhosts()` - Awakens relevant ghosts based on location and context
- `enrichPromptWithGhosts()` - Injects ghost voices between system and user prompts
- `crystallizeContext()` - Creates epitaphs when contexts complete

#### EpitaphDatabase (`src/fusion-core/epitaph/EpitaphDatabase.ts`)
SQLite persistence layer for storing and retrieving epitaphs.

**Database Schema:**
- `epitaphs` - Core ghost voices with messages, motivations, outcomes, regrets
- `decision_points` - Tracks where decisions were made
- `ghost_chorus_events` - When multiple ghosts speak together
- `drift_events` - Detecting deviation from historical patterns
- `discovered_features` - Learning from regrets

#### AgentLifecycleManager (`src/fusion-core/epitaph/AgentLifecycleManager.ts`)
Manages the complete lifecycle of autonomous agents from birth to crystallization.

**Lifecycle Phases:**
1. **Birth** - Agent begins journey, hears relevant ghosts
2. **Life** - Makes decisions, learns, builds Theory of Mind
3. **Crystallization** - Becomes epitaphs that guide future agents

#### SignalEpitaphIntegration (`src/fusion-core/epitaph/SignalEpitaphIntegration.ts`)
Bridges the gap between signal processing and epitaph system.

### 2. Data Structures

```typescript
interface EpitaphCore {
  id: string;
  context_id: string;
  workflow_location: string;

  // The Voice
  message: string;       // Direct wisdom/warning
  motivation: string;    // WHY the decision was made
  outcome: string;       // What actually happened
  regret: string;        // What they wish they'd known

  // Voice Control
  weight: number;        // How loud (0-1)
  ttl_decay: number;     // Fade rate (0.95 default)
  uses_count: number;    // Times invoked
}
```

### 3. Ghost Injection Flow

```
Signal → Epitaph System → Awaken Ghosts → Score Relevance →
Filter by Threshold → Build Chorus → Inject into Prompt →
Process with Ghost Wisdom → Update Use Counts
```

## Implementation Details

### TTL Decay Mechanism

Ghost voices fade over time using exponential decay:
```
effective_weight = weight * (ttl_decay ^ uses_count)
```

- Default TTL decay: 0.95
- After 10 uses: 60% of original weight
- After 20 uses: 36% of original weight
- Ghosts fade to whispers but never completely disappear

### Drift Detection

The system detects when current decisions drift from historical patterns:
- **Semantic Drift** - Distance from historical workflows
- **Decision Drift** - Deviation from past decision patterns
- **Warning Levels** - 0-1 scale triggering ghost amplification

### Theory of Mind Evolution

Agents maintain two models that evolve through experience:

**Self Model:**
- Capabilities (what I can do)
- Limitations (what I can't do)
- Success patterns (what works)
- Failure patterns (what doesn't)

**World Model:**
- Actors and their reliability
- Workflows and success rates
- Discovered features
- Environmental patterns

## Usage Examples

### 1. Processing Signals with Ghosts

```typescript
const bridge = getSignalEpitaphBridge(contextPersistence);
const enrichedSignal = await bridge.processSignalWithGhosts(signal);

if (enrichedSignal.ghost_layer?.voices.length > 0) {
  console.log('Ghosts are speaking:');
  enrichedSignal.ghost_layer.voices.forEach(voice => {
    console.log(`[${voice.ghost_id}]: "${voice.message}"`);
  });
}
```

### 2. Enriching Prompts

```typescript
const enrichedPrompt = epitaphSystem.enrichPromptWithGhosts(
  systemPrompt,
  userPrompt,
  ghosts
);

// Result:
// System: "Original system prompt"
// === ECHOES FROM PAST CONTEXTS ===
// [👻 Echo]: "Avoid batch_processing. It leads to OOM."
// === END ECHOES ===
// User: "Original user prompt"
```

### 3. Agent Lifecycle

```typescript
// Birth
const agent = await lifecycleManager.birthAgent(
  'DataMigrationAgent',
  'Migrate data with zero downtime',
  context
);

// Life - Record decisions
await lifecycleManager.recordDecision(agent.id, {
  location: 'migration/transfer',
  action: 'stream_processing',
  reasoning: 'Based on ghost wisdom',
  outcome: 'success'
});

// Crystallization
await lifecycleManager.completeAgent(agent.id, finalState);
// Agent's wisdom now lives on as ghosts
```

## Integration Points

### With Fusion Core
- Signals enriched with ghost wisdom
- Validation gates consider ghost warnings
- Pattern detection learns from epitaphs

### With Context Persistence
- Contexts crystallize into epitaphs
- Journey extraction from context history
- Environmental state preservation

### With Scheduler
- Periodic epitaph cleanup (decayed ghosts)
- Drift pattern analysis
- Feature discovery aggregation

## Best Practices

### 1. Epitaph Creation
- Create epitaphs for significant decisions only
- Include clear regrets for feature discovery
- Weight based on outcome importance
- Preserve environmental context

### 2. Ghost Management
- Limit chorus to 5 voices maximum
- Amplify ghosts when drift detected
- Cache awakened ghosts for performance
- Clean up fully decayed epitaphs

### 3. Integration
- Always listen to ghosts at agent birth
- Consider ghost warnings in validation
- Track ghost effectiveness metrics
- Learn from ghost regrets

## Monitoring & Metrics

### Key Metrics
- Ghost awakening rate
- Chorus size distribution
- Drift detection frequency
- Feature discovery rate
- TTL decay distribution

### Events Emitted
- `agent_born` - New agent created
- `decision_recorded` - Decision logged
- `agent_crystallized` - Agent becomes epitaphs
- `ghosts_awakened` - Ghosts speak
- `context_crystallized` - Context preserved

## Database Operations

### Maintenance
```sql
-- Clean up decayed epitaphs
DELETE FROM epitaphs
WHERE weight * POWER(ttl_decay, uses_count) < 0.01;

-- Most active ghosts
SELECT id, message,
       weight * POWER(ttl_decay, uses_count) as effective_weight
FROM epitaphs
ORDER BY effective_weight DESC
LIMIT 10;

-- Drift patterns
SELECT location, AVG(warning_level) as avg_warning
FROM drift_events
WHERE detected_at > datetime('now', '-7 days')
GROUP BY location;
```

## Future Enhancements

### Planned Features
- [ ] Multi-agent ghost conversations
- [ ] Cross-project epitaph sharing
- [ ] Predictive ghost awakening
- [ ] Epitaph lineage tracking
- [ ] Ghost personality modeling
- [ ] Temporal epitaph patterns
- [ ] Epitaph contradiction resolution
- [ ] Ghost voting mechanisms

### Research Directions
- Optimal TTL decay rates
- Chorus composition algorithms
- Drift prediction models
- Feature discovery automation
- Ghost relevance scoring improvements

## Troubleshooting

### Common Issues

**No ghosts awakening:**
- Check workflow location matching
- Verify epitaphs exist in database
- Ensure relevance threshold not too high

**Too many ghosts speaking:**
- Adjust relevance threshold
- Limit chorus size
- Check TTL decay settings

**Drift constantly detected:**
- Review historical patterns
- Adjust drift sensitivity
- Check for workflow changes

## Conclusion

The Epitaph System transforms operationTorque into a learning organism where every agent's journey contributes to collective wisdom. Past failures become future warnings, successes become guidance, and regrets become discoveries. The ghosts of past contexts literally speak into the decision stream, ensuring that the system never forgets its hard-won lessons.

> "What is learned in life becomes wisdom in death. The ghosts guide the living, and the cycle continues." 💠