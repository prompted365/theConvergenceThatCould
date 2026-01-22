# AudioX Orchestration Patterns

**Source:** AudioX Production Pipeline Scripts
**Priority:** P1 (HIGH)
**Size:** ~15KB

---

## Overview

Production-grade orchestration scripts demonstrating zone-aware pipeline coordination, manifest-based reproducibility, and stage-gated execution. These patterns directly map to operationTorque's Boris Strike orchestration and Covenant-based development.

---

## Core Scripts

### `production_master.py`
**Purpose:** Master orchestrator for multi-stage audio production pipeline

**Key Features:**
- **Zone-aware crossfading** - Different transition strategies based on narrative context
- **Multi-layer mixing** - Precise dB control for SFX layers and voice-over
- **Manifest-based tracking** - Every generation logged for reproducibility
- **GPU memory management** - Efficient resource allocation across batch processing

**Pipeline Stages:**
```
Stage 1: Layer 1 SFX Generation (environmental)
    ↓
Stage 2: Voice-Over Synthesis (ElevenLabs TTS)
    ↓
Stage 3: Layer 2 SFX Generation (narrative-driven)
    ↓
Stage 4: Audio Mixing (dB-controlled layer blending)
    ↓
Stage 5: Zone-Aware Stitching (100ms/250ms crossfades)
    ↓
Stage 6: Video Marriage (FFmpeg audio-to-video binding)
```

**Zone Classification:**
```python
ZONES = {
    'OPENER': {
        'clips': [1, 2],
        'tone': 'intimate, warm',
        'crossfade': 100  # ms - zone boundary
    },
    'WASTELAND': {
        'clips': [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
        'tone': 'tension, action',
        'crossfade': 250  # ms - same zone
    },
    'MODERN_WORLD': {
        'clips': [14, 15, 16, 17, 18, 19, 20, 21, 22],
        'tone': 'urban, educational',
        'crossfade': 250
    },
    'EESYSTEM': {
        'clips': [23, 24, ..., 41],
        'tone': 'warm, hopeful',
        'crossfade': 250
    }
}
```

**Crossfade Rules:**
- **Zone change:** 100ms (abrupt shift signals narrative boundary)
- **Same zone:** 250ms (smoother within context)
- **First clip:** No crossfade (clean start)

**Mixing Levels:**
```python
MIXING_LEVELS = {
    'sfx_layer1': 0,      # Reference level (0 dB)
    'sfx_layer2': -6,     # -6 dB (subtle narrative enhancement)
    'voiceover': 0,       # 0 dB (co-equal with Layer 1)
    'married_clips': -3   # -3 dB when Layer1+VO combined
}
```

---

### `batch_process.py`
**Purpose:** Multi-clip parallel processor with device detection

**Key Features:**
- **Device detection:** MPS > CUDA > CPU (automatic fallback)
- **Progress tracking:** Per-clip status with timing metrics
- **Prompt templating:** JSON-driven generation configs
- **Error handling:** Graceful failure with continuation
- **Memory management:** Garbage collection between clips

**Usage:**
```python
from batch_process import BatchProcessor

processor = BatchProcessor(
    model_path='model.ckpt',
    config_path='config.json',
    device='auto'  # or 'cuda', 'mps', 'cpu'
)

# Process multiple clips in parallel (if GPU memory allows)
results = processor.process_batch(
    clips=[1, 2, 3, 4, 5],
    prompt_config='prompts.json',
    output_dir='outputs/',
    parallel=True,
    max_workers=4
)
```

**Manifest Generation:**
```json
{
  "clip_id": 3,
  "timestamp": "2026-01-16T15:30:00Z",
  "prompt": "industrial machinery hum, metal clanking...",
  "zone": "WASTELAND",
  "generation_params": {
    "steps": 50,
    "cfg_scale": 7.0,
    "sampler": "dpmpp-3m-sde",
    "duration": 11.0
  },
  "device": "cuda:0",
  "generation_time_sec": 2.34,
  "output_path": "outputs/clip_003_sfx_layer1.wav"
}
```

---

### `generate_from_json.py`
**Purpose:** JSON-driven generation for reproducible workflows

**Key Features:**
- **Declarative configuration** - All parameters in JSON
- **Sequential processing** - Ordered execution with dependencies
- **Resume capability** - Skip already-generated clips
- **Validation** - Schema checks before processing

