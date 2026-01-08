#!/bin/bash

###############################################################################
# EESystem Podcast Cron Job Installer
#
# This script helps install the weekly RSS sync cron job
###############################################################################

set -e

readonly SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
readonly CRON_SCRIPT="${SCRIPT_DIR}/eesystem-weekly.sh"
readonly CRON_SCHEDULE="0 10 * * 4"

echo "========================================"
echo "EESystem Cron Job Installer"
echo "========================================"
echo ""

# Check if script exists
if [ ! -f "${CRON_SCRIPT}" ]; then
    echo "ERROR: Cron script not found at ${CRON_SCRIPT}"
    exit 1
fi

# Make script executable
echo "Making cron script executable..."
chmod +x "${CRON_SCRIPT}"
echo "✓ Script is executable"
echo ""

# Check if cron job already exists
echo "Checking for existing cron job..."
if crontab -l 2>/dev/null | grep -q "eesystem-weekly.sh"; then
    echo "⚠ Cron job already exists!"
    echo ""
    echo "Current cron entry:"
    crontab -l | grep "eesystem-weekly.sh"
    echo ""
    read -p "Do you want to replace it? (y/N): " -n 1 -r
    echo ""

    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        echo "Installation cancelled."
        exit 0
    fi

    # Remove existing entry
    crontab -l | grep -v "eesystem-weekly.sh" | crontab -
    echo "✓ Removed existing cron job"
fi

# Add new cron job
echo ""
echo "Installing cron job..."
echo "Schedule: Every Thursday at 10:00 AM"
echo "Command: ${CRON_SCRIPT}"
echo ""

(crontab -l 2>/dev/null; echo "# EESystem Podcast Weekly RSS Sync - Every Thursday at 10 AM"; echo "${CRON_SCHEDULE} ${CRON_SCRIPT}") | crontab -

echo "✓ Cron job installed successfully!"
echo ""

# Verify installation
echo "Verifying installation..."
if crontab -l | grep -q "eesystem-weekly.sh"; then
    echo "✓ Cron job verified"
    echo ""
    echo "Current crontab entry:"
    echo "----------------------------------------"
    crontab -l | grep -A1 "EESystem"
    echo "----------------------------------------"
else
    echo "✗ Verification failed"
    exit 1
fi

# Test script
echo ""
read -p "Do you want to test the script now? (y/N): " -n 1 -r
echo ""

if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo ""
    echo "Running test..."
    echo "========================================"
    "${CRON_SCRIPT}"
fi

echo ""
echo "========================================"
echo "Installation Complete!"
echo "========================================"
echo ""
echo "Next steps:"
echo "  1. Monitor logs: tail -f ${SCRIPT_DIR}/../logs/eesystem-cron.log"
echo "  2. Check cron: crontab -l"
echo "  3. View README: cat ${SCRIPT_DIR}/README.md"
echo ""
echo "The script will run every Thursday at 10:00 AM"
echo ""
