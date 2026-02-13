> **Note:** This processor has been superseded by Agent Zero (Manor Superintendent)
> at `vendor/agent-zero/`. Kept as lightweight fallback reference.

# operationTorque Autonomous Agent

Autonomous processing system for signal queue management and learning optimization.

## Overview

The autonomous agent runs periodically to:
1. Check signal processing queue status
2. Evaluate urgency and action requirements
3. Generate autonomous workflow prompts
4. Execute signal processing via MCP tools
5. Learn from processing accuracy
6. Model stakeholder behavior (Theory of Mind)
7. Optimize mission anchor calibration

## North Star: Accurate Simulation

- **Zero hallucinations**: All statements grounded in logged data
- **Explicit uncertainty**: Confidence scores on all predictions
- **Verifiable claims**: Every assertion can be traced to source signals
- **Self-calibrating**: Patterns auto-adjust based on prediction accuracy

## Components

### 1. `cron-workflow.sh`
Shell script that:
- Checks git status
- Queries fusion core queue statistics
- Evaluates urgency
- Generates workflow prompts
- Triggers notifications if needed

### 2. `autonomous-processor.py`
Python agent that:
- Loads agent state and history
- Checks queue via Node/MCP
- Generates structured workflow prompts
- Maintains Theory of Mind model
- Logs learning optimization events

### 3. `warp-automation.sh`
Warp terminal automation:
- Opens Warp tab
- Navigates to operationTorque
- Executes Claude with workflow prompt
- Non-blocking keyboard input

### 4. `setup-cron.sh`
Installation script:
- Creates launchd plist
- Configures 15-minute interval
- Sets up logging

## Installation

```bash
cd /Users/breydentaylor/operationTorque/autonomous-agent
chmod +x setup-cron.sh
./setup-cron.sh
```

This installs the agent as a launchd service that runs every 15 minutes.

## Manual Execution

```bash
# Run Python agent directly
python3 autonomous-processor.py

# Run bash workflow
./cron-workflow.sh

# Trigger Warp automation
./warp-automation.sh
```

## Urgency Levels

- **immediate**: Immediate alerts pending (threats, critical blockers)
- **high**: >10 daily digest items pending
- **medium**: >5 daily items or verification required
- **low**: <5 pending items
- **none**: Queue empty

## Workflow Tasks

### Operative Responsibilities
1. Process signal queue (batch 20)
2. Generate daily/weekly digests
3. Route signals to appropriate action queues
4. Update actor authority graph
5. Track commitment verification

### Meta-Operative Responsibilities
1. Analyze processing accuracy (last 7 days)
2. Calibrate pattern prediction weights
3. Propose mission anchor refinements
4. Identify systematic false positives/negatives
5. Optimize governance phase alignment

### Theory of Mind Mechanics
1. Map actor relationship networks
2. Predict stakeholder next actions
3. Model reliability based on history
4. Identify coordination opportunities
5. Simulate governance pathway progression

## Logs

```
autonomous-agent/logs/
├── workflow-YYYYMMDD-HHMMSS.log    # Daily workflow logs
├── agent-state.json                # Current agent state
├── learning-optimization.jsonl     # Learning history
├── theory-of-mind-model.json       # Actor behavior model
├── stdout.log                      # Standard output
└── stderr.log                      # Error output
```

## State Files

### `agent-state.json`
```json
{
  "last_run": "2026-01-04T23:00:00Z",
  "queue_stats": { ... },
  "needs_action": true,
  "urgency": "high"
}
```

### `theory-of-mind-model.json`
```json
{
  "actors": {
    "actor_id": {
      "predicted_behaviors": [...],
      "reliability_pattern": "...",
      "influence_network": [...]
    }
  },
  "relationships": { ... },
  "predictions": { ... }
}
```

### `learning-optimization.jsonl`
JSONL format (one event per line):
```json
{"timestamp": "...", "type": "workflow_generated", "urgency": "high", "queue_stats": {...}}
{"timestamp": "...", "type": "pattern_calibrated", "pattern_id": "...", "new_weight": 0.85}
{"timestamp": "...", "type": "anchor_refined", "phase": "governance", "reason": "..."}
```

## Control

```bash
# Stop agent
launchctl unload ~/Library/LaunchAgents/com.operationtorque.autonomous-agent.plist

# Start agent
launchctl load ~/Library/LaunchAgents/com.operationtorque.autonomous-agent.plist

# Check status
launchctl list | grep operationtorque

# View logs
tail -f autonomous-agent/logs/stdout.log
```

## Integration with Fusion Core

The agent uses the following MCP tools:
- `fusionStats`: Get queue statistics
- `processQueue`: Batch process signals
- `generateDailyDigest`: Create daily summary
- `generateWeeklyDigest`: Create weekly analysis

## Non-Blocking Design

The agent is designed to run transparently without interfering with user work:
1. Locks prevent concurrent execution
2. Notifications only for urgent items
3. Warp automation allows user keyboard input
4. Quick execution (<5 minutes typical)

## Learning Optimization Loop

1. **Data Collection**: Log all processing decisions with outcomes
2. **Accuracy Measurement**: Compare predictions to verified outcomes
3. **Pattern Calibration**: Adjust weights based on accuracy
4. **Anchor Refinement**: Propose mission anchor updates if needed
5. **Meta-Analysis**: Weekly review of systematic biases

Target accuracy thresholds:
- **Threat detection**: >90% (false negatives unacceptable)
- **Timeline commitments**: >70% (actor reliability varies)
- **Resource promises**: >60% (often aspirational)
- **Blocker severity**: >80% (impacts planning)

## Mission Alignment

All agent activities evaluated against Year 4 objectives:
- **Governance**: Distance to governance indicators
- **Enterprise**: Consolidation progress tracking
- **Defense**: Meaning preservation actions
- **Business**: Foundation maintenance (lower priority)

## Security

- No external network calls (except MeetGeek MCP)
- All data stored locally
- Git repository for version control
- Transparent logging of all decisions

## Roadmap

- [ ] Slack integration for notifications
- [ ] Email digest delivery
- [ ] LLM integration for semantic analysis
- [ ] Automated git commits for agent actions
- [ ] Dashboard UI for agent status
- [ ] Predictive scheduling based on stakeholder patterns
