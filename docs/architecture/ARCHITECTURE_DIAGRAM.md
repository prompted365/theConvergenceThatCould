# Multi-Stream Correlation Engine - Architecture Diagram

## System Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         COMMAND PALETTE (User Interface)                     │
│  ┌────────────────────────────────────────────────────────────────────┐    │
│  │  Cmd+Shift+S: Correlate All Streams                                │    │
│  │  Cmd+Shift+L: Build Unified Timeline                               │    │
│  │  Cmd+Shift+H: Check Stream Health                                  │    │
│  │  Cmd+Shift+C: Correlate in Current Context                         │    │
│  │  Cmd+Shift+X: Cross-Venture Correlation                            │    │
│  └────────────────────────────────────────────────────────────────────┘    │
└───────────────────────────────────┬─────────────────────────────────────────┘
                                    │ Events
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                        CORRELATION ENGINE CORE                               │
│                                                                              │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  Adapter Registry                                                    │   │
│  │  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌───────────┐ │   │
│  │  │  MeetGeek    │ │  Screenpipe  │ │  Filesystem  │ │  GitHub   │ │   │
│  │  │   Adapter    │ │   Adapter    │ │   Adapter    │ │  Adapter  │ │   │
│  │  └──────┬───────┘ └──────┬───────┘ └──────┬───────┘ └─────┬─────┘ │   │
│  │         │                │                 │                │        │   │
│  └─────────┼────────────────┼─────────────────┼────────────────┼────────┘   │
│            │                │                 │                │            │
│            ▼                ▼                 ▼                ▼            │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                   PARALLEL SIGNAL FETCHING                           │   │
│  │  (All adapters fetch simultaneously for maximum performance)        │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│            │                                                                 │
│            ▼                                                                 │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                    StreamSignal Cache                                │   │
│  │  • In-memory storage                                                 │   │
│  │  • Fast lookup by ID                                                 │   │
│  │  • TTL: 60 minutes                                                   │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│            │                                                                 │
│            ▼                                                                 │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                    CORRELATION ALGORITHMS                            │   │
│  │                                                                       │   │
│  │  ┌───────────────────┐  ┌────────────────────┐  ┌────────────────┐ │   │
│  │  │    Temporal       │  │    Contextual      │  │   Sequential   │ │   │
│  │  │   Correlation     │  │   Correlation      │  │  Correlation   │ │   │
│  │  │                   │  │                    │  │                │ │   │
│  │  │ • Time windows    │  │ • Entity matching  │  │ • Causal       │ │   │
│  │  │ • ±15 min default │  │ • People/projects  │  │   chains       │ │   │
│  │  │ • Clustering      │  │ • Artifacts        │  │ • Sequences    │ │   │
│  │  └───────────────────┘  └────────────────────┘  └────────────────┘ │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│            │                                                                 │
│            ▼                                                                 │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                 CorrelationResult Cache                              │   │
│  │  • Stores computed correlations                                      │   │
│  │  • Avoids recomputation                                              │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│            │                                                                 │
│            ▼                                                                 │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                  Timeline Builder                                    │   │
│  │  • Merges signals from all sources                                   │   │
│  │  • Temporal sorting                                                  │   │
│  │  • Statistics generation                                             │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│            │                                                                 │
│            ▼                                                                 │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                  Pattern Detection                                   │   │
│  │  • Recurring meetings                                                │   │
│  │  • Work sessions                                                     │   │
│  │  • Deployment cycles                                                 │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────┬─────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                          PERSISTENCE BRIDGE                                  │
│                                                                              │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  StreamSignal → ContextualSignal Conversion                          │   │
│  │  • Maps stream sources to context sources                            │   │
│  │  • Extracts entities (people, projects, decisions, blockers)        │   │
│  │  • Infers scope (venture, stakeholder, temporal_marker)             │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│            │                                                                 │
│            ▼                                                                 │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  Auto-Sync (Every 5 minutes)                                         │   │
│  │  • Background persistence                                            │   │
│  │  • Batch operations                                                  │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────┬─────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                        CONTEXT PERSISTENCE LAYER                             │
│                                                                              │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  Memory Pools                                                        │   │
│  │  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌──────────────┐ │   │
│  │  │  Immediate  │ │   Working   │ │ Contextual  │ │   Pattern    │ │   │
│  │  │  (Session)  │ │ (24 hours)  │ │ (Project)   │ │  (Discovered)│ │   │
│  │  └─────────────┘ └─────────────┘ └─────────────┘ └──────────────┘ │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│            │                                                                 │
│            ▼                                                                 │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  Scope Indexing                                                      │   │
│  │  • venture (sunlink, voicelens, eesystem, forge, ubiquity)          │   │
│  │  • project (specific project within venture)                        │   │
│  │  • stakeholder (person/entity)                                       │   │
│  │  • thread_id (conversation/work thread)                             │   │
│  │  • temporal_marker (date-based grouping)                            │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│            │                                                                 │
│            ▼                                                                 │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  Disk Storage                                                        │   │
│  │  /contexts/                                                          │   │
│  │    ├── ventures/                                                     │   │
│  │    │   ├── sunlink/context.json                                     │   │
│  │    │   ├── voicelens/context.json                                   │   │
│  │    │   └── ...                                                       │   │
│  │    ├── stakeholders/                                                 │   │
│  │    ├── projects/                                                     │   │
│  │    ├── threads/                                                      │   │
│  │    └── patterns/                                                     │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
```

## Data Flow

```
┌──────────────┐
│  MeetGeek    │─────┐
│  API         │     │
└──────────────┘     │
                     │
