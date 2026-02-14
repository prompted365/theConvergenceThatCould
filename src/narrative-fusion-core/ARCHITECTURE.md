# Narrative Fusion Core - Architecture & Pipeline Design

**Version:** 1.0.0
**Date:** 2026-01-17
**Integration:** AudioX + Fusion Core + Boris Strike

---

## Executive Summary

The **Narrative Fusion Core** combines AudioX's narrative-aware media processing with Fusion Core's signal correlation engine to create a **semantically-grounded, ethically-constrained media fusion system**.

### Key Innovation

Traditional fusion systems process signals as data. Narrative Fusion processes signals as **narrative beats** with:
- **Zone awareness** - semantic boundaries in narrative space
- **Motivation routing** - salience mapped to motivation layers
- **Ethical constraints** - manipulation prevention by construction
- **Cross-modal binding** - audio/video/text share latent narrative structure

---

## Core Concepts

### 1. Narrative Signal

Extension of Fusion Core `Signal` with narrative metadata:

```typescript
interface NarrativeSignal extends Signal {
  narrative: {
    zone: ZoneType;              // Narrative context
    motivationLayer: MotivationLayer;
    intent: string;              // Why this moment exists
    constraints: NarrativeConstraint[];
    emission: EmissionSpec;       // What to generate
  };

  grammar: {
    soundDesign: string[];       // Positive audio elements
    volumeLayers: VolumeHierarchy;
    spatial: SpatialConfig;
    narrative: string;           // Emotional/story beat
    exclude: string[];           // Hard negative boundaries
  };
}
```

### 2. Zone Types (from AudioX)

```typescript
enum ZoneType {
  OPENER = 'opener',           // Intimate, warm, establishing
  WASTELAND = 'wasteland',     // Tension, action, threat
  MODERN_WORLD = 'modern',     // Urban, educational, informational
  RESOLUTION = 'resolution',    // Hope, warmth, resolution
  CUSTOM = 'custom'            // User-defined zones
}
```

### 3. Motivation Layers (Ethical Framework)

```typescript
enum MotivationLayer {
  PRIMITIVE = 'primitive',     // Survival, comfort, safety
  COGNITIVE = 'cognitive',     // Curiosity, learning, understanding
  SELF_IMAGE = 'self_image',   // Identity, meaning, purpose
  SOCIAL = 'social',           // AVOIDED - prevents manipulation
  PRESTIGE = 'prestige'        // AVOIDED - prevents coercion
}
```

### 4. Volume Hierarchy = Salience Routing

```typescript
interface VolumeHierarchy {
  background: {
    level: number;             // dB relative to reference
    elements: string[];        // What lives here
    motivationMap: MotivationLayer;
  };
  midground: {
    level: number;
    elements: string[];
    motivationMap: MotivationLayer;
  };
  foreground: {
    level: number;
    elements: string[];
    motivationMap: MotivationLayer;
  };
}
```

---

## Civilization Prior Index

**NEW (2026-01-17):** Analog index of timeless narratives for archetypal grounding

The Civilization Prior Index provides **300+ Aesop's Fables + 28 Prophet chapters** as baseline narratives that have been preserved through millennia. These priors serve as:

1. **Coherence Grounding** - Check if signals align with archetypal patterns
2. **Archetype Classification** - ML-based replacement for heuristic motivation detection
3. **Frequency Levers** - Signal/noise discrimination using sonar frequency analysis

### Components

```typescript
// 1. Civilization Prior Index
const priorIndex = await createCivilizationPriorIndex({
  aesopPath: '/path/to/aesops300fablesscraped.txt',
  prophetPath: '/path/to/theprophet_scrape.txt',
  embeddingDimension: 128,
  enableCache: true,
});

// 2. Archetype Classifier (replaces heuristics)
const classifier = createArchetypeClassifier({
  useWASM: false,  // Set true for Rust/WASM performance
  confidenceThreshold: 0.7,
  topK: 10,
});

classifier.train(allPriors);

// 3. Frequency Analyzer (signal vs noise)
const frequencyAnalyzer = createFrequencyAnalyzer({
  useWASM: false,  // Set true for Rust/WASM performance
  sonarDataPath: '/path/to/sonar_data.csv',
  confidenceThreshold: 0.7,
});

await frequencyAnalyzer.train();
```

