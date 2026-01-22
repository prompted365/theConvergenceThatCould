# AudioX Declarative Media Grammar

**Source:** AudioX MITO Production Documentation
**Priority:** P1 (HIGH)
**Size:** ~85KB

---

## Overview

A novel **declarative media grammar system** that separates intent, constraint, and emission. This isn't just prompt engineering—it's an architectural pattern for ethical AI-driven media generation that prevents manipulation by construction.

---

## Core Documents

### `PROMPTS_AND_SCRIPTS.md` (50KB)
Complete compendium of all 41 clip prompts with:
- Full voice-over script with timing marks
- Zone classification system
- Per-clip SFX prompts (Layer 1 & 2)
- Negative constraint embedding

### `PROCESS_ANALYSIS.md` (35KB)
Architectural deep-dive covering:
- Ethical sound design principles
- Motivation ladder mapping
- Fusion² roadmap (future multi-modal binding)
- Intent/constraint/emission separation

### `PRODUCTION_PIPELINE.md` (8KB)
Step-by-step execution guide:
- Stage definitions with entry/exit criteria
- Zone-aware mixing specifications
- Resume instructions for interrupted workflows
- Quality validation checkpoints

### `configs/`
**audiox_sfx_layer2_full.json** - Complete Layer 2 prompt set (41 clips)
**mito_vo_cues_v2.json** - Voice-over timing and cue sheet

---

## Five-Section Prompt Structure

The declarative grammar uses a consistent five-section format:

```json
{
  "SOUND_DESIGN": "positive audio elements to synthesize",
  "VOLUME_LAYERS": "background/midground/foreground hierarchy",
  "SPATIAL": "positioning, movement, and directionality",
  "NARRATIVE": "emotional beats with motivation mapping",
  "EXCLUDE": "embedded negative constraints (critical for ethics)"
}
```

### Example: Clip 10 (WASTELAND Zone)

```json
{
  "SOUND_DESIGN": "intense combat sounds, laser weapon fire, explosive impacts, debris falling, heavy machinery moving, concrete breaking, metal scraping, distant alarms, emergency sirens",

  "VOLUME_LAYERS": {
    "background": "distant city destruction ambience -12dB",
    "midground": "machinery movement and debris -6dB",
    "foreground": "combat sounds and impacts 0dB"
  },

  "SPATIAL": "wide stereo field, impacts panned left-right, machinery movement front-back, distant destruction in rear channels",

  "NARRATIVE": "Action climax, technological conflict, survival urgency, environmental collapse. Maps to PRIMITIVE motivation layer (survival instinct) with COGNITIVE engagement (tactical awareness).",

  "EXCLUDE": "no music, no melody, no harmony, no singing, no instruments, no orchestral, no electronic music, no guitar, no piano, no drums, no synthesizer, purely sound effects and ambience only"
}
```

---

## Global Constraints

### Layer 1 Positive Constraints
Applied to ALL Layer 1 (environmental) prompts:

```
realistic sound effects, foley audio, environmental ambience,
cinematic sound design, high fidelity audio, natural acoustics,
spatial audio depth, immersive soundscape
```

### Layer 2 Embedded Negative Constraints
Applied to ALL Layer 2 (narrative) prompts:

```
EXCLUDE: no music, no melody, no harmony, no singing,
no instruments, no orchestral, no electronic music,
no guitar, no piano, no drums, no synthesizer,
purely sound effects and ambience only
```

**Why this matters:** The negative constraint isn't technical (avoid artifacts)—it's **ethical** (prevent emotional manipulation by staying in cognitive-primitive motivation layers).

---

## Zone Classification System

Four narrative zones with distinct audio profiles:

### OPENER (Clips 1-2)
**Tone:** Intimate, warm, inviting
**Audio Profile:**
- Minimal environmental sound
- Gentle introduction
- Tape warmth aesthetic
- No harsh frequencies

**Crossfade:** 100ms to WASTELAND (zone boundary)

---

### WASTELAND (Clips 3-13)
**Tone:** Tension, action, urgency
**Audio Profile:**
- Industrial pulse and machinery
- Environmental destruction
- Combat sounds and impacts
- Heavy distortion and processing

