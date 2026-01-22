# AudioX MITO Production Reference

**Source:** Complete MITO Production Package
**Priority:** P2 (MEDIUM)
**Size:** ~200KB (scripts + documentation)

---

## Overview

Real production artifacts from a 41-clip orientation video about mitochondrial biology and the EESystem. Demonstrates production-scale execution of AudioX synthesis with multi-layer composition, zone-aware stitching, and multilingual support.

**⚠️ PRODUCTION FILES STORED ON EXTERNAL T7 SHIELD**

The complete MITO production package (~1.7GB) including source videos, final outputs, and analytics are stored on T7 Shield SSD to conserve local disk space. This repository contains scripts, configurations, and documentation only (~200KB).

**Pointer Files (See for full documentation):**
- **`MITO_LOCATION.md`** - Complete production package reference (1.7GB on T7)
- **`OUTPUTS_LOCATION.md`** - Generated outputs archive (2.1GB on T7)
- **`ASSETS_LOCATION.md`** - Source assets and configs (300MB on T7)

**Total Disk Savings:** 4.2GB (stored on T7 Shield, only 200KB in repo)

---

## Production Specifications

**Project:** MITO - Mitochondrial Biology EESystem Orientation
**Total Clips:** 41
**Duration:** ~8 minutes (full concatenated video)
**Languages:** English (primary), Spanish (localized)
**Audio Layers:** 3 (SFX Layer 1, SFX Layer 2, Voice-Over)

---

## Directory Contents

### `scripts/` (20 production scripts)

**Generation Scripts:**
- Layer 1 SFX generation runners
- Layer 2 SFX generation runners
- Voice-over synthesis scripts
- Test and enhanced variants

**Processing Scripts:**
- Audio mixing and layer blending
- Zone-aware stitching
- Video-audio marriage (FFmpeg)
- Concatenation and export

**Analysis Scripts:**
- Quality comparison tools
- Metrics collection
- A/B testing frameworks

**Utility Scripts:**
- Manifest management
- Resume capability helpers
- Batch processing utilities

### `INVENTORY.md`
Complete asset catalog with:
- File counts and locations
- Size breakdown by layer
- Production timeline
- Quality metrics

---

## Production Pipeline (As Executed)

### Stage 1: Layer 1 SFX Generation
**Purpose:** Environmental ambience for each clip

**Process:**
1. Load AudioX model (DIT transformer)
2. For each clip (1-41):
   - Extract video frames via cv2
   - Load zone-specific prompt from JSON
   - Generate 11-second stereo audio
   - Save as WAV: `clip_XXX_sfx_layer1.wav`
3. Log manifest for each generation

**Results:**
- 41 WAV files (~157MB total)
- Average: 3.8MB per clip
- Generation time: ~2 hours on A100

---

### Stage 2: Voice-Over Synthesis
**Purpose:** Narrative voice-over using ElevenLabs TTS

**Process:**
1. Load voice-over cue sheet (`mito_vo_cues_v2.json`)
2. For each cue (43 total, some clips have multiple):
   - Extract text and timing metadata
   - Call ElevenLabs API with voice ID
   - Adjust duration to match cue timing
   - Save as WAV: `cue_XXX_vo.wav`
3. Map VO files to clips

**Results:**
- 43 VO WAV files (~85MB total)
- Natural-sounding narration
- Precise timing synchronization

**Voice Configuration:**
- Voice: "Rachel" (ElevenLabs)
- Stability: 0.75
- Similarity boost: 0.85
- Style: 0.5 (moderate expressiveness)

---

### Stage 3: Layer 1 + VO Marriage
**Purpose:** Combine environmental SFX with voice-over

**Process:**
1. For each clip (1-41):
   - Load Layer 1 SFX at 0 dB
   - Load corresponding VO at 0 dB
   - Mix with FFmpeg: `-filter_complex amerge`
   - Apply ducking: reduce SFX by -3 dB during VO
   - Save as: `clip_XXX_married.wav`

**Results:**
- 41 married audio files (~180MB total)
- Clean VO with subtle environmental bed

---

### Stage 4: Layer 2 SFX Generation
**Purpose:** Narrative-driven SFX enhancement

