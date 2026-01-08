# Multi-Stream Correlation Engine

A unified correlation system that processes signals from multiple sources simultaneously, detects patterns, and maintains a timeline of all activities.

## Overview

The correlation engine accepts signals from:
- **MeetGeek**: Meetings, transcripts, summaries
- **Screenpipe**: Screen captures, OCR text, window tracking
- **Filesystem**: File changes, creation, deletion
- **GitHub**: Commits, PRs, issues, reviews

It correlates events across different streams by:
- **Timestamp**: Events happening at similar times
- **Context**: Events sharing people, projects, or artifacts
- **Sequence**: Events forming causal chains (meeting → code → commit)
- **Content**: Events with similar topics or keywords

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                   Correlation Engine                        │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │
│  │   MeetGeek   │  │  Screenpipe  │  │  Filesystem  │     │
│  │   Adapter    │  │   Adapter    │  │   Adapter    │     │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘     │
│         │                 │                  │              │
│         └─────────────────┴──────────────────┘              │
│                           │                                 │
│                    StreamSignals                            │
│                           │                                 │
│         ┌─────────────────┴──────────────────┐             │
│         │                                    │             │
│    Temporal Correlation            Contextual Correlation  │
│         │                                    │             │
│         └─────────────────┬──────────────────┘             │
│                           │                                 │
│                  CorrelationResults                         │
│                           │                                 │
└───────────────────────────┼─────────────────────────────────┘
                            │
                    ┌───────┴────────┐
                    │ Persistence    │
                    │    Bridge      │
                    └───────┬────────┘
                            │
                    ┌───────┴────────┐
                    │  Context       │
                    │  Persistence   │
                    └────────────────┘
```

## Quick Start

### Basic Setup

```typescript
import { getCorrelationSystem } from './fusion-core/correlate';

// Initialize with default config
const { engine, bridge } = await getCorrelationSystem({
  filesystem_paths: [process.cwd()]
});

// Start processing
await engine.start();

// Check health
const health = await engine.getHealthStatus();
console.log(health);
```

### Full Configuration

```typescript
const { engine, bridge } = await getCorrelationSystem({
  // GitHub integration
  github: {
    token: process.env.GITHUB_TOKEN,
    repos: [
      { owner: 'your-org', repo: 'sunlink' },
      { owner: 'your-org', repo: 'voicelens' }
    ],
    include_events: ['push', 'pull_request', 'issues']
  },

  // Screenpipe data location
  screenpipe_path: '/path/to/screenpipe/data',

  // Filesystem paths to monitor
  filesystem_paths: [
    process.cwd(),
    '/Users/you/projects/sunlink'
  ]
});

await engine.start();
```

## Stream Adapters

### MeetGeek Adapter

Automatically fetches meetings from MeetGeek API and converts them to signals.

**Extracted Entities:**
- Participants
- Decisions (pattern: "decided to...", "we will...")
- Blockers (pattern: "blocked by...", "issue with...")
- Commitments (pattern: "will...by...", "commit to...")
- File references

**Signal Quality:** High (0.9 confidence)

### Screenpipe Adapter

Reads screen activity events from Screenpipe log files.

**Supported Events:**
- Screen captures
- Window changes
- Application focus
- OCR text detection

**Signal Quality:** Medium (0.5-0.7 confidence, OCR is less reliable)

### Filesystem Adapter

Watches filesystem for changes in real-time.

**Events:**
- File created
- File modified
- File deleted
- File renamed

**Signal Quality:** High (1.0 confidence - definitive events)

### GitHub Adapter

Fetches repository activity via GitHub API.

**Events:**
- Commits pushed
- Pull requests (opened, merged, closed)
- Issues (created, closed)
- Comments and reviews

**Signal Quality:** High (1.0 confidence)

## Correlation Types

### Temporal Correlation

Events happening within a configurable time window (default: 15 minutes).

```typescript
// Example: Meeting at 10:00, code change at 10:10, commit at 10:20
{
  correlation_type: 'temporal',
  signals: [meetingSignal, filesystemSignal, githubSignal],
  correlation_factors: {
    temporal_overlap: {
      overlap_seconds: 1200, // 20 minutes
      signals_by_time: [...]
    }
  }
}
```

### Contextual Correlation

Events sharing common entities (people, projects, artifacts).

```typescript
// Example: Multiple events mentioning "sunlink" project
{
  correlation_type: 'contextual',
  signals: [...],
  correlation_factors: {
    context_alignment: {
      shared_participants: ['alice', 'bob'],
      shared_artifacts: ['sunlink/api.ts'],
      alignment_score: 0.85
    }
  }
}
```

### Sequential Correlation

Events forming a causal sequence.

**Common Patterns:**
- Meeting → Code Change → Commit (within 24 hours)
- Development → Commit (within 2 hours)
- Screen Work → File Change (within 1 hour)

```typescript
{
  correlation_type: 'sequential',
  signals: [meetingSignal, filesystemSignal, githubSignal],
  insights: {
    summary: 'Meeting to Implementation pattern detected'
  }
}
```

## Unified Timeline

Build a complete timeline of all activities across all streams.

```typescript
const timeline = await engine.buildTimeline(
  { venture: 'sunlink' },  // Scope
  startTime,
  endTime
);

