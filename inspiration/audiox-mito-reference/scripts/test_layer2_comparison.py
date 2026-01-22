#!/usr/bin/env python3
"""
AudioX Layer 2 Comparison Test
Compares audio generation WITH and WITHOUT existing audio conditioning.

Test A: Video WITH existing audio (married clips with SFX+VO)
Test B: Video WITHOUT existing audio (source video only)

Both use the same Layer 2 prompts from audiox_sfx_layer2.json
"""

import os
import sys
import json
import time
import subprocess
from pathlib import Path
from datetime import datetime

import torch
import torchaudio
from einops import rearrange

# Add project root to path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from stable_audio_tools.inference.generation import generate_diffusion_cond
from stable_audio_tools.models.factory import create_model_from_config
from stable_audio_tools.models.utils import load_ckpt_state_dict
from stable_audio_tools.training.utils import copy_state_dict
from stable_audio_tools.data.utils import read_video, merge_video_audio


# Paths
SCRIPT_DIR = Path(__file__).parent
ASSETS_DIR = SCRIPT_DIR / "assets"
LAYER2_JSON = ASSETS_DIR / "audiox_sfx_layer2.json"
SOURCE_VIDEOS = ASSETS_DIR / "videos"  # video_00X.mp4 (no audio)
MARRIED_CLIPS = SCRIPT_DIR / "outputs" / "final_with_vo_v2"  # final_clip_00X.mp4 (with audio)
MODEL_DIR = SCRIPT_DIR / "model"
OUTPUT_DIR = SCRIPT_DIR / "outputs" / "layer2_test"


def get_device():
    """Get best available device"""
    try:
        has_mps = torch.backends.mps.is_available()
    except:
        has_mps = False

    if has_mps:
        return torch.device("mps")
    elif torch.cuda.is_available():
        return torch.device("cuda")
    return torch.device("cpu")


def load_model(device):
    """Load AudioX model"""
    config_path = MODEL_DIR / "config.json"
    ckpt_path = MODEL_DIR / "model.ckpt"

    print(f"Loading config from {config_path}")
    with open(config_path) as f:
        model_config = json.load(f)

    print("Creating model...")
    model = create_model_from_config(model_config)

    print(f"Loading checkpoint from {ckpt_path}")
    copy_state_dict(model, load_ckpt_state_dict(str(ckpt_path)))

    model.to(device).eval().requires_grad_(False)

    sample_rate = model_config["sample_rate"]
    sample_size = model_config["sample_size"]
    video_fps = model_config.get("video_fps", 5)

    print(f"Model loaded on {device}")
    print(f"  Sample rate: {sample_rate} Hz")
    print(f"  Video FPS: {video_fps}")

    return model, sample_rate, sample_size, video_fps


def extract_audio_from_video(video_path, sample_rate=44100):
    """Extract audio from video file as tensor"""
    import soundfile as sf
    import numpy as np

    temp_wav = "/tmp/temp_extract.wav"

    cmd = [
        'ffmpeg', '-y', '-i', str(video_path),
        '-vn', '-acodec', 'pcm_s16le',
        '-ar', str(sample_rate), '-ac', '2',
        temp_wav
    ]
    subprocess.run(cmd, capture_output=True, check=False)

    if os.path.exists(temp_wav):
        audio_np, sr = sf.read(temp_wav)
        os.remove(temp_wav)
        # Convert to tensor (channels, samples)
        if audio_np.ndim == 1:
            audio_np = np.stack([audio_np, audio_np])
        else:
            audio_np = audio_np.T
        return torch.from_numpy(audio_np.astype(np.float32))
    return None


