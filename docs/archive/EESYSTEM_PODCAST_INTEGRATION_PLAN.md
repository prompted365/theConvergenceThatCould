> **DEPRECATED**: Integration completed. Pipeline at `adapters/eeshow-adaptor/`. Archived 2026-02-14.

# EESystem Podcast Pipeline Integration Plan for operationTorque

## Executive Summary

The EESystem podcast pipeline is a comprehensive content processing system that handles RSS ingestion, clip production, enrichment, and multi-platform distribution. This plan details how to integrate ("harpoon and winch") this system into operationTorque as a specialized signal stream adapter.

## 🎯 Current System Analysis

### Architecture Overview

```
eesystem-podcast-pipeline-prod/
├── RSS Feed Ingestion (Transistor FM)
├── Database Layer (SQLite pipeline.db)
├── Processing Engines
│   ├── Clip Production (produce_clips.py)
│   ├── Transcription (Whisper-based)
│   ├── Enrichment (influencer intelligence)
│   ├── Visual Asset Generation
│   └── Narrative Construction
├── Storage Layer ("lake/" bulk storage)
├── Studio (production-ready content)
└── Distribution (multi-platform export)
```

### Key Components Identified

1. **RSS Feed System** (`tools/data_import/eeshow_rss_import.py`)
   - Fetches from: `https://feeds.transistor.fm/everythings-energy`
   - Stores in: `pipeline.db` table `eeshow_anth`
   - Tracks: episodes, transcripts, chapters, metadata

2. **Database Schema**
   - Episode metadata (title, description, duration)
   - Processing status tracking
   - Enrichment data (JSON)
   - Transcript URLs and content

3. **Processing Engines**
   - **Clip Extraction**: FFmpeg-based surgical clip extraction
   - **Transcription**: Whisper integration for accurate timestamps
   - **Enrichment**: Influencer intelligence and relationship mining
   - **Visual Assets**: B-roll prompt generation and carousel creation
   - **Narrative Building**: 4-stage story arc construction

4. **Cron Jobs**
   - Currently: Daily at 6 AM for influencer intelligence
   - Needed: Weekly Thursday for RSS feed updates

## 🔄 Integration Strategy

### Phase 1: Signal Stream Adapter

Create a new adapter for operationTorque's correlation engine:

```typescript
// src/fusion-core/correlation/adapters/EESystemPodcastAdapter.ts
export class EESystemPodcastAdapter extends StreamAdapter {
  private dbPath = '/Users/breydentaylor/eesystem-podcast-pipeline-prod/pipeline.db';
  private rssUrl = 'https://feeds.transistor.fm/everythings-energy';

  async initialize(): Promise<void> {
    // Connect to SQLite database
    // Setup RSS polling (Thursday weekly)
    // Initialize processing queues
  }

  async fetchSignals(): Promise<RawSignal[]> {
    // Query new episodes from eeshow_anth table
    // Transform to RawSignal format
    // Include transcripts and metadata
  }

  async correlate(): Promise<CorrelatedPattern[]> {
    // Correlate with meeting transcripts (MeetGeek)
    // Match guest names with relationship graph
    // Identify topic overlaps with ventures
  }
}
```

### Phase 2: Context Mapping

Map podcast content to operationTorque ventures:

| Podcast Element | operationTorque Context |
|---|---|
| Episode guests | Stakeholder relationships |
| Topics discussed | Pattern detection |
| Clip narratives | Solution patterns |
| Influencer data | Network graph nodes |
| Production status | Validation gates |

### Phase 3: Processing Engine Integration

#### 3.1 Clip Production → Deduplication System

```typescript
// Hook clip production into deduplication
interface ClipSignal extends ContextualSignal {
  episode: number;
  timestamp: string;
  transcript: string;
  category: 'opening' | 'power' | 'solution' | 'resolution';
}

// Detect duplicate narratives across episodes
const deduplicator = getFilesystemDeduplicator();
await deduplicator.analyzeClips(clipSignals);
```

#### 3.2 Transcription → Screenpipe Timeline

```typescript
// Feed transcripts into unified timeline
interface TranscriptEvent extends TimelineEvent {
  source: 'eesystem-podcast';
  episode: number;
  speaker: string;
  content: string;
  timestamp: Date;
}

// Add to timeline for temporal correlation
const timeline = getUnifiedTimeline();
await timeline.addEvents(transcriptEvents);
```

#### 3.3 Enrichment → Relationship Graph

```typescript
// Mine relationships from guest interactions
interface PodcastRelationship {
  guest: string;
  host: 'Michael Scalar';
  episode: number;
  topics: string[];
  mentions: string[];
}

// Update relationship graph
const graph = getRelationshipGraph();
await graph.addInteractions(podcastRelationships);
```

### Phase 4: RSS Feed Automation

#### Weekly Thursday Cron Job

```bash
#!/bin/bash
# /Users/breydentaylor/operationTorque/cron/eesystem-weekly.sh

# Every Thursday at 10 AM
# 0 10 * * 4 /Users/breydentaylor/operationTorque/cron/eesystem-weekly.sh

echo "[$(date)] Starting EESystem weekly RSS sync"

# 1. Fetch RSS feed
python3 /Users/breydentaylor/eesystem-podcast-pipeline-prod/tools/data_import/eeshow_rss_import.py \
  --feed-url "https://feeds.transistor.fm/everythings-energy" \
  --db /Users/breydentaylor/eesystem-podcast-pipeline-prod/pipeline.db

# 2. Trigger operationTorque correlation
cd /Users/breydentaylor/operationTorque
npx ts-node src/fusion-core/correlation/trigger-eesystem.ts

# 3. Auto-tag new content
npx ts-node src/fusion-core/tagging/auto-tag-podcast.ts

# 4. Detect patterns
npx ts-node src/fusion-core/patterns/detect-podcast-patterns.ts

echo "[$(date)] EESystem sync complete"
```

