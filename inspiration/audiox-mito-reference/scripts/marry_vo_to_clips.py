#!/usr/bin/env python3
"""
Marry VO cues to video clips with SFX
- Maps each cue to its target clip
- Handles holdovers (cues spanning multiple clips)
- Mixes VO with existing SFX audio
- Outputs final clips with synced audio
"""

import os
import json
import subprocess
from pathlib import Path
from typing import Dict, List, Optional
from datetime import datetime

# Paths
SCRIPT_DIR = Path(__file__).parent
ASSETS_DIR = SCRIPT_DIR / "assets"
VIDEOS_DIR = ASSETS_DIR / "videos"
CUES_JSON = ASSETS_DIR / "mito_vo_cues.json"

# Clip duration (seconds)
CLIP_DURATION = 5.0

# Audio mix levels (dB)
VO_LEVEL = 0      # VO at full
SFX_LEVEL = -12   # SFX ducked under VO


def get_audio_duration(audio_path: Path) -> float:
    """Get duration of audio file"""
    result = subprocess.run([
        'ffprobe', '-v', 'error',
        '-show_entries', 'format=duration',
        '-of', 'default=noprint_wrappers=1:nokey=1',
        str(audio_path)
    ], capture_output=True, text=True)
    return float(result.stdout.strip())


def trim_audio(input_path: Path, output_path: Path, start: float, duration: float):
    """Trim audio to specific start and duration"""
    cmd = [
        'ffmpeg', '-y',
        '-i', str(input_path),
        '-ss', str(start),
        '-t', str(duration),
        '-c:a', 'libmp3lame', '-q:a', '2',
        str(output_path)
    ]
    subprocess.run(cmd, capture_output=True, check=True)


def concat_audio(input_files: List[Path], output_path: Path):
    """Concatenate multiple audio files"""
    concat_file = output_path.parent / f'{output_path.stem}_concat.txt'
    with open(concat_file, 'w') as f:
        for audio in input_files:
            f.write(f"file '{audio.absolute()}'\n")

    cmd = [
        'ffmpeg', '-y',
        '-f', 'concat', '-safe', '0',
        '-i', str(concat_file),
        '-c:a', 'libmp3lame', '-q:a', '2',
        str(output_path)
    ]
    subprocess.run(cmd, capture_output=True, check=True)
    concat_file.unlink()


def create_silence(duration: float, output_path: Path):
    """Create silent audio"""
    cmd = [
        'ffmpeg', '-y',
        '-f', 'lavfi',
        '-i', f'anullsrc=channel_layout=stereo:sample_rate=44100',
        '-t', str(duration),
        '-c:a', 'libmp3lame', '-q:a', '2',
        str(output_path)
    ]
    subprocess.run(cmd, capture_output=True, check=True)


def mix_audio(vo_path: Path, sfx_path: Optional[Path], output_path: Path,
              vo_level: float = 0, sfx_level: float = -12):
    """Mix VO and SFX audio tracks"""
    if sfx_path and sfx_path.exists():
        # Mix both tracks
        cmd = [
            'ffmpeg', '-y',
            '-i', str(vo_path),
            '-i', str(sfx_path),
            '-filter_complex',
            f'[0:a]volume={vo_level}dB[vo];[1:a]volume={sfx_level}dB[sfx];[vo][sfx]amix=inputs=2:duration=longest',
            '-c:a', 'libmp3lame', '-q:a', '2',
            str(output_path)
        ]
    else:
        # VO only
        cmd = [
            'ffmpeg', '-y',
            '-i', str(vo_path),
            '-c:a', 'libmp3lame', '-q:a', '2',
            str(output_path)
        ]
    subprocess.run(cmd, capture_output=True, check=True)


def merge_audio_video(video_path: Path, audio_path: Path, output_path: Path,
                      target_width: int = 1920, target_height: int = 1080):
    """Merge audio track with video, scaling to consistent resolution with letterbox"""
    # Scale to target while maintaining aspect ratio, pad with black bars
    scale_filter = (
        f"scale={target_width}:{target_height}:force_original_aspect_ratio=decrease,"
        f"pad={target_width}:{target_height}:(ow-iw)/2:(oh-ih)/2:black,"
        f"setsar=1"
    )

    cmd = [
        'ffmpeg', '-y',
        '-i', str(video_path),
        '-i', str(audio_path),
        '-vf', scale_filter,
        '-c:v', 'libx264', '-preset', 'fast', '-crf', '18',
        '-r', '24',
        '-c:a', 'aac', '-b:a', '192k',
        '-map', '0:v:0', '-map', '1:a:0',
        '-shortest',
        str(output_path)
    ]
    subprocess.run(cmd, capture_output=True, check=True)