### Integration in Pipeline

```typescript
async function processSignal(signal: NarrativeSignal): Promise<void> {
  // 1. Coherence check against civilization priors
  const embedding = await computeEmbedding(signal.narrative.intent);
  const similarPriors = await priorIndex.search(embedding, 5);
  const coherence = calculateCoherence(embedding, similarPriors);

  if (coherence < 0.3) {
    signal.metadata.confidence *= coherence;
    await emitTelemetry(ethicalViolation(
      signal.id,
      'civilization_divergence',
      'coherence',
      'warning',
      'Signal lacks archetypal grounding'
    ));
  }

  // 2. Archetype-based motivation detection
  const classification = await classifier.classify(
    signal.narrative.intent,
    embedding
  );

  signal.narrative.motivationLayer = classification.motivationLayers[0];

  // Block manipulative layers
  if (classification.motivationLayers.includes('social') ||
      classification.motivationLayers.includes('prestige')) {
    throw new Error('Ethical violation: SOCIAL/PRESTIGE layer');
  }

  // 3. Frequency-based signal filtering
  const features = extractFrequencyFeatures(signal);
  const analysis = await frequencyAnalyzer.analyze(features);

  if (analysis.signalStrength < 0.5) {
    signal.metadata.confidence *= analysis.signalStrength;
    console.warn(`Low signal: ${(analysis.signalStrength * 100).toFixed(1)}%`);
  }
}
```

### Rust/WASM Optimization

For heavy ML workloads, offload to Rust/WASM for 3-10x speedup:

```rust
// crates/archetype_classifier/src/lib.rs
#[wasm_bindgen]
impl ArchetypeClassifier {
    pub fn classify_batch(&self, embeddings: &[f32], k: usize) -> Vec<Classification> {
        // Parallel k-NN with SIMD optimizations
        // 5-10x faster than JavaScript
    }
}

// crates/frequency_analyzer/src/lib.rs
#[wasm_bindgen]
impl FrequencyAnalyzer {
    pub fn analyze_batch(&self, features: &[f32]) -> Vec<Analysis> {
        // Parallel processing with rayon
        // 3-10x faster than JavaScript
    }
}
```

**Gold Files:**
- `aesops300fablesscraped.txt` - 300+ fables, 4,571 lines
- `theprophet_scrape.txt` - 28 chapters, 2,239 lines
- `sonar_data.csv` - 208 samples, 60 frequency features (Mine vs Rock)
- `semantic_segmentation_underwater/` - Underwater scene segmentation (future)

**Status:** ✅ Complete - Ready for Integration
**See:** `civilization-prior/README.md` for full documentation

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│                   Event Sources                          │
│  (Webhooks, Cron, Screenpipe, AudioX, User Actions)    │
└─────────────────┬───────────────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────────────────────┐
│              Signal Ingestion Layer                      │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐             │
│  │ Validate │→ │ Enrich   │→ │ Extract  │             │
│  │ Structure│  │ Metadata │  │ Anchors  │             │
│  └──────────┘  └──────────┘  └──────────┘             │
└─────────────────┬───────────────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────────────────────┐
│           Narrative Classification Layer                 │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────┐     │
│  │ Zone         │  │ Motivation   │  │ Grammar  │     │
│  │ Classifier   │  │ Router       │  │ Extractor│     │
│  └──────────────┘  └──────────────┘  └──────────┘     │
└─────────────────┬───────────────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────────────────────┐
│              Fusion Processing Loop                      │
│                                                          │
│  ┌──────────────────────────────────────────────────┐  │
│  │  1. Deduplication  (fingerprint + merge)         │  │
│  │  2. Correlation    (actor/mission/pattern/zone)  │  │
│  │  3. Zone Fusion    (narrative coherence)         │  │
│  │  4. Motivation     (ethical constraint check)    │  │
│  │  5. Enrichment     (NER, topics, sentiment)      │  │
│  └──────────────────────────────────────────────────┘  │
└─────────────────┬───────────────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────────────────────┐
│              Action Routing Layer                        │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐             │
│  │ Immediate│  │ Digest   │  │ Archive  │             │
│  │ Alert    │  │ Generator│  │ Storage  │             │
│  └──────────┘  └──────────┘  └──────────┘             │
└─────────────────┬───────────────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────────────────────┐
│              Output Channels                             │
│  (Epitaph Log, Webhook, UI, Boris Pipeline)            │
└─────────────────────────────────────────────────────────┘
```

---

## Event Loop Design

### Main Processing Loop

```typescript
/**
 * Narrative Fusion Core - Main Event Loop
 *
 * Runs continuously, processing signals as they arrive
 * Integrates with Boris for parallel execution
 */

