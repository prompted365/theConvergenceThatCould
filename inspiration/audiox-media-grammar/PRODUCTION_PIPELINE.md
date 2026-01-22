# Mito Video Audio Production Pipeline

## Overview
Complete 41-clip audio production with layered SFX, VO, and seamless stitching.

## Directory Structure
```
/Volumes/T7 Shield/audioXWorkBench/AudioX/
├── assets/
│   ├── videos/video_001-041.mp4          # Source video clips (no audio)
│   ├── audiox_sfx_layer2_full.json       # All 41 clip prompts
│   └── mito_vo_cues_v2.json              # VO cue sheet
├── outputs/
│   ├── full_run/                          # Layer 1 SFX (already generated)
│   ├── mito_vo_v2/                        # VO audio files
│   ├── final_with_vo_v2/                  # Married clips (video+SFX+VO)
│   └── production/                        # Final production output
│       ├── layer2/                        # New Layer 2 SFX
│       ├── mixed/                         # Per-clip mixed audio
│       └── final/                         # Concatenated final
└── production_master.py                   # Master production script
```

## Production Steps

### Step 1: Generate Layer 2 SFX for All 41 Clips
```bash
cd "/Volumes/T7 Shield/audioXWorkBench/AudioX"
/Users/breydentaylor/miniforge3/envs/audiox/bin/python production_master.py --stage layer2
```

### Step 2: Mix Layers (Layer1 + Layer2 + VO)
```bash
/Users/breydentaylor/miniforge3/envs/audiox/bin/python production_master.py --stage mix
```

### Step 3: Stitch with Zone-Aware Crossfades
```bash
/Users/breydentaylor/miniforge3/envs/audiox/bin/python production_master.py --stage stitch
```

### Step 4: Marry Final Audio to Video
```bash
/Users/breydentaylor/miniforge3/envs/audiox/bin/python production_master.py --stage final
```

### Run All Steps
```bash
/Users/breydentaylor/miniforge3/envs/audiox/bin/python production_master.py --full
```

## Zone Definitions & Crossfades
| Zone | Clips | Tone | Crossfade IN |
|------|-------|------|--------------|
| OPENER | 1-2 | Intimate, warm | N/A (start) |
| WASTELAND | 3-13 | Tension, action | 100ms (zone change) |
| MODERN_WORLD | 14-22 | Urban, educational | 100ms (zone change) |
| EESYSTEM | 23-41 | Warm, hopeful | 100ms (zone change) |
| Within same zone | - | - | 250ms |

## Audio Mix Levels
- **Married Clips (Layer1+VO)**: -3dB (existing audio)
- **Layer 2 SFX**: -6dB (new enhanced audio blends under)

## Key Files
- `production_master.py` - Main orchestration script
- `assets/audiox_sfx_layer2_full.json` - All 41 clip prompts
- `outputs/production/final/EESystem_Mito_FINAL.mp4` - Final output

## Resume After Context Loss
If context is lost, run:
```bash
cd "/Volumes/T7 Shield/audioXWorkBench/AudioX"
cat PRODUCTION_PIPELINE.md  # Read this file
/Users/breydentaylor/miniforge3/envs/audiox/bin/python production_master.py --status
```
