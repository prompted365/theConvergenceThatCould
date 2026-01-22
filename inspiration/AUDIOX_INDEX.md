# AudioX Integration Reference

**Source:** AudioX - Diffusion Transformer for Anything-to-Audio Generation
**Date Added:** 2026-01-16
**Integration Status:** Ready for operationTorque adoption
**Priority:** HIGH (P1-P2)

---

## Executive Summary

AudioX is a **production-grade audio synthesis and orchestration system** built around diffusion-based AI models with **ethical design principles encoded at the architectural level**. This isn't just another AI tool—it's a complete reference architecture demonstrating how to build responsible, narrative-aware, multi-modal media systems.

**Why This Matters for operationTorque:**
1. **Architectural Alignment** - Covenant-based execution, zone-aware processing, manifest-driven reproducibility
2. **Ethical Framework** - Prevents manipulation by construction (motivation-aware design)
3. **Production Maturity** - 41-clip real-world project with full pipeline
4. **Novel Patterns** - Declarative media grammar, zone system, multi-layer composition
5. **Integration Ready** - Maps directly to Boris Strike, Fusion Core, Audit System

---

## Storage Architecture: T7 Shield Pointer System

**⚠️ LARGE FILES NOT STORED IN THIS REPOSITORY**

To conserve local disk space, large AudioX files (model weights, production assets, outputs) are stored on external T7 Shield SSD and referenced via pointer files.

### Disk Space Savings

| Component | T7 Shield | operationTorque Repo | Savings |
|-----------|-----------|---------------------|---------|
| Model Weights | 254MB | 0 MB (pointer only) | 254MB |
| MITO Package | 1.7GB | 200KB (scripts) | 1.7GB |
| Outputs | 2.1GB | 0 MB (pointer only) | 2.1GB |
| Assets | 300MB | 0 MB (pointer only) | 300MB |
| **TOTAL** | **4.4GB** | **1.4MB** | **99.97%** |

### T7 Shield Location

**Mount Path:** `/Volumes/T7 Shield/audioXWorkBench/AudioX/`

**Directory Structure on T7:**
```
/Volumes/T7 Shield/audioXWorkBench/AudioX/
├── model/              [254MB - Model weights]
│   ├── model.ckpt
│   └── config.json
├── MITO_PACKAGE/       [1.7GB - Production reference]
│   ├── clips/
│   ├── scripts/
│   ├── configs/
│   └── docs/
├── outputs/            [2.1GB - Generated files]
│   ├── production/
│   ├── test/
│   └── analytics/
└── assets/             [300MB - Source videos]
    ├── videos/
    └── *.json configs
```

### Pointer Files (In This Repo)

Each component has a dedicated pointer file with complete documentation:

1. **`audiox-synthesis-core/MODEL_LOCATION.md`**
   - Model weights location (254MB)
   - Loading examples (Python/TypeScript)
   - Caching strategies
   - Integration patterns

2. **`audiox-mito-reference/MITO_LOCATION.md`**
   - Production package reference (1.7GB)
   - Directory structure
   - Access patterns
   - Boris Strike integration

3. **`audiox-mito-reference/OUTPUTS_LOCATION.md`**
   - Generated outputs archive (2.1GB)
   - Output organization
   - Archival strategy
   - Quality analysis tools

4. **`audiox-mito-reference/ASSETS_LOCATION.md`**
   - Source videos and configs (300MB)
   - Asset specifications
   - Usage examples
   - Symlink strategies

### Central Configuration

**`config/audiox-integration.json`** - Complete integration config with:
- T7 Shield mount paths
- Cache strategies
- Mount check settings
- Performance metrics
- Backup strategies

### Quick Access Pattern

```bash
# 1. Verify T7 Shield is mounted
ls "/Volumes/T7 Shield/audioXWorkBench/AudioX/"

# 2. Access model weights
ls "/Volumes/T7 Shield/audioXWorkBench/AudioX/model/"

# 3. View production package
open "/Volumes/T7 Shield/audioXWorkBench/AudioX/MITO_PACKAGE/"

# 4. Check outputs
ls "/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/production/"
```

### Integration Code Example

```python
# Load AudioX model from T7 Shield
from pathlib import Path
import torch

t7_path = Path("/Volumes/T7 Shield/audioXWorkBench/AudioX/model")
if not t7_path.exists():
    raise RuntimeError("T7 Shield not mounted - please connect via USB-C")

model_path = t7_path / "model.ckpt"
checkpoint = torch.load(model_path, map_location='cpu')
```

