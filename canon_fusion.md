# Canon Fusion: Fusion Core Signal Processing

**Version**: 1.0.0
**Date**: 2026-01-09
**Scope**: Fusion Core signal processing, pattern matching, and correlation
**Parent**: `canon_global.md`

---

## Purpose

Fusion Core is the **signal processing and pattern matching engine** for operationTorque. It handles real-time data streams, correlation across ventures, and integration with audit systems.

---

## Architecture Overview

### Core Components

```
src/fusion-core/
├── anchors/              # Actor graphs and mission/pattern anchors
│   ├── actor-graph.ts   # Actor relationship modeling
│   ├── mission-anchors.ts
│   └── pattern-anchors.ts
├── automate/            # Action routing and digest generation
│   ├── action-router.ts
│   └── digest-generator.ts
├── correlation/         # Cross-venture signal correlation
│   ├── correlation-engine.ts
│   └── timeline.ts
├── deduplication/       # Signal deduplication system
│   ├── dedupe-engine.ts
│   └── similarity.ts
└── signals/             # Signal types and processors
    ├── signal-types.ts
    └── processor.ts
```

### Key Concepts

**Signal**: Atomic unit of information (event, metric, log, transcript)
**Pattern**: Recurring structure in signals (meeting topic, code pattern, user behavior)
**Anchor**: Reference point for correlation (actor, mission, time, location)
**Fusion**: Combining multiple signals to create higher-order insights

---

## Signal Types

### Core Signal Structure

```typescript
// From: src/fusion-core/signals/signal-types.ts
interface Signal {
  id: string;
  timestamp: Date;
  source: SignalSource;
  type: SignalType;
  payload: unknown;
  metadata: SignalMetadata;
  anchors: Anchor[];
}

enum SignalType {
  MEETING_TRANSCRIPT = 'meeting_transcript',
  WEBHOOK_EVENT = 'webhook_event',
  AUDIT_LOG = 'audit_log',
  METRIC = 'metric',
  CODE_CHANGE = 'code_change',
  USER_ACTION = 'user_action',
}

interface SignalMetadata {
  venture?: string;           // integraite, sunlink, etc.
  confidence: number;         // 0.0-1.0
  processingStage: string;    // raw, deduplicated, correlated, enriched
  epitaphId?: string;         // Audit trail reference
}
```

### Signal Sources

```typescript
enum SignalSource {
  MEETGEEK = 'meetgeek',           // Meeting transcripts
  WEBHOOK = 'webhook',             // Real-time events
  AUDIT_SYSTEM = 'audit',          // Epitaph logs
  BORIS = 'boris',                 // Pipeline execution
  SCREENPIPE = 'screenpipe',       // OCR/screen capture
  EESYSTEM = 'eesystem',           // Scheduled cron
  MANUAL = 'manual',               // User-submitted
}
```

---

## Signal Processing Pipeline

### 1. Ingestion

```typescript
// From: src/fusion-core/signals/processor.ts
class SignalProcessor {
  async ingest(rawSignal: RawSignal): Promise<Signal> {
    // 1. Validate structure
    this.validate(rawSignal);

    // 2. Enrich with metadata
    const signal = await this.enrich(rawSignal);

    // 3. Extract anchors
    signal.anchors = await this.extractAnchors(signal);

    // 4. Assign confidence (initial)
    signal.metadata.confidence = this.calculateInitialConfidence(signal);

    return signal;
  }
}
```

### 2. Deduplication

```typescript
// From: src/fusion-core/deduplication/dedupe-engine.ts
class DeduplicationEngine {
  async deduplicate(signal: Signal): Promise<DedupeResult> {
    // 1. Generate signal fingerprint
    const fingerprint = this.fingerprint(signal);

    // 2. Check against recent signals (24hr window)
    const similar = await this.findSimilar(fingerprint, { window: '24h' });

    // 3. If duplicate found, merge
    if (similar.length > 0) {
      return {
        isDuplicate: true,
        canonical: similar[0],
        merged: this.merge(signal, similar[0]),
      };
    }

    return { isDuplicate: false, canonical: signal };
  }

  private fingerprint(signal: Signal): string {
    // Hash based on content similarity, not exact match
    // Uses: timestamp proximity, actor overlap, topic similarity
    return createHash('sha256')
      .update(JSON.stringify({
        actors: signal.anchors.filter(a => a.type === 'actor').sort(),
        topic: this.extractTopic(signal),
        timeWindow: Math.floor(signal.timestamp.getTime() / 3600000), // Hour bucket
      }))
      .digest('hex');
  }
}
```

### 3. Correlation

