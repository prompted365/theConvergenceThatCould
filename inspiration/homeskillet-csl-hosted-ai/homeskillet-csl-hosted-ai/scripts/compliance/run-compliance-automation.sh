#!/bin/bash
#
# Ubiquity Harpoon Compliance Automation Runner
# Orchestrates all compliance automation tasks
#

set -euo pipefail

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/../.." && pwd)"
LOG_DIR="${ROOT_DIR}/logs/compliance"
REPORT_DIR="${ROOT_DIR}/reports/compliance"

# Create directories if they don't exist
mkdir -p "${LOG_DIR}"
mkdir -p "${REPORT_DIR}"

# Log file
LOG_FILE="${LOG_DIR}/compliance_automation_$(date +%Y%m%d_%H%M%S).log"

# Function to log messages
log() {
    echo "[$(date +'%Y-%m-%d %H:%M:%S')] $1" | tee -a "${LOG_FILE}"
}

# Function to print colored output
print_status() {
    local status=$1
    local message=$2
    
    case ${status} in
        "success")
            echo -e "${GREEN}✓${NC} ${message}"
            ;;
        "error")
            echo -e "${RED}✗${NC} ${message}"
            ;;
        "warning")
            echo -e "${YELLOW}⚠${NC} ${message}"
            ;;
        "info")
            echo -e "${BLUE}ℹ${NC} ${message}"
            ;;
    esac
}

# Function to run a compliance task
run_task() {
    local task_name=$1
    local command=$2
    
    log "Starting task: ${task_name}"
    print_status "info" "Running ${task_name}..."
    
    if eval "${command}" >> "${LOG_FILE}" 2>&1; then
        print_status "success" "${task_name} completed successfully"
        log "Task completed: ${task_name}"
        return 0
    else
        print_status "error" "${task_name} failed"
        log "Task failed: ${task_name}"
        return 1
    fi
}

# Main execution
echo "======================================"
echo "Ubiquity Harpoon Compliance Automation"
echo "======================================"
echo ""

log "Starting compliance automation run"

# Check Python environment
print_status "info" "Checking Python environment..."
if ! command -v python3 &> /dev/null; then
    print_status "error" "Python 3 is not installed"
    exit 1
fi

# Run compliance scanner
if [[ "$1" == "scan" ]] || [[ "$1" == "all" ]]; then
    run_task "Compliance Scanner" "python3 ${SCRIPT_DIR}/compliance-scanner.py --output-file ${REPORT_DIR}/compliance_scan_$(date +%Y%m%d).json"
fi

# Generate audit trails
if [[ "$1" == "audit" ]] || [[ "$1" == "all" ]]; then
    run_task "Audit Trail Generator" "python3 ${SCRIPT_DIR}/audit-trail-generator.py"
fi

# Generate policy templates
if [[ "$1" == "policies" ]] || [[ "$1" == "all" ]]; then
    run_task "Policy Template Generator" "python3 ${SCRIPT_DIR}/generate-policy-templates.py --output-dir ${ROOT_DIR}/policies/templates"
fi

# Run daily compliance checks
if [[ "$1" == "daily" ]] || [[ "$1" == "all" ]]; then
    print_status "info" "Running daily compliance checks..."
    
    # SOC2 daily check
    run_task "SOC2 Daily Check" "${SCRIPT_DIR}/soc2-daily-compliance-check.sh"
    
    # HIPAA daily check
    run_task "HIPAA Daily Check" "${SCRIPT_DIR}/hipaa-daily-compliance-check.sh"
    
    # GDPR compliance scan
    run_task "GDPR Compliance Scan" "${SCRIPT_DIR}/gdpr-compliance-scan.sh"
    
    # PCI compliance check
    run_task "PCI Compliance Check" "${SCRIPT_DIR}/pci-compliance-check.sh"
fi

# Generate compliance report
if [[ "$1" == "report" ]] || [[ "$1" == "all" ]]; then
    print_status "info" "Generating compliance reports..."
    
    # Collect all metrics
    run_task "Metrics Collection" "python3 ${SCRIPT_DIR}/collect-compliance-metrics.py"
    
    # Generate executive report
    run_task "Executive Report" "python3 ${SCRIPT_DIR}/generate-executive-report.py --output ${REPORT_DIR}/executive_report_$(date +%Y%m%d).pdf"
fi

# Start compliance dashboard
if [[ "$1" == "dashboard" ]]; then
    print_status "info" "Starting compliance dashboard..."
    python3 "${SCRIPT_DIR}/compliance-dashboard.py"
fi

# Show help
if [[ "$1" == "help" ]] || [[ -z "${1:-}" ]]; then
    echo "Usage: $0 [command]"
    echo ""
    echo "Commands:"
    echo "  all        - Run all compliance tasks"
    echo "  scan       - Run compliance scanner"
    echo "  audit      - Generate audit trails"
    echo "  policies   - Generate policy templates"
    echo "  daily      - Run daily compliance checks"
    echo "  report     - Generate compliance reports"
    echo "  dashboard  - Start compliance dashboard"
    echo "  help       - Show this help message"
    echo ""
    exit 0
fi

# Summary
echo ""
echo "======================================"
echo "Compliance Automation Summary"
echo "======================================"
print_status "info" "Log file: ${LOG_FILE}"
print_status "info" "Reports saved to: ${REPORT_DIR}"

# Check for any failures in log
if grep -q "Task failed" "${LOG_FILE}"; then
    print_status "warning" "Some tasks failed. Check the log for details."
    exit 1
else
    print_status "success" "All tasks completed successfully!"
fi

log "Compliance automation run completed"
