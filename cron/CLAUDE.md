# CLAUDE.md - Cron Development

**Location**: `cron/`
**Stack**: Bash, Python, Crontab

## Structure
*   `*.sh`: Entry point scripts.
*   `python/`: Helper logic.
*   `logs/`: Execution logs.

## Development Patterns
*   **Shebang**: Always use `#!/bin/bash` or `#!/usr/bin/env python3`.
*   **Error Trapping**: Use `set -e` in bash scripts to fail fast.
*   **Paths**: Use absolute paths in crontab or robust relative path resolution in scripts.

## Commands
*   `./update-podcast-feed.sh`: Manual run of the podcast sync.
*   `crontab -l`: View current schedule.
*   `tail -f logs/cron.log`: Monitor execution.
