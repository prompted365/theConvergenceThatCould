#!/usr/bin/env python3
"""
AudioX JSON-driven Sound Generation
Reads clip_prompts.json, concatenates prompt hierarchy, generates audio, tracks versions.
"""

import os
import sys
import json
import time
import gc
from datetime import datetime
from pathlib import Path
from typing import List, Optional, Dict, Any

import torch
import torchaudio
import soundfile as sf
import numpy as np
from einops import rearrange

# Add project root to path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from stable_audio_tools.inference.generation import generate_diffusion_cond
from stable_audio_tools.models.factory import create_model_from_config
from stable_audio_tools.models.utils import load_ckpt_state_dict
from stable_audio_tools.training.utils import copy_state_dict
from stable_audio_tools.data.utils import read_video, merge_video_audio


class AudioXGenerator:
    """JSON-driven AudioX generator with version tracking"""

    def __init__(self, config_path: str, ckpt_path: str, json_path: str):
        self.json_path = json_path
        self.config_path = config_path
        self.ckpt_path = ckpt_path
        self.model = None
        self.model_config = None
        self.device = None

        # Load JSON
        with open(json_path, 'r') as f:
            self.data = json.load(f)

        print(f"Loaded {len(self.data['clips'])} clips from {json_path}")

    def _get_device(self) -> torch.device:
        """Get best available device"""
        if torch.backends.mps.is_available():
            return torch.device("mps")
        elif torch.cuda.is_available():
            return torch.device("cuda")
        return torch.device("cpu")

    def _clear_memory(self):
        """Clear GPU memory"""
        gc.collect()
        if self.device.type == "cuda":
            torch.cuda.empty_cache()
        elif self.device.type == "mps":
            torch.mps.empty_cache()

    def load_model(self):
        """Load AudioX model"""
        if self.model is not None:
            return

        self.device = self._get_device()
        print(f"Using device: {self.device}")

        print("Loading model config...")
        with open(self.config_path) as f:
            self.model_config = json.load(f)

        print("Creating model...")
        self.model = create_model_from_config(self.model_config)

        print("Loading checkpoint (this takes ~60-90 seconds)...")
        copy_state_dict(self.model, load_ckpt_state_dict(self.ckpt_path))

        self.model.to(self.device).eval().requires_grad_(False)

        print(f"Model loaded. Sample rate: {self.model_config['sample_rate']} Hz")

    def build_prompt(self, clip_id: int) -> tuple[str, str]:
        """Build full prompt by concatenating global + setting + clip prompts"""

        # Find clip
        clip = None
        for c in self.data['clips']:
            if c['clip_id'] == clip_id:
                clip = c
                break

        if clip is None:
            raise ValueError(f"Clip {clip_id} not found")

        # Get setting
        setting_id = clip['setting_id']
        setting = self.data['settings'].get(setting_id, {})

        # Get global
        global_prompt = self.data['global_prompt']

        # Build positive prompt: global + setting + clip
        positive_parts = [
            global_prompt['positive'],
            setting.get('setting_prompt', ''),
            clip['clip_prompt']
        ]
        positive = ", ".join(p for p in positive_parts if p)

        # Negative is just global negative
        negative = global_prompt['negative']

        return positive, negative

    def generate_clip(
        self,
        clip_id: int,
        output_dir: str = "./outputs",
        cfg_scale: float = 7.0,
        steps: int = 100,
        seed: int = -1,
        sampler_type: str = "dpmpp-3m-sde",
        save_video: bool = True
    ) -> Dict[str, Any]:
        """Generate audio for a single clip"""

        # Ensure model is loaded
        self.load_model()

        # Find clip
        clip = None
        for c in self.data['clips']:
            if c['clip_id'] == clip_id:
                clip = c
                break

        if clip is None:
            raise ValueError(f"Clip {clip_id} not found")

        # Build prompts
        positive, negative = self.build_prompt(clip_id)

        print(f"\n{'='*60}")
        print(f"Generating Clip {clip_id}: {clip['video_file']}")
        print(f"{'='*60}")
        print(f"Setting: {clip['setting_id']}")
        print(f"Positive prompt: {positive[:100]}...")
        print(f"Negative prompt: {negative[:50]}...")

        # Paths
        assets_dir = os.path.dirname(self.json_path)
        video_path = os.path.join(assets_dir, "videos", clip['video_file'])

        # Version tracking
        version = len(clip.get('generations', [])) + 1
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")

        output_name = f"clip_{clip_id:03d}_v{version}_{timestamp}"
        audio_output = os.path.join(output_dir, f"{output_name}.wav")
        video_output = os.path.join(output_dir, f"{output_name}.mp4")

        os.makedirs(output_dir, exist_ok=True)

        # Model params
        sample_rate = self.model_config["sample_rate"]
        sample_size = self.model_config["sample_size"]
        video_fps = self.model_config.get("video_fps", 5)
        seconds_total = 10

        result = {
            "version": version,
            "timestamp": timestamp,
            "positive_prompt": positive,
            "negative_prompt": negative,
            "cfg_scale": cfg_scale,
            "steps": steps,
            "seed": seed,
            "sampler": sampler_type,
            "audio_path": None,
            "video_path": None,
            "success": False,
            "error": None,
            "generation_time": 0
        }

        start_time = time.time()

        try:
            # Read video
            print("Reading video frames...")
            video_tensors = read_video(
                video_path,
                seek_time=0,
                duration=seconds_total,
                target_fps=video_fps
            )

            # Empty audio tensor (no audio prompt)
            audio_tensor = torch.zeros((2, int(sample_rate * seconds_total))).to(self.device)

            # Build conditioning
            seconds_input = sample_size / sample_rate
            conditioning = [{
                "video_prompt": [video_tensors.unsqueeze(0)],
                "text_prompt": positive,
                "audio_prompt": audio_tensor.unsqueeze(0),
                "seconds_start": 0,
                "seconds_total": seconds_input
            }]

            # Use same text prompt for negative but add negative keywords
            # This ensures token length matches for CFG
            negative_conditioning = [{
                "video_prompt": [video_tensors.unsqueeze(0)],
                "text_prompt": negative,  # Will be padded to match positive length
                "audio_prompt": audio_tensor.unsqueeze(0),
                "seconds_start": 0,
                "seconds_total": seconds_input  # Match positive conditioning
            }]

            # For now, disable negative conditioning to test pipeline
            negative_conditioning = None

            # Generate
            print(f"Generating audio ({steps} steps)...")
            audio = generate_diffusion_cond(
                self.model,
                conditioning=conditioning,
                negative_conditioning=negative_conditioning,
                steps=steps,
                cfg_scale=cfg_scale,
                batch_size=1,
                sample_size=sample_size,
                sample_rate=sample_rate,
                seed=seed,
                device=self.device,
                sampler_type=sampler_type,
                sigma_min=0.03,
                sigma_max=500
            )

            # Post-process
            audio = rearrange(audio, "b d n -> d (b n)")
            audio = audio.to(torch.float32)
            audio = audio.div(torch.max(torch.abs(audio))).clamp(-1, 1)
            audio = audio.mul(32767).to(torch.int16).cpu()

            # Save audio using soundfile (more reliable than torchaudio)
            print(f"Saving audio: {audio_output}")
            audio_np = audio.numpy().T.astype(np.float32) / 32767.0  # Convert back to float
            sf.write(audio_output, audio_np, sample_rate)
            result["audio_path"] = audio_output

            # Merge with video
            if save_video:
                print(f"Merging video: {video_output}")
                merge_video_audio(video_path, audio_output, video_output, 0, seconds_total)
                result["video_path"] = video_output

            result["success"] = True

        except Exception as e:
            result["error"] = str(e)
            import traceback
            print(f"ERROR: {e}")
            traceback.print_exc()

        result["generation_time"] = time.time() - start_time
        print(f"Generation time: {result['generation_time']:.1f}s")

        # Update JSON with generation record
        if 'generations' not in clip:
            clip['generations'] = []
        clip['generations'].append(result)

        # Save updated JSON
        self.save_json()

        return result

    def generate_clips(
        self,
        clip_ids: List[int],
        output_dir: str = "./outputs",
        **kwargs
    ) -> List[Dict[str, Any]]:
        """Generate audio for multiple clips"""

        results = []
        for i, clip_id in enumerate(clip_ids):
            print(f"\n[{i+1}/{len(clip_ids)}] Processing clip {clip_id}")
            result = self.generate_clip(clip_id, output_dir, **kwargs)
            results.append(result)

            # Clear memory between clips
            self._clear_memory()
            time.sleep(1)

        return results

    def save_json(self):
        """Save updated JSON with generation records"""
        with open(self.json_path, 'w') as f:
            json.dump(self.data, f, indent=2)
        print(f"Updated {self.json_path}")

    def get_clip_info(self, clip_id: int) -> Dict[str, Any]:
        """Get clip info including prompt preview"""
        for clip in self.data['clips']:
            if clip['clip_id'] == clip_id:
                positive, negative = self.build_prompt(clip_id)
                return {
                    "clip": clip,
                    "full_positive_prompt": positive,
                    "full_negative_prompt": negative
                }
        return None

    def list_clips(self, setting_id: Optional[str] = None):
        """List all clips, optionally filtered by setting"""
        clips = self.data['clips']
        if setting_id:
            clips = [c for c in clips if c['setting_id'] == setting_id]

        print(f"\n{'='*60}")
        print(f"Clips" + (f" (setting: {setting_id})" if setting_id else ""))
        print(f"{'='*60}")

        for c in clips:
            gens = len(c.get('generations', []))
            status = f"[{gens} gen]" if gens > 0 else "[new]"
            print(f"  {c['clip_id']:3d}: {c['video_file']:20s} {status} - {c['description'][:40]}...")


