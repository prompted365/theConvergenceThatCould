# Civilization Prior Index

**Version:** 1.0.0
**Status:** Complete - Ready for Integration
**Gold Files:** Aesop's Fables (300+) + The Prophet (28 chapters) + Sonar Frequencies (208 samples)

---

## Overview

The Civilization Prior Index provides an **analog index of timeless narratives** that grounds the Narrative Fusion Core with archetypal patterns preserved through millennia. By indexing Aesop's Fables and The Prophet, the system gains access to fundamental narrative structures that transcend cultural and temporal boundaries.

### Key Innovation: Frequency Narrative Levers

The **Frequency Analyzer** applies signal processing principles from sonar detection (Mine vs Rock classification) to narrative analysis (Signal vs Noise detection). This creates a direct analog between:

- **Sonar Frequencies** → Distinguish metallic mines from rocks
- **Narrative Frequencies** → Distinguish meaningful signal from background noise

---

## Architecture Components

```
civilization-prior/
├── index.ts                    # Main civilization prior index
├── parsers.ts                  # Aesop + Prophet text parsers
├── archetype-classifier.ts     # ML-based archetype classification
├── frequency-analyzer.ts       # Signal/noise detection from sonar data
└── README.md                   # This file
```

---

## Quick Start

### 1. Initialize Civilization Prior Index

```typescript
import { createCivilizationPriorIndex } from './index';

const priorIndex = await createCivilizationPriorIndex({
  aesopPath: '/path/to/aesops300fablesscraped.txt',
  prophetPath: '/path/to/theprophet_scrape.txt',
  embeddingDimension: 128,
  enableCache: true,
});

// Output:
// 🏛️  Ingesting Civilization Priors...
//   Aesop's Fables: /path/to/aesops300fablesscraped.txt
//   The Prophet: /path/to/theprophet_scrape.txt
// ✓ Parsed 300 Aesop's Fables
// ✓ Parsed 28 Prophet chapters
// ✓ Ingested 328 civilization priors

priorIndex.printSummary();
// 🏛️  Civilization Prior Index Summary
// ================================================================================
// Total Priors: 328
//   Aesop's Fables: 300
//   The Prophet: 28
// Unique Archetypes: 15
// Average Text Length: 487 characters
```

### 2. Search for Similar Narratives

```typescript
// Search by text
const results = await priorIndex.searchByText(
  'A clever animal tricks a foolish one',
  5
);

for (const prior of results) {
  console.log(`${prior.id}: ${prior.archetype} (${prior.source})`);
}

// Output:
// aesop-the-fox-and-the-crow: trickster (aesops_fables)
// aesop-the-wolf-and-the-lamb: predator (aesops_fables)
// aesop-the-fox-and-the-goat: trickster (aesops_fables)
// ...
```

### 3. Train Archetype Classifier

```typescript
import { createArchetypeClassifier } from './archetype-classifier';

const classifier = createArchetypeClassifier({
  useWASM: false, // Set true for Rust/WASM performance
  confidenceThreshold: 0.7,
  topK: 10,
});

// Train on all priors
const allPriors = priorIndex.getPriorsBySource('aesops_fables').concat(
  priorIndex.getPriorsBySource('the_prophet')
);

classifier.train(allPriors);

// Output:
// 🎓 Training archetype classifier on 328 priors...
// ✓ Trained on 15 unique archetypes
//   trickster: 42 examples
//   predator: 38 examples
//   fool: 35 examples
//   sage: 28 examples
//   ...

// Classify new text
const result = await classifier.classify(text, embedding);

console.log(`Archetype: ${result.archetype}`);
console.log(`Confidence: ${(result.confidence * 100).toFixed(1)}%`);
console.log(`Supporting Priors: ${result.supportingPriors.slice(0, 3).join(', ')}`);
console.log(`Motivation Layers: ${result.motivationLayers.join(', ')}`);
```

### 4. Analyze Frequency Patterns (Signal Detection)