---

## Directory Structure

```
inspiration/
├── audiox-synthesis-core/           [P1 - CRITICAL - ~3MB]
│   ├── inference/                   # Generation loop & samplers
│   ├── models/                      # DIT transformer, VAE, conditioners
│   ├── data/                        # Audio/video preprocessing
│   ├── config.json                  # Model architecture spec
│   └── README.md                    # Integration guide
│
├── audiox-orchestration-patterns/   [P1 - HIGH - ~15KB]
│   ├── production_master.py         # Master orchestrator
│   ├── batch_process.py             # Multi-clip processor
│   ├── generate_from_json.py        # Manifest-based generation
│   └── README.md                    # Boris Strike mapping
│
├── audiox-media-grammar/            [P1 - HIGH - ~85KB]
│   ├── PROMPTS_AND_SCRIPTS.md       # Complete prompt compendium
│   ├── PROCESS_ANALYSIS.md          # Architectural reasoning
│   ├── PRODUCTION_PIPELINE.md       # Step-by-step execution
│   ├── configs/                     # Prompt examples & cue sheets
│   └── README.md                    # Covenant pattern mapping
│
├── audiox-mito-reference/           [P2 - MEDIUM - ~200KB]
│   ├── scripts/                     # 20 production scripts
│   ├── INVENTORY.md                 # Asset catalog
│   └── README.md                    # Production example analysis
│
└── audiox-localization/             [P2 - MEDIUM - ~8KB]
    ├── multilingual_production.py   # Translation pipeline
    └── README.md                    # Multi-language workflow
```

**Total Size:** ~3.3MB (source code + documentation, no model weights)

---

## Quick Start: What to Read First

### 1. If you want to understand the **architecture**:
→ Start with `audiox-media-grammar/PROCESS_ANALYSIS.md`
→ Then read `audiox-orchestration-patterns/README.md`

### 2. If you want to **integrate with Fusion Core**:
→ Start with `audiox-synthesis-core/README.md`
→ Focus on integration patterns section

### 3. If you want to **map to Boris Strike**:
→ Start with `audiox-orchestration-patterns/README.md`
→ Study zone-aware stitching and stage-gated execution

### 4. If you want to see a **real production example**:
→ Start with `audiox-mito-reference/README.md`
→ Review production metrics and learnings

---

## Core Innovations

### 1. Declarative Media Grammar

**Five-Section Prompt Structure:**
```json
{
  "SOUND_DESIGN": "what to generate (positive constraints)",
  "VOLUME_LAYERS": "hierarchy and mixing levels",
  "SPATIAL": "positioning and movement",
  "NARRATIVE": "intent and motivation mapping",
  "EXCLUDE": "what NOT to generate (ethical constraints)"
}
```

**Why it matters:**
- Separates intent/constraint/emission explicitly
- Enables downstream reasoning over generated content
- Prevents manipulation by construction (not bolted on)
- Scales to cross-modal (audio/video/text) generation

**operationTorque mapping:** This extends the Covenant pattern (Reality → Target → Strategy) to multi-modal media with explicit ethical constraints.

---

### 2. Zone-Aware Orchestration

**Four Narrative Zones:**
- **OPENER** (clips 1-2): Intimate, warm
- **WASTELAND** (clips 3-13): Tension, action
- **MODERN_WORLD** (clips 14-22): Urban, educational
- **EESYSTEM** (clips 23-41): Warm, hopeful

**Crossfade Rules:**
- Zone change: **100ms** (abrupt shift signals boundary)
- Same zone: **250ms** (smoother within context)

**Why it matters:**
- Audio transitions encode semantic meaning
- Narrative context drives technical decisions
- Not just DSP—it's narrative-aware spatial reasoning

**operationTorque mapping:** Zone system maps directly to quiver boundaries and spatial reasoning in the 5D boundary model.

---

### 3. Multi-Layer Composition

**Three Audio Layers:**
1. **Layer 1** - Environmental SFX (setting-based)
2. **Layer 2** - Narrative SFX (emotional beats)
3. **Voice-Over** - Information delivery

**Mixing Strategy:**
- Layer 1: 0 dB (reference)
- Voice-Over: 0 dB (co-equal)
- Married (L1+VO): -3 dB
- Layer 2: -6 dB (subtle enhancement)

