# AudioX Outputs Location (External Reference)

**⚠️ OUTPUT FILES NOT STORED IN THIS REPOSITORY**

---

## Outputs Storage Location

**External Drive:** T7 Shield SSD
**Mount Path:** `/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/`
**Total Size:** ~2.1GB (intermediate and final outputs)

---

## Outputs Directory Structure on T7 Shield

```
/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/
├── production/                 [~850MB - Production runs]
│   ├── sfx_layer1/             [Layer 1 SFX outputs]
│   ├── sfx_layer2/             [Layer 2 SFX outputs]
│   ├── mixed/                  [Mixed audio outputs]
│   └── stitched/               [Concatenated full-length]
├── mito_vo_v2/                 [~85MB - Voice-over generation]
│   ├── manifests/              [Generation manifests]
│   └── audio/                  [VO audio files]
├── full_run/                   [~500MB - Complete generation archive]
│   ├── layer1_archive/         [Layer 1 full run]
│   └── layer2_archive/         [Layer 2 full run]
├── test/                       [~200MB - Test generations]
│   ├── enhanced/               [Enhanced variant tests]
│   ├── v2/                     [Version 2 tests]
│   └── experimental/           [Experimental generations]
├── analytics/                  [~50MB - Quality analysis results]
│   ├── comparisons/            [A/B test comparisons]
│   ├── metrics/                [Performance metrics]
│   └── reports/                [Analysis reports]
└── temp/                       [~400MB - Temporary/intermediate files]
```

**Total:** ~2.1GB outputs (production + tests + analytics)

---

## Why External Storage?

**Disk Space Conservation:**
- Outputs total 2.1GB (large)
- Many intermediate/test files not needed daily
- T7 Shield provides archival storage
- Production outputs accessed for reference

**Regeneration Strategy:**
- Use configs from `MITO_PACKAGE/configs/` to regenerate
- Don't need to keep all intermediate outputs locally
- Archive completed production runs to T7

---

## Accessing Output Files

### Production Outputs (Final Results)

```bash
# View production SFX Layer 1
ls "/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/production/sfx_layer1/"

# View production SFX Layer 2
ls "/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/production/sfx_layer2/"

# View mixed outputs
ls "/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/production/mixed/"

# Play a sample
open "/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/production/mixed/clip_001_mixed.wav"
```

### Test Outputs (Experimental)

```bash
# View test generations
ls "/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/test/"

# Compare enhanced vs original
diff "/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/test/enhanced/" \
     "/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/production/"
```

### Analytics Outputs

```bash
# View quality analysis reports
cat "/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/analytics/reports/quality_comparison.json"

# Check performance metrics
cat "/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/analytics/metrics/generation_times.json"
```

---

## Output File Types

### Audio Files (WAV)
- **SFX Layer 1:** 44.1kHz stereo, ~3.8MB per 11-second clip
- **SFX Layer 2:** 44.1kHz stereo, ~3.8MB per 11-second clip
- **Voice-Over:** 44.1kHz stereo, ~2MB per clip
- **Mixed:** 44.1kHz stereo, ~4.4MB per clip

### Video Files (MP4)
- **Final Married:** H.264 video + AAC audio, ~12MB per clip
- **Full-Length:** H.264 video + AAC audio, ~210MB per 8-minute video

### Manifest Files (JSON)
- **Generation Manifests:** Detailed generation parameters
- **Analysis Reports:** Quality metrics and comparisons
- **Performance Metrics:** Timing and throughput data

---

## Using Outputs as Reference

### Study Generation Quality

```python
import json

# Load production manifest
with open('/Volumes/T7 Shield/.../production/manifests/clip_005.json') as f:
    manifest = json.load(f)

# Check generation parameters
print(f"Prompt: {manifest['prompt']}")
print(f"Steps: {manifest['generation_params']['steps']}")
print(f"CFG Scale: {manifest['generation_params']['cfg_scale']}")
print(f"Generation Time: {manifest['generation_time_sec']}s")
```

### Analyze Quality Metrics

```python
# Load quality comparison report
with open('/Volumes/T7 Shield/.../analytics/reports/quality_comparison.json') as f:
    report = json.load(f)

# Compare variants
for variant in report['variants']:
    print(f"{variant['name']}: {variant['quality_score']}/100")
```

---

## Integration with operationTorque

### Write New Outputs to Local Directory

```typescript
// Generate new audio with AudioX
const output_dir = './outputs/audiox/';  // Local directory

await audioXGenerator.generate({
  prompt: prompt,
  output_path: path.join(output_dir, `clip_${id}.wav`)
});

// Optionally archive to T7 when complete
await archiveToT7(output_dir, '/Volumes/T7 Shield/.../outputs/new_production/');
```

### Reference T7 Outputs for Comparison

```typescript
// Load reference output from T7
const referenceAudio = loadAudio('/Volumes/T7 Shield/.../production/mixed/clip_001_mixed.wav');

// Generate new output
const newAudio = await generate(prompt);

// Compare quality
const qualityScore = compareAudio(newAudio, referenceAudio);
```

---

## Boris Strike Integration

### Parallel Output Generation

```json
{
  "id": "audiox-generation-strike",
  "stages": [
    {
      "id": "generate-layer1",
      "parallel": true,
      "outputs": {
        "directory": "./outputs/audiox/layer1/",
        "archive_to_t7": true,
        "t7_path": "/Volumes/T7 Shield/.../outputs/new_production/layer1/"
      }
    }
  ]
}
```

---

## Archive Strategy

**Local Outputs (Active Work):**
- Store in `./outputs/audiox/` during development
- Keep for 7 days or until archived

**T7 Archive (Completed Production):**
- Move to T7 Shield when production complete
- Organize by date: `outputs/production_2026_01_16/`
- Keep indefinitely (or until T7 full)

**Cleanup:**
```bash
# Archive local outputs to T7
rsync -av --progress ./outputs/audiox/ \
      "/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/production_$(date +%Y_%m_%d)/"

# Clear local outputs
rm -rf ./outputs/audiox/*
```

---

## Performance Characteristics

**T7 Read/Write:**
- Read speed: Up to 1050 MB/s
- Write speed: Up to 1000 MB/s
- Fast enough for real-time audio playback
- No lag for sequential file access

**Access Times:**
- Load WAV file: ~50-100ms
- Load video file: ~1-2 seconds
- Load JSON manifest: <10ms

---

## Troubleshooting

### "Outputs directory not found"
```bash
# Verify T7 mounted
ls "/Volumes/T7 Shield/audioXWorkBench/AudioX/"

# Check outputs directory
ls "/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/"
```

### "Cannot write to outputs"
```bash
# Fix permissions
chmod -R 755 "/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/"
```

### "Disk full on T7"
```bash
# Check T7 usage
df -h "/Volumes/T7 Shield/"

# Archive old outputs to cloud
rclone copy "/Volumes/T7 Shield/.../outputs/" \
            backblaze:audiox-archive/outputs/
```

---

## Related Documentation

- `MITO_LOCATION.md` - MITO production package reference
- `../README.md` - MITO reference overview
- `/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/README.md` - Full outputs documentation
- `../../AUDIOX_INDEX.md` - Integration roadmap

---

**Status:** External reference (outputs not copied)
**Location:** T7 Shield SSD
**Size:** 2.1GB (production + tests + analytics)
**Access:** On-demand via mount path
**Local Strategy:** Generate new, archive when complete
**Last Verified:** 2026-01-16