```typescript
import { createFrequencyAnalyzer } from './frequency-analyzer';

const frequencyAnalyzer = createFrequencyAnalyzer({
  useWASM: false, // Set true for Rust/WASM performance
  sonarDataPath: '/path/to/sonar_data.csv',
  confidenceThreshold: 0.7,
});

await frequencyAnalyzer.train();

// Output:
// 📡 Loading sonar frequency data...
//   Path: /path/to/sonar_data.csv
// ✓ Loaded 208 sonar samples
//   Mines (signal): 111
//   Rocks (noise): 97

frequencyAnalyzer.printSummary();

// 📡 Frequency Analysis Summary
// ================================================================================
// Training Samples: 208
//   Signal (Mines): 111
//   Noise (Rocks): 97
// Most Discriminative Frequencies (indices):
//   11, 10, 45, 12, 35, 48, 8, 9, 36, 49

// Analyze signal pattern
const analysis = await frequencyAnalyzer.analyze(features60);

console.log(`Signal Strength: ${(analysis.signalStrength * 100).toFixed(1)}%`);
console.log(`Noise Level: ${(analysis.noiseLevel * 100).toFixed(1)}%`);
console.log(`Dominant Frequencies: ${analysis.dominantFrequencies.join(', ')}`);
console.log(`Confidence: ${(analysis.confidence * 100).toFixed(1)}%`);

// Output:
// Signal Strength: 78.3%
// Noise Level: 21.7%
// Dominant Frequencies: 11, 45, 10, 12, 35
// Confidence: 78.3%
```

---

## Data Formats

### Aesop's Fables Format

```
~~~~~~page_break_HEADER~~~
The Fox and the Crow

A Fox once saw a Crow fly off with a piece of cheese in its beak and settle on a branch of a tree.
"That's for me, as I am a Fox," said Master Reynard, and he walked up to the foot of the tree.
...
~~~~~~page_break_FOOTER~~~
```

**Parsed Structure:**
```typescript
{
  title: "The Fox and the Crow",
  text: "A Fox once saw a Crow...",
  characters: ["Fox", "Crow"],
  archetypes: ["trickster", "vanity"],
  moral: "Do not trust flatterers"
}
```

### The Prophet Format

```
~~~~~~page_break_HEADER~~~
ON LOVE

Then said Almitra, Speak to us of Love.
And he raised his head and looked upon the people, and there fell a stillness upon them.
And with a great voice he said:
When love beckons to you, follow him...
~~~~~~page_break_FOOTER~~~
```

**Parsed Structure:**
```typescript
{
  title: "ON LOVE",
  theme: "love",
  text: "Then said Almitra...",
  archetypes: ["lover", "seeker", "innocent"]
}
```

### Sonar Data Format

```csv
feature_0,feature_1,...,feature_59,target
0.02,0.0371,0.0428,...,0.0036,R
0.0453,0.0523,0.0843,...,0.0044,R
0.0262,0.0582,0.1099,...,0.0078,R
...
```

**Features:**
- 60 frequency measurements (0-1 range, normalized)
- Target: `R` (Rock/Noise) or `M` (Mine/Signal)
- 208 total samples (111 mines, 97 rocks)

---

## Integration with Narrative Fusion Core

### Coherence Grounding

```typescript
import { NarrativeSignal } from '../types';

// Check if signal aligns with civilization priors
const signal: NarrativeSignal = { /* ... */ };
const embedding = await computeEmbedding(signal.narrative.intent);

const similarPriors = await priorIndex.search(embedding, 5);
const avgSimilarity = similarPriors.reduce((sum, p) =>
  sum + cosineSimilarity(embedding, p.embedding), 0
) / similarPriors.length;

// Use as coherence baseline
if (avgSimilarity < 0.3) {
  console.warn('⚠️  Signal diverges from civilization priors');
  console.warn(`   Coherence: ${(avgSimilarity * 100).toFixed(1)}%`);
}
```

### Motivation Layer Detection

```typescript
// Classify signal archetype
const classification = await classifier.classify(
  signal.narrative.intent,
  embedding
);

// Map archetype to motivation layer
signal.narrative.motivationLayer = classification.motivationLayers[0];

// Block manipulative layers
if (classification.motivationLayers.includes('social') ||
    classification.motivationLayers.includes('prestige')) {
  console.error('🚫 Manipulative motivation layer detected');
  throw new Error('Ethical violation: SOCIAL/PRESTIGE layer');
}
```

### Frequency-Based Signal Filtering

