#!/usr/bin/env python3
"""
Mito Video Audio Production Master
===================================
Full 41-clip production pipeline with layered SFX, VO, and zone-aware stitching.

Stages:
  --stage layer2    Generate Layer 2 SFX for all 41 clips
  --stage mix       Mix Layer1 + Layer2 + VO per clip
  --stage stitch    Concatenate with zone-aware crossfades
  --stage final     Marry audio to video
  --full            Run all stages
  --status          Show production status

Mix Levels:
  - Layer 1 SFX: -6dB (ambient bed)
  - Layer 2 SFX: -3dB (enhanced/action)
  - VO: 0dB (full, priority)

Zone Crossfades:
  - Zone change: 100ms
  - Same zone: 250ms
"""

import os
import sys
import gc
import json
import time
import argparse
import subprocess
from pathlib import Path
from datetime import datetime
from concurrent.futures import ThreadPoolExecutor

import torch
import numpy as np
import soundfile as sf
from einops import rearrange

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from stable_audio_tools.inference.generation import generate_diffusion_cond
from stable_audio_tools.models.factory import create_model_from_config
from stable_audio_tools.models.utils import load_ckpt_state_dict
from stable_audio_tools.training.utils import copy_state_dict
from stable_audio_tools.data.utils import read_video, merge_video_audio

# ============================================================================
# PATHS
# ============================================================================
SCRIPT_DIR = Path(__file__).parent
ASSETS_DIR = SCRIPT_DIR / "assets"
MODEL_DIR = SCRIPT_DIR / "model"

# Input files
CONFIG_JSON = ASSETS_DIR / "audiox_sfx_layer2_full.json"
SOURCE_VIDEOS = ASSETS_DIR / "videos"
VO_AUDIO_DIR = SCRIPT_DIR / "outputs" / "mito_vo_v2"
LAYER1_DIR = SCRIPT_DIR / "outputs" / "full_run"
MARRIED_CLIPS = SCRIPT_DIR / "outputs" / "final_with_vo_v2"

# Output directories
OUTPUT_BASE = SCRIPT_DIR / "outputs" / "production"
LAYER2_DIR = OUTPUT_BASE / "layer2"
MIXED_DIR = OUTPUT_BASE / "mixed"
FINAL_DIR = OUTPUT_BASE / "final"

# Mix levels in dB
# Married clips already contain Layer1 + VO
MARRIED_DB = -3.0  # Layer1+VO combined
LAYER2_DB = -6.0   # New Layer 2 blends under

# Zone definitions
ZONES = {
    "OPENER": {"clips": [1, 2], "crossfade_in": None},
    "WASTELAND": {"clips": list(range(3, 14)), "crossfade_in": 100},
    "MODERN_WORLD": {"clips": list(range(14, 23)), "crossfade_in": 100},
    "EESYSTEM": {"clips": list(range(23, 42)), "crossfade_in": 100}
}

SAME_ZONE_CROSSFADE_MS = 250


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


def db_to_linear(db):
    return 10 ** (db / 20.0)


def get_clip_zone(clip_id):
    for zone_name, zone_info in ZONES.items():
        if clip_id in zone_info["clips"]:
            return zone_name
    return "UNKNOWN"


def get_crossfade_ms(clip_id):
    """Get crossfade duration for transition TO this clip"""
    if clip_id == 1:
        return 0  # No crossfade for first clip

    current_zone = get_clip_zone(clip_id)
    prev_zone = get_clip_zone(clip_id - 1)

    if current_zone != prev_zone:
        # Zone change - use zone's specified crossfade
        return ZONES[current_zone].get("crossfade_in", 100)
    else:
        # Same zone - use standard crossfade
        return SAME_ZONE_CROSSFADE_MS


# ============================================================================
# MODEL LOADING
# ============================================================================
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
    """Extract audio from video file"""
    temp_wav = "/tmp/audiox_production_extract.wav"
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