```typescript
// From: src/fusion-core/correlation/correlation-engine.ts
class CorrelationEngine {
  async correlate(signal: Signal): Promise<Correlation[]> {
    const correlations: Correlation[] = [];

    // 1. Actor-based correlation
    const actorAnchors = signal.anchors.filter(a => a.type === 'actor');
    for (const anchor of actorAnchors) {
      const relatedSignals = await this.findByActor(anchor.id);
      correlations.push(...this.createActorCorrelations(signal, relatedSignals));
    }

    // 2. Mission-based correlation
    const missionAnchors = signal.anchors.filter(a => a.type === 'mission');
    for (const anchor of missionAnchors) {
      const relatedSignals = await this.findByMission(anchor.id);
      correlations.push(...this.createMissionCorrelations(signal, relatedSignals));
    }

    // 3. Pattern-based correlation
    const patterns = await this.extractPatterns(signal);
    for (const pattern of patterns) {
      const relatedSignals = await this.findByPattern(pattern);
      correlations.push(...this.createPatternCorrelations(signal, relatedSignals));
    }

    // 4. Cross-venture correlation
    if (signal.metadata.venture) {
      const crossVentureSignals = await this.findCrossVenture(signal);
      correlations.push(...this.createCrossVentureCorrelations(signal, crossVentureSignals));
    }

    return correlations;
  }
}
```

### 4. Enrichment

```typescript
// From: src/fusion-core/signals/processor.ts
class SignalProcessor {
  async enrich(signal: Signal): Promise<Signal> {
    // 1. NER (Named Entity Recognition)
    const entities = await this.nerEngine.extract(signal.payload);
    signal.metadata.entities = entities;

    // 2. Topic classification
    const topics = await this.topicClassifier.classify(signal.payload);
    signal.metadata.topics = topics;

    // 3. Sentiment analysis
    const sentiment = await this.sentimentAnalyzer.analyze(signal.payload);
    signal.metadata.sentiment = sentiment;

    // 4. Action items extraction
    const actions = await this.actionExtractor.extract(signal.payload);
    signal.metadata.actions = actions;

    return signal;
  }
}
```

---

## Anchor System

### Anchor Types

```typescript
// From: src/fusion-core/anchors/actor-graph.ts
interface Anchor {
  id: string;
  type: AnchorType;
  label: string;
  metadata: Record<string, unknown>;
}

enum AnchorType {
  ACTOR = 'actor',         // Person, system, agent
  MISSION = 'mission',     // Project, initiative, goal
  PATTERN = 'pattern',     // Recurring behavior, topic
  LOCATION = 'location',   // Physical or digital location
  TIME = 'time',          // Temporal reference
  VENTURE = 'venture',    // Integraite, Sunlink, etc.
}
```

### Actor Graph

```typescript
// From: src/fusion-core/anchors/actor-graph.ts
class ActorGraph {
  private nodes: Map<string, Actor>;
  private edges: Map<string, ActorRelationship[]>;

  addActor(actor: Actor): void {
    this.nodes.set(actor.id, actor);
  }

  addRelationship(from: string, to: string, type: RelationshipType): void {
    const edge: ActorRelationship = {
      from,
      to,
      type,
      weight: 1.0,  // Increases with repeated interactions
      firstSeen: new Date(),
      lastSeen: new Date(),
    };

    if (!this.edges.has(from)) {
      this.edges.set(from, []);
    }
    this.edges.get(from)!.push(edge);
  }

  // Find actors frequently collaborating with target actor
  findCollaborators(actorId: string, minWeight: number = 0.5): Actor[] {
    const relationships = this.edges.get(actorId) || [];
    return relationships
      .filter(r => r.weight >= minWeight)
      .map(r => this.nodes.get(r.to))
      .filter(Boolean) as Actor[];
  }
}
```

### Mission Anchors

```typescript
// From: src/fusion-core/anchors/mission-anchors.ts
interface MissionAnchor extends Anchor {
  type: 'mission';
  status: 'active' | 'completed' | 'blocked';
  venture?: string;
  startDate: Date;
  targetDate?: Date;
  milestones: Milestone[];
  relatedActors: string[];  // Actor IDs
  signalCount: number;      // How many signals reference this mission
}

class MissionAnchorManager {
  async linkSignalToMission(signal: Signal, missionId: string): Promise<void> {
    const mission = await this.getMission(missionId);

    // Add mission anchor to signal
    signal.anchors.push({
      id: missionId,
      type: 'mission',
      label: mission.label,
      metadata: { venture: mission.venture },
    });

    // Increment mission signal count
    mission.signalCount++;
    await this.updateMission(mission);
  }
}
```