console.log(timeline.stats);
// {
//   total_events: 142,
//   events_by_source: Map { 'meetgeek' => 5, 'github' => 23, ... },
//   correlation_count: 18,
//   participants: Set { 'alice', 'bob', ... },
//   artifacts: Set { 'sunlink/api.ts', ... }
// }
```

## Persistence Integration

The correlation engine automatically persists signals and correlations to the ContextPersistence layer.

```typescript
// Persist a signal manually
await bridge.persistStreamSignal(signal, { venture: 'sunlink' });

// Persist a timeline
await bridge.persistTimeline(timeline);

// Query persisted signals
const signals = await bridge.querySignals(
  { venture: 'sunlink' },
  startTime,
  endTime
);

// Get correlation insights
const insights = await bridge.getCorrelationInsights({ venture: 'sunlink' });
```

## Command Palette Integration

New commands added to the command palette:

### Keyboard Shortcuts

- **Cmd+Shift+S**: Correlate All Streams
- **Cmd+Shift+L**: Build Unified Timeline
- **Cmd+Shift+H**: Check Stream Health
- **Cmd+Shift+C**: Correlate in Current Context
- **Cmd+Shift+X**: Cross-Venture Correlation

### Event Handlers

```typescript
import { getCommandPalette } from '../torque-ui/CommandPalette';

const palette = getCommandPalette(contextPersistence);

palette.on('correlate-all-streams', async (data) => {
  await engine.fetchAllSignals();
  const correlations = await engine.correlateAllSignals();
  // Display results...
});

palette.on('build-timeline', async (data) => {
  const timeline = await engine.buildTimeline(
    data.context,
    startTime,
    endTime
  );
  await bridge.persistTimeline(timeline);
});

palette.on('show-stream-health', async () => {
  const health = await engine.getHealthStatus();
  // Display health status...
});
```

## Configuration

### Correlation Config

```typescript
interface CorrelationConfig {
  temporal: {
    max_time_gap_minutes: number;  // Default: 15
    timezone: string;               // Default: 'UTC'
  };

  entity_matching: {
    min_confidence: number;         // Default: 0.7
    fuzzy_match_threshold: number;  // Default: 0.8
  };

  content: {
    min_similarity_score: number;   // Default: 0.6
    use_embeddings: boolean;        // Default: false
  };

  performance: {
    parallel_streams: boolean;      // Default: true
    batch_size: number;             // Default: 50
    cache_ttl_minutes: number;      // Default: 60
  };

  stream_weights: Map<StreamSource, number>;
}
```

### Custom Configuration

```typescript
const engine = new CorrelationEngine(contextPersistence, {
  temporal: {
    max_time_gap_minutes: 30,  // Wider time window
  },
  performance: {
    parallel_streams: false,   // Sequential processing
    batch_size: 100
  }
});
```

## Event System

The correlation engine emits events for real-time monitoring:

```typescript
engine.on('adapter-registered', (data) => {
  console.log(`Adapter registered: ${data.source}`);
});

engine.on('signals-fetched', (data) => {
  console.log(`Fetched ${data.count} signals from ${data.source}`);
});

engine.on('correlations-completed', (data) => {
  console.log(`Found ${data.count} correlations`);
});

engine.on('adapter-error', (data) => {
  console.error(`Error from ${data.source}:`, data.error);
});

engine.on('engine-started', () => {
  console.log('Correlation engine started');
});

engine.on('engine-stopped', () => {
  console.log('Correlation engine stopped');
});
```

## Advanced Usage

### Pattern Detection

```typescript
// Detect recurring patterns
const patterns = await engine.detectPatterns();