def build_clip_cue_map(cues: List[Dict]) -> Dict[int, List[Dict]]:
    """Build mapping of clip_id to list of cues"""
    clip_map = {}

    for cue in cues:
        clip_id = cue['clip_id']
        clip_end = cue.get('clip_end', clip_id)

        # Add cue to all clips it spans
        for c in range(clip_id, clip_end + 1):
            if c not in clip_map:
                clip_map[c] = []
            clip_map[c].append(cue)

    return clip_map


def process_clip(clip_id: int, cues: List[Dict], vo_dir: Path, sfx_dir: Optional[Path],
                 output_dir: Path, temp_dir: Path) -> Dict:
    """Process a single clip - marry VO cues to video"""

    video_path = VIDEOS_DIR / f'video_{clip_id:03d}.mp4'
    if not video_path.exists():
        return {'clip_id': clip_id, 'success': False, 'error': 'Video not found'}

    result = {
        'clip_id': clip_id,
        'video': str(video_path),
        'cues': [],
        'success': False
    }

    # Get video duration
    video_duration = CLIP_DURATION

    # Find VO audio files for this clip's cues
    vo_segments = []
    current_time = 0.0

    for cue in sorted(cues, key=lambda x: x.get('start_time', 0)):
        cue_id = cue['cue_id']
        cue_type = cue['type']

        # Find the audio file
        type_prefix = "onscreen" if "ONSCREEN" in cue_type else "vo"
        pattern = f"cue_{cue_id}_{type_prefix}_clip*.mp3"

        matching_files = list(vo_dir.glob(pattern))
        if not matching_files:
            print(f"      Warning: No audio file for cue {cue_id}")
            continue

        vo_file = matching_files[0]
        vo_duration = get_audio_duration(vo_file)

        # Check if this is a split cue
        is_split = 'clip_end' in cue and cue['clip_end'] != cue['clip_id']

        if is_split:
            # Calculate which portion of the cue goes to this clip
            cue_start_clip = cue['clip_id']
            cue_end_clip = cue['clip_end']
            total_clips = cue_end_clip - cue_start_clip + 1
            portion_per_clip = vo_duration / total_clips

            clip_index = clip_id - cue_start_clip
            trim_start = clip_index * portion_per_clip
            trim_duration = min(portion_per_clip, video_duration - current_time)

            # Trim the audio
            trimmed_file = temp_dir / f'clip{clip_id:03d}_cue{cue_id}_trimmed.mp3'
            trim_audio(vo_file, trimmed_file, trim_start, trim_duration)

            vo_segments.append({
                'file': trimmed_file,
                'start': current_time,
                'duration': trim_duration,
                'cue_id': cue_id,
                'split': True
            })
            current_time += trim_duration
        else:
            # Full cue, but trim if it exceeds clip duration
            available_time = video_duration - current_time
            use_duration = min(vo_duration, available_time)

            if use_duration < vo_duration:
                # Need to trim
                trimmed_file = temp_dir / f'clip{clip_id:03d}_cue{cue_id}_trimmed.mp3'
                trim_audio(vo_file, trimmed_file, 0, use_duration)
                vo_segments.append({
                    'file': trimmed_file,
                    'start': current_time,
                    'duration': use_duration,
                    'cue_id': cue_id,
                    'trimmed': True
                })
            else:
                vo_segments.append({
                    'file': vo_file,
                    'start': current_time,
                    'duration': vo_duration,
                    'cue_id': cue_id
                })
            current_time += use_duration

        result['cues'].append({
            'cue_id': cue_id,
            'duration': vo_segments[-1]['duration']
        })

    if not vo_segments:
        # No VO for this clip, just copy video or use SFX only
        sfx_file = sfx_dir / f'clip_{clip_id:03d}_v1_*.wav' if sfx_dir else None
        sfx_matches = list(sfx_dir.glob(f'clip_{clip_id:03d}_v1_*.wav')) if sfx_dir else []

        if sfx_matches:
            output_path = output_dir / f'final_clip_{clip_id:03d}.mp4'
            merge_audio_video(video_path, sfx_matches[0], output_path)
            result['output'] = str(output_path)
            result['success'] = True
            result['note'] = 'SFX only, no VO'
        else:
            # Just copy video
            output_path = output_dir / f'final_clip_{clip_id:03d}.mp4'
            subprocess.run(['cp', str(video_path), str(output_path)], check=True)
            result['output'] = str(output_path)
            result['success'] = True
            result['note'] = 'No audio'
        return result

    # Concatenate VO segments
    if len(vo_segments) == 1:
        vo_combined = vo_segments[0]['file']
    else:
        vo_combined = temp_dir / f'clip{clip_id:03d}_vo_combined.mp3'
        concat_audio([s['file'] for s in vo_segments], vo_combined)

    # Pad VO to match video duration if needed
    vo_final_duration = get_audio_duration(vo_combined)
    if vo_final_duration < video_duration:
        # Add silence padding
        silence_file = temp_dir / f'clip{clip_id:03d}_silence.mp3'
        create_silence(video_duration - vo_final_duration, silence_file)

        vo_padded = temp_dir / f'clip{clip_id:03d}_vo_padded.mp3'
        concat_audio([vo_combined, silence_file], vo_padded)
        vo_combined = vo_padded

    # Find SFX audio
    sfx_matches = list(sfx_dir.glob(f'clip_{clip_id:03d}_v1_*.wav')) if sfx_dir else []
    sfx_file = sfx_matches[0] if sfx_matches else None

    # Mix VO + SFX
    mixed_audio = temp_dir / f'clip{clip_id:03d}_mixed.mp3'
    mix_audio(vo_combined, sfx_file, mixed_audio, VO_LEVEL, SFX_LEVEL)

    # Merge with video
    output_path = output_dir / f'final_clip_{clip_id:03d}.mp4'
    merge_audio_video(video_path, mixed_audio, output_path)

    result['output'] = str(output_path)
    result['success'] = True

    return result