def build_prompt_from_layer2(clip_data, global_settings, zone_data):
    """Build combined prompt from Layer 2 JSON data"""
    zone = clip_data.get('zone', 'OPENER')
    zone_base = zone_data.get(zone, {}).get('base_ambience', '')

    # Combine ambient prompt with zone base
    ambient = clip_data.get('ambient_prompt', '')

    # Add action sounds descriptions
    action_descs = []
    for action in clip_data.get('action_sounds', []):
        desc = action.get('desc', '')
        timing = action.get('timing', '')
        position = action.get('position', '')
        if desc:
            action_descs.append(f"{desc} at {timing} ({position})")

    # Build full prompt
    parts = []
    if zone_base:
        parts.append(zone_base)
    if ambient:
        parts.append(ambient)
    if action_descs:
        parts.append(", ".join(action_descs))

    spatial = clip_data.get('spatial_notes', '')
    if spatial:
        parts.append(f"spatial: {spatial}")

    return ", ".join(parts)


def process_clip(model, video_path, audio_tensor, prompt, negative_prompt,
                device, sample_rate, sample_size, video_fps, output_path):
    """Process a single clip with AudioX"""

    # Read video frames
    video_tensors = read_video(
        str(video_path),
        seek_time=0,
        duration=10,
        target_fps=video_fps
    )

    # Prepare audio prompt tensor
    if audio_tensor is not None:
        # Pad or trim to expected length
        expected_len = int(sample_rate * 10)
        if audio_tensor.shape[1] < expected_len:
            pad = torch.zeros(2, expected_len - audio_tensor.shape[1])
            audio_tensor = torch.cat([audio_tensor, pad], dim=1)
        else:
            audio_tensor = audio_tensor[:, :expected_len]
        audio_tensor = audio_tensor.to(device)
    else:
        audio_tensor = torch.zeros((2, int(sample_rate * 10))).to(device)

    # Build conditioning
    seconds_input = sample_size / sample_rate
    conditioning = [{
        "video_prompt": [video_tensors.unsqueeze(0)],
        "text_prompt": prompt,
        "audio_prompt": audio_tensor.unsqueeze(0),
        "seconds_start": 0,
        "seconds_total": seconds_input
    }]

    # Negative conditioning
    negative_conditioning = [{
        "video_prompt": [video_tensors.unsqueeze(0)],
        "text_prompt": negative_prompt,
        "audio_prompt": audio_tensor.unsqueeze(0),
        "seconds_start": 0,
        "seconds_total": 10
    }]

    # Generate
    audio = generate_diffusion_cond(
        model,
        conditioning=conditioning,
        negative_conditioning=negative_conditioning,
        steps=100,
        cfg_scale=7.0,
        batch_size=1,
        sample_size=sample_size,
        sample_rate=sample_rate,
        seed=-1,
        device=device,
        sampler_type="dpmpp-3m-sde",
        sigma_min=0.03,
        sigma_max=500
    )

    # Post-process
    audio = rearrange(audio, "b d n -> d (b n)")
    audio = audio.to(torch.float32)
    audio = audio.div(torch.max(torch.abs(audio))).clamp(-1, 1)
    audio = audio.mul(32767).to(torch.int16).cpu()

    # Save using soundfile
    import soundfile as sf
    import numpy as np
    os.makedirs(os.path.dirname(output_path) or ".", exist_ok=True)
    # Convert from (channels, samples) int16 to (samples, channels) float for soundfile
    audio_np = audio.numpy().T.astype(np.float32) / 32767.0
    sf.write(str(output_path), audio_np, sample_rate)

    return output_path


