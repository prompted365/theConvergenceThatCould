# MITO Production Package Location (External Reference)

**⚠️ PRODUCTION FILES NOT STORED IN THIS REPOSITORY**

---

## MITO Package Storage Location

**External Drive:** T7 Shield SSD
**Mount Path:** `/Volumes/T7 Shield/audioXWorkBench/AudioX/MITO_PACKAGE/`
**Total Size:** ~1.7GB (complete production package)

---

## MITO Package Contents on T7 Shield

```
/Volumes/T7 Shield/audioXWorkBench/AudioX/MITO_PACKAGE/
├── clips/                      [~505MB - Final married videos]
│   ├── video/                  [41 clips - source videos without audio]
│   ├── sfx_layer1/             [157MB - Environmental SFX]
│   ├── sfx_layer2/             [157MB - Narrative SFX]
│   ├── vo_script/              [85MB - Voice-over audio]
│   └── married/                [505MB - Final video+audio composites]
├── scripts/                    [200KB - 20 production scripts]
├── analytics/                  [~50MB - Quality analysis reports]
├── configs/                    [~150KB - 29 configuration files]
│   ├── sfx_prompts/            [Layer 1 & 2 prompt configurations]
│   ├── vo_cues/                [Voice-over timing cue sheets]
│   ├── manifests/              [Generation manifests]
│   └── music_prompts/          [Music composition specs]
├── docs/                       [~100KB - 6 markdown documentation files]
├── full_length/                [~850MB - Concatenated full videos]
│   ├── mito_full_mixed.mp4     [English version]
│   ├── mito_full_enhanced.mp4  [Enhanced variant]
│   └── mito_full_es_es.mp4     [Spanish localization]
└── subtitles/                  [SRT subtitle files]
```

**Total:** ~1.7GB production package (41 clips, 3 layers, 2 languages)

---

## Why External Storage?

**Disk Space Conservation:**
- Production package is 1.7GB (large)
- Main operationTorque SSD has limited space
- T7 Shield provides fast external storage
- Assets accessed on-demand when needed

**Reference vs Working Copy:**
- T7 holds complete production archive
- operationTorque holds scripts/configs only (~200KB)
- Generate new production locally, reference T7 for examples

---

## Accessing MITO Assets

### Quick Reference

```bash
# Mount T7 Shield
# Verify mount
ls "/Volumes/T7 Shield/audioXWorkBench/AudioX/MITO_PACKAGE/"

# View final videos
open "/Volumes/T7 Shield/audioXWorkBench/AudioX/MITO_PACKAGE/clips/married/"

# Check production scripts
ls "/Volumes/T7 Shield/audioXWorkBench/AudioX/MITO_PACKAGE/scripts/"
```

### Copy Specific Assets (Selective)

```bash
# Copy just the scripts (small)
cp -r "/Volumes/T7 Shield/audioXWorkBench/AudioX/MITO_PACKAGE/scripts/" \
      ./inspiration/audiox-mito-reference/scripts/

# Copy just the configs (small)
cp -r "/Volumes/T7 Shield/audioXWorkBench/AudioX/MITO_PACKAGE/configs/" \
      ./inspiration/audiox-mito-reference/configs/

# Copy specific final videos for testing
cp "/Volumes/T7 Shield/audioXWorkBench/AudioX/MITO_PACKAGE/clips/married/clip_001_final.mp4" \
   ./test-assets/
```

### Symlink Strategy (Recommended)

```bash
# Create symlink to MITO package
ln -s "/Volumes/T7 Shield/audioXWorkBench/AudioX/MITO_PACKAGE" \
      ./inspiration/audiox-mito-reference/MITO_PACKAGE_LINK

# Access seamlessly
ls ./inspiration/audiox-mito-reference/MITO_PACKAGE_LINK/clips/
```

---

## Production Metrics (from T7)

### File Breakdown

| Asset Type | Count | Size per File | Total Size | Location on T7 |
|------------|-------|---------------|------------|----------------|
| Source Videos | 41 | ~3MB | ~123MB | `clips/video/` |
| SFX Layer 1 | 41 | ~3.8MB | ~157MB | `clips/sfx_layer1/` |
| SFX Layer 2 | 41 | ~3.8MB | ~157MB | `clips/sfx_layer2/` |
| Voice-Over | 43 | ~2MB | ~85MB | `clips/vo_script/` |
| Married Audio | 41 | ~4.4MB | ~180MB | `clips/married/` (audio) |
| Final Videos | 41 | ~12MB | ~505MB | `clips/married/` (video) |
| Full-Length | 4 | ~210MB | ~850MB | `full_length/` |
| **Total** | - | - | **~1.7GB** | - |

### Generation History

**Available Manifests:**
- 41 Layer 1 SFX manifests
- 41 Layer 2 SFX manifests
- 43 Voice-over manifests
- 4 Full-length concatenation manifests

**Location:** `/Volumes/T7 Shield/audioXWorkBench/AudioX/MITO_PACKAGE/configs/manifests/`

---

## Using MITO as Reference

### Study Production Pipeline

