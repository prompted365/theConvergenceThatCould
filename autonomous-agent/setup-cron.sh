#!/bin/bash

# operationTorque Autonomous Agent Cron Setup
# Sets up periodic execution via launchd (macOS)

set -e

PLIST_DIR="$HOME/Library/LaunchAgents"
PLIST_NAME="com.operationtorque.autonomous-agent"
PLIST_FILE="$PLIST_DIR/$PLIST_NAME.plist"

OPERATION_TORQUE_DIR="/Users/breydentaylor/operationTorque"
WORKFLOW_SCRIPT="$OPERATION_TORQUE_DIR/autonomous-agent/cron-workflow.sh"
PYTHON_SCRIPT="$OPERATION_TORQUE_DIR/autonomous-agent/autonomous-processor.py"

echo "=== operationTorque Autonomous Agent Setup ==="
echo

# Ensure scripts are executable
chmod +x "$WORKFLOW_SCRIPT"
chmod +x "$PYTHON_SCRIPT"

# Create launchd plist
cat > "$PLIST_FILE" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>$PLIST_NAME</string>

    <key>ProgramArguments</key>
    <array>
        <string>$PYTHON_SCRIPT</string>
    </array>

    <key>WorkingDirectory</key>
    <string>$OPERATION_TORQUE_DIR</string>

    <key>StandardOutPath</key>
    <string>$OPERATION_TORQUE_DIR/autonomous-agent/logs/stdout.log</string>

    <key>StandardErrorPath</key>
    <string>$OPERATION_TORQUE_DIR/autonomous-agent/logs/stderr.log</string>

    <key>StartInterval</key>
    <integer>900</integer> <!-- Run every 15 minutes -->

    <key>RunAtLoad</key>
    <true/>

    <key>KeepAlive</key>
    <false/>

    <key>EnvironmentVariables</key>
    <dict>
        <key>PATH</key>
        <string>/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin</string>
    </dict>
</dict>
</plist>
EOF

echo "Created launchd plist: $PLIST_FILE"

# Load the launchd job
if launchctl list | grep -q "$PLIST_NAME"; then
    echo "Unloading existing agent..."
    launchctl unload "$PLIST_FILE" 2>/dev/null || true
fi

echo "Loading agent..."
launchctl load "$PLIST_FILE"

echo
echo "✓ operationTorque Autonomous Agent configured"
echo "  Runs every 15 minutes"
echo "  Logs: $OPERATION_TORQUE_DIR/autonomous-agent/logs/"
echo
echo "Control commands:"
echo "  Stop:  launchctl unload $PLIST_FILE"
echo "  Start: launchctl load $PLIST_FILE"
echo "  View:  launchctl list | grep operationtorque"
echo
echo "Manual run:"
echo "  $PYTHON_SCRIPT"
