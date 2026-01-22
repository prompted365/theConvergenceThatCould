#!/usr/bin/env python3
"""
Create Spanish Production
=========================
Builds the Spanish version of the Mito video using:
- Layer 1 SFX (from full_run)
- Spanish VO (duration-matched)
- Layer 2 SFX (from production/layer2)
- Source videos (silent)
"""

import subprocess
import json
from pathlib import Path
from datetime import datetime

# Paths
BASE_DIR = Path("/Volumes/T7 Shield/audioXWorkBench/AudioX")
ASSETS_DIR = BASE_DIR / "assets"
OUTPUTS_DIR = BASE_DIR / "outputs"

# Input directories
VIDEOS_DIR = ASSETS_DIR / "videos"
LAYER1_DIR = OUTPUTS_DIR / "full_run"
LAYER2_DIR = OUTPUTS_DIR / "production" / "layer2"
ES_VO_DIR = OUTPUTS_DIR / "production_es_es" / "vo" / "matched"
ES_CUE_SHEET = OUTPUTS_DIR / "production_es_es" / "mito_vo_cues_es_es.json"

# English reference (for exact timing)
EN_FINAL_DIR = OUTPUTS_DIR / "final_with_vo_v2"

# Output directory
ES_OUTPUT_DIR = OUTPUTS_DIR / "production_es_es"
ES_MIXED_DIR = ES_OUTPUT_DIR / "mixed"
ES_FINAL_DIR = ES_OUTPUT_DIR / "final"

# Target resolution
TARGET_WIDTH = 1920
TARGET_HEIGHT = 1080

# Mix levels - boost Spanish VO for clarity
LAYER1_DB = -6.0   # Lower SFX bed
VO_DB = 3.0        # Boost VO for clarity
LAYER2_DB = -9.0   # Lower Layer 2 further

# Zone crossfades
ZONES = {
    "OPENER": {"clips": [1, 2], "crossfade_in": 0},
    "WASTELAND": {"clips": list(range(3, 14)), "crossfade_in": 100},
    "MODERN_WORLD": {"clips": list(range(14, 23)), "crossfade_in": 100},
    "EESYSTEM": {"clips": list(range(23, 42)), "crossfade_in": 100}
}
SAME_ZONE_CROSSFADE_MS = 250


def get_clip_zone(clip_id: int) -> str:
    for zone, info in ZONES.items():
        if clip_id in info["clips"]:
            return zone
    return "EESYSTEM"


def get_crossfade_ms(clip_id: int) -> int:
    if clip_id == 1:
        return 0
    current_zone = get_clip_zone(clip_id)
    prev_zone = get_clip_zone(clip_id - 1)
    if current_zone != prev_zone:
        return ZONES[current_zone].get("crossfade_in", 100)
    return SAME_ZONE_CROSSFADE_MS


def find_layer1_wav(clip_id: int) -> Path:
    """Find Layer 1 SFX WAV for a clip."""
    pattern = f"clip_{clip_id:03d}_*.wav"
    matches = list(LAYER1_DIR.glob(pattern))
    if matches:
        # Return the one with highest version number
        return sorted(matches)[-1]
    return None


def find_vo_files_for_clip(clip_id: int, cue_sheet: dict) -> list:
    """Find all Spanish VO files for a clip."""
    vo_files = []
    for cue in cue_sheet['cues']:
        if cue['clip_id'] == clip_id:
            cue_id = cue['cue_id']
            cue_type = "onscreen" if cue_id.startswith("1.") else "vo"
            filename = f"cue_{cue_id}_{cue_type}_clip{clip_id:02d}.mp3"
            vo_path = ES_VO_DIR / filename
            if vo_path.exists():
                vo_files.append({
                    'path': vo_path,
                    'cue_id': cue_id,
                    'start_time': cue.get('start_time', 0) % 5  # Offset within clip
                })
    return vo_files


def get_audio_duration(path: Path) -> float:
    """Get duration of audio file."""
    cmd = ['ffprobe', '-v', 'error', '-show_entries', 'format=duration',
           '-of', 'csv=p=0', str(path)]
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode == 0:
        return float(result.stdout.strip())
    return 0.0