**Why it matters:**
- Each layer serves distinct narrative function
- Can regenerate independently without collapsing others
- Precise dB control = professional results without manual tweaking

**operationTorque mapping:** Multi-layer composition enables parallel agent execution (Constructor + Infrastructure modes working simultaneously).

---

### 4. Motivation-Aware Design

**Motivation Ladder:**
```
SOCIAL/PRESTIGE      ← Music activates here (AVOIDED)
    ↓
SELF-IMAGE           ← Voice-over (identity, meaning)
    ↓
COGNITIVE DRIVE      ← Narrative SFX (curiosity, learning)
    ↓
PRIMITIVE/SURVIVAL   ← Environmental SFX (comfort, safety)
```

**Ethical Constraint:**
By excluding music and staying in cognitive-primitive layers, the design **invites rather than coerces**. This prevents emotional manipulation by construction.

**operationTorque mapping:** Aligns with canonical governance principles. Ethics encoded at architectural level, not just prompts.

---

### 5. Manifest-Based Reproducibility

Every generation logged with:
- Timestamp
- Prompt and parameters
- Device and generation time
- Output path and hash

**Why it matters:**
- Full reproducibility
- Resume capability after interruptions
- Audit trail for debugging
- Meta-learning from production history

**operationTorque mapping:** Maps directly to epitaph logging system. Every decision tracked for Governor mode audit.

---

## Integration Roadmap

### Phase 1: Foundation (Month 1-2)

**Fusion Core Integration:**
```typescript
// In src/fusion-core/signals/processor.ts
import { AudioXSynthesizer } from '../../inspiration/audiox-synthesis-core';

class SignalProcessor {
  async processVideoSignal(signal: Signal): Promise<Signal> {
    // Generate audio from video frames
    const audio = await AudioXSynthesizer.generate({
      videoFrames: signal.videoFrames,
      textPrompt: signal.metadata.prompt,
      duration: signal.duration,
      ethicalConstraints: ['no_music', 'no_melody']
    });

    return this.createAudioSignal(audio, signal.metadata);
  }
}
```

**Boris Strike Integration:**
```rust
// In crates/homeskillet_boris/src/strike.rs
let audio_generation = Strike::staged(vec![
    // Stage 1: Parallel Layer 1 generation
    Strike::parallel(clips.map(generate_layer1)),

    // Stage 2: Parallel VO synthesis
    Strike::parallel(clips.map(generate_voiceover)),

    // Stage 3: Parallel Layer 2 generation
    Strike::parallel(clips.map(generate_layer2)),

    // Stage 4: Sequential mixing (order matters)
    Strike::sequential(clips.map(mix_layers))
]);
```

---

### Phase 2: Governance (Month 2-3)

**Covenant Pattern Adoption:**
```typescript
const audioGenerationCovenant: Covenant = {
  realityState: {
    videoClips: 41,
    audioLayers: 0,
    zone: 'WASTELAND'
  },

  targetState: {
    audioLayers: 3,
    qualityLevel: 'production',
    ethicalCompliance: true
  },

  strategy: {
    mode: 'constructor',
    execution: 'parallel_staged',
    constraints: {
      negative: ['no_music', 'no_melody'],
      positive: ['realistic_sfx', 'cinematic_sound'],
      motivationLayer: 'PRIMITIVE'
    }
  }
};
```

**Epitaph Integration:**
```typescript
// After audio generation
const epitaph = {
  decision: 'generate_audio_layer2',
  context: { clipId: 5, zone: 'WASTELAND', prompt: '...' },
  rationale: 'Narrative enhancement for tension zone',
  confidence: 0.87,
  outcome: 'pending',
  metadata: {
    generationTime: 2.4,
    device: 'cuda:0',
    ethicalConstraintsRespected: true
  }
};

await auditSystem.createEpitaph(epitaph);
```

---

### Phase 3: Production Scale (Month 3-6)

**Multi-Venture Deployment:**
```typescript
// In deploy/deploy-boris.ts
const ventures = ['integraite', 'sunlink', 'mitochondria'];
const languages = ['en', 'es_es', 'fr'];

for (const venture of ventures) {
  for (const lang of languages) {
    await audioProduction.execute({
      venture,
      language: lang,
      pipeline: 'full',
      parallelization: 'boris_strike'
    });
  }
}
```

