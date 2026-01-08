# Unified Timeline System

A unified timeline visualization system that merges events from ALL streams (MeetGeek, Screenpipe, Filesystem, GitHub) into a single temporal view with instant navigation and correlation.

## Features

### Core Components

1. **UnifiedTimeline** - Main orchestrator
   - Merges events from all streams
   - Provides unified query interface
   - Auto-correlates related events
   - Performance: 10,000 events < 1 second

2. **EventMerger** - Event consolidation
   - Deduplicates similar events
   - Merges content from multiple sources
   - Importance scoring
   - Automatic entity extraction

3. **TemporalIndex** - Fast queries
   - Interval tree data structure
   - Time-based range queries < 100ms
   - Binary search optimization
   - Hour-based bucketing

4. **ContextualView** - Context filtering
   - Filter by venture/project
   - Track context switches
   - Stakeholder activity tracking
   - Context-aware navigation

5. **EventCorrelator** - Find relationships
   - Temporal correlation
   - Causal relationships
   - Contextual grouping
   - Sequential pattern detection

6. **TimelineNavigator** - Navigation commands
   - Jump to date/time
   - Next/previous decision
   - Next/previous blocker
   - Context switch navigation
   - Navigation history

7. **TimelineVisualization** - Text output
   - ASCII timeline
   - Hierarchical view
   - Clustered by context
   - Statistics summary

## Quick Start

```typescript
import { getUnifiedTimeline } from './fusion-core/timeline';
import { MeetGeekAdapter } from './fusion-core/correlate/adapters/meetgeek-adapter';
import { ScreenpipeAdapter } from './fusion-core/correlate/adapters/screenpipe-adapter';
import { FilesystemAdapter } from './fusion-core/correlate/adapters/filesystem-adapter';
import { GitHubAdapter } from './fusion-core/correlate/adapters/github-adapter';

// Initialize timeline
const timeline = getUnifiedTimeline({
  retentionDays: 30,
  maxEventsInMemory: 100000,
  correlationWindowMinutes: 15,
  autoCorrelate: true
});

// Initialize adapters
const meetgeekAdapter = new MeetGeekAdapter();
const screenpipeAdapter = new ScreenpipeAdapter();
const filesystemAdapter = new FilesystemAdapter();
const githubAdapter = new GitHubAdapter(config);

await meetgeekAdapter.initialize();
await screenpipeAdapter.initialize();
await filesystemAdapter.initialize();
await githubAdapter.initialize();

// Fetch and merge signals
const signals = [
  ...(await meetgeekAdapter.fetchSignals()),
  ...(await screenpipeAdapter.fetchSignals()),
  ...(await filesystemAdapter.fetchSignals()),
  ...(await githubAdapter.fetchSignals())
];

await timeline.addSignals(signals);

// Query timeline
const events = await timeline.query({
  startTime: new Date('2025-01-01'),
  endTime: new Date('2025-01-08'),
  venture: 'sunlink',
  includeCorrelations: true
});

// Navigate
const result = await timeline.navigateToNextDecision();
console.log(result.event?.description);

// Visualize
import { TimelineVisualization } from './fusion-core/timeline';
const ascii = TimelineVisualization.renderAsciiTimeline(events);
console.log(ascii);
```

## Command Palette Integration

All timeline features are accessible via keyboard shortcuts:

- `cmd+shift+g` - Navigate to date
- `cmd+]` - Next decision
- `cmd+[` - Previous decision
- `cmd+shift+]` - Next blocker
- `cmd+shift+[` - Previous blocker
- `cmd+alt+]` - Next context switch
- `cmd+alt+[` - Previous context switch
- `cmd+shift+e` - Show correlated events
- `cmd+shift+t` - Context timeline
- `cmd+shift+f` - Search timeline
- `cmd+shift+i` - Timeline statistics

## Performance Metrics

- **Event merging**: 10,000 events in < 1 second
- **Time-based query**: < 100ms for any range
- **Context filtering**: < 200ms
- **Navigation**: < 100ms to any point

## Architecture

### Event Flow

```
Stream Adapters → StreamSignals → EventMerger → MergedEvents
                                                      ↓
                                              TemporalIndex
                                              ContextualView
                                              EventCorrelator
                                                      ↓
                                              UnifiedTimeline
                                                      ↓
                                           TimelineNavigator
                                           TimelineVisualization
                                                      ↓
                                            CommandPalette
```

### Data Structures

- **Interval Tree**: O(log n) time range queries
- **Time Buckets**: O(1) bucketed access
- **Context Index**: Hash-based venture/project lookup
- **Correlation Graph**: Event relationship network

## Text-Based Visualization

### ASCII Timeline

```
================================================================================
                                  TIMELINE
================================================================================

▼▼▼ 2025-01-08 10:00 ▼▼▼

    10:23 · Activity in VS Code [screenpipe]
>>> 10:45 → Meeting: Sunlink Strategy [meetgeek]
    11:02 · Changed sunlink.ts [filesystem]
    11:15 ● Code commit [github]

▼▼▼ 2025-01-08 11:00 ▼▼▼

!!! 11:30 ✖ Blocked by API rate limit [meetgeek]
    11:45 ✓ Committed to fix by EOD [meetgeek]
```

### Hierarchical View

```
┌─ CONTEXTUAL CORRELATION ─┐
│  involving John, Sarah
│  Confidence: 85%
│  Duration: 15.5 minutes
│
│   → Meeting: Sunlink Strategy
│      Time: 10:45
│      Sources: meetgeek
│      People: John, Sarah, Mike
│      ⚠ DECISION
│
│   ● Changed sunlink.ts
│      Time: 11:02
│      Sources: filesystem
│      People: John
│
│   ● Code commit
│      Time: 11:15
│      Sources: github
│      People: John
│
└────────────────────────────────────────────────────────────────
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

## Importance Scoring

Events are scored 0-100 based on:

- Entity types (decisions +30, blockers +25, commitments +20)
- Participant count (+5 per person, max +20)
- Entity count (+2 per entity, max +10)
- Source priority (meetings +15, GitHub +10)
- Milestone keywords (+25)

## Correlation Types

- **Temporal**: Events within time window
- **Causal**: One event caused another
- **Contextual**: Same venture/project/people
- **Sequential**: Part of same workflow
- **Topical**: About same topic

## No Dashboards

All visualization is text-based for terminal display. No web dashboards, no React components. Pure keyboard-driven navigation through the command palette.
