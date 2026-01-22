#!/usr/bin/env python3
"""
AudioX Batch Video-to-Audio Processor
Optimized for Mac M2 Pro Max with Metal acceleration

Usage:
    python batch_process.py /path/to/videos/ --output ./outputs --sfx-only
    python batch_process.py /path/to/videos/ --batch-size 5 --prompt "realistic foley"
"""

import os
import sys
import gc
import time
import glob
import json
import platform
import argparse
from pathlib import Path
from typing import List, Optional, Dict, Any

import torch
import torchaudio
from einops import rearrange
from tqdm import tqdm

# Add project root to path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from stable_audio_tools.inference.generation import generate_diffusion_cond
from stable_audio_tools.models.factory import create_model_from_config
from stable_audio_tools.models.utils import load_ckpt_state_dict
from stable_audio_tools.training.utils import copy_state_dict
from stable_audio_tools.data.utils import read_video, merge_video_audio


def get_device() -> torch.device:
    """Get the best available device (MPS > CUDA > CPU)"""
    try:
        has_mps = platform.system() == "Darwin" and torch.backends.mps.is_available()
    except Exception:
        has_mps = False

    if has_mps:
        return torch.device("mps")
    elif torch.cuda.is_available():
        return torch.device("cuda")
    else:
        return torch.device("cpu")


def clear_memory(device: torch.device):
    """Clear GPU memory cache"""
    gc.collect()
    if device.type == "cuda":
        torch.cuda.empty_cache()
    elif device.type == "mps":
        torch.mps.empty_cache()


def load_model(config_path: str, ckpt_path: str, device: torch.device):
    """Load AudioX model"""
    print(f"Loading config from {config_path}")
    with open(config_path) as f:
        model_config = json.load(f)

    print(f"Creating model from config...")
    model = create_model_from_config(model_config)

    print(f"Loading checkpoint from {ckpt_path}")
    copy_state_dict(model, load_ckpt_state_dict(ckpt_path))

    model.to(device).eval().requires_grad_(False)

    sample_rate = model_config["sample_rate"]
    sample_size = model_config["sample_size"]
    video_fps = model_config.get("video_fps", 5)

    print(f"Model loaded on {device}")
    print(f"  Sample rate: {sample_rate} Hz")
    print(f"  Sample size: {sample_size} ({sample_size/sample_rate:.1f}s)")
    print(f"  Video FPS: {video_fps}")

    return model, model_config, sample_rate, sample_size, video_fps


def process_single_video(
    model,
    video_path: str,
    output_path: str,
    device: torch.device,
    sample_rate: int,
    sample_size: int,
    video_fps: int,
    prompt: str = "",
    negative_prompt: Optional[str] = None,
    cfg_scale: float = 7.0,
    steps: int = 100,
    seed: int = -1,
    sampler_type: str = "dpmpp-3m-sde",
    seconds_start: int = 0,
    seconds_total: int = 10,
    save_video_with_audio: bool = True
) -> Dict[str, Any]:
    """Process a single video and generate audio"""

    result = {
        "video_path": video_path,
        "output_path": output_path,
        "success": False,
        "error": None,
        "time": 0
    }

    start_time = time.time()

    try:
        # Read video frames
        video_tensors = read_video(
            video_path,
            seek_time=seconds_start,
            duration=seconds_total,
            target_fps=video_fps
        )

        # Create empty audio tensor (no audio prompt)
        audio_tensor = torch.zeros((2, int(sample_rate * seconds_total))).to(device)

        # Build conditioning
        seconds_input = sample_size / sample_rate
        conditioning = [{
            "video_prompt": [video_tensors.unsqueeze(0)],
            "text_prompt": prompt,
            "audio_prompt": audio_tensor.unsqueeze(0),
            "seconds_start": seconds_start,
            "seconds_total": seconds_input
        }]

        # Build negative conditioning if provided
        if negative_prompt:
            negative_conditioning = [{
                "video_prompt": [video_tensors.unsqueeze(0)],
                "text_prompt": negative_prompt,
                "audio_prompt": audio_tensor.unsqueeze(0),
                "seconds_start": seconds_start,
                "seconds_total": seconds_input  # Must match positive conditioning
            }]
        else:
            negative_conditioning = None

        # Generate audio
        audio = generate_diffusion_cond(
            model,
            conditioning=conditioning,
            negative_conditioning=negative_conditioning,
            steps=steps,
            cfg_scale=cfg_scale,
            batch_size=1,
            sample_size=sample_size,
            sample_rate=sample_rate,
            seed=seed,
            device=device,
            sampler_type=sampler_type,
            sigma_min=0.03,
            sigma_max=500
        )

        # Post-process audio
        audio = rearrange(audio, "b d n -> d (b n)")
        audio = audio.to(torch.float32)
        audio = audio.div(torch.max(torch.abs(audio))).clamp(-1, 1)
        audio = audio.mul(32767).to(torch.int16).cpu()

        # Save audio
        audio_output_path = output_path.replace(".mp4", ".wav").replace(".mov", ".wav")
        if not audio_output_path.endswith(".wav"):
            audio_output_path = str(Path(output_path).with_suffix(".wav"))

        os.makedirs(os.path.dirname(audio_output_path) or ".", exist_ok=True)
        torchaudio.save(audio_output_path, audio, sample_rate)

        result["audio_path"] = audio_output_path

        # Optionally merge video with generated audio
        if save_video_with_audio and video_path:
            video_output_path = str(Path(output_path).with_suffix(".mp4"))
            merge_video_audio(
                video_path,
                audio_output_path,
                video_output_path,
                seconds_start,
                seconds_total
            )
            result["video_output_path"] = video_output_path

        result["success"] = True

    except Exception as e:
        result["error"] = str(e)
        import traceback
        result["traceback"] = traceback.format_exc()

    result["time"] = time.time() - start_time
    return result


