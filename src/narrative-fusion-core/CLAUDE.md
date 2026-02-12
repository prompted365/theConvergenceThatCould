# CLAUDE.md - Narrative Fusion Core Development

**Location**: `src/narrative-fusion-core`
**Stack**: TypeScript, Node.js, Kafka, AudioX

## Structure
*   `audio/`: AudioX integration and Boris Strike logic.
*   `ingest/`: Webhook and RSS signal ingestion.
*   `telemetry/`: Kafka emitters for system observability.
*   `types/`: Shared type definitions (ZoneType, NarrativeSignal).

## Key Classes
*   `NarrativeFusionEngine` (`index.ts`): Main entry point.
*   `BorisStrikeEngine` (`audio/boris-strike-parallelization.ts`): Parallel audio worker manager.

## Development Patterns
*   **Signal Typing**: Always use `NarrativeSignal` interface.
*   **Error Handling**: Use `FusionError` class. Never swallow errors in the ingestion pipeline.
*   **Testing**: Use `vitest`. Mock Kafka producers in unit tests.

## Commands
*   `npm test`: Run local tests.
*   `npm run build`: Compile TypeScript.