def main():
    print(f"\n{'='*70}")
    print("AudioX Layer 2 Comparison Test")
    print(f"{'='*70}")

    # Load Layer 2 config
    with open(LAYER2_JSON) as f:
        layer2_data = json.load(f)

    global_settings = layer2_data['global_settings']
    zone_data = layer2_data.get('ambient_zones', {})
    clips_data = layer2_data['clips']
    negative_prompt = global_settings['negative_prompt']

    # Filter to clips 1-6
    test_clips = [c for c in clips_data if c['clip_id'] <= 6]

    print(f"\nTest clips: {len(test_clips)} (clips 1-6)")
    print(f"Negative prompt: {negative_prompt[:60]}...")

    # Setup output
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    test_output_dir = OUTPUT_DIR / timestamp
    test_output_dir.mkdir(parents=True, exist_ok=True)

    # Get device and load model
    device = get_device()
    print(f"\nDevice: {device}")

    model, sample_rate, sample_size, video_fps = load_model(device)

    results = {"test_a": [], "test_b": []}

    # Process each clip
    for clip_data in test_clips:
        clip_id = clip_data['clip_id']
        scene = clip_data.get('scene', '')

        print(f"\n{'='*60}")
        print(f"CLIP {clip_id}: {scene}")
        print(f"{'='*60}")

        # Build prompt
        prompt = build_prompt_from_layer2(clip_data, global_settings, zone_data)
        print(f"Prompt: {prompt[:80]}...")

        # === TEST A: WITH existing audio ===
        print(f"\n   [TEST A] WITH existing audio...")
        married_video = MARRIED_CLIPS / f"final_clip_{clip_id:03d}.mp4"

        if married_video.exists():
            # Extract existing audio
            existing_audio = extract_audio_from_video(married_video, sample_rate)
            print(f"      Extracted audio: {existing_audio.shape if existing_audio is not None else 'None'}")

            output_a = test_output_dir / f"clip_{clip_id:03d}_test_a_with_audio.wav"

            start = time.time()
            process_clip(
                model, married_video, existing_audio, prompt, negative_prompt,
                device, sample_rate, sample_size, video_fps, output_a
            )
            elapsed = time.time() - start

            print(f"      Output: {output_a.name} ({elapsed:.1f}s)")
            results["test_a"].append({"clip_id": clip_id, "file": str(output_a), "time": elapsed})

            # Also merge with video for preview
            video_out_a = str(output_a).replace('.wav', '.mp4')
            merge_video_audio(str(married_video), str(output_a), video_out_a, 0, 5)
        else:
            print(f"      WARNING: {married_video} not found")

        # === TEST B: WITHOUT existing audio ===
        print(f"\n   [TEST B] WITHOUT existing audio...")
        source_video = SOURCE_VIDEOS / f"video_{clip_id:03d}.mp4"

        if source_video.exists():
            output_b = test_output_dir / f"clip_{clip_id:03d}_test_b_no_audio.wav"

            start = time.time()
            process_clip(
                model, source_video, None, prompt, negative_prompt,
                device, sample_rate, sample_size, video_fps, output_b
            )
            elapsed = time.time() - start

            print(f"      Output: {output_b.name} ({elapsed:.1f}s)")
            results["test_b"].append({"clip_id": clip_id, "file": str(output_b), "time": elapsed})

            # Also merge with video for preview
            video_out_b = str(output_b).replace('.wav', '.mp4')
            merge_video_audio(str(source_video), str(output_b), video_out_b, 0, 5)
        else:
            print(f"      WARNING: {source_video} not found")

    # Save results manifest
    manifest = {
        "timestamp": timestamp,
        "clips_tested": [c['clip_id'] for c in test_clips],
        "negative_prompt": negative_prompt,
        "test_a_description": "WITH existing audio (married SFX+VO) as conditioning",
        "test_b_description": "WITHOUT existing audio (video only)",
        "results": results
    }

    manifest_file = test_output_dir / "manifest.json"
    with open(manifest_file, 'w') as f:
        json.dump(manifest, f, indent=2)

    print(f"\n{'='*70}")
    print("TEST COMPLETE")
    print(f"{'='*70}")
    print(f"Output directory: {test_output_dir}")
    print(f"Manifest: {manifest_file.name}")
    print(f"\nTest A files (with audio): {len(results['test_a'])}")
    print(f"Test B files (no audio): {len(results['test_b'])}")
    print(f"\nCompare the .mp4 files to hear the difference!")
    print(f"{'='*70}\n")


if __name__ == '__main__':
    main()
