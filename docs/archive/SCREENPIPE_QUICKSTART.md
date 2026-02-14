> **DEPRECATED**: See SCREENPIPE_INTEGRATION.md in archive. Archived 2026-02-14.

# Screenpipe OCR Timeline - Quick Start Guide

Get started with the Screenpipe integration in under 5 minutes.

## Installation

The Screenpipe integration is already built into operationTorque. No additional installation needed.

## Usage

### 1. Initialize the Correlation Engine

```typescript
import { CorrelationEngine } from './src/fusion-core/correlate/correlation-engine.js';
import { ScreenpipeAdapter } from './src/fusion-core/correlate/adapters/screenpipe-adapter.js';
import { getContextPersistence } from './src/fusion-core/context/ContextPersistence.js';

// Create correlation engine
const contextPersistence = getContextPersistence();
const engine = new CorrelationEngine(contextPersistence);

// Create and register Screenpipe adapter
const screenpipeAdapter = new ScreenpipeAdapter();
await engine.registerAdapter(screenpipeAdapter);

// Start processing
await engine.start();
```

### 2. Feed OCR Data

Create a file `data/screenpipe/events.jsonl` with OCR events:

```jsonl
{"timestamp":"2024-01-08T10:30:00Z","type":"text_detected","application":"VSCode","window_title":"sunlink-crm - src/api.ts","ocr_text":"export async function fetchLeads() { const response = await fetch('/api/leads'); return response.json(); }"}
{"timestamp":"2024-01-08T10:35:00Z","type":"text_detected","application":"Chrome","window_title":"Sunlink CRM - Dashboard","ocr_text":"Total Leads: 1,234\nConversion Rate: 23%"}
```

### 3. Search Screen History

#### Using the Adapter Directly

```typescript
// Search by text
const results = await screenpipeAdapter.searchByText('API integration');

// Find when content appeared
const appearances = await screenpipeAdapter.findContentAppearance('Redis');

// Get timeline for current context
const timeline = await screenpipeAdapter.getContextTimeline('sunlink', 24);

// Correlate with meetings
const meetingActivity = await screenpipeAdapter.correlateWithMeetings(
  new Date('2024-01-08T10:00:00Z'),
  30  // +/- 30 minutes
);
```

#### Using Command Palette

```typescript
import { getCommandPalette } from './src/torque-ui/CommandPalette.js';

const palette = getCommandPalette(contextPersistence);

// Execute search command
await palette.executeCommand('screen-search-history');

// Or use keyboard shortcut: Cmd+Shift+O
```

### 4. Access Timeline Data

```typescript
// Get statistics
const stats = await screenpipeAdapter.getStorageStats();
console.log(`Total events: ${stats.total_events}`);
console.log(`Storage size: ${stats.total_size_mb} MB`);

// Query timeline
const events = await screenpipeAdapter.searchTimeline({
  start_time: new Date(Date.now() - 24 * 60 * 60 * 1000),
  end_time: new Date(),
  venture: 'sunlink',
  search_text: 'API',
  applications: ['VSCode', 'Chrome']
});

events.forEach(event => {
  console.log(`${event.timestamp}: ${event.application} - ${event.content.cleaned_text.slice(0, 50)}...`);
});
```

## Command Palette Shortcuts

| Shortcut | Command | Action |
|----------|---------|--------|
| `Cmd+Shift+O` | Search Screen History | Search OCR timeline |
| `Cmd+Alt+F` | Find Content | When did text appear? |
| `Cmd+Alt+T` | Context Timeline | Current venture's screen activity |
| `Cmd+Alt+M` | Correlate Meeting | Screen during meeting |

## Example: Full Workflow