**Config Structure:**
```json
{
  "global": {
    "model_path": "model.ckpt",
    "config_path": "config.json",
    "output_dir": "outputs/",
    "device": "auto"
  },
  "clips": [
    {
      "id": 1,
      "zone": "OPENER",
      "text_prompt": "gentle piano notes, tape warmth...",
      "video_path": "videos/clip_001.mp4",
      "duration": 11.0,
      "params": {
        "steps": 50,
        "cfg_scale": 7.0,
        "sampler": "dpmpp-3m-sde"
      }
    }
  ]
}
```

**Usage:**
```bash
python generate_from_json.py --config prompts.json --resume
```

---

## Integration with operationTorque

### Boris Strike Pattern Mapping

The production_master orchestration maps directly to Boris Strike execution:

**AudioX Pattern:**
```python
# Stage-gated sequential execution
layer1_results = generate_layer1(clips)  # Stage 1
vo_results = generate_voiceover(clips)   # Stage 2 (depends on Stage 1)
layer2_results = generate_layer2(clips)  # Stage 3 (depends on VO)
mixed_results = mix_layers(layer1, vo, layer2)  # Stage 4
```

**Boris Strike Equivalent:**
```rust
// In Boris Strike orchestration
let covenant = Covenant {
    reality: "Raw video clips without audio",
    target: "Multi-layer audio with zone-aware stitching",
    strategy: StrikePattern::Staged(vec![
        // Stage 1: Parallel Layer 1 generation
        Strike::parallel(clips.iter().map(|c|
            Task::new("generate_layer1_sfx")
                .with_input(c.clone())
                .with_mode(Mode::Constructor)
        )),

        // Stage 2: Parallel VO synthesis (depends on Stage 1)
        Strike::parallel(clips.iter().map(|c|
            Task::new("generate_voiceover")
                .with_input(c.clone())
                .depends_on("generate_layer1_sfx")
        )),

        // Stage 3: Parallel Layer 2 generation (depends on VO)
        Strike::parallel(clips.iter().map(|c|
            Task::new("generate_layer2_sfx")
                .with_input(c.clone())
                .depends_on("generate_voiceover")
        )),

        // Stage 4: Sequential mixing (must be ordered)
        Strike::sequential(clips.iter().map(|c|
            Task::new("mix_layers")
                .with_input(c.clone())
                .depends_on("generate_layer2_sfx")
        ))
    ])
};

// Execute with Boris
executor.execute_strike(covenant).await;
```

### Zone System as Quiver Boundaries

**AudioX Zones → operationTorque Boundaries:**

| AudioX Zone | Boundary Type | Quiver Scope |
|-------------|---------------|--------------|
| OPENER | **Within** | Intimate, constrained to intro clips |
| WASTELAND | **Through** | High tension, traverses multiple subsystems |
| MODERN_WORLD | **Around** | Observational, wraps existing context |
| EESYSTEM | **Nested** | Final layer, inherits all previous context |

**Crossfade timing encodes boundary semantics:**
- 100ms = Hard boundary (zone change)
- 250ms = Soft boundary (same zone)

This is **narrative-aware spatial reasoning** encoded in milliseconds.

### Manifest System as Epitaph Logs

AudioX manifests map directly to operationTorque's epitaph system:

**AudioX Manifest:**
```json
{
  "decision": "generate_audio",
  "context": { "clip_id": 3, "prompt": "...", "zone": "WASTELAND" },
  "rationale": "Layer 1 environmental SFX for tension zone",
  "confidence": 0.89,
  "outcome": "success",
  "metadata": { "generation_time": 2.34, "device": "cuda:0" }
}
```

**operationTorque Epitaph:**
```typescript
const epitaph = {
  decision: 'generate_audio_sfx_layer1',
  context: { clipId: 3, zone: 'WASTELAND', prompt: '...' },
  rationale: 'Environmental SFX for tension zone narrative',
  confidence: 0.89,
  outcome: 'pending',  // -> 'approved' after audit
  timestamp: new Date().toISOString()
};

await auditSystem.createEpitaph(epitaph);
```

---

## Architectural Patterns

### 1. Stage-Gated Execution
Each stage has entry criteria and exit validation:
```python
class Stage:
    def can_execute(self) -> bool:
        """Check if all dependencies satisfied"""
        return all(dep.completed for dep in self.dependencies)

    def validate_output(self) -> bool:
        """Ensure stage output meets quality gates"""
        return self.check_audio_quality() and self.check_duration()

    def execute(self):
        if not self.can_execute():
            raise DependencyError("Prerequisites not met")

        result = self.run()

        if not self.validate_output():
            raise QualityGateError("Output validation failed")

        return result
```