### Pattern Anchors

```typescript
// From: src/fusion-core/anchors/pattern-anchors.ts
interface PatternAnchor extends Anchor {
  type: 'pattern';
  category: 'meeting-type' | 'code-pattern' | 'user-behavior' | 'anomaly';
  frequency: number;       // How often this pattern appears
  confidence: number;      // 0.0-1.0
  examples: Signal[];      // Representative signals
  template?: unknown;      // Pattern template/schema
}

class PatternDetector {
  async detectPatterns(signals: Signal[]): Promise<PatternAnchor[]> {
    // 1. Cluster signals by similarity
    const clusters = await this.cluster(signals);

    // 2. For each cluster, extract common pattern
    const patterns: PatternAnchor[] = [];
    for (const cluster of clusters) {
      const pattern = this.extractPattern(cluster);
      if (pattern.confidence > 0.7) {
        patterns.push(pattern);
      }
    }

    return patterns;
  }
}
```

---

## Cross-Venture Correlation

### Correlation Engine

```typescript
// From: src/fusion-core/correlation/correlation-engine.ts
interface Correlation {
  signal1: string;  // Signal ID
  signal2: string;  // Signal ID
  type: CorrelationType;
  confidence: number;
  metadata: Record<string, unknown>;
}

enum CorrelationType {
  ACTOR_OVERLAP = 'actor_overlap',         // Same people involved
  MISSION_RELATED = 'mission_related',     // Part of same mission
  PATTERN_MATCH = 'pattern_match',         // Same recurring pattern
  TEMPORAL_PROXIMITY = 'temporal_proximity', // Close in time
  CAUSAL = 'causal',                       // One caused the other
  VENTURE_BRIDGE = 'venture_bridge',       // Links two ventures
}

class CorrelationEngine {
  // Example: Find signals that bridge two ventures
  async findVentureBridges(venture1: string, venture2: string): Promise<Correlation[]> {
    // 1. Find signals mentioning both ventures
    const signals1 = await this.signalStore.findByVenture(venture1);
    const signals2 = await this.signalStore.findByVenture(venture2);

    // 2. Look for actor overlap
    const correlations: Correlation[] = [];
    for (const s1 of signals1) {
      for (const s2 of signals2) {
        const actorOverlap = this.calculateActorOverlap(s1, s2);
        if (actorOverlap > 0.5) {
          correlations.push({
            signal1: s1.id,
            signal2: s2.id,
            type: CorrelationType.VENTURE_BRIDGE,
            confidence: actorOverlap,
            metadata: { ventures: [venture1, venture2] },
          });
        }
      }
    }

    return correlations;
  }
}
```

### Unified Timeline

```typescript
// From: src/fusion-core/correlation/timeline.ts
class UnifiedTimeline {
  async generateTimeline(filters?: TimelineFilters): Promise<TimelineEntry[]> {
    // 1. Fetch signals across all ventures
    const signals = await this.signalStore.findAll(filters);

    // 2. Sort by timestamp
    signals.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

    // 3. Group by temporal proximity (1-hour windows)
    const grouped = this.groupByTimeWindow(signals, 3600000);

    // 4. For each group, identify correlations
    const entries: TimelineEntry[] = [];
    for (const group of grouped) {
      const correlations = await this.correlationEngine.correlate(group);
      entries.push({
        timestamp: group[0].timestamp,
        signals: group,
        correlations,
        ventures: [...new Set(group.map(s => s.metadata.venture))],
      });
    }

    return entries;
  }
}
```

---

## Integration with Boris

### Streaming Fusion

```typescript
// Boris Infrastructure mode uses Fusion Core for streaming
class BorisFusionIntegration {
  async processPipelineWithFusion(pipeline: Pipeline): Promise<void> {
    const executor = new BorisPipelineExecutor('./pipelines', 'infrastructure');

    // Each stage produces signals that feed into Fusion Core
    executor.on('stage-complete', async (stage, result) => {
      const signal: Signal = {
        id: uuidv4(),
        timestamp: new Date(),
        source: SignalSource.BORIS,
        type: SignalType.METRIC,
        payload: result,
        metadata: {
          venture: pipeline.venture,
          confidence: 1.0,
          processingStage: 'raw',
        },
        anchors: [
          { id: pipeline.id, type: 'mission', label: pipeline.name, metadata: {} },
        ],
      };

      // Send to Fusion Core for processing
      await this.fusionCore.ingest(signal);
    });

    await executor.execute(pipeline.name);
  }
}
```

---

## Integration with Audit System

### Epitaph Signals

