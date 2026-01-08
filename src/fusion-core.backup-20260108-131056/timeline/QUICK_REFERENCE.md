# Unified Timeline - Quick Reference

## Command Palette Shortcuts

### Navigation
- `cmd+shift+g` - Navigate to date
- `cmd+]` - Next decision
- `cmd+[` - Previous decision
- `cmd+shift+]` - Next blocker
- `cmd+shift+[` - Previous blocker
- `cmd+alt+]` - Next context switch
- `cmd+alt+[` - Previous context switch

### Views
- `cmd+shift+t` - Context timeline
- `cmd+shift+f` - Search timeline
- `cmd+shift+e` - Show correlated events
- `cmd+shift+i` - Timeline statistics
- `cmd+shift+l` - Build unified timeline

### Analysis
- `cmd+shift+p` - Detect patterns

## Quick Start

```typescript
// 1. Get timeline instance
import { getUnifiedTimeline } from './fusion-core/timeline';
const timeline = getUnifiedTimeline();

// 2. Add signals
await timeline.addSignals(signals);

// 3. Query
const events = await timeline.query({
  venture: 'sunlink',
  startTime: new Date('2025-01-01')
});

// 4. Navigate
const next = await timeline.navigateToNextDecision();

// 5. Visualize
import { TimelineVisualization } from './fusion-core/timeline';
const view = TimelineVisualization.renderAsciiTimeline(events);
console.log(view);
```

## Query Options

```typescript
{
  startTime?: Date,         // Filter by start time
  endTime?: Date,           // Filter by end time
  venture?: Venture,        // Filter by venture
  project?: string,         // Filter by project
  sources?: StreamSource[], // Filter by sources
  searchText?: string,      // Text search
  eventTypes?: string[],    // Filter by event type
  participants?: string[],  // Filter by people
  limit?: number,           // Limit results
  includeCorrelations?: boolean // Include related events
}
```

## Event Types

- `meeting` - MeetGeek meetings
- `screen_activity` - Screenpipe captures
- `file_change` - Filesystem modifications
- `code_activity` - GitHub commits/PRs
- `decision_made` - Extracted decisions
- `blocker_identified` - Identified blockers
- `commitment_made` - Commitments tracked
- `context_switch` - Venture/project changes

## Visual Indicators

- `→` Decision
- `✖` Blocker
- `✓` Commitment
- `★` Milestone
- `●` High importance (80+)
- `◐` Medium importance (60-79)
- `○` Low importance (40-59)
- `·` Minimal importance (0-39)

## Correlation Types

- **Temporal**: Events within time window
- **Causal**: One event caused another
- **Contextual**: Same venture/project/people
- **Sequential**: Part of same workflow
- **Topical**: About same topic

## Performance Targets

- Event merging: < 1s for 10,000 events
- Time-based query: < 100ms
- Context filtering: < 200ms
- Navigation: < 100ms

## Common Patterns

### Get last 24 hours for current venture
```typescript
const events = await timeline.getContextTimeline(
  { venture: 'sunlink' },
  24
);
```

### Find all decisions today
```typescript
const today = new Date();
today.setHours(0, 0, 0, 0);

const events = await timeline.query({
  startTime: today,
  eventTypes: ['decision_made']
});
```

### Navigate to next blocker after meeting
```typescript
const meeting = await timeline.query({
  eventTypes: ['meeting'],
  limit: 1
});

const blocker = await timeline.navigateToNextBlocker(
  meeting[0].timestamp
);
```

### Show correlated events
```typescript
const eventId = 'some-event-id';
const group = await timeline.findCorrelatedEvents(eventId);

if (group) {
  console.log(`Found ${group.events.length} related events`);
  console.log(`Type: ${group.correlationType}`);
  console.log(`Confidence: ${group.confidence * 100}%`);
}
```

### Get statistics
```typescript
const stats = await timeline.getStats();
console.log(`Total: ${stats.totalEvents}`);
console.log(`Decisions: ${stats.decisions}`);
console.log(`Blockers: ${stats.blockers}`);
console.log(`Context Switches: ${stats.contextSwitches}`);
```

## Tips

1. **Use auto-correlation**: Enable `autoCorrelate: true` in config
2. **Set appropriate retention**: Default 30 days, adjust as needed
3. **Limit queries**: Use `limit` parameter for large datasets
4. **Filter by context**: More efficient than full timeline queries
5. **Check performance**: Use `getPerformanceStats()` to monitor
6. **Use visualization**: Text output is faster than building UI
7. **Navigate smartly**: Use typed navigation (decisions, blockers)
8. **Check correlations**: Related events provide valuable context

## Troubleshooting

### Slow queries
- Reduce time range
- Add more filters (venture, project)
- Use limit parameter
- Check `getPerformanceStats()`

### Missing events
- Check adapter health
- Verify time range
- Check filters (venture, project)
- Ensure adapters initialized

### No correlations
- Increase `correlationWindowMinutes`
- Check `minConfidence` setting
- Ensure events have shared entities/participants
- Use `eventCorrelator.getCorrelationGroups()`

### Memory issues
- Reduce `maxEventsInMemory`
- Decrease `retentionDays`
- Call `pruneOldEventsIfNeeded()`
- Monitor `eventsInMemory`
