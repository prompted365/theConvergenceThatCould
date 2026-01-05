#!/bin/bash

# Install operationTorque Webhook Server as macOS service via launchd

set -e

PLIST_DIR="$HOME/Library/LaunchAgents"
PLIST_NAME="com.operationtorque.webhook-server"
PLIST_FILE="$PLIST_DIR/$PLIST_NAME.plist"

PROJECT_DIR="/Users/breydentaylor/operationTorque"
WEBHOOK_SCRIPT="$PROJECT_DIR/scripts/start-webhook-server.sh"

echo "=== operationTorque Webhook Service Setup ==="
echo

# Ensure script is executable
chmod +x "$WEBHOOK_SCRIPT"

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
        <string>$WEBHOOK_SCRIPT</string>
    </array>

    <key>WorkingDirectory</key>
    <string>$PROJECT_DIR</string>

    <key>StandardOutPath</key>
    <string>$PROJECT_DIR/webhook-logs/service-stdout.log</string>

    <key>StandardErrorPath</key>
    <string>$PROJECT_DIR/webhook-logs/service-stderr.log</string>

    <key>RunAtLoad</key>
    <true/>

    <key>KeepAlive</key>
    <true/>

    <key>EnvironmentVariables</key>
    <dict>
        <key>PATH</key>
        <string>/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin</string>
        <key>NODE_ENV</key>
        <string>production</string>
    </dict>
</dict>
</plist>
EOF

echo "Created launchd plist: $PLIST_FILE"

# Load the service
if launchctl list | grep -q "$PLIST_NAME"; then
    echo "Unloading existing service..."
    launchctl unload "$PLIST_FILE" 2>/dev/null || true
fi

echo "Loading webhook service..."
launchctl load "$PLIST_FILE"

echo
echo "✓ operationTorque Webhook Server installed as service"
echo "  Runs automatically on startup"
echo "  Logs: $PROJECT_DIR/webhook-logs/"
echo
echo "Control commands:"
echo "  Stop:  launchctl unload $PLIST_FILE"
echo "  Start: launchctl load $PLIST_FILE"
echo "  View:  launchctl list | grep operationtorque"
echo
echo "Service health check:"
echo "  curl http://localhost:3000/health"
