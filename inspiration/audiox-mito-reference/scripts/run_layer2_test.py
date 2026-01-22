#!/usr/bin/env python3
"""
AudioX Layer 2 Comparison Test
Tests audio generation WITH and WITHOUT existing audio as conditioning.

Test A: Uses existing audio from married clips AS CONDITIONING input
Test B: Uses video only (no audio conditioning)

Both use the same Layer 2 prompts from audiox_sfx_layer2.json
"""

import os
import sys
import gc
import json
import time
import subprocess
from pathlib import Path
from datetime import datetime

import torch
import numpy as np
import soundfile as sf
from einops import rearrange
from tqdm import tqdm

# Add project to path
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
MARRIED_CLIPS = SCRIPT_DIR / "outputs" / "final_with_vo_v2"  # final_clip_00X.mp4 (with SFX+VO)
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


def clear_memory(device):
    """Clear GPU/MPS memory"""
    gc.collect()
    if device.type == "cuda":
        torch.cuda.empty_cache()
    elif device.type == "mps":
        torch.mps.empty_cache()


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
    print(f"  Sample rate: {sample_rate} Hz, Video FPS: {video_fps}")

    return model, sample_rate, sample_size, video_fps


def extract_audio(video_path, sample_rate):
    """Extract audio from video as torch tensor"""
    temp_wav = "/tmp/audiox_extract.wav"

    cmd = [
        'ffmpeg', '-y', '-i', str(video_path),
        '-vn', '-acodec', 'pcm_s16le',
        '-ar', str(sample_rate), '-ac', '2',
        temp_wav
    ]
    result = subprocess.run(cmd, capture_output=True)

    if os.path.exists(temp_wav) and os.path.getsize(temp_wav) > 0:
        audio_np, sr = sf.read(temp_wav)
        os.remove(temp_wav)
        # Convert to (channels, samples)
        if audio_np.ndim == 1:
            audio_np = np.stack([audio_np, audio_np])
        else:
            audio_np = audio_np.T
        return torch.from_numpy(audio_np.astype(np.float32))
    return None


