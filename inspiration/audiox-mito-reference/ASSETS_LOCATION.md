# AudioX Assets Location (External Reference)

**⚠️ ASSET FILES NOT STORED IN THIS REPOSITORY**

---

## Assets Storage Location

**External Drive:** T7 Shield SSD
**Mount Path:** `/Volumes/T7 Shield/audioXWorkBench/AudioX/assets/`
**Total Size:** ~300MB (source videos + config files)

---

## Assets Directory Structure on T7 Shield

```
/Volumes/T7 Shield/audioXWorkBench/AudioX/assets/
├── videos/                     [~123MB - 41 source video clips]
│   ├── clip_001.mp4
│   ├── clip_002.mp4
│   ├── ...
│   └── clip_041.mp4
├── audiox_sfx_layer1_prompts.json      [~15KB - Layer 1 SFX prompts]
├── audiox_sfx_layer2_prompts.json      [~18KB - Layer 2 SFX prompts]
├── mito_vo_cues.json                   [~12KB - Voice-over cue sheet]
├── zone_definitions.json               [~3KB - Zone classifications]
├── mixing_levels.json                  [~2KB - Audio mixing levels]
└── metadata/                            [~10KB - Video metadata]
    ├── clip_durations.json
    ├── clip_resolutions.json
    └── clip_fps.json
```

**Total:** ~300MB (primarily source videos)

---

## Why External Storage?

**Disk Space Conservation:**
- Source videos: 123MB (41 clips × ~3MB each)
- Assets referenced during generation, not needed permanently
- T7 Shield provides fast access when needed

**Regeneration Strategy:**
- Config files (prompts, cues, zones) copied locally (~50KB)
- Source videos stay on T7
- Generate new audio from T7 videos on-demand

---

## Accessing Asset Files

### Source Videos

```bash
# List all source videos
ls "/Volumes/T7 Shield/audioXWorkBench/AudioX/assets/videos/"

# Play a specific video
open "/Volumes/T7 Shield/audioXWorkBench/AudioX/assets/videos/clip_001.mp4"

# Copy single video for testing
cp "/Volumes/T7 Shield/audioXWorkBench/AudioX/assets/videos/clip_001.mp4" \
   ./test-assets/
```

### Configuration Files (Small - Already Copied)

```bash
# These are already in operationTorque (copied)
ls inspiration/audiox-media-grammar/configs/

# If needed, refresh from T7
cp "/Volumes/T7 Shield/audioXWorkBench/AudioX/assets/zone_definitions.json" \
   ./config/audiox-zones.json
```

---

## Asset Specifications

### Source Videos

**Format:** MP4 (H.264 video, no audio)
**Resolution:** Varies (typically 1920×1080 or 1280×720)
**Frame Rate:** 30 fps
**Duration:** 5-15 seconds per clip
**Codec:** H.264/AVC
**File Size:** ~2-4MB per clip (no audio track)

### Video Metadata

```json
{
  "clip_001": {
    "duration_sec": 11.0,
    "resolution": "1920x1080",
    "fps": 30,
    "codec": "h264",
    "file_size_mb": 2.8,
    "zone": "OPENER"
  }
}
```

---

## Config Files (Copied Locally)

These small files are already in operationTorque:

### Zone Definitions
**Location:** `config/audiox-zones.json` (local)
**Source:** `/Volumes/T7 Shield/.../assets/zone_definitions.json`

```json
{
  "OPENER": {
    "clips": [1, 2],
    "tone": "intimate, warm",
    "crossfade_ms": 100
  },
  "WASTELAND": {
    "clips": [3, 4, 5, ...],
    "tone": "tension, action",
    "crossfade_ms": 250
  }
}
```

### Mixing Levels
**Location:** `config/audiox-mixing.json` (local)
**Source:** `/Volumes/T7 Shield/.../assets/mixing_levels.json`

```json
{
  "sfx_layer1": 0,
  "sfx_layer2": -6,
  "voiceover": 0,
  "married_clips": -3
}
```

---

## Using Assets in Generation

### Load Video for AudioX Generation

```python
import cv2
from pathlib import Path

# Path to T7 video
t7_video = Path("/Volumes/T7 Shield/audioXWorkBench/AudioX/assets/videos/clip_001.mp4")

if not t7_video.exists():
    raise FileNotFoundError("T7 Shield not mounted or video missing")

# Extract frames for AudioX conditioning
cap = cv2.VideoCapture(str(t7_video))
frames = []
while cap.isOpened():
    ret, frame = cap.read()
    if not ret:
        break
    frames.append(frame)
cap.release()

# Use frames for video-to-audio generation
audio = audiox.generate(
    video_frames=frames,
    text_prompt=prompt,
    duration=11.0
)
```

### Load Prompts (Local Config)

```python
import json

# Load from local config (already copied)
with open('inspiration/audiox-media-grammar/configs/audiox_sfx_layer2_full.json') as f:
    prompts = json.load(f)

# Get prompt for specific clip
clip_prompt = prompts['clips'][0]  # Clip 1
print(clip_prompt['SOUND_DESIGN'])
print(clip_prompt['NARRATIVE'])
```

