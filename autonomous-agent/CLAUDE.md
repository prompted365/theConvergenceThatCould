# CLAUDE.md - Autonomous Agent Development

**Location**: `autonomous-agent/`
**Stack**: Python 3.11+, Bash, SQLite

## Structure
*   `autonomous-processor.py`: Main logic loop.
*   `cron-workflow.sh`: Wrapper for scheduled execution.
*   `state/`: Directory for state limits and checkpoints.
*   `logs/`: Execution logs.

## Development Patterns
*   **Logging**: Log EVERYTHING to `logs/autonomous.log` with timestamps.
*   **Config**: Read from `config/autonomous.json` or Environment variables.
*   **Error Handling**: Catch all exceptions, log stack trace, and exit gracefully (do not hang).

## Commands
*   `./setup-cron.sh`: Install crontab entries.
*   `python3 autonomous-processor.py --mode=dry-run`: Test logic without side effects.
*   `tail -f logs/autonomous.log`: Monitor activity.