**Crossfade:** 250ms within zone (11 clips), 100ms to MODERN_WORLD

---

### MODERN_WORLD (Clips 14-22)
**Tone:** Urban, educational, analytical
**Audio Profile:**
- City noise and traffic
- Office environments
- Human activity and conversation
- Technology hum

**Crossfade:** 250ms within zone (9 clips), 100ms to EESYSTEM

---

### EESYSTEM (Clips 23-41)
**Tone:** Warm, hopeful, coherent
**Audio Profile:**
- Electronic hum (scalar energy)
- Gentle pulsing
- Healing environment ambience
- Positive resolution

**Crossfade:** 250ms within zone (19 clips)

---

## Ethical Design Principles

### Motivation Ladder Awareness

The prompt structure explicitly maps to motivation psychology:

```
SOCIAL/PRESTIGE      ← Music activates here (AVOIDED)
    ↓
SELF-IMAGE           ← Voice-over operates here (identity, meaning)
    ↓
COGNITIVE DRIVE      ← Narrative SFX operates here (curiosity, learning)
    ↓
PRIMITIVE/SURVIVAL   ← Environmental SFX operates here (comfort, safety)
```

**Key Insight:** By excluding music and staying in cognitive-primitive layers, the audio **invites rather than coerces**. This prevents emotional manipulation by construction.

### Intent/Constraint/Emission Separation

Traditional approach (imperative):
```
"Generate forest ambience with birds and wind"
```

Declarative grammar approach:
```
{
  "INTENT": "Create calming natural environment (PRIMITIVE: safety)",
  "CONSTRAINTS": "No music, no melody, spatial depth required",
  "EMISSION": "forest ambience, bird calls, wind through trees"
}
```

**Benefits:**
1. **Downstream reasoning** - AI can understand WHY this audio was generated
2. **Remixing without collapse** - Can regenerate with different emissions but same intent
3. **Ethical validation** - Can verify constraints were respected
4. **Cross-modal binding** - Intent persists across video/audio/text

---

## Integration with operationTorque

### Covenant Pattern Mapping

AudioX declarative grammar → operationTorque Covenant:

| AudioX | operationTorque Covenant |
|--------|--------------------------|
| SOUND_DESIGN | **Reality State** - What audio elements exist/needed |
| NARRATIVE | **Target State** - What emotional/functional goal to achieve |
| EXCLUDE | **Strategy Constraints** - What boundaries cannot be crossed |
| VOLUME_LAYERS | **Strategy Execution** - How to compose the result |
| SPATIAL | **Strategy Technical** - Implementation details |

**Example Mapping:**
```typescript
const audioGenerationCovenant = {
  realityState: {
    videoFrames: frames,
    existingAudio: null,
    zone: 'WASTELAND',
    clipDuration: 11.0
  },

  targetState: {
    audioType: 'environmental_sfx',
    motivationLayer: 'PRIMITIVE',  // survival instinct
    emotionalBeat: 'tension, urgency',
    narrativeFunction: 'establish conflict environment'
  },

  strategy: {
    constraints: {
      negative: ['no music', 'no melody', 'no instruments'],
      positive: ['realistic sfx', 'cinematic sound design'],
      technical: ['44.1kHz stereo', 'spatial audio depth']
    },

    execution: {
      volumeLayers: {
        background: -12,  // dB
        midground: -6,
        foreground: 0
      },
      spatialConfig: 'wide stereo, panned impacts',
      mixingApproach: 'layer1 + vo at -3dB, layer2 at -6dB'
    }
  }
};
```

### Quiver Boundary Integration

Zone system maps to quiver boundaries:

```typescript
// In canon_quivers.md integration
const zoneQuiver = {
  nodes: clips.filter(c => c.zone === 'WASTELAND'),

  arrows: clips.map((c, i) => ({
    from: clips[i - 1],
    to: c,
    weight: c.zone === clips[i - 1]?.zone ? 0.8 : 0.3,  // Higher weight within zone
    metadata: {
      crossfadeDuration: c.zone === clips[i - 1]?.zone ? 250 : 100,
      transitionType: c.zone === clips[i - 1]?.zone ? 'smooth' : 'abrupt'
    }
  }))
};
```