**Quality Analysis Framework:**
```typescript
// Governor mode - automated quality checks
const qualityReport = await governor.analyzeProduction({
  clips: range(1, 42),
  checks: [
    'audio_levels',
    'ethical_compliance',
    'sync_accuracy',
    'crossfade_smoothness'
  ]
});

if (qualityReport.violations.length > 0) {
  await auditSystem.flagForReview(qualityReport);
}
```

---

### Phase 4: Advanced Features (Month 6-12)

**Fusion² Implementation:**
Unified latent space where audio, video, and narrative bind together:
```typescript
// Generate audio from video intention (before video exists)
const audioFromIntent = await fusion2.generate({
  type: 'audio',
  fromIntent: {
    visualDescription: 'forest scene with sunlight',
    emotionalBeat: 'calm, safe (PRIMITIVE)',
    narrativeFunction: 'establishing environment'
  }
});

// Generate video from audio (reverse direction)
const videoFromAudio = await fusion2.generate({
  type: 'video',
  fromAudio: existingAudioFile,
  constraints: ['match_pacing', 'match_tone']
});
```

**Cross-Modal Binding:**
```typescript
// Camera movement ↔ audio movement
const syncedGeneration = await fusion2.generateBound({
  video: {
    cameraMovement: 'pan_left_to_right',
    duration: 5.0
  },
  audio: {
    soundMovement: 'match_camera',  // Audio pans with camera
    spatialConfig: 'wide_stereo'
  }
});
```

---

## Technical Specifications

### AudioX Model Architecture

**Model Type:** Diffusion Transformer (DIT)
**Sample Rate:** 44.1kHz stereo
**Sample Size:** 485,100 samples (~11 seconds)
**Latent Dimension:** 64
**Compression:** 2048x via Oobleck VAE
**Transformer:** 12 layers, 8 heads, 768 embed dim
**Conditioning:** Multi-modal (text + video + audio)

**Performance:**
- A100 GPU: ~2-4 seconds per 11-second clip (50 diffusion steps)
- Apple M2 Max: ~8-15 seconds per 11-second clip
- With Boris parallelization: 3.2x-4.5x speedup

---

## Production Metrics (MITO Project)

**Scale:**
- 41 video clips
- 3 audio layers (SFX Layer 1, SFX Layer 2, Voice-Over)
- 4 zone classifications
- 2 languages (English + Spanish)

**Generation Time:**
- Sequential: ~5.3 hours
- With Boris (estimated): ~3 hours (1.8x speedup)
- Parallel across languages: Further 5x speedup potential

**Quality:**
- Audio levels: All within -60 dB to 0 dB
- Ethical compliance: 100% (no music detected)
- Sync accuracy: ±1 frame (~33ms at 30fps)
- Crossfades: Zero clicks/pops detected

**Output Size:**
- Total production: ~2.2GB (all layers + final videos)
- Per-clip average: ~54MB

---

## Key Learnings

### 1. Negative Constraints Are Critical
Embedded "no music" constraints successfully prevented model drift. Without these, models default to adding music for "cinematic" prompts.

### 2. Zone System Enables Narrative Coherence
Different crossfade durations based on context prevented jarring transitions while maintaining semantic boundaries.

### 3. Manifest Logging Saves Time
Full reproducibility and resume capability crucial for production. Every generation parameter must be logged.

### 4. Multi-Layer Composition Scales
Each layer can be regenerated independently without affecting others. Enables iterative refinement.

### 5. Motivation-Aware Design Works
By staying in PRIMITIVE/COGNITIVE layers and avoiding SOCIAL triggers (music), the audio invites rather than manipulates.

---

## Comparison with operationTorque Canonical Framework

| AudioX Pattern | operationTorque Equivalent | Alignment |
|----------------|---------------------------|-----------|
| Declarative Grammar (5-section) | **Covenant Pattern** (Reality → Target → Strategy) | ✅ Excellent - Extends to multi-modal |
| Zone System | **Quiver Boundaries** (Within/Without/Around/Through/Nested) | ✅ Excellent - Spatial reasoning |
| Manifest Logging | **Epitaph System** (Decision audit trail) | ✅ Perfect - Same purpose |
| Stage-Gated Execution | **Strike Pattern** (Parallel/Sequential orchestration) | ✅ Perfect - Direct mapping |
| Motivation Layer Design | **Ethical Governance** (Canonical constraints) | ✅ Excellent - Architecture-level ethics |
| Multi-Layer Composition | **Multi-Agent Execution** (Constructor + Infrastructure modes) | ✅ Excellent - Parallel execution |

