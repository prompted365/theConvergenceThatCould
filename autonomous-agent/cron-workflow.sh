#!/bin/bash

# operationTorque Autonomous Agent Workflow
# Runs periodically to process signal queue and optimize learning

set -e

OPERATION_TORQUE_DIR="/Users/breydentaylor/operationTorque"
LOG_DIR="$OPERATION_TORQUE_DIR/autonomous-agent/logs"
WORKFLOW_LOG="$LOG_DIR/workflow-$(date +%Y-%m-%d).log"
STATE_FILE="$LOG_DIR/agent-state.json"

# Ensure log directory exists
mkdir -p "$LOG_DIR"

# Logging function
log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a "$WORKFLOW_LOG"
}

# Check if already running
LOCK_FILE="/tmp/operationTorque.lock"
if [ -f "$LOCK_FILE" ]; then
    log "Agent already running (lock file exists), exiting"
    exit 0
fi

# Create lock file
touch "$LOCK_FILE"
trap "rm -f $LOCK_FILE" EXIT

log "=== operationTorque Autonomous Agent Starting ==="

# Navigate to operationTorque directory
cd "$OPERATION_TORQUE_DIR"

# Check git status
log "Checking git status..."
GIT_STATUS=$(git status --porcelain)

if [ -n "$GIT_STATUS" ]; then
    log "Git changes detected:"
    echo "$GIT_STATUS" | tee -a "$WORKFLOW_LOG"
fi

# Check processing queue length
log "Checking processing queue..."

# Use Node to run a quick MCP check
QUEUE_CHECK=$(cat <<'EOF'
const { getFusionCore } = require('./dist/fusion-core/index.js');
(async () => {
    try {
        const fusion = await getFusionCore();
        const stats = await fusion.getStats();
        console.log(JSON.stringify(stats));
    } catch (error) {
        console.log(JSON.stringify({ error: error.message }));
    }
})();
EOF
)

QUEUE_STATS=$(node -e "$QUEUE_CHECK" 2>/dev/null || echo '{"error": "failed to check queue"}')
log "Queue stats: $QUEUE_STATS"

# Extract pending actions count
PENDING_IMMEDIATE=$(echo "$QUEUE_STATS" | grep -o '"immediate_pending":[0-9]*' | cut -d: -f2 || echo "0")
PENDING_DAILY=$(echo "$QUEUE_STATS" | grep -o '"daily_pending":[0-9]*' | cut -d: -f2 || echo "0")

log "Pending immediate: $PENDING_IMMEDIATE, daily: $PENDING_DAILY"

# Determine if action needed
NEEDS_ACTION=false
URGENCY="low"

if [ "$PENDING_IMMEDIATE" -gt 0 ]; then
    NEEDS_ACTION=true
    URGENCY="immediate"
    log "⚠️  IMMEDIATE ACTIONS REQUIRED: $PENDING_IMMEDIATE signals"
elif [ "$PENDING_DAILY" -gt 5 ]; then
    NEEDS_ACTION=true
    URGENCY="high"
    log "High priority: $PENDING_DAILY daily actions pending"
elif [ "$PENDING_DAILY" -gt 0 ]; then
    NEEDS_ACTION=true
    URGENCY="medium"
    log "Medium priority: $PENDING_DAILY daily actions pending"
fi

# Update agent state
cat > "$STATE_FILE" <<EOF
{
  "last_run": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "queue_stats": $QUEUE_STATS,
  "needs_action": $NEEDS_ACTION,
  "urgency": "$URGENCY",
  "git_changes": $([ -n "$GIT_STATUS" ] && echo "true" || echo "false")
}
EOF

# If action needed, prepare workflow instructions
if [ "$NEEDS_ACTION" = true ]; then
    log "Preparing autonomous workflow execution..."

    # Generate workflow prompt
    WORKFLOW_PROMPT=$(cat <<'WORKFLOW_EOF'
# operationTorque Autonomous Processing Workflow

## Current State
- Pending Immediate Signals: ${PENDING_IMMEDIATE}
- Pending Daily Signals: ${PENDING_DAILY}
- Urgency Level: ${URGENCY}

## Mission Context
Year 4/4: Business → Enterprise → Governance
North Star: Defend meaning through accurate signal processing

## Autonomous Tasks

### 1. Process Signal Queue
Use MCP tool: `processQueue` with limit=20
- Extract commitments, threats, blockers, resources
- Evaluate against mission anchors
- Route to appropriate action queues

### 2. Generate Daily Digest
Use MCP tool: `generateDailyDigest`
- Summarize today's high-signal events
- Identify mission progress indicators
- Flag urgent items for review

### 3. Actor Graph Analysis
- Review newly identified actors
- Update authority domains based on signals
- Calibrate reliability ratios

### 4. Pattern Calibration
- Check pattern prediction accuracy
- Adjust weights for stale patterns
- Identify emerging patterns

### 5. Meta-Operative: Learning Optimization
- Analyze processing accuracy over last 7 days
- Identify false positives/negatives in signal classification
- Propose anchor refinements for governance phase

### 6. Theory of Mind: Stakeholder Modeling
- Map actor relationships and influence networks
- Predict likely next actions based on historical patterns
- Identify potential coordination opportunities

## Output Requirements
1. Structured summary of actions taken
2. Key insights discovered (max 3)
3. Recommended next steps for human review
4. Confidence scores on predictions made

## Constraints
- Non-blocking: Allow user keyboard input at any time
- Transparent: Log all decisions to fusion-core/logs
- Accurate: No hallucinations - only data-grounded statements
- Efficient: Complete within 5 minutes

Execute this workflow autonomously and report results.
WORKFLOW_EOF
)

    # Expand variables in workflow prompt
    WORKFLOW_PROMPT=$(echo "$WORKFLOW_PROMPT" | envsubst)

    # Write workflow prompt to file for Claude to pick up
    WORKFLOW_FILE="$LOG_DIR/workflow-prompt-$(date +%Y%m%d-%H%M%S).md"
    echo "$WORKFLOW_PROMPT" > "$WORKFLOW_FILE"

    log "Workflow prompt written to: $WORKFLOW_FILE"

    # Here's where we would trigger Warp + Claude
    # For now, log the instruction
    log "📋 Workflow ready for execution"
    log "Next: Open Warp and run: claude --dangerously-skip-permissions < $WORKFLOW_FILE"

    # Optional: Send notification
    # This could trigger a macOS notification, Slack message, etc.
    if command -v osascript &> /dev/null; then
        osascript -e "display notification \"$PENDING_IMMEDIATE immediate, $PENDING_DAILY daily signals pending\" with title \"operationTorque Agent\" subtitle \"$URGENCY Priority\""
    fi
else
    log "No urgent actions needed, queue processing on schedule"
fi

log "=== operationTorque Autonomous Agent Complete ==="