### Fusion Core Signal Enrichment

Declarative grammar enables semantic signal enrichment:

```typescript
// In Fusion Core signal processor
interface AudioSignalMetadata {
  soundDesignElements: string[];
  volumeLayers: { background: number; midground: number; foreground: number };
  spatialConfig: string;
  narrativeIntent: string;
  motivationLayer: 'PRIMITIVE' | 'COGNITIVE' | 'SELF_IMAGE' | 'SOCIAL';
  ethicalConstraints: string[];
  zone: 'OPENER' | 'WASTELAND' | 'MODERN_WORLD' | 'EESYSTEM';
}

const enrichedSignal = await fusionCore.enrichSignal(rawAudio, {
  ...audioSignalMetadata,
  correlationAnchors: ['tension', 'conflict', 'urgency'],
  contextPropagation: 'zone_aware'
});
```

---

## Prompt Engineering Best Practices

### 1. Intent-First Design
Start with WHY the audio exists:
```
NARRATIVE: "Establish comfort and safety (PRIMITIVE layer),
            invite curiosity about natural healing (COGNITIVE layer)"
```

Then specify WHAT to generate:
```
SOUND_DESIGN: "forest ambience, gentle stream, bird calls, wind through trees"
```

### 2. Explicit Negative Constraints
Don't just say what TO generate—say what NOT to generate:
```
EXCLUDE: "no music, no melody, no instruments, no vocals"
```

This prevents model drift toward default behaviors (e.g., adding music for "cinematic" prompts).

### 3. Volume Layer Hierarchy
Specify relative importance via dB levels:
```
VOLUME_LAYERS: {
  "background": "distant ambience -12dB",
  "midground": "environmental sounds -6dB",
  "foreground": "primary audio elements 0dB"
}
```

### 4. Spatial Reasoning
Include directionality and positioning:
```
SPATIAL: "wide stereo field, impacts panned left-right,
          ambient in rear channels, movement front-back"
```

### 5. Motivation Mapping
Explicitly state which motivation layer you're targeting:
```
NARRATIVE: "Safety and comfort (PRIMITIVE),
            curiosity and learning (COGNITIVE)"
```

Avoid:
```
NARRATIVE: "Epic and powerful (SOCIAL)" ← This triggers manipulation
```

---

## Voice-Over Integration

### Cue Sheet Structure (from `mito_vo_cues_v2.json`)

```json
{
  "clip_id": 5,
  "cue": "cue_005",
  "text": "Your cells are not broken. They're exhausted.",
  "timing": {
    "start_ms": 0,
    "duration_ms": 3500,
    "fade_in_ms": 100,
    "fade_out_ms": 200
  },
  "delivery": {
    "tone": "calm, reassuring",
    "pace": "moderate",
    "emphasis": ["exhausted"]
  },
  "mixing": {
    "level_db": 0,
    "ducking": {
      "sfx_reduction_db": -3,
      "attack_ms": 50,
      "release_ms": 200
    }
  }
}
```

### VO-SFX Relationship

Voice-over operates at **SELF-IMAGE** motivation layer (identity, meaning), while SFX operates at **PRIMITIVE** (environmental) and **COGNITIVE** (narrative) layers.

**Mixing Strategy:**
- VO at 0 dB (clarity priority)
- SFX Layer 1 at -3 dB when VO present (ducking)
- SFX Layer 2 at -6 dB (subtle narrative enhancement)

---

## Fusion² Roadmap (Future)

From `PROCESS_ANALYSIS.md` - vision for unified multi-modal generation:

**Current:** Separate text-to-audio, video-to-audio, audio-to-audio models

**Fusion² Vision:** Single unified latent space where audio, video, and narrative bind to same representation

```
Unified Latent Space (512-dim)
    ├─ Audio Decoder (AudioX)
    ├─ Video Decoder (diffusion)
    ├─ Text Decoder (LLM)
    └─ Narrative Encoder (intent/constraint/emission)
```

**Benefits:**
1. Generate audio from video intention (before video exists)
2. Generate video from audio intention (before audio exists)
3. Semantic remixing (change emission, keep intent)
4. Cross-modal binding (camera movement ↔ audio movement)

