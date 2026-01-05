#!/bin/bash

# operationTorque Warp Automation
# Opens Warp terminal and executes Claude with autonomous workflow

set -e

OPERATION_TORQUE_DIR="/Users/breydentaylor/operationTorque"
LOG_DIR="$OPERATION_TORQUE_DIR/autonomous-agent/logs"

# Function to get latest workflow prompt
get_latest_workflow() {
    ls -t "$LOG_DIR"/workflow-prompt-*.md 2>/dev/null | head -1
}

# Check if there's a workflow to execute
WORKFLOW_FILE=$(get_latest_workflow)

if [ -z "$WORKFLOW_FILE" ]; then
    echo "No pending workflow found"
    exit 0
fi

echo "Found workflow: $WORKFLOW_FILE"

# Open Warp (if not already open)
if ! pgrep -x "Warp" > /dev/null; then
    echo "Opening Warp..."
    open -a Warp
    sleep 2
fi

# Use AppleScript to interact with Warp
osascript <<EOF
tell application "Warp"
    activate
    delay 1

    -- Create new tab or window
    tell application "System Events"
        keystroke "t" using {command down}
        delay 0.5

        -- Navigate to operationTorque directory
        keystroke "cd $OPERATION_TORQUE_DIR"
        keystroke return
        delay 0.5

        -- Check git status
        keystroke "git status"
        keystroke return
        delay 1

        -- Run Claude with workflow prompt
        keystroke "claude --dangerously-skip-permissions < $WORKFLOW_FILE"
        keystroke return
    end tell
end tell
EOF

echo "Warp automation complete"
