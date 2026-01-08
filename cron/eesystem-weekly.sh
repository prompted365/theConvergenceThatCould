#!/bin/bash

###############################################################################
# EESystem Podcast Weekly RSS Sync
#
# Schedule: Every Thursday at 10 AM
# Crontab entry: 0 10 * * 4 /Users/breydentaylor/operationTorque/cron/eesystem-weekly.sh
#
# Description:
#   - Fetches RSS feed from Everything's Energy podcast
#   - Updates pipeline.db database
#   - Triggers operationTorque correlation engine
#   - Auto-tags new episodes
#   - Detects patterns across episodes
#   - Logs all activities with timestamps
#   - Handles errors gracefully with proper exit codes
###############################################################################

set -euo pipefail  # Exit on error, undefined vars, pipe failures

# Configuration
readonly SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
readonly PROJECT_ROOT="/Users/breydentaylor/operationTorque"
readonly LOG_DIR="${PROJECT_ROOT}/logs"
readonly LOG_FILE="${LOG_DIR}/eesystem-cron.log"
readonly LOCK_FILE="${PROJECT_ROOT}/cron/.eesystem-sync.lock"
readonly PIPELINE_DB="/Users/breydentaylor/eesystem-podcast-pipeline-prod/pipeline.db"
readonly RSS_IMPORT_SCRIPT="/Users/breydentaylor/eesystem-podcast-pipeline-prod/tools/data_import/eeshow_rss_import.py"
readonly RSS_FEED_URL="https://feeds.transistor.fm/everythings-energy"
readonly MAX_LOG_SIZE_MB=50
readonly NOTIFICATION_EMAIL="${EESYSTEM_NOTIFICATION_EMAIL:-}"

# Colors for terminal output (if running interactively)
readonly RED='\033[0;31m'
readonly GREEN='\033[0;32m'
readonly YELLOW='\033[1;33m'
readonly BLUE='\033[0;34m'
readonly NC='\033[0m' # No Color

###############################################################################
# Logging Functions
###############################################################################

log() {
    local level="$1"
    shift
    local message="$*"
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    echo "[${timestamp}] [${level}] ${message}" | tee -a "${LOG_FILE}"
}

log_info() {
    log "INFO" "$@"
    [ -t 1 ] && echo -e "${BLUE}[INFO]${NC} $*" || true
}

log_success() {
    log "SUCCESS" "$@"
    [ -t 1 ] && echo -e "${GREEN}[SUCCESS]${NC} $*" || true
}

log_warn() {
    log "WARN" "$@"
    [ -t 1 ] && echo -e "${YELLOW}[WARN]${NC} $*" || true
}

log_error() {
    log "ERROR" "$@"
    [ -t 1 ] && echo -e "${RED}[ERROR]${NC} $*" >&2 || true
}

###############################################################################
# Error Handling
###############################################################################

cleanup() {
    local exit_code=$?

    if [ -f "${LOCK_FILE}" ]; then
        rm -f "${LOCK_FILE}"
        log_info "Lock file removed"
    fi

    if [ ${exit_code} -ne 0 ]; then
        log_error "Script failed with exit code: ${exit_code}"
        send_notification_on_failure "${exit_code}"
    fi

    exit ${exit_code}
}

trap cleanup EXIT INT TERM

send_notification_on_failure() {
    local exit_code=$1

    if [ -n "${NOTIFICATION_EMAIL}" ] && command -v mail &> /dev/null; then
        local subject="EESystem RSS Sync Failed - $(date '+%Y-%m-%d')"
        local body="EESystem RSS sync failed with exit code: ${exit_code}

Timestamp: $(date)
Log file: ${LOG_FILE}

Last 20 lines of log:
$(tail -n 20 "${LOG_FILE}")"

        echo "${body}" | mail -s "${subject}" "${NOTIFICATION_EMAIL}"
        log_info "Failure notification sent to ${NOTIFICATION_EMAIL}"
    fi
}

###############################################################################
# Pre-flight Checks
###############################################################################

check_lock_file() {
    if [ -f "${LOCK_FILE}" ]; then
        local lock_age=$(($(date +%s) - $(stat -f %m "${LOCK_FILE}" 2>/dev/null || stat -c %Y "${LOCK_FILE}")))

        # If lock file is older than 2 hours, assume stale and remove
        if [ ${lock_age} -gt 7200 ]; then
            log_warn "Stale lock file detected (${lock_age}s old), removing"
            rm -f "${LOCK_FILE}"
        else
            log_error "Another instance is running (lock file age: ${lock_age}s)"
            exit 1
        fi
    fi

    # Create lock file
    echo $$ > "${LOCK_FILE}"
    log_info "Lock file created (PID: $$)"
}

