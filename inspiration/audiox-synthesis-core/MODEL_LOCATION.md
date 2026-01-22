# AudioX Model Location (External Reference)

**⚠️ MODEL FILES NOT STORED IN THIS REPOSITORY**

---

## Model Storage Location

**External Drive:** T7 Shield SSD
**Mount Path:** `/Volumes/T7 Shield/audioXWorkBench/AudioX/model/`
**Total Size:** ~254MB (WASM-compiled model)

---

## Model Files on T7 Shield

```
/Volumes/T7 Shield/audioXWorkBench/AudioX/model/
├── model.ckpt              [~254MB - Pretrained AudioX checkpoint]
└── config.json             [~2KB - Model architecture config]
```

---

## Why External Storage?

**Disk Space Conservation:**
- Model weights are large (254MB)
- Main operationTorque SSD has limited space
- T7 Shield provides fast external storage
- Model accessed on-demand when needed

**Performance:**
- T7 Shield USB 3.2 Gen 2 (up to 1050 MB/s read)
- Fast enough for model loading (one-time load)
- No performance penalty after initial load

---

## Using the Model

### Option 1: Mount T7 Shield and Load Directly

```python
# In your AudioX synthesis code
import torch
from pathlib import Path

# Check if T7 is mounted
t7_path = Path("/Volumes/T7 Shield/audioXWorkBench/AudioX/model")

if not t7_path.exists():
    raise RuntimeError("T7 Shield not mounted. Please mount before loading model.")

# Load model from T7
model_path = t7_path / "model.ckpt"
config_path = t7_path / "config.json"

checkpoint = torch.load(model_path, map_location='cpu')
# ... rest of model loading
```

### Option 2: Copy to Local Cache (First Time)

```python
import shutil
from pathlib import Path

# One-time copy to local cache
t7_model = Path("/Volumes/T7 Shield/audioXWorkBench/AudioX/model/model.ckpt")
local_cache = Path.home() / ".cache/audiox/model.ckpt"

if not local_cache.exists():
    print("Copying model to local cache (one-time setup)...")
    local_cache.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy(t7_model, local_cache)
    print(f"Model cached at: {local_cache}")

# Use cached model
checkpoint = torch.load(local_cache, map_location='cpu')
```

### Option 3: Symlink (Advanced)

```bash
# Create symlink to T7 model
mkdir -p ~/.cache/audiox
ln -s "/Volumes/T7 Shield/audioXWorkBench/AudioX/model/model.ckpt" ~/.cache/audiox/model.ckpt

# Python will load seamlessly
import torch
checkpoint = torch.load("~/.cache/audiox/model.ckpt")
```

---

## Model Specifications

**From:** `/Volumes/T7 Shield/audioXWorkBench/AudioX/model/config.json`

```json
{
  "model_type": "diffusion_transformer",
  "sample_rate": 44100,
  "sample_size": 485100,
  "audio_channels": 2,
  "latent_dim": 64,
  "downsampling_ratio": 2048,
  "transformer_layers": 12,
  "attention_heads": 8,
  "embed_dim": 768
}
```

---

## T7 Shield Mount Instructions

### macOS
```bash
# T7 Shield auto-mounts to /Volumes/T7 Shield/
# If not mounted, connect USB-C cable

# Verify mount
ls "/Volumes/T7 Shield/audioXWorkBench/AudioX/model/"
```

### Manual Mount (if needed)
```bash
# Find T7 device
diskutil list

# Mount partition
diskutil mount /dev/disk4s1  # Adjust disk number
```

---

## Integration with operationTorque

### Fusion Core Integration

**Config:** `src/fusion-core/config/audiox.json`

```json
{
  "model_location": "external_t7",
  "model_path": "/Volumes/T7 Shield/audioXWorkBench/AudioX/model/model.ckpt",
  "config_path": "/Volumes/T7 Shield/audioXWorkBench/AudioX/model/config.json",
  "cache_strategy": "load_on_demand",
  "fallback_cache": "~/.cache/audiox/",
  "require_t7_mounted": true
}
```

### Boris Pipeline Integration

When using AudioX with Boris Strike:

```typescript
// Check T7 mount before pipeline execution
const t7_mounted = fs.existsSync('/Volumes/T7 Shield/audioXWorkBench/AudioX/model/');

if (!t7_mounted) {
  throw new Error('T7 Shield not mounted - cannot load AudioX model');
}

// Proceed with Strike execution
await borisPipeline.run('audiox-generation-strike', {
  model_path: '/Volumes/T7 Shield/audioXWorkBench/AudioX/model/'
});
```

---

## Backup Strategy

**Primary:** T7 Shield SSD (portable, fast)
**Backup:** Cloud storage (Backblaze B2, S3, etc.)
**Emergency:** Download from Hugging Face (if model is public)

---

## Performance Notes

**Model Load Time:**
- From T7 Shield: ~2-4 seconds (first load)
- From local cache: ~1-2 seconds
- From internal SSD: ~1 second

**Generation Speed (after load):**
- A100 GPU: ~2-4 seconds per 11-second clip
- M2 Max MPS: ~8-15 seconds per 11-second clip

**Recommendation:** Load model once, keep in memory for batch processing.

---

## Troubleshooting

### "T7 Shield not mounted"
```bash
# Connect T7 via USB-C
# Check Finder sidebar for "T7 Shield"
# Or: diskutil list | grep "T7"
```

### "Model file not found"
```bash
# Verify path
ls -lh "/Volumes/T7 Shield/audioXWorkBench/AudioX/model/"

# Check file sizes
du -sh "/Volumes/T7 Shield/audioXWorkBench/AudioX/model/"*
```

### "Permission denied"
```bash
# Fix permissions
chmod -R 755 "/Volumes/T7 Shield/audioXWorkBench/AudioX/model/"
```

---

## Related Documentation

- `../README.md` - AudioX synthesis core overview
- `/Volumes/T7 Shield/audioXWorkBench/AudioX/README.md` - Full AudioX documentation
- `../../AUDIOX_INDEX.md` - Integration roadmap
- `../../config/audiox-integration.json` - Configuration file

---

**Status:** External reference (model not copied to repository)
**Location:** T7 Shield SSD
**Size:** 254MB (WASM model)
**Access:** On-demand via mount path
**Last Verified:** 2026-01-16