### 2. Zone-Aware Context Propagation
Zones carry forward context through pipeline:
```python
class ZoneContext:
    def __init__(self, zone_name, tone, clips):
        self.zone_name = zone_name
        self.tone = tone
        self.clips = clips
        self.previous_zone = None

    def get_crossfade_duration(self, next_zone):
        """Determine crossfade based on zone transition"""
        if next_zone.zone_name != self.zone_name:
            return 100  # Zone boundary - abrupt shift
        else:
            return 250  # Same zone - smooth blend
```

### 3. Manifest-Based Reproducibility
Every action logged for replay:
```python
class ManifestLog:
    def record_action(self, action, params, result):
        manifest = {
            'timestamp': datetime.now().isoformat(),
            'action': action,
            'params': params,
            'result': result,
            'hash': self.compute_hash(params)
        }
        self.save(manifest)

    def can_skip(self, action, params):
        """Check if action already executed with same params"""
        hash = self.compute_hash(params)
        return hash in self.completed_hashes
```

### 4. GPU Memory Optimization
Efficient resource management:
```python
class GPUManager:
    def __init__(self):
        self.device = self.detect_device()  # MPS > CUDA > CPU
        self.max_batch_size = self.calculate_max_batch()

    def process_batch(self, items):
        for batch in self.chunk(items, self.max_batch_size):
            results = self.run_batch(batch)
            torch.cuda.empty_cache()  # Clear memory
            gc.collect()
            yield results
```

---

## Production Metrics

### MITO Production Stats (41 clips)
- **Total generation time:** ~4.5 hours (Layer 1 + Layer 2 + VO)
- **Average per clip:** ~6.6 minutes (includes VO synthesis)
- **With Boris parallelization (estimated):** ~70-100 minutes (3.2x-4.5x speedup)

### Quality Gates
- **Audio duration:** ±0.5s tolerance
- **Audio levels:** -60 dB to 0 dB range
- **Crossfade smoothness:** No clicks/pops (verified with spectral analysis)
- **Sync accuracy:** ±1 frame (~33ms at 30fps)

---

## Usage Examples

### Example 1: Full Production Pipeline
```python
from production_master import ProductionMaster

master = ProductionMaster(
    config_path='configs/production.json',
    output_dir='outputs/production/',
    device='cuda'
)

# Execute full pipeline
master.run_full_pipeline(
    clips=range(1, 42),  # Clips 1-41
    zones=ZONE_DEFINITIONS,
    resume=True  # Skip already generated
)
```

### Example 2: Staged Execution
```python
# Stage 1: Generate Layer 1 SFX only
master.run_stage('layer1_sfx', clips=range(1, 42))

# Stage 2: Generate VO (manual review before continuing)
master.run_stage('voiceover', clips=range(1, 42))

# Stage 3: Generate Layer 2 SFX
master.run_stage('layer2_sfx', clips=range(1, 42))

# Stage 4: Mix and stitch
master.run_stage('mix_and_stitch', clips=range(1, 42))
```

### Example 3: Batch Processing with Resume
```bash
# Initial run (processes all clips)
python batch_process.py --config prompts.json --output outputs/

# Interrupted? Resume from where you left off
python batch_process.py --config prompts.json --output outputs/ --resume

# Only process specific clips
python batch_process.py --config prompts.json --clips 15-25 --output outputs/
```

---

## Next Steps

1. **Study zone system** - Understand how narrative context drives technical decisions
2. **Map to Boris Strike** - Implement staged parallel execution
3. **Adopt manifest logging** - Integrate with epitaph audit system
4. **Implement crossfade logic** - Zone-aware audio stitching
5. **Test at scale** - Run 41-clip production on operationTorque infrastructure

---

## Related Documentation

- `../audiox-synthesis-core/` - Core audio generation engine
- `../audiox-media-grammar/` - Prompt structure and zone definitions
- `../../canon_boris.md` - Strike pattern orchestration
- `../../canon_audit.md` - Epitaph logging system
- `../../canon_quivers.md` - Boundary and zone mapping

---

**Last Updated:** 2026-01-16
**Integration Status:** Ready for Boris Strike pattern adaptation
**Priority:** HIGH - Core orchestration template