---

## Integration with Boris Strike

### Video Processing Strike

```typescript
// Boris Strike for parallel video-to-audio generation
const video_strike = {
  stages: [
    {
      id: 'generate-from-videos',
      parallel: true,
      tasks: clips.map(id => ({
        video_path: `/Volumes/T7 Shield/.../assets/videos/clip_${id.toString().padStart(3, '0')}.mp4`,
        prompt_path: `./config/audiox-prompts/clip_${id}.json`,
        output_path: `./outputs/audiox/clip_${id}.wav`
      }))
    }
  ]
};
```

---

## Symlink Strategy (Recommended)

```bash
# Create symlink to T7 videos
mkdir -p ./assets/audiox/
ln -s "/Volumes/T7 Shield/audioXWorkBench/AudioX/assets/videos" \
      ./assets/audiox/videos

# Access seamlessly
ls ./assets/audiox/videos/clip_001.mp4
```

---

## T7 Shield Mount Check

### Before Asset Access

```typescript
import fs from 'fs';

const T7_ASSETS = '/Volumes/T7 Shield/audioXWorkBench/AudioX/assets';

function checkT7Mounted(): boolean {
  return fs.existsSync(T7_ASSETS);
}

function loadVideo(clipId: number): string {
  if (!checkT7Mounted()) {
    throw new Error('T7 Shield not mounted - cannot access videos');
  }

  const clipName = `clip_${clipId.toString().padStart(3, '0')}.mp4`;
  const videoPath = `${T7_ASSETS}/videos/${clipName}`;

  if (!fs.existsSync(videoPath)) {
    throw new Error(`Video not found: ${clipName}`);
  }

  return videoPath;
}
```

---

## Selective Copy Strategy

### Copy Only What You Need

```bash
# Copy single clip for testing
cp "/Volumes/T7 Shield/audioXWorkBench/AudioX/assets/videos/clip_001.mp4" \
   ./test-assets/

# Copy first 5 clips for development
for i in {1..5}; do
  cp "/Volumes/T7 Shield/audioXWorkBench/AudioX/assets/videos/clip_$(printf '%03d' $i).mp4" \
     ./test-assets/
done

# Copy all config files (small)
cp "/Volumes/T7 Shield/audioXWorkBench/AudioX/assets/"*.json \
   ./config/audiox/
```

---

## Performance Characteristics

**T7 Video Access:**
- Read speed: Up to 1050 MB/s
- Video load time: ~50-100ms per clip
- Frame extraction: ~200-500ms per video
- No performance penalty for generation

**Local Config Access:**
- JSON parsing: <5ms
- Already in operationTorque (no T7 needed)

---

## Covenant Pattern for Asset Management

**Reality State:**
- 41 source videos on T7 (123MB)
- Config files on T7 (~50KB)
- operationTorque has limited disk space

**Target State:**
- Config files copied locally (small)
- Videos accessed from T7 on-demand
- Symlinks for seamless access

**Strategy:**
- Copy configs once (< 100KB)
- Symlink to T7 videos (zero disk usage)
- Access videos only during generation
- Archive generated outputs to T7 when complete

---

## Backup Strategy

**Primary:** T7 Shield SSD
**Backup:** Cloud storage (Backblaze B2)
**Recovery:** Re-export from original video editor project

**Critical Assets:**
- Source videos (can be regenerated from editor)
- Config files (small, backed up with repo)
- Zone definitions (critical for narrative coherence)

---

## Troubleshooting

### "Video file not found"
```bash
# Verify T7 mounted
ls "/Volumes/T7 Shield/audioXWorkBench/AudioX/assets/"

# Check video exists
ls "/Volumes/T7 Shield/audioXWorkBench/AudioX/assets/videos/clip_001.mp4"
```

### "Cannot read video"
```bash
# Check file is valid MP4
file "/Volumes/T7 Shield/audioXWorkBench/AudioX/assets/videos/clip_001.mp4"

# Try playing with VLC
open -a VLC "/Volumes/T7 Shield/audioXWorkBench/AudioX/assets/videos/clip_001.mp4"
```

### "Permission denied"
```bash
# Fix permissions
chmod -R 755 "/Volumes/T7 Shield/audioXWorkBench/AudioX/assets/"
```

---

## Related Documentation

- `MITO_LOCATION.md` - MITO production package reference
- `MODEL_LOCATION.md` - AudioX model reference
- `OUTPUTS_LOCATION.md` - Generated outputs reference
- `../../config/audiox-integration.json` - Integration configuration

---

**Status:** External reference (videos not copied, configs copied)
**Location:** T7 Shield SSD
**Size:** 300MB (123MB videos + config files)
**Access:** On-demand via mount path or symlink
**Configs:** Copied locally (50KB, in `config/` and `inspiration/`)
**Last Verified:** 2026-01-16