```typescript
// Every epitaph generates a signal
class AuditFusionBridge {
  async onEpitaphCreated(epitaph: Epitaph): Promise<void> {
    const signal: Signal = {
      id: epitaph.id,
      timestamp: epitaph.timestamp,
      source: SignalSource.AUDIT_SYSTEM,
      type: SignalType.AUDIT_LOG,
      payload: epitaph,
      metadata: {
        confidence: epitaph.confidence,
        processingStage: 'enriched',
        epitaphId: epitaph.id,
      },
      anchors: epitaph.anchors,
    };

    // Process through Fusion Core
    await this.fusionCore.ingest(signal);

    // Correlate with other signals to detect patterns
    const correlations = await this.fusionCore.correlate(signal);

    // If pattern detected, adjust confidence gates
    if (correlations.some(c => c.type === CorrelationType.PATTERN_MATCH)) {
      await this.metaLearningEngine.adjustConfidenceGates(correlations);
    }
  }
}
```

---

## Quiver Integration

### Signal as Quiver Node

Fusion Core processes signals as nodes in a directed graph:

```typescript
// Signals form a quiver where arrows represent correlations
interface SignalQuiver {
  nodes: Signal[];               // Signals are nodes
  arrows: Correlation[];         // Correlations are arrows
  weights: Map<string, number>;  // Correlation confidence as weights
}

class FusionQuiverProcessor {
  async processQuiver(quiver: SignalQuiver): Promise<ProcessedQuiver> {
    // 1. Forward pass: Propagate confidence through correlations
    for (const arrow of quiver.arrows) {
      const source = quiver.nodes.find(n => n.id === arrow.signal1);
      const target = quiver.nodes.find(n => n.id === arrow.signal2);

      if (source && target) {
        // Confidence propagation
        const propagatedConfidence = source.metadata.confidence * arrow.confidence;
        target.metadata.confidence = Math.max(
          target.metadata.confidence,
          propagatedConfidence
        );
      }
    }

    // 2. Identify strongly connected components (signal clusters)
    const clusters = this.findStronglyConnectedComponents(quiver);

    // 3. Generate insights from clusters
    const insights = await this.generateInsights(clusters);

    return { quiver, clusters, insights };
  }
}
```

---

## Performance Optimization

### Caching

```typescript
class FusionCache {
  // Cache fingerprints for deduplication (24hr TTL)
  private fingerprintCache = new LRU({ max: 10000, ttl: 86400000 });

  // Cache actor graphs (1hr TTL)
  private actorGraphCache = new LRU({ max: 100, ttl: 3600000 });

  // Cache pattern anchors (persistent)
  private patternCache = new Map<string, PatternAnchor>();
}
```

### Streaming Processing

```typescript
// Process signals in streaming fashion, don't load all into memory
class StreamingFusionProcessor {
  async* processStream(signalStream: AsyncIterable<Signal>): AsyncIterable<ProcessedSignal> {
    for await (const signal of signalStream) {
      // 1. Deduplicate
      const deduped = await this.dedupe(signal);
      if (deduped.isDuplicate) continue;

      // 2. Correlate (only with recent signals in cache)
      const correlations = await this.correlateWithCache(signal);

      // 3. Enrich
      const enriched = await this.enrich(signal);

      yield { signal: enriched, correlations };
    }
  }
}
```

---

## Agent Guidelines

### When to Use Fusion Core
1. **Real-time event processing** - Webhooks, cron jobs, user actions
2. **Cross-venture insights** - Finding connections between ventures
3. **Pattern detection** - Identifying recurring behaviors
4. **Audit analysis** - Processing epitaph logs for meta-learning

### When NOT to Use Fusion Core
1. **Simple lookups** - Direct database queries more efficient
2. **Batch historical analysis** - Use dedicated analytics pipeline
3. **Deterministic transforms** - No need for correlation/enrichment

### Best Practices
1. **Assign proper signal types** - Use correct SignalType enum
2. **Include anchors** - More anchors = better correlation
3. **Set confidence accurately** - Reflects reliability of source
4. **Monitor performance** - Streaming vs batch trade-offs
5. **Cache aggressively** - Fusion is CPU-intensive

---

## Related Canon Documents

- `canon_global.md` - Parent document with governance principles
- `canon_boris.md` - Boris integration with Fusion streams
- `canon_audit.md` - Epitaph signals and meta-learning
- `canon_quivers.md` - Quiver graph structures for signal processing

---

**Authority**: This document defines Fusion Core signal processing for operationTorque.

**Updates**: Version 1.0.0 (2026-01-09) - Initial Fusion canonical documentation