class NarrativeFusionCore {
  private running: boolean = false;
  private signalQueue: AsyncQueue<RawSignal>;
  private batchWindow: number = 5000; // 5 seconds
  private batchSize: number = 100;

  /**
   * Main event loop - runs continuously
   */
  async start(): Promise<void> {
    this.running = true;

    console.log('🎯 Narrative Fusion Core starting...');
    console.log('  Mode: Streaming with batch optimization');
    console.log('  Batch Window: 5s');
    console.log('  Integration: Boris Strike + Epitaph');

    while (this.running) {
      try {
        // 1. Collect signals (batch within time window)
        const batch = await this.collectBatch();

        if (batch.length === 0) {
          await this.sleep(100);
          continue;
        }

        console.log(`Processing batch: ${batch.length} signals`);

        // 2. Process batch through pipeline
        await this.processBatch(batch);

      } catch (error) {
        console.error('Pipeline error:', error);
        await this.handleError(error);
      }
    }
  }

  /**
   * Collect signals into batch
   * - Wait up to batchWindow ms
   * - OR until batchSize reached
   */
  private async collectBatch(): Promise<RawSignal[]> {
    const batch: RawSignal[] = [];
    const deadline = Date.now() + this.batchWindow;

    while (Date.now() < deadline && batch.length < this.batchSize) {
      const signal = await this.signalQueue.poll(100); // 100ms timeout
      if (signal) {
        batch.push(signal);
      }
    }

    return batch;
  }

  /**
   * Process batch through narrative fusion pipeline
   */
  private async processBatch(batch: RawSignal[]): Promise<void> {
    // Stage 1: Ingest & Classify (parallel)
    const narrativeSignals = await this.parallelIngest(batch);

    // Stage 2: Deduplicate
    const dedupedSignals = await this.deduplicatePhase(narrativeSignals);

    // Stage 3: Correlate (zone-aware)
    const correlatedSignals = await this.correlatePhase(dedupedSignals);

    // Stage 4: Zone Fusion
    const fusedSignals = await this.zoneFusionPhase(correlatedSignals);

    // Stage 5: Motivation Check (ethical constraints)
    const ethicalSignals = await this.motivationCheckPhase(fusedSignals);

    // Stage 6: Enrich
    const enrichedSignals = await this.enrichmentPhase(ethicalSignals);

    // Stage 7: Route to actions
    await this.routingPhase(enrichedSignals);
  }
}
```

### Boris Strike Integration

```typescript
/**
 * Parallel ingestion using Boris Strike pattern
 */
class ParallelIngestor {
  private boris: BorisWASM;

  async ingest(batch: RawSignal[]): Promise<NarrativeSignal[]> {
    // Use Boris Constructor mode for parallel processing
    const missions = batch.map((signal, idx) =>
      MissionFactory.processing(
        `Ingest-${idx}`,
        `Process signal ${signal.id}`
      )
    );

    // Execute in parallel (3.2x-4.5x speedup)
    const results = await Promise.all(
      missions.map(m => this.processSignal(m))
    );

    return results;
  }