┌──────────────┐     │
│  Screenpipe  │─────┤
│  Logs        │     │
└──────────────┘     │    ┌───────────────┐    ┌──────────────┐    ┌───────────┐
                     ├───▶│ Normalize to  │───▶│  Correlate   │───▶│  Persist  │
┌──────────────┐     │    │ StreamSignal  │    │   Signals    │    │ to Context│
│  Filesystem  │─────┤    └───────────────┘    └──────────────┘    └───────────┘
│  Watch       │     │
└──────────────┘     │
                     │
┌──────────────┐     │
│  GitHub      │─────┘
│  API         │
└──────────────┘
```

## Signal Processing Pipeline

```
Raw Event (from adapter)
    │
    ▼
Extract Content & Metadata
    │
    ▼
Create StreamSignal
    │
    ├─── content: { text, entities, keywords, sentiment }
    ├─── context: { participants, artifacts, location }
    ├─── temporal: { timestamp, duration, timezone }
    └─── correlation_hints: { project_markers, thread_markers }
    │
    ▼
Cache in Engine
    │
    ▼
Run Correlation Algorithms ─────┐
    │                           │
    │                           ├─── Temporal: Group by time window
    │                           ├─── Contextual: Match entities
    │                           └─── Sequential: Find causal chains
    ▼
Create CorrelationResults
    │
    ├─── correlation_type: temporal | contextual | sequential
    ├─── confidence: 0.0 - 1.0
    ├─── correlation_factors: { temporal_overlap, entity_matches, ... }
    └─── insights: { summary, key_entities, timeline, recommendations }
    │
    ▼
Convert to ContextualSignal
    │
    ├─── scope: { venture, stakeholder, temporal_marker }
    ├─── source: meetgeek | github | filesystem | manual
    ├─── extracted_entities: { people, projects, decisions, blockers }
    └─── correlations: [correlation_ids]
    │
    ▼
Persist to Disk
    │
    └─── contexts/ventures/{venture}/context.json
```

## Stream Adapter Architecture

```
┌────────────────────────────────────────────────────────────────┐
│                      StreamAdapter Interface                    │
├────────────────────────────────────────────────────────────────┤
│  + initialize(): Promise<void>                                  │
│  + fetchSignals(since?, limit?): Promise<StreamSignal[]>       │
│  + streamSignals?(): AsyncIterableIterator<StreamSignal>       │
│  + getHealth(): Promise<StreamHealth>                          │
│  + cleanup(): Promise<void>                                    │
│  + readonly source: StreamSource                               │
│  + readonly isHealthy: boolean                                 │
└────────────────────────────────────────────────────────────────┘
                              ▲
                              │ implements
                              │
        ┌─────────────────────┼─────────────────────┐
        │                     │                     │
┌───────┴────────┐   ┌───────┴────────┐   ┌───────┴────────┐
│  MeetGeek      │   │  Screenpipe    │   │  Filesystem    │
│  Adapter       │   │  Adapter       │   │  Adapter       │
├────────────────┤   ├────────────────┤   ├────────────────┤
│ • REST API     │   │ • JSONL logs   │   │ • fs.watch     │
│ • Pagination   │   │ • OCR text     │   │ • Real-time    │
│ • Entity ext.  │   │ • Screenshots  │   │ • Recursive    │
└────────────────┘   └────────────────┘   └────────────────┘
```

## Correlation Algorithm Details

### Temporal Correlation

```
Input: Array of StreamSignals
Config: max_time_gap_minutes = 15

Algorithm:
1. Sort signals by timestamp
2. Sliding window approach:
   for each signal:
     - Look ahead within time window
     - Group signals within gap
     - Create correlation if 2+ signals
3. Output: CorrelationResult with temporal_overlap

Example:
  Signal A: 10:00:00
  Signal B: 10:05:00  ← Within 15min window
  Signal C: 10:12:00  ← Within 15min window
  Signal D: 10:30:00  ← Outside window

  Result: Correlation(A, B, C)
```

### Contextual Correlation

```
Input: Array of StreamSignals
Config: min_confidence = 0.7