def main():
    import argparse

    parser = argparse.ArgumentParser(description='Marry VO cues to video clips')
    parser.add_argument('--vo-dir', type=str, required=True, help='VO audio directory')
    parser.add_argument('--sfx-dir', type=str, help='SFX audio directory (optional)')
    parser.add_argument('--output', '-o', type=str, default='./outputs/final_clips',
                       help='Output directory')
    parser.add_argument('--clips', type=int, nargs='+', help='Specific clips to process')

    args = parser.parse_args()

    vo_dir = Path(args.vo_dir)
    sfx_dir = Path(args.sfx_dir) if args.sfx_dir else None
    output_dir = Path(args.output)
    output_dir.mkdir(parents=True, exist_ok=True)

    temp_dir = output_dir / 'temp'
    temp_dir.mkdir(exist_ok=True)

    print(f"\n{'='*80}")
    print("MARRY VO TO VIDEO CLIPS")
    print(f"{'='*80}")
    print(f"VO Dir: {vo_dir}")
    print(f"SFX Dir: {sfx_dir}")
    print(f"Output: {output_dir}")

    # Load manifest
    manifest_file = vo_dir / 'manifest.json'
    if manifest_file.exists():
        with open(manifest_file) as f:
            manifest = json.load(f)
        cues = manifest['cues']
    else:
        # Load from main cues JSON
        with open(CUES_JSON) as f:
            data = json.load(f)
        cues = data['cues']

    print(f"Loaded {len(cues)} cues")

    # Build clip-to-cue mapping
    clip_map = build_clip_cue_map(cues)
    print(f"Clips with cues: {sorted(clip_map.keys())}")

    # Determine which clips to process
    if args.clips:
        clips_to_process = args.clips
    else:
        clips_to_process = list(range(1, 42))  # All 41 clips

    print(f"\nProcessing {len(clips_to_process)} clips...")

    results = []
    for clip_id in clips_to_process:
        clip_cues = clip_map.get(clip_id, [])
        print(f"\n   Clip {clip_id:02d}: {len(clip_cues)} cues")

        result = process_clip(clip_id, clip_cues, vo_dir, sfx_dir, output_dir, temp_dir)
        results.append(result)

        if result['success']:
            print(f"      ✅ {Path(result.get('output', '')).name}")
        else:
            print(f"      ❌ {result.get('error', 'Unknown error')}")

    # Cleanup temp
    import shutil
    shutil.rmtree(temp_dir, ignore_errors=True)

    # Save results
    results_file = output_dir / 'marry_results.json'
    with open(results_file, 'w') as f:
        json.dump({
            'timestamp': datetime.now().isoformat(),
            'vo_dir': str(vo_dir),
            'sfx_dir': str(sfx_dir) if sfx_dir else None,
            'clips_processed': len(results),
            'successful': sum(1 for r in results if r['success']),
            'results': results
        }, f, indent=2)

    successful = sum(1 for r in results if r['success'])
    print(f"\n{'='*80}")
    print(f"✅ COMPLETE: {successful}/{len(results)} clips processed")
    print(f"Output: {output_dir}")
    print(f"Results: {results_file}")
    print(f"{'='*80}")


if __name__ == '__main__':
    main()