**Process:**
1. Load AudioX model
2. For each clip (1-41):
   - Load married audio (Layer 1 + VO) as conditioning
   - Load narrative prompt from JSON
   - Generate complementary SFX layer
   - Ensure no music/melody per negative constraints
   - Save as: `clip_XXX_sfx_layer2.wav`

**Results:**
- 41 Layer 2 WAV files (~157MB total)
- Narrative enhancement without music
- Ethical constraints verified

---

### Stage 5: Three-Layer Mixing
**Purpose:** Blend all layers with proper dB levels

**Process:**
1. For each clip (1-41):
   - Load married audio (Layer 1 + VO) at -3 dB
   - Load Layer 2 SFX at -6 dB
   - Mix with precise timing alignment
   - Apply zone-aware processing
   - Save as: `clip_XXX_mixed.wav`

**Results:**
- 41 fully mixed audio files
- Balanced, professional sound

**Mixing Levels:**
```
Layer 1 (Environmental): 0 dB base
Voice-Over: 0 dB base
Married (L1+VO): -3 dB
Layer 2 (Narrative): -6 dB (relative to married)
```

---

### Stage 6: Zone-Aware Stitching
**Purpose:** Concatenate clips with narrative-aware crossfades

**Process:**
1. Load zone definitions
2. For each clip transition:
   - Check if zone changes
   - Apply 100ms crossfade if zone change
   - Apply 250ms crossfade if same zone
   - Preserve first clip (no leading crossfade)
3. Concatenate all 41 clips
4. Save as: `mito_full_mixed_stitched.wav`

**Results:**
- Single 8-minute audio file
- Smooth transitions with semantic awareness
- No clicks or pops

**Zone Boundaries:**
- Clip 1→2: 250ms (OPENER → OPENER)
- Clip 2→3: 100ms (OPENER → WASTELAND)
- Clip 13→14: 100ms (WASTELAND → MODERN_WORLD)
- Clip 22→23: 100ms (MODERN_WORLD → EESYSTEM)

---

### Stage 7: Video Marriage
**Purpose:** Bind audio to video using FFmpeg

**Process:**
1. For each clip (1-41):
   - Strip audio from source video
   - Replace with mixed audio track
   - Maintain video quality (copy codec)
   - Save as: `clip_XXX_final.mp4`
2. Concatenate final videos
3. Save as: `mito_full_production.mp4`

**Results:**
- 41 final MP4 files (~505MB)
- Single full-length video (~125MB)

**FFmpeg Command:**
```bash
ffmpeg -i clip_XXX_video_only.mp4 \
       -i clip_XXX_mixed.wav \
       -c:v copy \
       -c:a aac -b:a 192k \
       -shortest \
       clip_XXX_final.mp4
```

---

### Stage 8: Multilingual Localization
**Purpose:** Spanish translation and dubbing

**Process:**
1. Extract English voice-over script
2. Translate via Google Translate API
3. Generate Spanish VO via ElevenLabs (voice: "Diego")
4. Repeat mixing/stitching/marriage pipeline
5. Save as: `mito_full_production_es_es.mp4`

**Results:**
- Complete Spanish-language version
- Maintains SFX layers (language-agnostic)
- Only VO replaced

---

## Production Metrics

### Generation Time
- **Layer 1 SFX:** ~2 hours (A100 GPU)
- **Voice-Over:** ~45 minutes (ElevenLabs API)
- **Layer 2 SFX:** ~2 hours (A100 GPU)
- **Mixing/Stitching:** ~20 minutes (CPU FFmpeg)
- **Video Marriage:** ~15 minutes (CPU FFmpeg)
- **Total:** ~5.3 hours (sequential execution)

### With Boris Parallelization (Estimated)
- Layer 1 + Layer 2 in parallel: ~2 hours (vs 4 hours)
- VO synthesis concurrent with Layer 1: overlap
- Mixing/stitching stages dependent (sequential)
- **Estimated Total:** ~3 hours (1.8x speedup)

