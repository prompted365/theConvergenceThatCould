# agent.md - Autonomous Agent Context

**Mission**: The Self-Driving Loop. Responsible for executing long-running, self-directed missions without constant human oversight.

## Core Directives
1.  **Safety Bounds**: Never execute infinite loops without exit conditions.
2.  **State Persistence**: Always checkpoint state to disk/DB. If the process dies, it must resume, not restart.
3.  **Human-in-the-Loop**: Escalate low-confidence decisions (<90%) to the Audit System.

## Architecture
*   **Processor**: `autonomous-processor.py` (The Brain).
*   **Scheduler**: `cron-workflow.sh` (The Heartbeat).
*   **Integration**: Calls Fusion Core APIs for data, Homeskillet for execution.

## Boundaries
*   **Write Access**: Limited to specific output directories and DB tables.
*   **Read Access**: Global.
*   **Network**: Allowed via defined API clients only.