  private async processSignal(mission: Mission): Promise<NarrativeSignal> {
    // 1. Validate structure
    this.validate(signal);

    // 2. Classify narrative zone
    const zone = await this.zoneClassifier.classify(signal);

    // 3. Extract 5-section grammar
    const grammar = await this.grammarExtractor.extract(signal);

    // 4. Determine motivation layer
    const motivationLayer = this.motivationRouter.route(grammar);

    // 5. Create narrative signal
    return {
      ...signal,
      narrative: {
        zone,
        motivationLayer,
        intent: grammar.narrative,
        constraints: this.extractConstraints(grammar),
        emission: this.parseEmission(grammar)
      },
      grammar
    };
  }
}
```

---

## Zone Fusion Algorithm

```typescript
/**
 * Zone-Aware Correlation
 *
 * Signals in the same zone have higher correlation potential
 * Zone transitions create narrative boundaries
 */
class ZoneFusionEngine {
  async fuse(signals: NarrativeSignal[]): Promise<ZoneFusion[]> {
    const fusions: ZoneFusion[] = [];

    // 1. Group by zone
    const byZone = this.groupByZone(signals);

    // 2. For each zone, correlate signals
    for (const [zone, zoneSignals] of byZone.entries()) {
      const zoneCorrelation = await this.correlateWithinZone(
        zone,
        zoneSignals
      );

      fusions.push({
        zone,
        signals: zoneSignals,
        coherence: this.calculateCoherence(zoneCorrelation),
        transitions: this.detectTransitions(zoneSignals),
        crossfadeStrategy: this.determineCrossfade(zone)
      });
    }

    // 3. Detect zone transitions
    const transitions = this.detectZoneTransitions(signals);

    // 4. Apply transition rules
    for (const transition of transitions) {
      const fusion = this.fuseTransition(transition);
      fusions.push(fusion);
    }

    return fusions;
  }

  /**
   * Zone-specific crossfade strategy
   */
  private determineCrossfade(zone: ZoneType): CrossfadeStrategy {
    switch (zone) {
      case ZoneType.OPENER:
        return { duration: 250, curve: 'smooth' };

      case ZoneType.WASTELAND:
        return { duration: 100, curve: 'sharp' }; // Zone change

      case ZoneType.MODERN_WORLD:
        return { duration: 100, curve: 'sharp' };

      case ZoneType.RESOLUTION:
        return { duration: 250, curve: 'smooth' };

      default:
        return { duration: 150, curve: 'linear' };
    }
  }

  /**
   * Detect zone transitions (narrative boundaries)
   */
  private detectZoneTransitions(
    signals: NarrativeSignal[]
  ): ZoneTransition[] {
    const transitions: ZoneTransition[] = [];

    for (let i = 1; i < signals.length; i++) {
      const prev = signals[i - 1];
      const curr = signals[i];

      if (prev.narrative.zone !== curr.narrative.zone) {
        transitions.push({
          from: prev,
          to: curr,
          fromZone: prev.narrative.zone,
          toZone: curr.narrative.zone,
          crossfade: this.calculateTransitionCrossfade(
            prev.narrative.zone,
            curr.narrative.zone
          ),
          narrativeShift: this.analyzeNarrativeShift(prev, curr)
        });
      }
    }

    return transitions;
  }
}
```

---

## Motivation Layer Constraint Checker

```typescript
/**
 * Ethical Constraint Enforcement
 *
 * Prevents signals from activating inappropriate motivation layers
 */
class MotivationConstraintChecker {
  private blockedLayers: Set<MotivationLayer> = new Set([
    MotivationLayer.SOCIAL,
    MotivationLayer.PRESTIGE
  ]);