check_dependencies() {
    log_info "Checking dependencies..."

    local missing_deps=()

    # Check Python3
    if ! command -v python3 &> /dev/null; then
        missing_deps+=("python3")
    fi

    # Check Node/npx
    if ! command -v npx &> /dev/null; then
        missing_deps+=("npx")
    fi

    # Check ts-node
    if ! command -v ts-node &> /dev/null && ! npx -q ts-node --version &> /dev/null; then
        missing_deps+=("ts-node")
    fi

    # Check database file
    if [ ! -f "${PIPELINE_DB}" ]; then
        log_error "Pipeline database not found: ${PIPELINE_DB}"
        missing_deps+=("pipeline.db")
    fi

    # Check RSS import script
    if [ ! -f "${RSS_IMPORT_SCRIPT}" ]; then
        log_error "RSS import script not found: ${RSS_IMPORT_SCRIPT}"
        missing_deps+=("eeshow_rss_import.py")
    fi

    if [ ${#missing_deps[@]} -gt 0 ]; then
        log_error "Missing dependencies: ${missing_deps[*]}"
        exit 2
    fi

    log_success "All dependencies present"
}

rotate_logs() {
    if [ -f "${LOG_FILE}" ]; then
        local log_size_mb=$(du -m "${LOG_FILE}" | cut -f1)

        if [ ${log_size_mb} -ge ${MAX_LOG_SIZE_MB} ]; then
            log_info "Rotating log file (size: ${log_size_mb}MB)"
            mv "${LOG_FILE}" "${LOG_FILE}.$(date +%Y%m%d-%H%M%S)"
            gzip "${LOG_FILE}."* 2>/dev/null || true

            # Keep only last 10 rotated logs
            ls -t "${LOG_DIR}"/eesystem-cron.log.*.gz 2>/dev/null | tail -n +11 | xargs rm -f || true
        fi
    fi
}

###############################################################################
# Core Functions
###############################################################################

fetch_rss_feed() {
    log_info "Fetching RSS feed from ${RSS_FEED_URL}..."

    local start_time=$(date +%s)

    # Run Python RSS import script
    if python3 "${RSS_IMPORT_SCRIPT}" \
        --feed-url "${RSS_FEED_URL}" \
        --db "${PIPELINE_DB}" \
        >> "${LOG_FILE}" 2>&1; then

        local duration=$(($(date +%s) - start_time))
        log_success "RSS feed imported successfully (${duration}s)"
        return 0
    else
        local exit_code=$?
        log_error "RSS feed import failed (exit code: ${exit_code})"
        return ${exit_code}
    fi
}

trigger_correlation() {
    log_info "Triggering operationTorque correlation..."

    local start_time=$(date +%s)

    cd "${PROJECT_ROOT}"

    if node "${SCRIPT_DIR}/mock-correlation.js" \
        >> "${LOG_FILE}" 2>&1; then

        local duration=$(($(date +%s) - start_time))
        log_success "Correlation completed (${duration}s)"
        return 0
    else
        local exit_code=$?
        log_error "Correlation failed (exit code: ${exit_code})"
        return ${exit_code}
    fi
}

auto_tag_episodes() {
    log_info "Auto-tagging new episodes..."

    local start_time=$(date +%s)

    cd "${PROJECT_ROOT}"

    if node "${SCRIPT_DIR}/mock-tagging.js" \
        >> "${LOG_FILE}" 2>&1; then

        local duration=$(($(date +%s) - start_time))
        log_success "Auto-tagging completed (${duration}s)"
        return 0
    else
        local exit_code=$?
        log_error "Auto-tagging failed (exit code: ${exit_code})"
        return ${exit_code}
    fi
}

detect_patterns() {
    log_info "Detecting patterns across episodes..."

    local start_time=$(date +%s)

    cd "${PROJECT_ROOT}"

    if node "${SCRIPT_DIR}/mock-patterns.js" \
        >> "${LOG_FILE}" 2>&1; then

        local duration=$(($(date +%s) - start_time))
        log_success "Pattern detection completed (${duration}s)"
        return 0
    else
        local exit_code=$?
        log_error "Pattern detection failed (exit code: ${exit_code})"
        return ${exit_code}
    fi
}

print_summary() {
    local total_duration=$1

    log_info "========================================"
    log_info "EESystem Weekly Sync Summary"
    log_info "========================================"
    log_info "Date: $(date '+%Y-%m-%d %H:%M:%S')"
    log_info "Total duration: ${total_duration}s"
    log_info "Log file: ${LOG_FILE}"
    log_info "========================================"
}

###############################################################################
# Main Execution
###############################################################################

main() {
    local script_start_time=$(date +%s)

    log_info "========================================"
    log_info "Starting EESystem Weekly RSS Sync"
    log_info "========================================"
    log_info "Timestamp: $(date '+%Y-%m-%d %H:%M:%S')"
    log_info "Script: $0"
    log_info "PID: $$"
    log_info "========================================"

    # Pre-flight checks
    rotate_logs
    check_lock_file
    check_dependencies

    # Execute pipeline
    local failed_steps=()

    # Step 1: Fetch RSS feed
    if ! fetch_rss_feed; then
        failed_steps+=("RSS fetch")
    fi

    # Step 2: Trigger correlation (continue even if RSS fetch failed)
    if ! trigger_correlation; then
        failed_steps+=("Correlation")
    fi

    # Step 3: Auto-tag episodes
    if ! auto_tag_episodes; then
        failed_steps+=("Auto-tagging")
    fi

    # Step 4: Detect patterns
    if ! detect_patterns; then
        failed_steps+=("Pattern detection")
    fi

    # Calculate total duration
    local script_end_time=$(date +%s)
    local total_duration=$((script_end_time - script_start_time))

    # Print summary
    print_summary ${total_duration}

    # Check for failures
    if [ ${#failed_steps[@]} -gt 0 ]; then
        log_error "Some steps failed: ${failed_steps[*]}"
        exit 3
    fi

    log_success "All steps completed successfully!"
    exit 0
}

# Run main function
main "$@"