### File Sizes
| Asset Type | Count | Size per File | Total Size |
|------------|-------|---------------|------------|
| Source Videos | 41 | ~3MB | ~123MB |
| SFX Layer 1 | 41 | ~3.8MB | ~157MB |
| SFX Layer 2 | 41 | ~3.8MB | ~157MB |
| Voice-Over | 43 | ~2MB | ~85MB |
| Married Audio | 41 | ~4.4MB | ~180MB |
| Mixed Audio | 41 | ~4.4MB | ~180MB |
| Final Videos | 41 | ~12MB | ~505MB |
| Full-Length | 4 | ~210MB | ~850MB |
| **Total** | - | - | **~2.2GB** |

---

## Quality Analysis Results

### Layer Comparison (from analytics/)
Compared three Layer 2 variants:
1. **Original** - First generation pass
2. **Enhanced** - Adjusted prompts for more subtlety
3. **Test** - Experimental variant

**Metrics:**
- Audio level consistency: ±2 dB tolerance (all passed)
- Spectral analysis: No music/melody detected (ethical compliance)
- Crossfade smoothness: Zero clicks/pops (all passed)
- Sync accuracy: ±1 frame (~33ms at 30fps, all passed)

**Winner:** Enhanced variant selected for final production

---

## Key Learnings

### 1. Zone System Critical
Different crossfade durations based on narrative context prevented jarring transitions while maintaining semantic boundaries.

### 2. Negative Constraints Work
Embedded "no music" constraints successfully prevented model drift. No musical artifacts detected in final output.

### 3. Manifest Logging Essential
Reproducibility depends on logging every generation parameter. Manifests enabled resuming after interruptions.

### 4. Multi-Layer Mixing Precision
Specific dB levels (-3 dB for married, -6 dB for Layer 2) created balanced, professional mix without manual tweaking.

### 5. VO as Layer Anchor
Voice-over at 0 dB serves as reference level. All other layers mixed relative to VO for clarity.

---

## Integration with operationTorque

### As Reference Implementation

This production demonstrates:
1. **Covenant-based execution** - Reality → Target → Strategy at each stage
2. **Stage-gated pipeline** - Dependencies enforced, resume capability
3. **Manifest-based reproducibility** - Every decision logged
4. **Zone-aware processing** - Narrative context drives technical decisions
5. **Ethical constraints** - No manipulation by construction

### Mapping to Boris Modes

| Production Stage | Boris Mode | Rationale |
|------------------|------------|-----------|
| SFX Generation | **Constructor** | Building new assets, parallel execution |
| VO Synthesis | **Constructor** | Creating VO files via API |
| Mixing | **Infrastructure** | Processing existing data streams |
| Stitching | **Infrastructure** | Real-time audio processing |
| Quality Analysis | **Governor** | Auditing outputs, validating compliance |

### As Production Template

Use this as blueprint for:
- Multi-venture media production
- Localization workflows
- Quality assurance processes
- Ethical AI media generation

---

## T7 Shield Storage Architecture

**Why External Storage?**
The MITO production package is large (1.7GB) and primarily serves as a reference implementation. To conserve local disk space, production files are stored on T7 Shield SSD and accessed on-demand.

**What's Stored Where:**

| Content | Location | Size | Purpose |
|---------|----------|------|---------|
| Scripts | `scripts/` (local) | ~200KB | Execution reference |
| Configs | `inspiration/audiox-media-grammar/configs/` (local) | ~150KB | Prompt templates |
| Documentation | Local README files | ~50KB | Integration guides |
| **Production Package** | **T7 Shield** | **1.7GB** | **Reference assets** |
| **Outputs** | **T7 Shield** | **2.1GB** | **Generated files** |
| **Assets** | **T7 Shield** | **300MB** | **Source videos** |

**Accessing T7 Shield Files:**
```bash
# Verify T7 mounted
ls "/Volumes/T7 Shield/audioXWorkBench/AudioX/MITO_PACKAGE/"

# View production videos
open "/Volumes/T7 Shield/audioXWorkBench/AudioX/MITO_PACKAGE/clips/married/"

# Check generation outputs
ls "/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/production/"
```

**See Pointer Files for Details:**
- `MITO_LOCATION.md` - Complete directory structure, access patterns, symlink strategies
- `OUTPUTS_LOCATION.md` - Output organization, archival strategy, Boris integration
- `ASSETS_LOCATION.md` - Source videos, config files, metadata specifications