def mix_clip_audio(clip_id: int, cue_sheet: dict) -> Path:
    """Mix Layer 1 + Spanish VO + Layer 2 for a single clip."""
    output_path = ES_MIXED_DIR / f"mixed_clip_{clip_id:03d}.wav"

    # Get inputs
    layer1_path = find_layer1_wav(clip_id)
    layer2_path = LAYER2_DIR / f"layer2_clip_{clip_id:03d}.wav"
    vo_files = find_vo_files_for_clip(clip_id, cue_sheet)

    if not layer1_path or not layer1_path.exists():
        print(f"  WARNING: No Layer 1 SFX for clip {clip_id}")
        return None

    if not layer2_path.exists():
        print(f"  WARNING: No Layer 2 SFX for clip {clip_id}")
        layer2_path = None

    # Build ffmpeg filter
    inputs = ['-i', str(layer1_path)]
    filter_parts = []

    # Layer 1 with volume adjustment
    filter_parts.append(f"[0:a]volume={LAYER1_DB}dB[layer1]")

    # Add Layer 2 if available
    if layer2_path:
        inputs.extend(['-i', str(layer2_path)])
        filter_parts.append(f"[1:a]volume={LAYER2_DB}dB[layer2]")
        mix_inputs = "[layer1][layer2]"
        input_count = 2
    else:
        mix_inputs = "[layer1]"
        input_count = 1

    # Add VO files
    vo_mix_labels = []
    for i, vo_info in enumerate(vo_files):
        vo_idx = input_count + i
        inputs.extend(['-i', str(vo_info['path'])])
        # VO at specified offset and volume
        filter_parts.append(f"[{vo_idx}:a]adelay=0|0,volume={VO_DB}dB[vo{i}]")
        vo_mix_labels.append(f"[vo{i}]")

    # Mix all together
    if layer2_path:
        # Mix layer1 + layer2 first
        filter_parts.append(f"{mix_inputs}amix=inputs=2:duration=first[sfx]")
        final_mix_label = "[sfx]"
    else:
        final_mix_label = "[layer1]"

    # Add VO to the mix
    if vo_mix_labels:
        all_inputs = final_mix_label + "".join(vo_mix_labels)
        total_inputs = 1 + len(vo_mix_labels)
        filter_parts.append(f"{all_inputs}amix=inputs={total_inputs}:duration=first[premix]")
        # Apply loudness normalization for consistent volume
        filter_parts.append("[premix]loudnorm=I=-16:TP=-1.5:LRA=11[out]")
        output_label = "[out]"
    else:
        output_label = final_mix_label

    # Build final filter
    filter_complex = ";".join(filter_parts)

    # Run ffmpeg
    cmd = ['ffmpeg', '-y'] + inputs + [
        '-filter_complex', filter_complex,
        '-map', output_label,
        '-c:a', 'pcm_s16le',
        str(output_path)
    ]

    result = subprocess.run(cmd, capture_output=True)
    if result.returncode != 0:
        print(f"  ERROR mixing clip {clip_id}: {result.stderr.decode()[:200]}")
        return None

    return output_path


def get_english_clip_duration(clip_id: int) -> float:
    """Get exact duration of English clip for timing reference."""
    en_clip = EN_FINAL_DIR / f"final_clip_{clip_id:03d}.mp4"
    if en_clip.exists():
        return get_audio_duration(en_clip)
    return 5.0  # Default to 5s


def marry_video_audio(clip_id: int, mixed_audio: Path) -> Path:
    """Marry video with mixed audio, normalized to 1920x1080 using fill/crop."""
    video_path = VIDEOS_DIR / f"video_{clip_id:03d}.mp4"
    output_path = ES_FINAL_DIR / f"clip_{clip_id:03d}_es.mp4"

    if not video_path.exists():
        print(f"  ERROR: Video not found: {video_path}")
        return None

    # Get English clip duration for exact timing match
    target_duration = get_english_clip_duration(clip_id)

    # Fill/crop filter: scale up to cover target, crop from center
    # force_original_aspect_ratio=increase scales until BOTH dimensions >= target
    # Then crop to exact size from center
    video_filter = (
        f"scale={TARGET_WIDTH}:{TARGET_HEIGHT}:force_original_aspect_ratio=increase,"
        f"crop={TARGET_WIDTH}:{TARGET_HEIGHT},"
        f"setsar=1"
    )

    cmd = [
        'ffmpeg', '-y',
        '-i', str(video_path),
        '-i', str(mixed_audio),
        '-vf', video_filter,
        '-t', str(target_duration),  # Trim to exact English duration
        '-c:v', 'libx264', '-preset', 'fast', '-crf', '18',
        '-r', '24',  # Consistent framerate
        '-c:a', 'aac', '-b:a', '192k',
        '-shortest',
        str(output_path)
    ]

    result = subprocess.run(cmd, capture_output=True)
    if result.returncode != 0:
        print(f"  ERROR marrying clip {clip_id}: {result.stderr.decode()[:200]}")
        return None

    return output_path