```typescript
import { CorrelationEngine } from './src/fusion-core/correlate/correlation-engine.js';
import { ScreenpipeAdapter } from './src/fusion-core/correlate/adapters/screenpipe-adapter.js';
import { getContextPersistence } from './src/fusion-core/context/ContextPersistence.js';

async function main() {
  // 1. Setup
  const contextPersistence = getContextPersistence();
  const engine = new CorrelationEngine(contextPersistence);
  const screenpipeAdapter = new ScreenpipeAdapter();

  await engine.registerAdapter(screenpipeAdapter);
  await engine.start();

  // 2. Process events (happens automatically from events.jsonl)
  const signals = await screenpipeAdapter.fetchSignals();
  console.log(`Processed ${signals.length} signals`);

  // 3. Detect current context
  const currentContext = screenpipeAdapter.getCurrentContext();
  console.log('Currently working on:', currentContext);

  // 4. Search for specific content
  const redisRefs = await screenpipeAdapter.findContentAppearance('Redis');
  console.log(`Redis mentioned ${redisRefs.length} times`);

  // 5. Get today's timeline
  const today = await screenpipeAdapter.getContextTimeline(
    currentContext?.venture,
    24
  );

  console.log('Activity today:');
  today.forEach(event => {
    console.log(`- ${event.timestamp.toLocaleTimeString()}: ${event.application}`);
  });

  // 6. View stats
  const stats = await screenpipeAdapter.getStorageStats();
  console.log('\nStorage Stats:');
  console.log(`- Total events: ${stats.total_events}`);
  console.log(`- Size: ${stats.total_size_mb.toFixed(2)} MB`);
  console.log(`- Oldest: ${stats.oldest_event.toLocaleDateString()}`);
  console.log(`- Newest: ${stats.newest_event.toLocaleDateString()}`);

  // 7. Cleanup
  await engine.stop();
}

main().catch(console.error);
```

## Performance Tips

1. **Batch Processing**: Process events in batches for better performance
2. **Time-based Queries**: Always specify time ranges to leverage indices
3. **Venture Filters**: Filter by venture to reduce search space
4. **Hot vs Cold Data**: Recent data (< 24h) is faster to access

## Monitoring

```typescript
// Check processing performance
const perfStats = screenpipeAdapter.getProcessingStats();
console.log(`Average processing time: ${perfStats.avgProcessingTime}ms`);

// Check storage health
const storageStats = await screenpipeAdapter.getStorageStats();
console.log(`Compressed chunks: ${storageStats.compressed_chunks}`);
console.log(`Compression ratio: ${(storageStats.compressed_size_mb / storageStats.total_size_mb * 100).toFixed(1)}%`);

// Check adapter health
const health = await screenpipeAdapter.getHealth();
console.log(`Status: ${health.status}`);
console.log(`Last fetch: ${health.lastSuccessfulFetch}`);
```

## Troubleshooting

### No events showing up?

1. Check that `data/screenpipe/events.jsonl` exists
2. Verify file permissions
3. Check adapter health: `await screenpipeAdapter.getHealth()`

### Slow search?

1. Use time range filters
2. Specify venture/application
3. Check index status: `await screenpipeAdapter.getStorageStats()`

### High memory usage?

1. Reduce retention days (default: 30)
2. Lower compression threshold (default: 24h)
3. Prune old data: `await screenpipeAdapter.cleanup()`

## Next Steps

- Read [SCREENPIPE_INTEGRATION.md](./SCREENPIPE_INTEGRATION.md) for detailed architecture
- Explore entity extraction: `EntityExtractor`
- Build custom context detectors: `ContextDetector`
- Integrate with your own OCR source

## Architecture Overview

```
┌─────────────────┐
│  Screenpipe     │
│  OCR Capture    │
└────────┬────────┘
         │
         ↓
┌─────────────────┐
│ ScreenpipeAdapter│
│  (StreamAdapter) │
└────────┬────────┘
         │
    ┌────┴────┐
    ↓         ↓
┌─────────┐ ┌──────────────┐
│ Parser  │ │ContextDetector│
└────┬────┘ └──────┬───────┘
     │             │
     ↓             ↓
┌──────────────────────┐
│  TimelineBuilder     │
└──────────┬───────────┘
           │
           ↓
┌──────────────────────┐
│ CompressedStorage    │
└──────────┬───────────┘
           │
           ↓
┌──────────────────────┐
│ CorrelationEngine    │
└──────────┬───────────┘
           │
           ↓
┌──────────────────────┐
│  CommandPalette      │
│  (Search Interface)  │
└──────────────────────┘
```

## Support

For issues or questions, see the main [README.md](./README.md) or [ARCHITECTURE_DIAGRAM.md](./ARCHITECTURE_DIAGRAM.md).