# ============================================================================
# STAGE 1: LAYER 2 GENERATION
# ============================================================================
def generate_layer2(model, clip_data, device, sample_rate, sample_size, video_fps, output_path):
    """Generate Layer 2 SFX for a single clip"""
    clip_id = clip_data['clip_id']
    prompt = clip_data['combined_prompt']

    source_video = SOURCE_VIDEOS / f"video_{clip_id:03d}.mp4"
    married_video = MARRIED_CLIPS / f"final_clip_{clip_id:03d}.mp4"

    if not source_video.exists():
        return {"success": False, "error": f"Source video not found: {source_video}"}

    start_time = time.time()
    seconds_total = 10

    try:
        # Load video
        video_tensors = read_video(str(source_video), seek_time=0, duration=seconds_total, target_fps=video_fps)

        # Get audio conditioning from married clip if available
        expected_len = int(sample_rate * seconds_total)
        if married_video.exists():
            existing_audio = extract_audio(married_video, sample_rate)
            if existing_audio is not None:
                if existing_audio.shape[1] < expected_len:
                    pad = torch.zeros(2, expected_len - existing_audio.shape[1])
                    audio_tensor = torch.cat([existing_audio, pad], dim=1)
                else:
                    audio_tensor = existing_audio[:, :expected_len]
            else:
                audio_tensor = torch.zeros((2, expected_len))
        else:
            audio_tensor = torch.zeros((2, expected_len))

        audio_tensor = audio_tensor.to(device)
        seconds_input = sample_size / sample_rate

        conditioning = [{
            "video_prompt": [video_tensors.unsqueeze(0)],
            "text_prompt": prompt,
            "audio_prompt": audio_tensor.unsqueeze(0),
            "seconds_start": 0,
            "seconds_total": seconds_input
        }]

        # Generate
        audio = generate_diffusion_cond(
            model,
            conditioning=conditioning,
            negative_conditioning=None,
            steps=150,
            cfg_scale=8.5,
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

        return {
            "success": True,
            "time": time.time() - start_time,
            "path": str(output_path)
        }

    except Exception as e:
        import traceback
        return {
            "success": False,
            "error": str(e),
            "traceback": traceback.format_exc(),
            "time": time.time() - start_time
        }


def run_layer2_stage():
    """Generate Layer 2 SFX for all 41 clips"""
    print(f"\n{'='*70}")
    print("STAGE 1: Layer 2 SFX Generation")
    print(f"{'='*70}")

    LAYER2_DIR.mkdir(parents=True, exist_ok=True)

    with open(CONFIG_JSON) as f:
        config = json.load(f)

    clips_data = config['clips']
    print(f"Clips to process: {len(clips_data)}")

    device = get_device()
    print(f"Device: {device}")

    model, sample_rate, sample_size, video_fps = load_model(device)

    results = []
    for clip_data in clips_data:
        clip_id = clip_data['clip_id']
        zone = clip_data.get('zone', '')
        scene = clip_data.get('scene', '')[:40]

        print(f"\n[{clip_id:02d}/41] Zone: {zone} | {scene}")

        output_path = LAYER2_DIR / f"layer2_clip_{clip_id:03d}.wav"

        # Skip if already exists
        if output_path.exists():
            print(f"   Already exists, skipping")
            results.append({"clip_id": clip_id, "status": "skipped"})
            continue

        result = generate_layer2(
            model, clip_data, device, sample_rate, sample_size, video_fps, output_path
        )

        if result['success']:
            print(f"   OK: {result['time']:.1f}s")
            results.append({"clip_id": clip_id, "status": "success", "time": result['time']})
        else:
            print(f"   FAIL: {result.get('error', '')[:60]}")
            results.append({"clip_id": clip_id, "status": "failed", "error": result.get('error', '')})

        clear_memory(device)

    # Save manifest
    manifest = {
        "stage": "layer2",
        "timestamp": datetime.now().isoformat(),
        "results": results,
        "success_count": len([r for r in results if r['status'] in ['success', 'skipped']])
    }
    with open(LAYER2_DIR / "manifest.json", 'w') as f:
        json.dump(manifest, f, indent=2)

    print(f"\n{'='*70}")
    print(f"Layer 2 complete: {manifest['success_count']}/41 clips")
    print(f"Output: {LAYER2_DIR}")
    print(f"{'='*70}\n")


# ============================================================================
# STAGE 2: MIXING
# ============================================================================
def extract_audio_from_video(video_path, sample_rate=44100):
    """Extract audio from video file as numpy array"""
    temp_wav = "/tmp/audiox_mix_extract.wav"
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
        return audio_np, sr
    return None, None


def mix_clip(clip_id, sample_rate=44100):
    """Mix Layer2 with married clip (Layer1+VO already combined)"""
    layer2_path = LAYER2_DIR / f"layer2_clip_{clip_id:03d}.wav"
    married_path = MARRIED_CLIPS / f"final_clip_{clip_id:03d}.mp4"

    if not layer2_path.exists():
        return {"success": False, "error": f"Layer 2 not found: {layer2_path}"}

    try:
        # Load Layer 2 audio
        layer2_audio, sr = sf.read(layer2_path)
        if layer2_audio.ndim == 1:
            layer2_audio = np.stack([layer2_audio, layer2_audio], axis=1)

        target_len = layer2_audio.shape[0]
        mixed = np.zeros_like(layer2_audio)

        # Add Layer 2 (new enhanced SFX) at lower level
        mixed += layer2_audio * db_to_linear(LAYER2_DB)

        # Add married clip audio (Layer1+VO) at higher level if available
        if married_path.exists():
            married_audio, _ = extract_audio_from_video(married_path, sr)
            if married_audio is not None:
                if married_audio.ndim == 1:
                    married_audio = np.stack([married_audio, married_audio], axis=1)
                if married_audio.shape[0] < target_len:
                    married_audio = np.pad(married_audio, ((0, target_len - married_audio.shape[0]), (0, 0)))
                else:
                    married_audio = married_audio[:target_len]
                mixed += married_audio * db_to_linear(MARRIED_DB)

        # Normalize to prevent clipping
        peak = np.max(np.abs(mixed))
        if peak > 0.95:
            mixed = mixed * (0.95 / peak)

        # Save
        output_path = MIXED_DIR / f"mixed_clip_{clip_id:03d}.wav"
        sf.write(str(output_path), mixed, sr)

        return {"success": True, "path": str(output_path)}

    except Exception as e:
        return {"success": False, "error": str(e)}


def run_mix_stage():
    """Mix Layer2 with married clips (already contain Layer1+VO)"""
    print(f"\n{'='*70}")
    print("STAGE 2: Audio Mixing (Layer2 + Married[Layer1+VO])")
    print(f"{'='*70}")
    print(f"Mix levels: Married(L1+VO)={MARRIED_DB}dB, Layer2={LAYER2_DB}dB")

    MIXED_DIR.mkdir(parents=True, exist_ok=True)

    results = []
    for clip_id in range(1, 42):
        output_path = MIXED_DIR / f"mixed_clip_{clip_id:03d}.wav"

        # Skip if exists
        if output_path.exists():
            print(f"[{clip_id:02d}] Already mixed, skipping")
            results.append({"clip_id": clip_id, "status": "skipped"})
            continue

        result = mix_clip(clip_id)
        if result['success']:
            print(f"[{clip_id:02d}] Mixed OK")
            results.append({"clip_id": clip_id, "status": "success"})
        else:
            print(f"[{clip_id:02d}] FAIL: {result.get('error', '')[:50]}")
            results.append({"clip_id": clip_id, "status": "failed", "error": result.get('error', '')})

    # Save manifest
    manifest = {
        "stage": "mix",
        "timestamp": datetime.now().isoformat(),
        "mix_levels": {"married_db": MARRIED_DB, "layer2_db": LAYER2_DB},
        "results": results,
        "success_count": len([r for r in results if r['status'] in ['success', 'skipped']])
    }
    with open(MIXED_DIR / "manifest.json", 'w') as f:
        json.dump(manifest, f, indent=2)

    print(f"\n{'='*70}")
    print(f"Mixing complete: {manifest['success_count']}/41 clips")
    print(f"Output: {MIXED_DIR}")
    print(f"{'='*70}\n")


# ============================================================================
# STAGE 3: STITCHING
# ============================================================================
def apply_crossfade(audio1, audio2, crossfade_samples):
    """Apply crossfade between two audio arrays"""
    if crossfade_samples <= 0:
        return np.concatenate([audio1, audio2], axis=0)

    # Ensure we don't crossfade more than available
    crossfade_samples = min(crossfade_samples, audio1.shape[0], audio2.shape[0])

    # Create fade curves
    fade_out = np.linspace(1, 0, crossfade_samples)[:, np.newaxis]
    fade_in = np.linspace(0, 1, crossfade_samples)[:, np.newaxis]

    # Apply crossfade
    audio1_end = audio1[-crossfade_samples:]
    audio2_start = audio2[:crossfade_samples]
    crossfaded = audio1_end * fade_out + audio2_start * fade_in

    # Combine
    result = np.concatenate([
        audio1[:-crossfade_samples],
        crossfaded,
        audio2[crossfade_samples:]
    ], axis=0)

    return result


def run_stitch_stage():
    """Stitch all clips with zone-aware crossfades"""
    print(f"\n{'='*70}")
    print("STAGE 3: Zone-Aware Stitching")
    print(f"{'='*70}")
    print(f"Zone change crossfade: 100ms | Same zone: {SAME_ZONE_CROSSFADE_MS}ms")

    FINAL_DIR.mkdir(parents=True, exist_ok=True)

    # Load first clip
    first_clip = MIXED_DIR / "mixed_clip_001.wav"
    if not first_clip.exists():
        print(f"ERROR: First clip not found: {first_clip}")
        return

    combined_audio, sample_rate = sf.read(first_clip)
    if combined_audio.ndim == 1:
        combined_audio = np.stack([combined_audio, combined_audio], axis=1)

    print(f"Starting with clip 1 ({combined_audio.shape[0] / sample_rate:.2f}s)")

    crossfade_log = []

    for clip_id in range(2, 42):
        clip_path = MIXED_DIR / f"mixed_clip_{clip_id:03d}.wav"
        if not clip_path.exists():
            print(f"[{clip_id:02d}] NOT FOUND, skipping")
            continue

        clip_audio, _ = sf.read(clip_path)
        if clip_audio.ndim == 1:
            clip_audio = np.stack([clip_audio, clip_audio], axis=1)

        # Get crossfade duration
        crossfade_ms = get_crossfade_ms(clip_id)
        crossfade_samples = int(sample_rate * crossfade_ms / 1000)

        prev_zone = get_clip_zone(clip_id - 1)
        curr_zone = get_clip_zone(clip_id)
        zone_change = prev_zone != curr_zone

        # Apply crossfade
        combined_audio = apply_crossfade(combined_audio, clip_audio, crossfade_samples)

        status = f"ZONE CHANGE ({prev_zone}→{curr_zone})" if zone_change else "same zone"
        print(f"[{clip_id:02d}] +{crossfade_ms}ms crossfade | {status} | Total: {combined_audio.shape[0] / sample_rate:.2f}s")

        crossfade_log.append({
            "clip_id": clip_id,
            "crossfade_ms": crossfade_ms,
            "zone_change": zone_change,
            "from_zone": prev_zone,
            "to_zone": curr_zone
        })

    # Normalize final audio
    peak = np.max(np.abs(combined_audio))
    if peak > 0.95:
        combined_audio = combined_audio * (0.95 / peak)

    # Save stitched audio
    output_audio = FINAL_DIR / "EESystem_Mito_FINAL_audio.wav"
    sf.write(str(output_audio), combined_audio, sample_rate)

    duration = combined_audio.shape[0] / sample_rate

    # Save manifest
    manifest = {
        "stage": "stitch",
        "timestamp": datetime.now().isoformat(),
        "duration_seconds": duration,
        "sample_rate": sample_rate,
        "crossfades": crossfade_log,
        "output": str(output_audio)
    }
    with open(FINAL_DIR / "stitch_manifest.json", 'w') as f:
        json.dump(manifest, f, indent=2)

    print(f"\n{'='*70}")
    print(f"Stitching complete: {duration:.2f}s ({duration/60:.2f} min)")
    print(f"Output: {output_audio}")
    print(f"{'='*70}\n")


# ============================================================================
# STAGE 4: FINAL VIDEO
# ============================================================================
def run_final_stage():
    """Marry stitched audio to concatenated video"""
    print(f"\n{'='*70}")
    print("STAGE 4: Final Video Assembly")
    print(f"{'='*70}")

    audio_file = FINAL_DIR / "EESystem_Mito_FINAL_audio.wav"
    if not audio_file.exists():
        print(f"ERROR: Stitched audio not found: {audio_file}")
        return

    # Create video list file for ffmpeg concat
    video_list = FINAL_DIR / "video_list.txt"
    with open(video_list, 'w') as f:
        for clip_id in range(1, 42):
            video_path = SOURCE_VIDEOS / f"video_{clip_id:03d}.mp4"
            if video_path.exists():
                f.write(f"file '{video_path}'\n")

    # Concatenate videos
    print("Concatenating source videos...")
    concat_video = FINAL_DIR / "concat_video_temp.mp4"
    cmd = [
        'ffmpeg', '-y', '-f', 'concat', '-safe', '0',
        '-i', str(video_list),
        '-c', 'copy',
        str(concat_video)
    ]
    result = subprocess.run(cmd, capture_output=True)
    if result.returncode != 0:
        print(f"ERROR: Video concatenation failed")
        print(result.stderr.decode())
        return

    # Marry audio to video
    print("Marrying audio to video...")
    final_output = FINAL_DIR / "EESystem_Mito_FINAL.mp4"
    cmd = [
        'ffmpeg', '-y',
        '-i', str(concat_video),
        '-i', str(audio_file),
        '-c:v', 'copy',
        '-c:a', 'aac', '-b:a', '320k',
        '-map', '0:v:0', '-map', '1:a:0',
        '-shortest',
        str(final_output)
    ]
    result = subprocess.run(cmd, capture_output=True)
    if result.returncode != 0:
        print(f"ERROR: Audio marriage failed")
        print(result.stderr.decode())
        return

    # Cleanup temp files
    concat_video.unlink(missing_ok=True)
    video_list.unlink(missing_ok=True)

    # Get duration
    probe_cmd = ['ffprobe', '-v', 'error', '-show_entries', 'format=duration',
                 '-of', 'default=noprint_wrappers=1:nokey=1', str(final_output)]
    duration = subprocess.run(probe_cmd, capture_output=True, text=True).stdout.strip()

    print(f"\n{'='*70}")
    print(f"PRODUCTION COMPLETE")
    print(f"{'='*70}")
    print(f"Final output: {final_output}")
    print(f"Duration: {float(duration):.2f}s ({float(duration)/60:.2f} min)")
    print(f"{'='*70}\n")


# ============================================================================
# STATUS
# ============================================================================
def show_status():
    """Show production status"""
    print(f"\n{'='*70}")
    print("PRODUCTION STATUS")
    print(f"{'='*70}")

    # Layer 2
    layer2_count = len(list(LAYER2_DIR.glob("layer2_clip_*.wav"))) if LAYER2_DIR.exists() else 0
    print(f"\nLayer 2 SFX: {layer2_count}/41 clips")
    print(f"   Dir: {LAYER2_DIR}")

    # Mixed
    mixed_count = len(list(MIXED_DIR.glob("mixed_clip_*.wav"))) if MIXED_DIR.exists() else 0
    print(f"\nMixed clips: {mixed_count}/41 clips")
    print(f"   Dir: {MIXED_DIR}")

    # Final audio
    final_audio = FINAL_DIR / "EESystem_Mito_FINAL_audio.wav"
    print(f"\nStitched audio: {'EXISTS' if final_audio.exists() else 'NOT FOUND'}")

    # Final video
    final_video = FINAL_DIR / "EESystem_Mito_FINAL.mp4"
    print(f"Final video: {'EXISTS' if final_video.exists() else 'NOT FOUND'}")

    if final_video.exists():
        probe_cmd = ['ffprobe', '-v', 'error', '-show_entries', 'format=duration',
                     '-of', 'default=noprint_wrappers=1:nokey=1', str(final_video)]
        duration = subprocess.run(probe_cmd, capture_output=True, text=True).stdout.strip()
        print(f"   Duration: {float(duration):.2f}s")

    print(f"\n{'='*70}")

    # Next step recommendation
    if layer2_count < 41:
        print("NEXT: Run --stage layer2")
    elif mixed_count < 41:
        print("NEXT: Run --stage mix")
    elif not final_audio.exists():
        print("NEXT: Run --stage stitch")
    elif not final_video.exists():
        print("NEXT: Run --stage final")
    else:
        print("PRODUCTION COMPLETE!")

    print(f"{'='*70}\n")


# ============================================================================
# MAIN
# ============================================================================
def main():
    parser = argparse.ArgumentParser(description="Mito Audio Production Master")
    parser.add_argument('--stage', choices=['layer2', 'mix', 'stitch', 'final'],
                        help='Run specific stage')
    parser.add_argument('--full', action='store_true', help='Run all stages')
    parser.add_argument('--status', action='store_true', help='Show production status')

    args = parser.parse_args()

    if args.status:
        show_status()
        return

    if args.full:
        run_layer2_stage()
        run_mix_stage()
        run_stitch_stage()
        run_final_stage()
        return

    if args.stage == 'layer2':
        run_layer2_stage()
    elif args.stage == 'mix':
        run_mix_stage()
    elif args.stage == 'stitch':
        run_stitch_stage()
    elif args.stage == 'final':
        run_final_stage()
    else:
        parser.print_help()
        print("\nQuick start:")
        print("  python production_master.py --status  # Check status")
        print("  python production_master.py --full    # Run all stages")


if __name__ == '__main__':
    main()