**operationTorque Alignment:** This maps directly to Fusion Core's multi-modal signal correlation vision.

---

## Configuration Examples

### Layer 1 Environmental SFX Prompt
```json
{
  "clip_id": 15,
  "zone": "MODERN_WORLD",
  "layer": 1,
  "prompt": {
    "SOUND_DESIGN": "city street ambience, traffic noise, car horns, pedestrian chatter, footsteps on pavement, distant construction, urban hum",
    "VOLUME_LAYERS": {
      "background": "city ambience -12dB",
      "midground": "traffic and pedestrians -6dB",
      "foreground": "nearby sounds 0dB"
    },
    "SPATIAL": "wide stereo, traffic left-right panning, pedestrians moving through field",
    "NARRATIVE": "Urban environment establishing, everyday life context (PRIMITIVE: familiar safety, COGNITIVE: social awareness)",
    "EXCLUDE": "no music, no melody, no harmony, no singing, no instruments"
  }
}
```

### Layer 2 Narrative SFX Prompt
```json
{
  "clip_id": 15,
  "zone": "MODERN_WORLD",
  "layer": 2,
  "prompt": {
    "SOUND_DESIGN": "stressed breathing, anxious heartbeat, tense air, environmental pressure, subtle dissonance",
    "VOLUME_LAYERS": {
      "background": "environmental tension -12dB",
      "midground": "stress indicators -6dB",
      "foreground": "breathing and heartbeat 0dB"
    },
    "SPATIAL": "intimate close positioning, heartbeat centered, breathing slightly off-center",
    "NARRATIVE": "Internal stress and anxiety (COGNITIVE: awareness of problem, PRIMITIVE: discomfort signal)",
    "EXCLUDE": "no music, no melody, no harmony, no singing, no instruments, no orchestral"
  }
}
```

---

## Quality Validation

### Ethical Constraint Verification
After generation, validate that constraints were respected:

```python
def validate_ethical_constraints(audio_output, prompt):
    """Ensure no music leaked into generation"""
    constraints = prompt['EXCLUDE']

    # Spectral analysis for musical patterns
    has_melody = detect_melodic_patterns(audio_output)
    has_harmony = detect_harmonic_structure(audio_output)
    has_rhythm = detect_rhythmic_patterns(audio_output)

    violations = []
    if 'no melody' in constraints and has_melody:
        violations.append('melody_detected')
    if 'no harmony' in constraints and has_harmony:
        violations.append('harmony_detected')
    if 'no rhythm' in constraints and has_rhythm:
        violations.append('rhythmic_pattern_detected')

    return len(violations) == 0, violations
```

### Motivation Layer Compliance
```python
def validate_motivation_layer(audio_output, intended_layer):
    """Verify audio stays within intended motivation layer"""

    features = extract_audio_features(audio_output)

    if intended_layer in ['PRIMITIVE', 'COGNITIVE']:
        # Should NOT have social/prestige triggers
        if features.has_musical_structure:
            return False, "Musical structure triggers SOCIAL layer"
        if features.has_vocal_melody:
            return False, "Vocal melody triggers SOCIAL layer"

    if intended_layer == 'PRIMITIVE':
        # Should have environmental characteristics
        if not features.has_ambient_texture:
            return False, "Missing ambient texture for PRIMITIVE layer"

    return True, "Motivation layer compliance verified"
```

---

## Next Steps

1. **Study prompt structure** - Understand five-section format
2. **Map to Covenant pattern** - Integrate with operationTorque governance
3. **Implement constraint validation** - Ensure ethical boundaries respected
4. **Adopt zone system** - Apply to multi-modal signal processing
5. **Extend to cross-modal** - Audio → Video, Video → Audio intent binding

---

## Related Documentation

- `../audiox-synthesis-core/` - Technical implementation of audio generation
- `../audiox-orchestration-patterns/` - Zone-aware pipeline execution
- `../../canon_global.md` - Covenant-First development principles
- `../../canon_fusion.md` - Signal processing and correlation
- `../../canon_audit.md` - Epitaph system for decision logging

---

**Last Updated:** 2026-01-16
**Integration Status:** Ready for Covenant pattern mapping
**Priority:** HIGH - Core governance framework alignment