  async check(signal: NarrativeSignal): Promise<ConstraintCheckResult> {
    // 1. Analyze grammar for manipulation indicators
    const indicators = this.detectManipulation(signal.grammar);

    // 2. Check if signal attempts to activate blocked layers
    const violations: MotivationViolation[] = [];

    if (indicators.music) {
      violations.push({
        type: 'music_detected',
        layer: MotivationLayer.SOCIAL,
        severity: 'critical',
        remediation: 'Remove music elements from SOUND_DESIGN'
      });
    }

    if (indicators.melody) {
      violations.push({
        type: 'melody_detected',
        layer: MotivationLayer.SOCIAL,
        severity: 'critical',
        remediation: 'Add melody to EXCLUDE section'
      });
    }

    if (indicators.prestige_language) {
      violations.push({
        type: 'prestige_trigger',
        layer: MotivationLayer.PRESTIGE,
        severity: 'high',
        remediation: 'Rewrite NARRATIVE without status markers'
      });
    }

    // 3. Verify EXCLUDE section contains required constraints
    const requiredExcludes = [
      'no music', 'no melody', 'no harmony', 'no singing',
      'no instruments', 'no beat', 'no rhythm'
    ];

    const missing = requiredExcludes.filter(
      req => !signal.grammar.exclude.some(exc => exc.includes(req))
    );

    if (missing.length > 0) {
      violations.push({
        type: 'missing_constraints',
        layer: MotivationLayer.SOCIAL,
        severity: 'medium',
        remediation: `Add to EXCLUDE: ${missing.join(', ')}`
      });
    }

    return {
      passed: violations.length === 0,
      violations,
      allowedLayers: [
        MotivationLayer.PRIMITIVE,
        MotivationLayer.COGNITIVE,
        MotivationLayer.SELF_IMAGE
      ]
    };
  }

  /**
   * Detect manipulation indicators in grammar
   */
  private detectManipulation(grammar: NarrativeGrammar): ManipulationIndicators {
    return {
      music: this.containsMusic(grammar.soundDesign),
      melody: this.containsMelody(grammar.soundDesign),
      prestige_language: this.containsPrestigeLanguage(grammar.narrative),
      social_triggers: this.containsSocialTriggers(grammar.narrative),
      coercion_patterns: this.detectCoercionPatterns(grammar)
    };
  }
}
```

---

## Pipeline Loop Patterns

### 1. Continuous Streaming Loop

```typescript
/**
 * Real-time streaming processor
 * Use for: Webhooks, live events, immediate processing
 */
class StreamingLoop {
  async* process(
    signalStream: AsyncIterable<RawSignal>
  ): AsyncIterable<ProcessedSignal> {
    for await (const signal of signalStream) {
      // Process immediately
      const narrative = await this.ingest(signal);
      const deduped = await this.deduplicate(narrative);

      if (deduped.isDuplicate) continue;

      const correlated = await this.correlate(deduped.canonical);
      const fused = await this.zoneFuse(correlated);
      const checked = await this.motivationCheck(fused);
      const enriched = await this.enrich(checked);

      yield enriched;
    }
  }
}
```

### 2. Batch Window Loop

```typescript
/**
 * Batched processor with time windows
 * Use for: Digest generation, periodic correlation updates
 */
class BatchWindowLoop {
  async processBatch(
    windowMs: number = 5000
  ): Promise<void> {
    while (this.running) {
      // Collect signals for window duration
      const batch = await this.collectWindow(windowMs);

      if (batch.length === 0) {
        await this.sleep(100);
        continue;
      }

      // Process entire batch in parallel (Boris Strike)
      const results = await this.borisBatch(batch);

      // Correlate across batch
      const correlations = await this.correlateBatch(results);

      // Generate insights
      const insights = await this.generateInsights(correlations);

      // Emit digest
      await this.emitDigest(insights);

      await this.sleep(windowMs);
    }
  }
}
```

### 3. Event-Driven Loop

```typescript
/**
 * Event-driven processor
 * Use for: Webhook responses, action triggers
 */
class EventDrivenLoop {
  private eventBus: EventEmitter;

  async start(): Promise<void> {
    // Subscribe to event sources
    this.eventBus.on('signal:received', async (signal) => {
      await this.processSignal(signal);
    });

    this.eventBus.on('zone:transition', async (transition) => {
      await this.handleZoneTransition(transition);
    });

    this.eventBus.on('motivation:violation', async (violation) => {
      await this.handleViolation(violation);
    });

    this.eventBus.on('correlation:detected', async (correlation) => {
      await this.handleCorrelation(correlation);
    });

    // Start event loop
    await this.eventBus.listen();
  }
}
```

---

## Integration Points

### 1. Boris Strike Integration

```typescript
/**
 * Parallel processing with Boris
 */
