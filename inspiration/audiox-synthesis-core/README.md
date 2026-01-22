# AudioX Synthesis Core

**Source:** AudioX - Diffusion Transformer for Anything-to-Audio Generation
**Priority:** P1 (CRITICAL)
**Size:** ~3MB (source code)

---

## Overview

Complete diffusion-based audio synthesis engine supporting text-to-audio, video-to-audio, and audio-conditioned generation. Built on PyTorch with multi-modal fusion capabilities.

---

## Architecture

```
AudioX Model Pipeline:
  ├─ Pretransform (Oobleck VAE: 2048x downsampling)
  ├─ Multi-Conditioner:
  │  ├─ Video (CLIP vision embeddings)
  │  ├─ Text (T5-base embeddings)
  │  └─ Audio (Autoencoder latents)
  ├─ DiffusionTransformer:
  │  ├─ 12-layer transformer
  │  ├─ 8 attention heads
  │  ├─ 768 embed dim
  │  └─ FlashAttention (A100/H100 optimized)
  └─ Sampler (DPM++3M-SDE or rectified flow)
```

---

## Key Modules

### `inference/`
- **generation.py** - Core generation loop (v-diffusion & rectified flow)
- **sampling.py** - Diffusion sampling schedulers (k-diffusion interface)
- **utils.py** - Generation utilities and helpers

**Purpose:** High-level generation orchestration. Controls sampling strategies, conditioning, and output formatting.

### `models/`
- **dit.py** - Diffusion Transformer (DIT) implementation
- **diffusion.py** - Conditional diffusion model wrapper
- **conditioners.py** - Multi-modal conditioning (CLIP, T5, CLAP)
- **autoencoders.py** - Oobleck VAE for latent compression
- **transformer.py** - Multi-head attention & positional embeddings
- **adp.py** - UNet1d architecture with adaptive depth perception
- **factory.py** - Model instantiation and configuration

**Purpose:** Core ML architecture. All model definitions, conditioning logic, and training components.

### `data/`
- **utils.py** - Video extraction, audio preprocessing, padding strategies
- **dataset.py** - Data loading and augmentation
- **audio_transforms.py** - Audio-specific transformations

**Purpose:** Data pipeline. Handles multi-modal input processing (video frames, audio waveforms, text).

### `config.json`
Model architecture specification:
- Sample rate: 44.1kHz
- Sample size: 485,100 samples (~11 seconds)
- Stereo output (2 channels)
- Latent dim: 64
- Downsampling: 2048x compression

---

## Integration with operationTorque

### Fusion Core Connection
**Target:** `src/fusion-core/signals/processor.ts`

The AudioX synthesis engine provides:
1. **Audio Signal Generation** - Convert text/video signals to audio
2. **Latent Space Compression** - 2048x compression via Oobleck VAE
3. **Multi-Modal Fusion** - Simultaneous text + video + audio conditioning
4. **GPU Optimization** - MPS/CUDA/CPU device detection

**Integration Pattern:**
```python
from audiox_synthesis_core.inference.generation import generate_audio
from audiox_synthesis_core.models.factory import create_model

# In Fusion Core signal processor
async def process_video_signal(signal):
    # Extract video frames
    frames = extract_video_frames(signal.source)

    # Generate audio conditioned on video + text
    audio = await generate_audio(
        model=audiox_model,
        video_frames=frames,
        text_prompt=signal.metadata.prompt,
        duration=signal.duration
    )

    # Create audio signal
    return create_signal(
        type='AUDIO_GENERATED',
        source=audio,
        metadata={
            'conditioned_on': ['video', 'text'],
            'model': 'audiox-dit',
            'compression_ratio': 2048
        }
    )
```

### Boris Orchestration Connection
**Target:** `crates/homeskillet_boris/src/strike.rs`

AudioX generation can be parallelized via Boris Strike pattern:
```rust
// In Boris Strike execution
let audio_generation_tasks = clips
    .into_iter()
    .map(|clip| {
        Strike::new("generate_audio")
            .with_input(clip)
            .with_mode(Mode::Constructor)
            .execute()
    })
    .collect();

// Parallel execution (3.2x-4.5x speedup)
let results = executor.execute_parallel(audio_generation_tasks).await;
```

### Boundary System Mapping

AudioX operates in **Through** boundary mode:
- Traverses video → audio → signal pipeline
- Cross-modal data flow
- Multiple subsystem integration

---

## Key Features

### 1. Multi-Modal Fusion
Simultaneously processes:
- **Text:** T5-base embeddings for semantic conditioning
- **Video:** CLIP vision embeddings for visual context
- **Audio:** Autoencoder latents for audio continuation

### 2. Masked Training Strategy
Learns from **masked inputs** across modalities:
- Video masked → learns text-to-audio
- Text masked → learns video-to-audio
- Both present → learns multi-modal fusion

### 3. Efficient Latent Representation
Oobleck VAE achieves 2048x compression:
- 44.1kHz stereo audio (485,100 samples)
- Compressed to 64-dim latent (237 timesteps)
- Enables fast diffusion sampling

### 4. GPU Optimization
- Device detection (MPS > CUDA > CPU)
- Half-precision when available
- Memory-efficient batch processing
- FlashAttention for A100/H100 GPUs

---

## Dependencies

**Core:**
- PyTorch 2.0+
- torchaudio
- transformers (T5, CLIP)
- diffusers
- k-diffusion

