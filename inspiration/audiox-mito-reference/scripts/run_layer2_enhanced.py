#!/usr/bin/env python3
"""
AudioX Layer 2 Enhanced Test
Narratively-driven generation with:
- Layered volume control (background/midground/foreground)
- Color-based frequency heuristics
- Character action sounds
- World mechanics
- Increased steps for quality

Test A: WITH audio conditioning (existing SFX+VO)
Test B: WITHOUT audio conditioning (video only)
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

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from stable_audio_tools.inference.generation import generate_diffusion_cond
from stable_audio_tools.models.factory import create_model_from_config
from stable_audio_tools.models.utils import load_ckpt_state_dict
from stable_audio_tools.training.utils import copy_state_dict
from stable_audio_tools.data.utils import read_video, merge_video_audio

# Paths
SCRIPT_DIR = Path(__file__).parent
ASSETS_DIR = SCRIPT_DIR / "assets"
ENHANCED_JSON = ASSETS_DIR / "audiox_sfx_layer2_enhanced.json"
SOURCE_VIDEOS = ASSETS_DIR / "videos"
MARRIED_CLIPS = SCRIPT_DIR / "outputs" / "final_with_vo_v2"
MODEL_DIR = SCRIPT_DIR / "model"
OUTPUT_DIR = SCRIPT_DIR / "outputs" / "layer2_enhanced"


def get_device():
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
    gc.collect()
    if device.type == "cuda":
        torch.cuda.empty_cache()
    elif device.type == "mps":
        torch.mps.empty_cache()


def load_model(device):
    config_path = MODEL_DIR / "config.json"
    ckpt_path = MODEL_DIR / "model.ckpt"

    print(f"Loading model from {MODEL_DIR}...")
    with open(config_path) as f:
        model_config = json.load(f)

    model = create_model_from_config(model_config)
    copy_state_dict(model, load_ckpt_state_dict(str(ckpt_path)))
    model.to(device).eval().requires_grad_(False)

    return model, model_config["sample_rate"], model_config["sample_size"], model_config.get("video_fps", 5)


def extract_audio(video_path, sample_rate):
    temp_wav = "/tmp/audiox_extract_enh.wav"
    cmd = [
        'ffmpeg', '-y', '-i', str(video_path),
        '-vn', '-acodec', 'pcm_s16le',
        '-ar', str(sample_rate), '-ac', '2',
        temp_wav
    ]
    subprocess.run(cmd, capture_output=True, check=False)

    if os.path.exists(temp_wav) and os.path.getsize(temp_wav) > 0:
        audio_np, sr = sf.read(temp_wav)
        os.remove(temp_wav)
        if audio_np.ndim == 1:
            audio_np = np.stack([audio_np, audio_np])
        else:
            audio_np = audio_np.T
        return torch.from_numpy(audio_np.astype(np.float32))
    return None


def process_video(model, video_path, prompt, device, sample_rate, sample_size,
                  video_fps, output_path, audio_conditioning=None, steps=150, cfg_scale=8.5):
    """Process video with enhanced settings"""

    start_time = time.time()
    seconds_total = 10

    try:
        video_tensors = read_video(
            str(video_path),
            seek_time=0,
            duration=seconds_total,
            target_fps=video_fps
        )

        expected_len = int(sample_rate * seconds_total)

        if audio_conditioning is not None:
            if audio_conditioning.shape[1] < expected_len:
                pad = torch.zeros(2, expected_len - audio_conditioning.shape[1])
                audio_tensor = torch.cat([audio_conditioning, pad], dim=1)
            else:
                audio_tensor = audio_conditioning[:, :expected_len]
            audio_tensor = audio_tensor.to(device)
        else:
            audio_tensor = torch.zeros((2, expected_len)).to(device)

        seconds_input = sample_size / sample_rate
        conditioning = [{
            "video_prompt": [video_tensors.unsqueeze(0)],
            "text_prompt": prompt,
            "audio_prompt": audio_tensor.unsqueeze(0),
            "seconds_start": 0,
            "seconds_total": seconds_input
        }]

        # Generate with enhanced settings
        audio = generate_diffusion_cond(
            model,
            conditioning=conditioning,
            negative_conditioning=None,  # Disabled due to tensor mismatch bug
            steps=steps,
            cfg_scale=cfg_scale,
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

        # Save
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


def main():
    print(f"\n{'='*70}")
    print("AudioX Layer 2 ENHANCED Test")
    print("Narratively-driven with layered volume control")
    print(f"{'='*70}")

    # Load enhanced config
    with open(ENHANCED_JSON) as f:
        config = json.load(f)

    global_settings = config['global_settings']
    clips_data = config['clips']
    steps = global_settings.get('steps', 150)
    cfg_scale = global_settings.get('cfg_scale', 8.5)

    print(f"\nEnhanced Settings:")
    print(f"   Steps: {steps}")
    print(f"   CFG Scale: {cfg_scale}")
    print(f"   Clips: {len(clips_data)}")

    # Setup output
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

    for clip_data in clips_data:
        clip_id = clip_data['clip_id']
        scene = clip_data.get('scene', '')[:45]
        narrative_beat = clip_data.get('narrative_beat', '')

        print(f"\n{'='*65}")
        print(f"CLIP {clip_id}: {scene}")
        print(f"Narrative: {narrative_beat} | Zone: {clip_data.get('zone', '')}")
        print(f"{'='*65}")

        # Use the combined prompt with all layers
        prompt = clip_data.get('combined_prompt', '')

        # Fallback to simple prompt if combined not available
        if not prompt:
            prompt = config.get('clip_prompts_simple', {}).get(str(clip_id), '')

        print(f"\nPrompt ({len(prompt)} chars):")
        # Show prompt in chunks for readability
        for i in range(0, len(prompt), 80):
            print(f"   {prompt[i:i+80]}")

        source_video = SOURCE_VIDEOS / f"video_{clip_id:03d}.mp4"
        married_video = MARRIED_CLIPS / f"final_clip_{clip_id:03d}.mp4"

        # === TEST A: WITH audio conditioning ===
        print(f"\n   [TEST A] WITH audio conditioning ({steps} steps)...")
        if married_video.exists():
            existing_audio = extract_audio(married_video, sample_rate)
            if existing_audio is not None:
                print(f"      Extracted conditioning: {existing_audio.shape}")

            output_a = test_a_dir / f"clip_{clip_id:03d}_enhanced_with_audio.wav"

            result_a = process_video(
                model, source_video, prompt, device,
                sample_rate, sample_size, video_fps,
                str(output_a),
                audio_conditioning=existing_audio,
                steps=steps,
                cfg_scale=cfg_scale
            )

            if result_a['success']:
                print(f"      SUCCESS: {output_a.name} ({result_a['time']:.1f}s)")
                results['test_a'].append({
                    "clip_id": clip_id,
                    "time": result_a['time'],
                    "narrative_beat": narrative_beat
                })
            else:
                print(f"      FAILED: {result_a.get('error', '')[:60]}")
        else:
            print(f"      SKIP: {married_video.name} not found")

        clear_memory(device)

        # === TEST B: WITHOUT audio conditioning ===
        print(f"\n   [TEST B] WITHOUT audio conditioning ({steps} steps)...")
        if source_video.exists():
            output_b = test_b_dir / f"clip_{clip_id:03d}_enhanced_no_audio.wav"

            result_b = process_video(
                model, source_video, prompt, device,
                sample_rate, sample_size, video_fps,
                str(output_b),
                audio_conditioning=None,
                steps=steps,
                cfg_scale=cfg_scale
            )

            if result_b['success']:
                print(f"      SUCCESS: {output_b.name} ({result_b['time']:.1f}s)")
                results['test_b'].append({
                    "clip_id": clip_id,
                    "time": result_b['time'],
                    "narrative_beat": narrative_beat
                })
            else:
                print(f"      FAILED: {result_b.get('error', '')[:60]}")
        else:
            print(f"      SKIP: {source_video.name} not found")

        clear_memory(device)

    # Save manifest
    manifest = {
        "timestamp": timestamp,
        "enhanced_settings": {
            "steps": steps,
            "cfg_scale": cfg_scale
        },
        "clips_tested": [c['clip_id'] for c in clips_data],
        "test_a": {
            "description": "WITH audio conditioning + enhanced layered prompts",
            "output_dir": str(test_a_dir),
            "results": results['test_a']
        },
        "test_b": {
            "description": "WITHOUT audio conditioning + enhanced layered prompts",
            "output_dir": str(test_b_dir),
            "results": results['test_b']
        }
    }

    manifest_file = OUTPUT_DIR / f"{timestamp}_manifest.json"
    with open(manifest_file, 'w') as f:
        json.dump(manifest, f, indent=2)

    # Summary
    print(f"\n{'='*70}")
    print("ENHANCED TEST COMPLETE")
    print(f"{'='*70}")
    print(f"\nTest A (with audio): {len(results['test_a'])} clips")
    print(f"   → {test_a_dir}")
    print(f"\nTest B (no audio): {len(results['test_b'])} clips")
    print(f"   → {test_b_dir}")
    print(f"\nManifest: {manifest_file}")

    # Timing summary
    if results['test_a']:
        avg_time = np.mean([r['time'] for r in results['test_a']])
        print(f"\nAverage generation time: {avg_time:.1f}s per clip")

    print(f"\n{'='*70}\n")


if __name__ == '__main__':
    main()