def stitch_final_video(clip_paths: list) -> Path:
    """Stitch all clips into final video with zone-aware crossfades."""
    output_path = ES_FINAL_DIR / "EESystem_Mito_ES_FINAL.mp4"
    concat_list = ES_OUTPUT_DIR / "concat_list.txt"

    # Write concat list
    with open(concat_list, 'w') as f:
        for path in clip_paths:
            if path and path.exists():
                f.write(f"file '{path}'\n")

    # Simple concat first (crossfade is complex with re-encoding)
    cmd = [
        'ffmpeg', '-y',
        '-f', 'concat', '-safe', '0',
        '-i', str(concat_list),
        '-c:v', 'libx264', '-preset', 'fast', '-crf', '18',
        '-c:a', 'aac', '-b:a', '192k',
        str(output_path)
    ]

    result = subprocess.run(cmd, capture_output=True)
    if result.returncode != 0:
        print(f"ERROR stitching: {result.stderr.decode()[:500]}")
        return None

    return output_path


def main():
    print("="*70)
    print("SPANISH PRODUCTION BUILD")
    print(f"Started: {datetime.now().isoformat()}")
    print("="*70)

    # Create output directories
    ES_MIXED_DIR.mkdir(parents=True, exist_ok=True)
    ES_FINAL_DIR.mkdir(parents=True, exist_ok=True)

    # Load cue sheet
    print("\n[1/4] Loading Spanish cue sheet...")
    with open(ES_CUE_SHEET) as f:
        cue_sheet = json.load(f)
    print(f"  Loaded {len(cue_sheet['cues'])} cues")

    # Step 2: Mix audio for each clip
    print("\n[2/4] Mixing audio (Layer1 + Spanish VO + Layer2)...")
    mixed_clips = {}
    for clip_id in range(1, 42):
        print(f"  Clip {clip_id:03d}...", end=" ")
        mixed_path = mix_clip_audio(clip_id, cue_sheet)
        if mixed_path:
            mixed_clips[clip_id] = mixed_path
            print("OK")
        else:
            print("FAILED")

    print(f"  Mixed {len(mixed_clips)}/41 clips")

    # Step 3: Marry video with audio
    print("\n[3/4] Marrying video with audio...")
    final_clips = []
    for clip_id in range(1, 42):
        if clip_id in mixed_clips:
            print(f"  Clip {clip_id:03d}...", end=" ")
            final_path = marry_video_audio(clip_id, mixed_clips[clip_id])
            if final_path:
                final_clips.append(final_path)
                print("OK")
            else:
                print("FAILED")

    print(f"  Created {len(final_clips)}/41 final clips")

    # Step 4: Stitch final video
    print("\n[4/4] Stitching final video...")
    final_video = stitch_final_video(final_clips)

    if final_video and final_video.exists():
        # Get duration
        duration = get_audio_duration(final_video)
        size_mb = final_video.stat().st_size / (1024 * 1024)

        print(f"\n{'='*70}")
        print("SPANISH PRODUCTION COMPLETE")
        print(f"{'='*70}")
        print(f"Final video: {final_video}")
        print(f"Duration: {duration:.2f}s ({duration/60:.2f} min)")
        print(f"Size: {size_mb:.1f} MB")
        print(f"Individual clips: {ES_FINAL_DIR}")
    else:
        print("\nERROR: Final video creation failed")


if __name__ == '__main__':
    main()