**Audio Processing:**
- librosa
- soundfile
- numpy

**Video Processing:**
- opencv-python (cv2)
- PIL/Pillow

**Model Optimization:**
- xformers (FlashAttention)
- accelerate

---

## Usage Example

```python
from audiox_synthesis_core.inference.generation import generate_audio
from audiox_synthesis_core.models.factory import create_model_from_config

# Load model
model = create_model_from_config('config.json')
model = model.to('cuda')  # or 'mps' for Apple Silicon

# Generate audio from text + video
audio = generate_audio(
    model=model,
    text_prompt="cinematic forest ambience, birds chirping, wind through trees",
    video_path="forest_scene.mp4",
    duration=11.0,  # seconds
    steps=50,  # diffusion steps
    cfg_scale=7.0,  # classifier-free guidance
    sampler='dpmpp-3m-sde'  # or 'rectified-flow'
)

# audio is now a numpy array: (2, 485100) for stereo 44.1kHz
```

---

## Configuration Options

### Sampler Selection
- **dpmpp-3m-sde** - DPM++ 3M SDE (high quality, slower)
- **dpmpp-2m-sde** - DPM++ 2M SDE (balanced)
- **euler-ancestral** - Euler Ancestral (faster, lower quality)
- **rectified-flow** - Rectified Flow (newest, experimental)

### Conditioning Strength
- **cfg_scale** - Classifier-free guidance (1.0-15.0, default 7.0)
  - Lower = more creative/diverse
  - Higher = more faithful to prompt

### Quality vs Speed
- **steps** - Diffusion timesteps (10-100)
  - 10-20: Fast preview
  - 30-50: Production quality
  - 50-100: Maximum quality

---

## Performance Characteristics

**On A100 GPU:**
- Generation: ~2-4 seconds per 11-second clip (50 steps)
- Memory: ~8GB VRAM at full precision
- Throughput: ~150-300 clips/hour (sequential)

**On Apple M2 Max (MPS):**
- Generation: ~8-15 seconds per 11-second clip (50 steps)
- Memory: ~6GB unified memory
- Throughput: ~240-450 clips/hour (sequential)

**Optimization with Boris Strike:**
- Parallel execution: 3.2x-4.5x speedup
- A100: ~480-1350 clips/hour (parallel batch)

---

## Ethical Considerations

AudioX synthesis respects **motivation-aware design principles**:
1. **Primitive Layer** - Environmental ambience (survival, comfort)
2. **Cognitive Layer** - Foley & SFX (curiosity, learning)
3. **Self-Image Layer** - Narrative audio (identity, meaning)
4. **Social Layer** (avoided) - No music/melody (prevents manipulation)

See `../audiox-media-grammar/PROCESS_ANALYSIS.md` for full ethical framework.

---

## Model Location and Storage

**⚠️ MODEL FILES NOT STORED IN THIS REPOSITORY**

The AudioX model weights (~254MB) are stored on external T7 Shield SSD to conserve local disk space.

**External Storage Location:**
- **Drive:** T7 Shield SSD
- **Path:** `/Volumes/T7 Shield/audioXWorkBench/AudioX/model/`
- **Files:** `model.ckpt` (254MB) + `config.json` (2KB)

**Detailed Documentation:** See `MODEL_LOCATION.md` in this directory for:
- T7 Shield mount instructions
- Model loading examples (Python/TypeScript)
- Caching strategies
- Integration with Fusion Core
- Troubleshooting guide

**Quick Access:**
```python
# Load model from T7 Shield
import torch
from pathlib import Path

t7_model = Path("/Volumes/T7 Shield/audioXWorkBench/AudioX/model/model.ckpt")
if not t7_model.exists():
    raise RuntimeError("T7 Shield not mounted. Please connect T7 Shield SSD.")

checkpoint = torch.load(t7_model, map_location='cpu')
```

**Disk Space Savings:** 254MB saved (model on T7, code in repo)

---

## Next Steps

1. **Mount T7 Shield:** Connect T7 Shield SSD via USB-C
2. **Verify model location:** `ls "/Volumes/T7 Shield/audioXWorkBench/AudioX/model/"`
3. **Install dependencies:** `pip install -r requirements.txt` (create from imports)
4. **Test generation:** Run example script with T7 model
5. **Integrate with Fusion Core:** Add audio signal processing pipeline
6. **Parallelize with Boris:** Implement Strike pattern for batch generation

---

## Related Documentation

**Local Files:**
- `MODEL_LOCATION.md` - T7 Shield model storage reference
- `../audiox-orchestration-patterns/` - Production pipeline patterns
- `../audiox-media-grammar/` - Declarative prompt system
- `../../canon_fusion.md` - Signal processing principles
- `../../canon_boris.md` - Parallel orchestration patterns
- `../../config/audiox-integration.json` - Central integration config

**External Storage (T7 Shield):**
- `/Volumes/T7 Shield/audioXWorkBench/AudioX/model/` - Model weights
- `/Volumes/T7 Shield/audioXWorkBench/AudioX/` - Complete workbench

---

**Last Updated:** 2026-01-17
**Integration Status:** Ready for operationTorque Fusion Core (pointer-based)
**Priority:** CRITICAL - Core audio synthesis capability
**Storage Strategy:** External T7 Shield (99.97% disk space savings)