def process_video(model, video_path, prompt, negative_prompt, device,
                  sample_rate, sample_size, video_fps, output_path,
                  audio_conditioning=None):
    """Process a single video with optional audio conditioning"""

    start_time = time.time()
    seconds_total = 10

    try:
        # Read video frames
        video_tensors = read_video(
            str(video_path),
            seek_time=0,
            duration=seconds_total,
            target_fps=video_fps
        )

        # Prepare audio conditioning tensor
        expected_len = int(sample_rate * seconds_total)

        if audio_conditioning is not None:
            # Use provided audio as conditioning
            if audio_conditioning.shape[1] < expected_len:
                pad = torch.zeros(2, expected_len - audio_conditioning.shape[1])
                audio_tensor = torch.cat([audio_conditioning, pad], dim=1)
            else:
                audio_tensor = audio_conditioning[:, :expected_len]
            audio_tensor = audio_tensor.to(device)
        else:
            # No audio conditioning - use zeros
            audio_tensor = torch.zeros((2, expected_len)).to(device)

        # Build conditioning
        seconds_input = sample_size / sample_rate
        conditioning = [{
            "video_prompt": [video_tensors.unsqueeze(0)],
            "text_prompt": prompt,
            "audio_prompt": audio_tensor.unsqueeze(0),
            "seconds_start": 0,
            "seconds_total": seconds_input
        }]

        # Negative conditioning (same structure)
        negative_conditioning = [{
            "video_prompt": [video_tensors.unsqueeze(0)],
            "text_prompt": negative_prompt,
            "audio_prompt": audio_tensor.unsqueeze(0),
            "seconds_start": 0,
            "seconds_total": seconds_input
        }]

        # Generate audio (NOTE: negative_conditioning disabled due to tensor size mismatch bug)
        audio = generate_diffusion_cond(
            model,
            conditioning=conditioning,
            negative_conditioning=None,  # Disabled - see tensor mismatch bug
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

        # Post-process audio
        audio = rearrange(audio, "b d n -> d (b n)")
        audio = audio.to(torch.float32)
        audio = audio.div(torch.max(torch.abs(audio))).clamp(-1, 1)

        # Save as wav
        os.makedirs(os.path.dirname(output_path) or ".", exist_ok=True)
        audio_np = audio.cpu().numpy().T
        sf.write(str(output_path), audio_np, sample_rate)

        # Merge with video
        video_out = str(output_path).replace('.wav', '.mp4')
        merge_video_audio(str(video_path), str(output_path), video_out, 0, 5)

        return {
            "success": True,
            "time": time.time() - start_time,
            "audio_path": str(output_path),
            "video_path": video_out
        }

    except Exception as e:
        import traceback
        return {
            "success": False,
            "error": str(e),
            "traceback": traceback.format_exc(),
            "time": time.time() - start_time
        }


def build_prompt(clip_data, zone_data):
    """Build combined prompt from Layer 2 JSON"""
    zone = clip_data.get('zone', 'OPENER')
    zone_base = zone_data.get(zone, {}).get('base_ambience', '')

    ambient = clip_data.get('ambient_prompt', '')

    action_descs = []
    for action in clip_data.get('action_sounds', []):
        desc = action.get('desc', '')
        if desc:
            action_descs.append(desc)

    parts = []
    if zone_base:
        parts.append(zone_base)
    if ambient:
        parts.append(ambient)
    if action_descs:
        parts.append(", ".join(action_descs))

    spatial = clip_data.get('spatial_notes', '')
    if spatial:
        parts.append(f"spatial audio: {spatial}")

    return ", ".join(parts)


def main():
    print(f"\n{'='*70}")
    print("AudioX Layer 2 Comparison Test")
    print("Test A: WITH audio conditioning (existing SFX+VO)")
    print("Test B: WITHOUT audio conditioning (video only)")
    print(f"{'='*70}")

    # Load Layer 2 config
    with open(LAYER2_JSON) as f:
        layer2_data = json.load(f)

    zone_data = layer2_data.get('ambient_zones', {})
    clips_data = layer2_data['clips']
    negative_prompt = layer2_data['global_settings']['negative_prompt']

    # Filter to clips 1-6
    test_clips = [c for c in clips_data if c['clip_id'] <= 6]

    print(f"\nTest clips: {len(test_clips)} (clips 1-6)")
    print(f"Negative prompt: {negative_prompt[:50]}...")

    # Setup output directories
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    test_a_dir = OUTPUT_DIR / f"{timestamp}_with_audio"
    test_b_dir = OUTPUT_DIR / f"{timestamp}_no_audio"
    test_a_dir.mkdir(parents=True, exist_ok=True)
    test_b_dir.mkdir(parents=True, exist_ok=True)

    # Load model
    device = get_device()
    print(f"\nDevice: {device}")
    model, sample_rate, sample_size, video_fps = load_model(device)

    results = {"test_a": [], "test_b": []}

    for clip_data in test_clips:
        clip_id = clip_data['clip_id']
        scene = clip_data.get('scene', '')[:40]

        print(f"\n{'='*60}")
        print(f"CLIP {clip_id}: {scene}")
        print(f"{'='*60}")

        prompt = build_prompt(clip_data, zone_data)
        print(f"Prompt: {prompt[:70]}...")

        # Source video (no audio)
        source_video = SOURCE_VIDEOS / f"video_{clip_id:03d}.mp4"
        # Married video (with audio)
        married_video = MARRIED_CLIPS / f"final_clip_{clip_id:03d}.mp4"

        # === TEST A: WITH audio conditioning ===
        print(f"\n   [TEST A] WITH audio conditioning...")
        if married_video.exists():
            # Extract existing audio
            existing_audio = extract_audio(married_video, sample_rate)
            if existing_audio is not None:
                print(f"      Extracted audio: {existing_audio.shape}")

            output_a = test_a_dir / f"clip_{clip_id:03d}_with_audio.wav"

            result_a = process_video(
                model, source_video,  # Use source video for consistent frames
                prompt, negative_prompt, device,
                sample_rate, sample_size, video_fps,
                str(output_a),
                audio_conditioning=existing_audio
            )

            if result_a['success']:
                print(f"      SUCCESS: {output_a.name} ({result_a['time']:.1f}s)")
                results['test_a'].append({"clip_id": clip_id, "time": result_a['time']})
            else:
                print(f"      FAILED: {result_a.get('error', 'Unknown')[:50]}")
        else:
            print(f"      SKIPPED: {married_video.name} not found")

        clear_memory(device)

        # === TEST B: WITHOUT audio conditioning ===
        print(f"\n   [TEST B] WITHOUT audio conditioning...")
        if source_video.exists():
            output_b = test_b_dir / f"clip_{clip_id:03d}_no_audio.wav"

            result_b = process_video(
                model, source_video,
                prompt, negative_prompt, device,
                sample_rate, sample_size, video_fps,
                str(output_b),
                audio_conditioning=None  # No audio
            )

            if result_b['success']:
                print(f"      SUCCESS: {output_b.name} ({result_b['time']:.1f}s)")
                results['test_b'].append({"clip_id": clip_id, "time": result_b['time']})
            else:
                print(f"      FAILED: {result_b.get('error', 'Unknown')[:50]}")
        else:
            print(f"      SKIPPED: {source_video.name} not found")

        clear_memory(device)

    # Save manifest
    manifest = {
        "timestamp": timestamp,
        "clips_tested": [c['clip_id'] for c in test_clips],
        "test_a": {
            "description": "WITH audio conditioning (existing SFX+VO as input)",
            "output_dir": str(test_a_dir),
            "results": results['test_a']
        },
        "test_b": {
            "description": "WITHOUT audio conditioning (video frames only)",
            "output_dir": str(test_b_dir),
            "results": results['test_b']
        }
    }

    manifest_file = OUTPUT_DIR / f"{timestamp}_manifest.json"
    with open(manifest_file, 'w') as f:
        json.dump(manifest, f, indent=2)

    print(f"\n{'='*70}")
    print("TEST COMPLETE")
    print(f"{'='*70}")
    print(f"\nTest A (with audio): {len(results['test_a'])} clips → {test_a_dir}")
    print(f"Test B (no audio):   {len(results['test_b'])} clips → {test_b_dir}")
    print(f"\nManifest: {manifest_file}")
    print(f"\nPlay the .mp4 files to compare audio generation quality!")
    print(f"{'='*70}\n")


if __name__ == '__main__':
    main()