---

## Script Usage Examples

### Full Pipeline Execution
```bash
# Stage 1: Generate Layer 1 SFX
python scripts/generate_layer1_sfx.py --config configs/layer1_prompts.json

# Stage 2: Generate Voice-Over
python scripts/generate_voiceover.py --cues configs/vo_cues/mito_vo_cues_v2.json

# Stage 3: Marry Layer 1 + VO
python scripts/marry_layer1_vo.py --clips 1-41

# Stage 4: Generate Layer 2 SFX
python scripts/generate_layer2_sfx.py --config configs/layer2_prompts.json

# Stage 5: Mix All Layers
python scripts/mix_all_layers.py --clips 1-41 --levels configs/mixing_levels.json

# Stage 6: Stitch with Zone Awareness
python scripts/stitch_with_zones.py --zones configs/zone_definitions.json

# Stage 7: Marry Audio to Video
python scripts/marry_audio_video.py --clips 1-41
```

### Resume After Interruption
```bash
# Check what's completed
python scripts/check_completion.py --stage layer2_sfx

# Resume from last incomplete clip
python scripts/generate_layer2_sfx.py --config configs/layer2_prompts.json --resume
```

### Multilingual Production
```bash
# Generate Spanish version
python scripts/multilingual_production.py \
  --source en \
  --target es_es \
  --translate-api google \
  --tts-api elevenlabs \
  --voice Diego
```

---

## Quality Validation Checklist

After each stage, validate:

**Audio Quality:**
- [ ] Levels within -60 dB to 0 dB range
- [ ] No clipping or distortion
- [ ] Stereo field balanced
- [ ] No digital artifacts

**Ethical Compliance:**
- [ ] No music/melody detected (spectral analysis)
- [ ] Motivation layer appropriate (PRIMITIVE/COGNITIVE)
- [ ] Negative constraints respected

**Sync Accuracy:**
- [ ] Audio duration matches video
- [ ] VO timing aligned with cue sheet
- [ ] Crossfades occur at correct timestamps

**Zone Awareness:**
- [ ] Correct crossfade duration applied
- [ ] Tone matches zone definition
- [ ] Narrative continuity maintained

---

## Next Steps

1. **Mount T7 Shield** - Connect external drive to access production files
2. **Study production pipeline** - Review pointer docs and understand stage dependencies
3. **Adapt scripts for operationTorque** - Integrate with Boris Strike
4. **Implement quality validation** - Automate compliance checks
5. **Scale to multiple ventures** - Template for other projects
6. **Enhance with meta-learning** - Track what works, adjust strategy

---

## Related Documentation

**Local Files:**
- `MITO_LOCATION.md` - Production package on T7 Shield (1.7GB reference)
- `OUTPUTS_LOCATION.md` - Generated outputs on T7 Shield (2.1GB reference)
- `ASSETS_LOCATION.md` - Source assets on T7 Shield (300MB reference)
- `INVENTORY.md` - Complete asset catalog
- `scripts/` - 20 production scripts for reference
- `../audiox-synthesis-core/` - Technical audio generation details
- `../audiox-orchestration-patterns/` - Pipeline architecture patterns
- `../audiox-media-grammar/` - Prompt structure and zone system
- `../audiox-localization/` - Multilingual workflow details
- `../../config/audiox-integration.json` - Central integration config
- `../../canon_audit.md` - Epitaph logging for production tracking

**External Storage (T7 Shield):**
- `/Volumes/T7 Shield/audioXWorkBench/AudioX/MITO_PACKAGE/` - Complete production (1.7GB)
- `/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/` - All generated files (2.1GB)
- `/Volumes/T7 Shield/audioXWorkBench/AudioX/assets/` - Source videos + configs (300MB)

---

**Last Updated:** 2026-01-17
**Integration Status:** Reference implementation for production workflows (pointer-based)
**Priority:** MEDIUM - Production template and learning reference
**Storage Strategy:** External T7 Shield (4.2GB on T7, 200KB in repo = 99.95% savings)
