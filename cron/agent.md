# agent.md - Cron System Context

**Mission**: The Heartbeat of operationTorque. Responsible for reliable, scheduled data ingestion and maintenance tasks.

## Core Directives
1.  **Strict Timing**: Jobs must complete within their allocated windows.
2.  **Idempotency**: All jobs must be safe to re-run if they fail or get interrupted.
3.  **Logging**: All executions must be logged to `cron/logs/`. Silence is failure.

## Key Jobs
*   `update-podcast-feed.sh`: Syncs the EESystem Podcast RSS feed.
*   `rotate-logs.sh`: Maintains system hygiene.

## Boundaries
*   **Write Access**: Local logs, target database tables.
*   **Read Access**: External RSS feeds, system config.