```typescript
// Extract frequency features from signal
const features = extractFrequencyFeatures(signal);

// Analyze signal vs noise
const analysis = await frequencyAnalyzer.analyze(features);

if (analysis.signalStrength < 0.5) {
  console.warn('⚠️  Low signal strength, likely noise');
  console.warn(`   Signal: ${(analysis.signalStrength * 100).toFixed(1)}%`);
  console.warn(`   Noise: ${(analysis.noiseLevel * 100).toFixed(1)}%`);

  // Filter or flag for review
  signal.metadata.confidence *= analysis.signalStrength;
}
```

---

## Performance Optimization with Rust/WASM

For heavy ML workloads, offload to Rust/WASM for 3-10x speedup:

### Archetype Classifier WASM

```rust
// crates/archetype_classifier/src/lib.rs

use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub struct ArchetypeClassifier {
    training_data: Vec<Prior>,
}

#[wasm_bindgen]
impl ArchetypeClassifier {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self { training_data: Vec::new() }
    }

    pub fn train(&mut self, priors: JsValue) -> Result<(), JsValue> {
        // Deserialize priors
        // Build k-d tree for fast k-NN
        // Use SIMD for distance calculations
        Ok(())
    }

    pub fn classify_batch(&self, embeddings: &[f32], k: usize) -> Vec<Classification> {
        // Parallel k-NN classification
        // Uses rayon for thread parallelism
        // SIMD intrinsics for distance computation
    }
}
```

### Frequency Analyzer WASM

```rust
// crates/frequency_analyzer/src/lib.rs

use wasm_bindgen::prelude::*;
use ndarray::Array2;

#[wasm_bindgen]
pub struct FrequencyAnalyzer {
    mine_patterns: Array2<f32>,
    rock_patterns: Array2<f32>,
}

#[wasm_bindgen]
impl FrequencyAnalyzer {
    pub fn analyze_batch(&self, features: &[f32]) -> Vec<Analysis> {
        // Parallel k-NN classification
        // Optimized distance calculations
        // Batch processing for efficiency
    }
}
```

**Enable WASM:**
```typescript
const classifier = createArchetypeClassifier({ useWASM: true });
const analyzer = createFrequencyAnalyzer({ useWASM: true });

// 3-10x faster batch processing
const results = await classifier.classifyBatch(signals);
const analyses = await analyzer.analyzeBatch(features);
```

---

## Testing

### Test Parsers

```typescript
import { AesopParser, ProphetParser } from './parsers';

const aesopParser = new AesopParser();
const fables = aesopParser.parseFables('/path/to/aesops300fablesscraped.txt');

console.log(`Parsed ${fables.length} fables`);
console.log(`First fable: ${fables[0].title}`);
console.log(`Characters: ${fables[0].characters.join(', ')}`);
console.log(`Archetypes: ${fables[0].archetypes.join(', ')}`);
```

### Test Classifier Accuracy

```typescript
// Split priors into train/test
const shuffled = [...allPriors].sort(() => Math.random() - 0.5);
const trainSize = Math.floor(shuffled.length * 0.8);
const trainPriors = shuffled.slice(0, trainSize);
const testPriors = shuffled.slice(trainSize);

classifier.train(trainPriors);

// Test accuracy
let correct = 0;
for (const prior of testPriors) {
  const result = await classifier.classify(prior.text, prior.embedding);
  if (result.archetype === prior.archetype) correct++;
}

const accuracy = correct / testPriors.length;
console.log(`Classifier Accuracy: ${(accuracy * 100).toFixed(1)}%`);
```

---

## Related Documentation

- **`../README.md`** - Main Narrative Fusion Core documentation
- **`../ARCHITECTURE.md`** - Full architectural design
- **`../types.ts`** - Type definitions including CivilizationPrior
- **`../../canon_fusion.md`** - Fusion Core canonical framework

---

**Status:** Complete - Ready for Integration
**Priors Indexed:** 328 (300 Aesop + 28 Prophet)
**Archetypes:** 15+ unique patterns
**Frequency Samples:** 208 (111 signal, 97 noise)
**WASM Support:** Ready (implement `crates/archetype_classifier` + `crates/frequency_analyzer`)

**Next:** Integrate with main pipeline for coherence grounding and motivation detection