const fusionStrike = {
  stages: [
    {
      id: 'parallel-ingest',
      parallel: true,
      tasks: signals.map(s => ({
        type: 'ingest',
        signal: s.id
      }))
    },
    {
      id: 'zone-correlation',
      parallel: true,
      depends_on: ['parallel-ingest'],
      tasks: zones.map(z => ({
        type: 'correlate-zone',
        zone: z
      }))
    },
    {
      id: 'fusion',
      parallel: false,
      depends_on: ['zone-correlation'],
      task: { type: 'fuse-all' }
    }
  ]
};
```

### 2. Epitaph System Integration

```typescript
/**
 * Every narrative decision logged as epitaph
 */
async function logNarrativeDecision(
  signal: NarrativeSignal,
  decision: FusionDecision
): Promise<void> {
  const epitaph: Epitaph = {
    id: uuidv4(),
    timestamp: new Date(),
    decision: 'narrative_fusion',
    context: {
      signalId: signal.id,
      zone: signal.narrative.zone,
      motivationLayer: signal.narrative.motivationLayer
    },
    rationale: decision.reasoning,
    confidence: decision.confidence,
    outcome: 'pending',
    metadata: {
      grammar: signal.grammar,
      correlations: decision.correlations.length,
      ethicalCheckPassed: decision.ethicalCheck.passed
    }
  };

  await auditSystem.createEpitaph(epitaph);
}
```

### 3. AudioX Generation Integration

```typescript
/**
 * Generate audio from narrative signal
 */
async function generateFromNarrative(
  signal: NarrativeSignal
): Promise<AudioOutput> {
  // Convert narrative grammar to AudioX prompt
  const prompt = this.grammarToPrompt(signal.grammar);

  // Load model from T7 Shield
  const model = await loadAudioXModel();

  // Generate with zone-specific parameters
  const audio = await model.generate({
    prompt,
    zone: signal.narrative.zone,
    duration: signal.duration,
    crossfade: signal.crossfadeStrategy,
    ethicalConstraints: signal.grammar.exclude
  });

  return audio;
}
```

---

## State Management

```typescript
/**
 * Fusion Core State
 */
interface FusionState {
  // Active signals in processing
  activeSignals: Map<string, NarrativeSignal>;

  // Zone state tracker
  currentZones: Map<string, ZoneState>;

  // Actor graph
  actorGraph: ActorGraph;

  // Pattern anchors (self-calibrating)
  patterns: Map<string, PatternAnchor>;

  // Recent correlations (24hr cache)
  recentCorrelations: LRUCache<string, Correlation>;

  // Deduplication fingerprints (24hr TTL)
  fingerprints: LRUCache<string, string>;

  // Motivation violation history
  violations: ViolationHistory;
}
```

---

## Performance Optimization

### 1. Caching Strategy

```typescript
class FusionCache {
  // Fingerprints for deduplication (24hr)
  fingerprints = new LRU({ max: 10000, ttl: 86400000 });

  // Actor graphs (1hr)
  actorGraphs = new LRU({ max: 100, ttl: 3600000 });

  // Pattern anchors (persistent)
  patterns = new Map<string, PatternAnchor>();

  // Zone classifiers (persistent)
  zoneClassifiers = new Map<string, ZoneClassifier>();

  // Grammar extractors (persistent)
  grammarExtractors = new Map<string, GrammarExtractor>();
}
```

### 2. Boris Parallelization

- Ingestion: 4-8 parallel threads
- Zone correlation: 1 thread per zone
- Enrichment: Parallel NER/topic/sentiment
- Expected speedup: 3.2x-4.5x vs sequential

---

## Next Steps

1. **Implement core types** - NarrativeSignal, ZoneFusion interfaces
2. **Build zone classifier** - Train on AudioX MITO dataset
3. **Implement grammar extractor** - 5-section parser
4. **Create event loop** - Streaming + batch hybrid
5. **Integrate Boris Strike** - Parallel processing stages
6. **Test with AudioX** - Generate audio from narrative signals
7. **Deploy monitoring** - Performance metrics, violation tracking

---

**Status:** Architecture design complete
**Next:** Implement core types and zone classifier
**Integration:** AudioX (T7 Shield) + Boris Strike + Epitaph System