def batch_process(
    video_files: List[str],
    output_dir: str,
    config_path: str,
    ckpt_path: str,
    batch_size: int = 5,
    sfx_only: bool = True,
    prompt: str = "",
    negative_prompt: Optional[str] = None,
    cfg_scale: float = 7.0,
    steps: int = 100,
    sampler_type: str = "dpmpp-3m-sde",
    save_video_with_audio: bool = True,
    skip_existing: bool = True
):
    """Process videos in batches"""

    # Get device
    device = get_device()
    print(f"\n{'='*60}")
    print(f"AudioX Batch Processor")
    print(f"{'='*60}")
    print(f"Device: {device}")

    # Load model
    model, model_config, sample_rate, sample_size, video_fps = load_model(
        config_path, ckpt_path, device
    )

    # Set up prompts for SFX-only mode
    if sfx_only:
        if not prompt:
            prompt = "realistic environmental sound effects, foley audio, ambient sounds"
        if not negative_prompt:
            negative_prompt = (
                "music, musical instruments, soundtrack, melody, harmony, score, "
                "singing, vocals, orchestral, electronic music, guitar, piano, "
                "drums, synthesizer, beat, rhythm, chord, composition, song"
            )

    # Create output directory
    os.makedirs(output_dir, exist_ok=True)

    # Filter existing files if skip_existing
    if skip_existing:
        filtered_files = []
        for vf in video_files:
            output_name = Path(vf).stem + ".wav"
            output_path = os.path.join(output_dir, output_name)
            if not os.path.exists(output_path):
                filtered_files.append(vf)
            else:
                print(f"Skipping {Path(vf).name} (already exists)")
        video_files = filtered_files

    total_clips = len(video_files)
    if total_clips == 0:
        print("No videos to process!")
        return

    num_batches = (total_clips + batch_size - 1) // batch_size

    print(f"\n{'='*60}")
    print(f"BATCH CONFIGURATION")
    print(f"{'='*60}")
    print(f"Total clips: {total_clips}")
    print(f"Batch size: {batch_size}")
    print(f"Number of batches: {num_batches}")
    print(f"SFX-only mode: {sfx_only}")
    print(f"Prompt: {prompt}")
    print(f"Negative prompt: {negative_prompt}")
    print(f"CFG Scale: {cfg_scale}")
    print(f"Steps: {steps}")
    print(f"Sampler: {sampler_type}")
    print(f"Output: {output_dir}")
    print(f"{'='*60}\n")

    successful = 0
    failed = []
    total_time = 0

    # Process batches
    for batch_idx in range(num_batches):
        start_idx = batch_idx * batch_size
        end_idx = min(start_idx + batch_size, total_clips)
        batch_files = video_files[start_idx:end_idx]

        print(f"\n{'='*60}")
        print(f"BATCH {batch_idx + 1}/{num_batches} ({len(batch_files)} clips)")
        print(f"{'='*60}")

        batch_start = time.time()

        for idx, video_path in enumerate(tqdm(batch_files, desc=f"Batch {batch_idx+1}")):
            clip_num = start_idx + idx + 1
            video_name = Path(video_path).stem
            output_name = video_name + ".wav"
            output_path = os.path.join(output_dir, output_name)

            result = process_single_video(
                model=model,
                video_path=video_path,
                output_path=output_path,
                device=device,
                sample_rate=sample_rate,
                sample_size=sample_size,
                video_fps=video_fps,
                prompt=prompt,
                negative_prompt=negative_prompt,
                cfg_scale=cfg_scale,
                steps=steps,
                sampler_type=sampler_type,
                save_video_with_audio=save_video_with_audio
            )

            if result["success"]:
                successful += 1
                total_time += result["time"]
                print(f"  [{clip_num}/{total_clips}] {video_name}: Done ({result['time']:.1f}s)")
            else:
                failed.append((video_name, result["error"]))
                print(f"  [{clip_num}/{total_clips}] {video_name}: FAILED - {result['error']}")

        batch_time = time.time() - batch_start
        print(f"\nBatch {batch_idx + 1} completed in {batch_time:.1f}s")

        # Clear memory between batches
        if batch_idx < num_batches - 1:
            print("Clearing memory...")
            clear_memory(device)
            time.sleep(1)

    # Final summary
    print(f"\n{'='*60}")
    print(f"PROCESSING COMPLETE")
    print(f"{'='*60}")
    print(f"Successful: {successful}/{total_clips}")
    if successful > 0:
        print(f"Total time: {total_time/60:.1f} minutes")
        print(f"Avg time/clip: {total_time/successful:.1f}s")

    if failed:
        print(f"\nFailed: {len(failed)}")
        for name, error in failed:
            print(f"  - {name}: {error}")

    print(f"\nOutput directory: {output_dir}")
    print(f"{'='*60}\n")