Algorithm:
1. Group signals by project markers
2. Group signals by participants
3. For each group with 2+ signals:
   - Calculate shared entities
   - Compute alignment score
   - Create correlation if score > threshold

Example:
  Signal A: project="sunlink", participants=["alice"]
  Signal B: project="sunlink", participants=["alice", "bob"]
  Signal C: project="sunlink", artifacts=["api.ts"]

  Result: Correlation(A, B, C) - shared project
```

### Sequential Correlation

```
Input: Array of StreamSignals
Patterns:
  - meetgeek → filesystem → github (24h max gap)
  - filesystem → github (2h max gap)

Algorithm:
1. Define sequence patterns
2. For each pattern:
   - Find first signal matching pattern[0]
   - Look ahead for pattern[1], pattern[2], etc.
   - Check time gaps
   - Create correlation if complete sequence found

Example:
  10:00 - Meeting (meetgeek)
  14:30 - Code change (filesystem)
  16:00 - Commit (github)

  Result: Correlation("Meeting to Implementation")
```

## Event Flow

```
User Action (Command Palette)
    │
    ▼
Command: "correlate-all-streams"
    │
    ▼
Event: palette.emit('correlate-all-streams', { context })
    │
    ▼
Handler: engine.fetchAllSignals()
    │
    ├─── Parallel fetch from all adapters
    │    ├─── MeetGeekAdapter.fetchSignals()
    │    ├─── ScreenpipeAdapter.fetchSignals()
    │    ├─── FilesystemAdapter.fetchSignals()
    │    └─── GitHubAdapter.fetchSignals()
    │
    ▼
Event: engine.emit('signals-fetched', { source, count })
    │
    ▼
Handler: engine.correlateAllSignals()
    │
    ├─── findTemporalCorrelations()
    ├─── findContextualCorrelations()
    └─── findSequentialCorrelations()
    │
    ▼
Event: engine.emit('correlations-completed', { count })
    │
    ▼
Auto-Sync: bridge.persistBatch(signals)
    │
    ▼
Disk Write: contexts/ventures/sunlink/context.json
```

## Memory Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Correlation Engine                        │
│                                                              │
│  ┌────────────────────────────────────────────────────┐    │
│  │  signalCache: Map<id, StreamSignal>                │    │
│  │  • Size: ~1000 signals                             │    │
│  │  • TTL: 60 minutes                                 │    │
│  │  • Auto-pruning on timeout                         │    │
│  └────────────────────────────────────────────────────┘    │
│                                                              │
│  ┌────────────────────────────────────────────────────┐    │
│  │  correlationCache: Map<id, CorrelationResult>      │    │
│  │  • Size: ~500 correlations                         │    │
│  │  • TTL: 60 minutes                                 │    │
│  │  • Lazy recomputation                              │    │
│  └────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                  Context Persistence                         │
│                                                              │
│  ┌────────────────────────────────────────────────────┐    │
│  │  contextCache: Map<contextId, ContextMemory>       │    │
│  │  ├─ immediate: Map<id, signal>                     │    │
│  │  ├─ working: Map<id, signal>                       │    │
│  │  ├─ contextual: Map<id, signal>                    │    │
│  │  ├─ pattern: Map<pattern, count>                   │    │
│  │  └─ relationships: Map<person, data>               │    │
│  └────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────┘
```

## File System Layout

```
operationTorque/
├── src/
│   ├── fusion-core/
│   │   ├── correlate/                    ← NEW
│   │   │   ├── types.ts
│   │   │   ├── correlation-engine.ts
│   │   │   ├── persistence-bridge.ts
│   │   │   ├── index.ts
│   │   │   ├── example-usage.ts
│   │   │   ├── README.md
│   │   │   └── adapters/
│   │   │       ├── meetgeek-adapter.ts
│   │   │       ├── screenpipe-adapter.ts
│   │   │       ├── filesystem-adapter.ts
│   │   │       └── github-adapter.ts
│   │   │
│   │   ├── context/
│   │   │   └── ContextPersistence.ts    ← EXISTING
│   │   │
│   │   ├── classify/
│   │   │   └── signal-evaluator.ts      ← EXISTING
│   │   │
│   │   └── ingest/
│   │       └── raw-logger.ts            ← EXISTING
│   │
│   └── torque-ui/
│       └── CommandPalette.ts            ← UPDATED
│
├── contexts/                             ← CREATED AT RUNTIME
│   ├── ventures/
│   │   ├── sunlink/context.json
│   │   └── voicelens/context.json
│   ├── stakeholders/
│   └── patterns/
│
├── data/                                 ← CREATED AT RUNTIME
│   ├── screenpipe/
│   │   └── events.jsonl
│   └── filesystem/
│       └── events.jsonl
│
└── CORRELATION_ENGINE_SUMMARY.md         ← DOCUMENTATION
```