### Phase 5: Fusion Core Integration Points

Map EESystem engines to fusion-core layers:

| EESystem Engine | Fusion-Core Layer | Integration Method |
|---|---|---|
| RSS Import | `ingest/` | New SignalSource adapter |
| Clip Production | `dedupe/` | Pattern extraction from clips |
| Transcription | `screenpipe/` | Timeline events from transcripts |
| Enrichment | `relationships/` | Guest network analysis |
| Visual Assets | `patterns/` | Narrative pattern detection |
| Studio Output | `validation/` | Quality gates for production |

## 📊 Data Flow Architecture

```mermaid
graph TB
    RSS[RSS Feed] --> Ingest[Fusion Ingest]
    Ingest --> Context[Context Detection]
    Context --> Enrich[Enrichment]

    Enrich --> Dedupe[Deduplication]
    Enrich --> Relations[Relationship Graph]
    Enrich --> Patterns[Pattern Detection]

    Dedupe --> Timeline[Unified Timeline]
    Relations --> Timeline
    Patterns --> Timeline

    Timeline --> Correlate[Cross-Stream Correlation]
    Correlate --> Commands[Command Palette]
```

## 🚀 Parallel Execution Plan

### Using HomeSkilletBoris Orchestration

```typescript
// src/fusion-core/eesystem/boris-podcast-processor.ts

export class PodcastBorisProcessor {
  async processInParallel(episodeIds: number[]): Promise<void> {
    const tasks = episodeIds.map(id => ({
      mode: 'constructor' as const,
      operation: async () => {
        // Process each episode in parallel
        await this.extractClips(id);
        await this.transcribe(id);
        await this.enrich(id);
        await this.detectPatterns(id);
      }
    }));

    // Execute with 3-4.5x speedup
    await boris.executeParallel(tasks);
  }
}
```

### Validation Gates

```typescript
// Quality gates for podcast processing
const podcastGates = {
  'transcript-accuracy': {
    threshold: 0.95,
    check: async (signal) => validateTranscriptAccuracy(signal)
  },
  'clip-quality': {
    threshold: 0.9,
    check: async (clip) => validateAudioVideo(clip)
  },
  'enrichment-completeness': {
    threshold: 0.85,
    check: async (data) => validateEnrichment(data)
  }
};
```

## 🎮 Command Palette Integration

Add new commands for podcast management:

```typescript
// New commands for CommandPalette.ts

this.registerCommand({
  id: 'podcast-sync-rss',
  title: 'Sync EESystem Podcast RSS',
  description: 'Fetch latest episodes from RSS feed',
  shortcut: 'cmd+alt+r',
  category: 'podcast',
  action: async () => this.syncPodcastRSS()
});

this.registerCommand({
  id: 'podcast-process-episode',
  title: 'Process Podcast Episode',
  description: 'Run full pipeline on episode',
  shortcut: 'cmd+alt+e',
  category: 'podcast',
  action: async () => this.processPodcastEpisode()
});

this.registerCommand({
  id: 'podcast-find-patterns',
  title: 'Find Podcast Patterns',
  description: 'Detect patterns across episodes',
  category: 'podcast',
  action: async () => this.findPodcastPatterns()
});

this.registerCommand({
  id: 'podcast-guest-network',
  title: 'Show Guest Network',
  description: 'View podcast guest relationships',
  category: 'podcast',
  action: async () => this.showGuestNetwork()
});
```

## 📋 Implementation Checklist

### Immediate Actions
- [ ] Create EESystemPodcastAdapter.ts
- [ ] Setup Thursday cron job
- [ ] Map database schema to signals
- [ ] Add podcast commands to palette

### Week 1
- [ ] Implement RSS feed adapter
- [ ] Connect to pipeline.db
- [ ] Transform episodes to signals
- [ ] Test correlation with existing streams

### Week 2
- [ ] Integrate clip production with dedupe
- [ ] Feed transcripts to timeline
- [ ] Extract guest relationships
- [ ] Implement pattern detection

### Week 3
- [ ] Setup validation gates
- [ ] Implement Boris parallel processing
- [ ] Add quality scoring
- [ ] Test end-to-end pipeline

### Week 4
- [ ] Performance optimization
- [ ] Documentation
- [ ] Integration testing
- [ ] Production deployment

## 🔑 Key Benefits

1. **Unified Context**: Podcast content becomes part of venture context
2. **Automatic Correlation**: Episodes correlate with meetings and projects
3. **Pattern Discovery**: Identify recurring themes across episodes
4. **Relationship Insights**: Track guest network and influences
5. **Content Reuse**: Detect duplicate narratives for efficiency
6. **Quality Control**: Validation gates ensure production quality
7. **Parallel Processing**: Boris orchestration for 3-4.5x speedup

## 📝 Notes

### RSS Feed Structure
- Episodes published weekly (typically Thursday)
- Each episode includes transcript URLs
- Chapters for navigation
- Guest metadata in description

### Database Considerations
- SQLite database at 4.9MB current size
- Consider migration to PostgreSQL for scale
- Implement incremental sync to avoid duplicates

### Performance Targets
- RSS sync: < 5 seconds
- Episode processing: < 30 seconds
- Pattern detection: < 10 seconds per episode
- Correlation: < 2 seconds across all streams

## 🎯 Success Criteria

1. **Automatic RSS ingestion every Thursday**
2. **All episodes available in Command Palette**
3. **Guest relationships visible in network graph**
4. **Patterns detected and reusable across ventures**
5. **Zero manual intervention required**
6. **Production quality maintained through gates**

---

*"Everything's Energy Show content becomes contextual intelligence in operationTorque"*