def main():
    parser = argparse.ArgumentParser(
        description="AudioX Batch Video-to-Audio Processor",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  # Basic SFX-only processing
  python batch_process.py ./videos/ --output ./outputs --sfx-only

  # Custom prompts
  python batch_process.py ./videos/ --batch-size 6 \\
    --prompt "realistic foley sounds, ambient audio" \\
    --negative-prompt "music, singing, instruments"

  # Music mode (disable SFX-only)
  python batch_process.py ./videos/ --no-sfx-only \\
    --prompt "cinematic orchestral score"
        """
    )

    parser.add_argument(
        "input_dir",
        help="Directory containing video files"
    )

    parser.add_argument(
        "--output", "-o",
        default="./outputs",
        help="Output directory (default: ./outputs)"
    )

    parser.add_argument(
        "--batch-size", "-b",
        type=int,
        default=5,
        help="Clips per batch (default: 5)"
    )

    parser.add_argument(
        "--sfx-only",
        action="store_true",
        default=True,
        help="Generate sound effects only (suppress music) - default"
    )

    parser.add_argument(
        "--no-sfx-only",
        action="store_false",
        dest="sfx_only",
        help="Allow music generation"
    )

    parser.add_argument(
        "--prompt", "-p",
        default="",
        help="Positive text prompt"
    )

    parser.add_argument(
        "--negative-prompt", "-n",
        default=None,
        help="Negative text prompt"
    )

    parser.add_argument(
        "--cfg-scale",
        type=float,
        default=7.0,
        help="Guidance scale (default: 7.0)"
    )

    parser.add_argument(
        "--steps",
        type=int,
        default=100,
        help="Diffusion steps (default: 100)"
    )

    parser.add_argument(
        "--sampler",
        default="dpmpp-3m-sde",
        choices=["dpmpp-2m-sde", "dpmpp-3m-sde", "k-heun", "k-lms", "k-dpmpp-2s-ancestral", "k-dpm-2", "k-dpm-fast"],
        help="Sampler type (default: dpmpp-3m-sde)"
    )

    parser.add_argument(
        "--extensions",
        default="mp4,mov,avi,webm,mkv",
        help="Video extensions to process (default: mp4,mov,avi,webm,mkv)"
    )

    parser.add_argument(
        "--config-path",
        default="./model/config.json",
        help="Path to model config"
    )

    parser.add_argument(
        "--ckpt-path",
        default="./model/model.ckpt",
        help="Path to model checkpoint"
    )

    parser.add_argument(
        "--no-video-output",
        action="store_true",
        help="Only save audio, don't merge with video"
    )

    parser.add_argument(
        "--no-skip-existing",
        action="store_true",
        help="Process all files even if output exists"
    )

    args = parser.parse_args()

    # Find video files
    extensions = args.extensions.split(",")
    video_files = []
    for ext in extensions:
        pattern = os.path.join(args.input_dir, f"*.{ext}")
        video_files.extend(glob.glob(pattern))
        pattern = os.path.join(args.input_dir, f"*.{ext.upper()}")
        video_files.extend(glob.glob(pattern))

    # Remove duplicates and sort
    video_files = sorted(set(video_files))

    if not video_files:
        print(f"No video files found in {args.input_dir}")
        print(f"Looking for extensions: {extensions}")
        sys.exit(1)

    print(f"Found {len(video_files)} video files")

    # Process
    batch_process(
        video_files=video_files,
        output_dir=args.output,
        config_path=args.config_path,
        ckpt_path=args.ckpt_path,
        batch_size=args.batch_size,
        sfx_only=args.sfx_only,
        prompt=args.prompt,
        negative_prompt=args.negative_prompt,
        cfg_scale=args.cfg_scale,
        steps=args.steps,
        sampler_type=args.sampler,
        save_video_with_audio=not args.no_video_output,
        skip_existing=not args.no_skip_existing
    )


if __name__ == "__main__":
    main()