def main():
    import argparse

    parser = argparse.ArgumentParser(description="AudioX JSON-driven generator")

    parser.add_argument(
        "--json", "-j",
        default="./assets/clip_prompts.json",
        help="Path to clip_prompts.json"
    )
    parser.add_argument(
        "--config",
        default="./model/config.json",
        help="Model config path"
    )
    parser.add_argument(
        "--ckpt",
        default="./model/model.ckpt",
        help="Model checkpoint path"
    )
    parser.add_argument(
        "--output", "-o",
        default="./outputs",
        help="Output directory"
    )
    parser.add_argument(
        "--clips", "-c",
        type=int,
        nargs="+",
        help="Clip IDs to generate (e.g., -c 1 6 31)"
    )
    parser.add_argument(
        "--setting", "-s",
        help="Generate all clips from a setting"
    )
    parser.add_argument(
        "--list", "-l",
        action="store_true",
        help="List all clips"
    )
    parser.add_argument(
        "--info", "-i",
        type=int,
        help="Show info for a specific clip"
    )
    parser.add_argument(
        "--cfg-scale",
        type=float,
        default=7.0,
        help="CFG scale (default: 7.0)"
    )
    parser.add_argument(
        "--steps",
        type=int,
        default=100,
        help="Diffusion steps (default: 100)"
    )
    parser.add_argument(
        "--no-video",
        action="store_true",
        help="Skip video merge, only save audio"
    )

    args = parser.parse_args()

    generator = AudioXGenerator(args.config, args.ckpt, args.json)

    if args.list:
        generator.list_clips(args.setting)
        return

    if args.info:
        info = generator.get_clip_info(args.info)
        if info:
            print(f"\n{'='*60}")
            print(f"Clip {args.info} Info")
            print(f"{'='*60}")
            print(f"Video: {info['clip']['video_file']}")
            print(f"Setting: {info['clip']['setting_id']}")
            print(f"Description: {info['clip']['description']}")
            print(f"\nFull Positive Prompt:")
            print(f"  {info['full_positive_prompt']}")
            print(f"\nFull Negative Prompt:")
            print(f"  {info['full_negative_prompt']}")
            print(f"\nGenerations: {len(info['clip'].get('generations', []))}")
        return

    if args.clips:
        generator.generate_clips(
            args.clips,
            output_dir=args.output,
            cfg_scale=args.cfg_scale,
            steps=args.steps,
            save_video=not args.no_video
        )
    elif args.setting:
        setting_clips = [c['clip_id'] for c in generator.data['clips']
                        if c['setting_id'] == args.setting]
        if setting_clips:
            generator.generate_clips(
                setting_clips,
                output_dir=args.output,
                cfg_scale=args.cfg_scale,
                steps=args.steps,
                save_video=not args.no_video
            )
        else:
            print(f"No clips found for setting: {args.setting}")
    else:
        print("Specify --clips or --setting to generate, or --list to see clips")


if __name__ == "__main__":
    main()