patterns.forEach(pattern => {
  console.log(`Pattern: ${pattern.pattern_type}`);
  console.log(`  Description: ${pattern.description}`);
  console.log(`  Occurrences: ${pattern.occurrences.length}`);
  console.log(`  Confidence: ${pattern.confidence}`);
});
```

### Custom Stream Adapters

Create your own stream adapter:

```typescript
import { StreamAdapter, StreamSignal, StreamHealth } from './types';

class SlackAdapter implements StreamAdapter {
  readonly source = 'slack';

  async initialize(): Promise<void> {
    // Setup Slack connection
  }

  async fetchSignals(since?: Date, limit?: number): Promise<StreamSignal[]> {
    // Fetch messages from Slack
    // Convert to StreamSignal format
    return signals;
  }

  async getHealth(): Promise<StreamHealth> {
    return {
      source: 'slack',
      status: 'healthy',
      lastSuccessfulFetch: new Date(),
      errorCount: 0
    };
  }

  async cleanup(): Promise<void> {
    // Cleanup resources
  }
}

// Register your adapter
await engine.registerAdapter(new SlackAdapter());
```

## Performance Considerations

### Parallel Processing

By default, all stream adapters run in parallel for maximum performance:

```typescript
// Fetch from all streams simultaneously
const signals = await engine.fetchAllSignals();
```

### Caching

Signals and correlations are cached in memory with configurable TTL:

```typescript
// Signals cached for fast lookup
const signal = engine.signalCache.get(signalId);

// Correlations cached to avoid recomputation
const correlation = engine.correlationCache.get(correlationId);
```

### Auto-Refresh

The engine automatically refreshes signals every 5 minutes when running:

```typescript
await engine.start();  // Starts auto-refresh
// Fetches new signals every 5 minutes
```

## Troubleshooting

### Check Stream Health

```typescript
const health = await engine.getHealthStatus();

for (const [source, status] of health.entries()) {
  if (status.status !== 'healthy') {
    console.error(`${source} is ${status.status}: ${status.message}`);
  }
}
```

### Debug Mode

Enable detailed logging:

```typescript
engine.on('signals-fetched', (data) => {
  console.log(`[DEBUG] Fetched from ${data.source}:`, data);
});

engine.on('correlations-completed', (data) => {
  console.log(`[DEBUG] Correlations:`, data);
});
```

### Common Issues

1. **MeetGeek adapter fails**: Check `MEETGEEK_API_TOKEN` environment variable
2. **GitHub adapter fails**: Check `GITHUB_TOKEN` and repo permissions
3. **Screenpipe no data**: Ensure screenpipe is writing to configured path
4. **Filesystem adapter slow**: Reduce watched paths or add exclusions

## Examples

See `example-usage.ts` for comprehensive examples including:
- Basic setup
- Full configuration
- Fetching and correlating signals
- Building timelines
- Querying persisted data
- Real-time event handling
- Command palette integration

## API Reference

### CorrelationEngine

```typescript
class CorrelationEngine {
  async registerAdapter(adapter: StreamAdapter): Promise<void>
  async start(): Promise<void>
  async stop(): Promise<void>
  async fetchAllSignals(since?: Date): Promise<Map<string, StreamSignal[]>>
  async correlateAllSignals(): Promise<CorrelationResult[]>
  async buildTimeline(scope: ContextScope, start: Date, end: Date): Promise<UnifiedTimeline>
  async detectPatterns(): Promise<DetectedPattern[]>
  getCorrelationsForSignal(signalId: string): CorrelationResult[]
  async getHealthStatus(): Promise<Map<string, any>>
}
```

### PersistenceBridge

```typescript
class PersistenceBridge {
  async persistStreamSignal(signal: StreamSignal, scope?: ContextScope): Promise<void>
  async persistBatch(signals: StreamSignal[], scope?: ContextScope): Promise<void>
  async persistCorrelation(correlation: CorrelationResult, scope: ContextScope): Promise<void>
  async persistTimeline(timeline: UnifiedTimeline): Promise<void>
  async querySignals(scope: ContextScope, start?: Date, end?: Date): Promise<ContextualSignal[]>
  async getCorrelationInsights(scope: ContextScope): Promise<CorrelationInsights>
  startAutoSync(intervalMinutes?: number): void
}
```

## License

MIT