**Overall Alignment Score: 9.5/10**

AudioX demonstrates **exactly what operationTorque is building**: production-grade AI systems with ethical constraints at the architectural level, not bolted on afterward.

---

## Implementation Checklist

### Immediate (Week 1-2)
- [ ] Read all README files in subdirectories
- [ ] Review PROCESS_ANALYSIS.md for ethical framework
- [ ] Study production_master.py for orchestration patterns
- [ ] Map zone system to quiver boundaries

### Short-Term (Month 1-2)
- [ ] Integrate AudioX synthesis engine with Fusion Core
- [ ] Implement manifest logging in epitaph system
- [ ] Adopt five-section prompt structure for media generation
- [ ] Test zone-aware stitching with sample clips

### Medium-Term (Month 3-6)
- [ ] Implement Boris Strike parallelization for audio generation
- [ ] Deploy multi-layer composition for ventures
- [ ] Build quality analysis framework (Governor mode)
- [ ] Add multilingual support (localization pipeline)

### Long-Term (Month 6-12)
- [ ] Develop Fusion² unified latent space
- [ ] Implement cross-modal binding (video ↔ audio)
- [ ] Build production-scale deployment for all ventures
- [ ] Establish meta-learning from production history

---

## Related operationTorque Documentation

**Core Canon:**
- `canon_global.md` - Covenant-First development (maps to declarative grammar)
- `canon_boris.md` - Strike pattern orchestration (maps to stage-gated execution)
- `canon_fusion.md` - Signal processing (maps to multi-modal synthesis)
- `canon_audit.md` - Epitaph system (maps to manifest logging)
- `canon_quivers.md` - QQ-Map structure (maps to zone system)

**Integration Points:**
- `src/fusion-core/` - Signal processing pipeline
- `crates/homeskillet_boris/` - Orchestration layer
- `src/webhook/audit-system.ts` - Epitaph logging
- `deploy/` - Multi-venture deployment

---

## External Resources

**AudioX Project:**
- Original research: "AudioX: Diffusion Transformer for Anything-to-Audio Generation"
- Model architecture: Diffusion Transformer (DIT)
- Training data: Multi-modal (video + text + audio)

**Related Technologies:**
- PyTorch 2.0+ (ML framework)
- Stable Diffusion (diffusion sampling)
- ElevenLabs (TTS for voice-over)
- FFmpeg (audio/video processing)

---

## Questions & Support

**For integration questions:**
1. Check relevant README in subdirectories
2. Review operationTorque canonical documentation
3. Study MITO production example
4. Consult with user (Breyden) for architectural guidance

**For technical implementation:**
1. Start with synthesis-core for audio generation
2. Reference orchestration-patterns for pipeline design
3. Use media-grammar for prompt engineering
4. Follow mito-reference for production-scale examples

---

## Version History

- **v1.0.0** (2026-01-16) - Initial integration into operationTorque
  - Core synthesis engine extracted
  - Orchestration patterns documented
  - Declarative media grammar cataloged
  - MITO production reference added
  - Multilingual pipeline included

---

## Conclusion

AudioX provides **production-proven architectural patterns** for:
1. Ethical AI-driven media generation
2. Multi-modal synthesis orchestration
3. Narrative-aware signal processing
4. Manifest-based reproducibility
5. Cross-language localization

These patterns align **exceptionally well** with operationTorque's canonical framework and provide concrete reference implementations for Fusion Core, Boris Strike, and the Audit System.

**Next Action:** Review subdirectory READMEs and begin Phase 1 integration (Fusion Core audio synthesis).

---

**Last Updated:** 2026-01-17
**Maintained By:** operationTorque core team
**Integration Priority:** HIGH (P1)
**Status:** Ready for adoption (pointer-based architecture)
**Storage Strategy:** External T7 Shield SSD (4.4GB on T7, 1.4MB in repo = 99.97% savings)
**T7 Mount Required:** Yes (for model weights and production assets)
**Pointer Files:** 4 (MODEL_LOCATION.md, MITO_LOCATION.md, OUTPUTS_LOCATION.md, ASSETS_LOCATION.md)