```bash
# Read production documentation
cat "/Volumes/T7 Shield/audioXWorkBench/AudioX/MITO_PACKAGE/docs/PRODUCTION_PIPELINE.md"

# Analyze prompts
cat "/Volumes/T7 Shield/audioXWorkBench/AudioX/MITO_PACKAGE/docs/PROMPTS_AND_SCRIPTS.md"

# Review quality analysis
cat "/Volumes/T7 Shield/audioXWorkBench/AudioX/MITO_PACKAGE/analytics/quality_comparison.json"
```

### Extract Patterns for operationTorque

```bash
# Copy zone definitions
cp "/Volumes/T7 Shield/audioXWorkBench/AudioX/MITO_PACKAGE/configs/zone_definitions.json" \
   ./config/audiox-zones.json

# Copy mixing levels
cp "/Volumes/T7 Shield/audioXWorkBench/AudioX/MITO_PACKAGE/configs/mixing_levels.json" \
   ./config/audiox-mixing.json
```

---

## Integration with Boris Strike

### Parallel Generation Pipeline

Use MITO as template for Boris Strike parallel execution:

```typescript
// Boris Strike for 41-clip production
const mito_strike = {
  stages: [
    {
      id: 'generate-layer1-sfx',
      parallel: true,
      tasks: clips.map(id => ({
        clip_id: id,
        reference: `/Volumes/T7 Shield/.../configs/sfx_prompts/layer1_${id}.json`
      }))
    },
    {
      id: 'generate-voiceover',
      parallel: true,
      tasks: clips.map(id => ({
        clip_id: id,
        reference: `/Volumes/T7 Shield/.../configs/vo_cues/cue_${id}.json`
      }))
    },
    // ... more stages
  ]
};
```

---

## T7 Shield Mount Instructions

### macOS
```bash
# T7 Shield auto-mounts to /Volumes/T7 Shield/
# Verify mount
diskutil list | grep "T7 Shield"

# Check MITO package
ls "/Volumes/T7 Shield/audioXWorkBench/AudioX/MITO_PACKAGE/"
```

### Access from Code

```typescript
import fs from 'fs';
import path from 'path';

const T7_MITO = '/Volumes/T7 Shield/audioXWorkBench/AudioX/MITO_PACKAGE';

function checkT7Mounted(): boolean {
  return fs.existsSync(T7_MITO);
}

function loadMITOConfig(configName: string): any {
  if (!checkT7Mounted()) {
    throw new Error('T7 Shield not mounted');
  }

  const configPath = path.join(T7_MITO, 'configs', configName);
  return JSON.parse(fs.readFileSync(configPath, 'utf-8'));
}

// Usage
const layer1Prompts = loadMITOConfig('sfx_prompts/audiox_sfx_layer1_full.json');
```

---

## Covenant Pattern for MITO Reference

**Reality State:**
- Complete MITO production on T7 Shield (1.7GB)
- operationTorque has limited disk space
- Need access to reference without copying all files

**Target State:**
- Pointer-based access to T7 MITO package
- Scripts/configs copied locally (~200KB)
- Assets accessed on-demand when T7 mounted

**Strategy:**
- Keep large files (videos, audio) on T7
- Copy small files (scripts, configs, docs)
- Create symlinks for seamless access
- Boris Strike references T7 configs for generation

---

## Backup Strategy

**Primary:** T7 Shield SSD
**Backup 1:** Cloud storage (Backblaze B2)
**Backup 2:** Network attached storage (if available)

**Restore:** Download from cloud or regenerate using configs

---

## Performance Characteristics

**T7 Shield Specs:**
- USB 3.2 Gen 2 (up to 1050 MB/s read, 1000 MB/s write)
- Fast enough for video playback
- No lag for reading configs/scripts

**Access Times:**
- Read config file: <10ms
- Load video for playback: ~1-2 seconds
- Copy single clip: ~5-10 seconds

---

## Troubleshooting

### "T7 Shield not mounted"
```bash
# Connect T7 via USB-C
# Check Finder or diskutil
diskutil list | grep "T7"
```

### "MITO_PACKAGE not found"
```bash
# Verify full path
ls -la "/Volumes/T7 Shield/audioXWorkBench/AudioX/"

# Check for typos
cd "/Volumes/T7 Shield/audioXWorkBench/AudioX/"
ls -d MITO*
```

### "Permission denied"
```bash
# Fix permissions
sudo chmod -R 755 "/Volumes/T7 Shield/audioXWorkBench/AudioX/MITO_PACKAGE/"
```

---

## Related Documentation

- `README.md` - MITO reference overview (local copy)
- `INVENTORY.md` - Asset catalog (copied from T7)
- `/Volumes/T7 Shield/audioXWorkBench/AudioX/MITO_PACKAGE/docs/` - Full documentation on T7
- `../../AUDIOX_INDEX.md` - Integration roadmap

---

**Status:** External reference (production files not copied)
**Location:** T7 Shield SSD
**Size:** 1.7GB (41-clip production)
**Access:** On-demand via mount path
**Scripts Copied:** Yes (200KB, in `scripts/`)
**Last Verified:** 2026-01-16
