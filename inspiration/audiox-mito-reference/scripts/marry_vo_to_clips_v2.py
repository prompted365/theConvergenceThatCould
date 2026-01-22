#!/usr/bin/env python3
"""
Marry VO cues to video clips with proper split handling
- Audio flows naturally across clip boundaries
- Split cues continue from where they left off in previous clip
- Holdovers are coherent across cuts
"""

import os
import json
import subprocess
from pathlib import Path
from typing import Dict, List, Optional, Tuple
from datetime import datetime
from dataclasses import dataclass

# Paths
SCRIPT_DIR = Path(__file__).parent
ASSETS_DIR = SCRIPT_DIR / "assets"
VIDEOS_DIR = ASSETS_DIR / "videos"
CUES_JSON = ASSETS_DIR / "mito_vo_cues_v2.json"

# Clip duration (seconds)
CLIP_DURATION = 5.0

# Audio mix levels (dB)
VO_LEVEL = 0
SFX_LEVEL = -12

# Target resolution
TARGET_WIDTH = 1920
TARGET_HEIGHT = 1080


@dataclass
class AudioSegment:
    """Represents a portion of audio to place in a clip"""
    cue_id: str
    source_file: Path
    source_start: float  # Where to start in source audio
    source_end: float    # Where to end in source audio
    clip_start: float    # Where to place in clip timeline
    duration: float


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
    """Trim audio to specific start and duration using WAV intermediate"""
    # Ensure valid duration
    if duration < 0.05:
        duration = 0.05

    # Use WAV intermediate to avoid mp3 encoder issues
    wav_output = output_path.with_suffix('.wav')

    cmd = [
        'ffmpeg', '-y', '-hide_banner', '-loglevel', 'error',
        '-i', str(input_path.absolute()),
        '-ss', str(start),
        '-t', str(duration),
        '-acodec', 'pcm_s16le', '-ar', '44100', '-ac', '2',
        str(wav_output.absolute())
    ]
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        print(f"         TRIM ERROR: {result.stderr}")
        raise Exception(f"Trim failed: {result.stderr[:200]}")

    # Convert to mp3
    cmd2 = [
        'ffmpeg', '-y', '-hide_banner', '-loglevel', 'error',
        '-i', str(wav_output.absolute()),
        '-c:a', 'libmp3lame', '-q:a', '2',
        str(output_path.absolute())
    ]
    result2 = subprocess.run(cmd2, capture_output=True, text=True)
    wav_output.unlink(missing_ok=True)

    if result2.returncode != 0:
        print(f"         ENCODE ERROR: {result2.stderr}")
        raise Exception(f"Encode failed: {result2.stderr[:200]}")

    if not output_path.exists():
        raise Exception(f"Trim produced no output: {output_path}")


def create_silence(duration: float, output_path: Path):
    """Create silent audio"""
    if duration < 0.01:
        duration = 0.01  # Minimum silence
    cmd = [
        'ffmpeg', '-y',
        '-f', 'lavfi',
        '-i', f'anullsrc=channel_layout=stereo:sample_rate=44100',
        '-t', str(duration),
        '-c:a', 'libmp3lame', '-q:a', '2',
        str(output_path.absolute())
    ]
    subprocess.run(cmd, capture_output=True, check=True)


def concat_audio(input_files: List[Path], output_path: Path):
    """Concatenate multiple audio files"""
    if len(input_files) == 1:
        subprocess.run(['cp', str(input_files[0]), str(output_path)], check=True)
        return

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


def mix_vo_sfx(vo_path: Path, sfx_path: Optional[Path], output_path: Path,
               target_duration: float, vo_level: float = 0, sfx_level: float = -12):
    """Mix VO and SFX, padding/trimming to target duration"""

    if sfx_path and sfx_path.exists():
        # Mix both tracks, trim to target duration
        cmd = [
            'ffmpeg', '-y',
            '-i', str(vo_path),
            '-i', str(sfx_path),
            '-filter_complex',
            f'[0:a]volume={vo_level}dB[vo];'
            f'[1:a]volume={sfx_level}dB[sfx];'
            f'[vo][sfx]amix=inputs=2:duration=longest[mixed];'
            f'[mixed]atrim=0:{target_duration},apad=whole_dur={target_duration}[out]',
            '-map', '[out]',
            '-c:a', 'libmp3lame', '-q:a', '2',
            str(output_path)
        ]
    else:
        # VO only, pad/trim to target duration
        cmd = [
            'ffmpeg', '-y',
            '-i', str(vo_path),
            '-af', f'atrim=0:{target_duration},apad=whole_dur={target_duration}',
            '-c:a', 'libmp3lame', '-q:a', '2',
            str(output_path)
        ]
    subprocess.run(cmd, capture_output=True, check=True)


def merge_audio_video(video_path: Path, audio_path: Path, output_path: Path):
    """Merge audio with video, scaling to consistent resolution"""
    scale_filter = (
        f"scale={TARGET_WIDTH}:{TARGET_HEIGHT}:force_original_aspect_ratio=decrease,"
        f"pad={TARGET_WIDTH}:{TARGET_HEIGHT}:(ow-iw)/2:(oh-ih)/2:black,"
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
        '-t', str(CLIP_DURATION),
        str(output_path)
    ]
    subprocess.run(cmd, capture_output=True, check=True)


def find_cue_audio(cue_id: str, cue_type: str, vo_dir: Path) -> Optional[Path]:
    """Find the audio file for a cue"""
    type_prefix = "onscreen" if "ONSCREEN" in cue_type else "vo"
    pattern = f"cue_{cue_id}_{type_prefix}_clip*.mp3"
    matches = list(vo_dir.glob(pattern))
    return matches[0] if matches else None


def build_clip_audio_map(cues: List[Dict], vo_dir: Path) -> Dict[int, List[AudioSegment]]:
    """
    Build a map of clip_id -> list of AudioSegments

    For each cue, calculate which portion plays in which clip.
    Split cues are divided at clip boundaries.
    """
    clip_audio = {}  # clip_id -> list of AudioSegments

    # Track cumulative audio placement per clip
    clip_timeline = {}  # clip_id -> current position in timeline

    # Track where we are in split cues
    split_cue_progress = {}  # cue_id -> seconds already used

    for cue in cues:
        cue_id = cue['cue_id']
        cue_type = cue['type']
        clip_start = cue['clip_id']
        clip_end = cue.get('clip_end', clip_start)

        # Find audio file
        audio_file = find_cue_audio(cue_id, cue_type, vo_dir)
        if not audio_file:
            print(f"      Warning: No audio for cue {cue_id}")
            continue

        audio_duration = get_audio_duration(audio_file)

        # Is this a split cue?
        is_split = clip_end > clip_start

        if not is_split:
            # Single clip cue - place at current timeline position
            if clip_start not in clip_timeline:
                clip_timeline[clip_start] = 0.0
            if clip_start not in clip_audio:
                clip_audio[clip_start] = []

            clip_pos = clip_timeline[clip_start]
            available = CLIP_DURATION - clip_pos
            use_duration = min(audio_duration, available)

            clip_audio[clip_start].append(AudioSegment(
                cue_id=cue_id,
                source_file=audio_file,
                source_start=0.0,
                source_end=use_duration,
                clip_start=clip_pos,
                duration=use_duration
            ))

            clip_timeline[clip_start] = clip_pos + use_duration

            # If audio exceeds clip, overflow to next clip
            if audio_duration > available and available > 0:
                overflow = audio_duration - available
                next_clip = clip_start + 1

                if next_clip not in clip_timeline:
                    clip_timeline[next_clip] = 0.0
                if next_clip not in clip_audio:
                    clip_audio[next_clip] = []

                clip_audio[next_clip].append(AudioSegment(
                    cue_id=cue_id,
                    source_file=audio_file,
                    source_start=available,
                    source_end=audio_duration,
                    clip_start=0.0,  # Start at beginning of next clip
                    duration=min(overflow, CLIP_DURATION)
                ))

                clip_timeline[next_clip] = min(overflow, CLIP_DURATION)
        else:
            # Split cue - distribute across clips
            # Calculate how much audio per clip (proportional to clip time available)
            total_clips = clip_end - clip_start + 1
            audio_used = 0.0

            for clip_idx in range(clip_start, clip_end + 1):
                if clip_idx not in clip_timeline:
                    clip_timeline[clip_idx] = 0.0
                if clip_idx not in clip_audio:
                    clip_audio[clip_idx] = []

                clip_pos = clip_timeline[clip_idx]
                available = CLIP_DURATION - clip_pos

                # How much audio remains?
                remaining_audio = audio_duration - audio_used

                if remaining_audio <= 0:
                    break

                # Use as much as fits in this clip
                use_duration = min(remaining_audio, available)

                if use_duration > 0.05:  # Skip tiny segments
                    clip_audio[clip_idx].append(AudioSegment(
                        cue_id=cue_id,
                        source_file=audio_file,
                        source_start=audio_used,
                        source_end=audio_used + use_duration,
                        clip_start=clip_pos,
                        duration=use_duration
                    ))

                    clip_timeline[clip_idx] = clip_pos + use_duration
                    audio_used += use_duration

    return clip_audio


def process_clip(clip_id: int, segments: List[AudioSegment],
                 sfx_dir: Optional[Path], output_dir: Path, temp_dir: Path) -> Dict:
    """Process a single clip with its audio segments"""

    video_path = VIDEOS_DIR / f'video_{clip_id:03d}.mp4'
    if not video_path.exists():
        return {'clip_id': clip_id, 'success': False, 'error': 'Video not found'}

    result = {
        'clip_id': clip_id,
        'segments': len(segments),
        'success': False
    }

    # Build audio track for this clip
    if segments:
        audio_parts = []
        current_time = 0.0

        for seg in sorted(segments, key=lambda s: s.clip_start):
            # Skip segments with no duration
            if seg.duration < 0.05:
                continue

            # Add silence gap if needed
            if seg.clip_start > current_time + 0.01:
                gap = seg.clip_start - current_time
                silence_file = temp_dir / f'clip{clip_id:03d}_silence_{len(audio_parts)}.mp3'
                create_silence(gap, silence_file)
                audio_parts.append(silence_file)
                current_time += gap

            # Trim and add audio segment
            seg_file = temp_dir / f'clip{clip_id:03d}_seg_{seg.cue_id}_{len(audio_parts)}.mp3'
            trim_audio(seg.source_file, seg_file, seg.source_start, seg.duration)
            audio_parts.append(seg_file)
            current_time += seg.duration

        # Pad to clip duration if needed
        if current_time < CLIP_DURATION:
            silence_file = temp_dir / f'clip{clip_id:03d}_pad.mp3'
            create_silence(CLIP_DURATION - current_time, silence_file)
            audio_parts.append(silence_file)

        # Concatenate all parts
        vo_combined = temp_dir / f'clip{clip_id:03d}_vo.mp3'
        concat_audio(audio_parts, vo_combined)
    else:
        # No VO - create silence
        vo_combined = temp_dir / f'clip{clip_id:03d}_vo.mp3'
        create_silence(CLIP_DURATION, vo_combined)

    # Find SFX
    sfx_file = None
    if sfx_dir:
        sfx_matches = list(sfx_dir.glob(f'clip_{clip_id:03d}_v*_*.wav'))
        if sfx_matches:
            sfx_file = sfx_matches[0]

    # Mix VO + SFX
    mixed_audio = temp_dir / f'clip{clip_id:03d}_mixed.mp3'
    mix_vo_sfx(vo_combined, sfx_file, mixed_audio, CLIP_DURATION, VO_LEVEL, SFX_LEVEL)

    # Merge with video
    output_path = output_dir / f'final_clip_{clip_id:03d}.mp4'
    merge_audio_video(video_path, mixed_audio, output_path)

    result['output'] = str(output_path)
    result['success'] = True
    result['has_sfx'] = sfx_file is not None

    return result


def main():
    import argparse

    parser = argparse.ArgumentParser(description='Marry VO to clips with proper splits')
    parser.add_argument('--vo-dir', type=str, required=True, help='VO audio directory')
    parser.add_argument('--sfx-dir', type=str, help='SFX audio directory')
    parser.add_argument('--output', '-o', type=str, default='./outputs/final_with_vo',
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
    print("MARRY VO TO CLIPS v2 - Coherent Splits")
    print(f"{'='*80}")
    print(f"VO Dir: {vo_dir}")
    print(f"SFX Dir: {sfx_dir}")
    print(f"Output: {output_dir}")
    print(f"Target: {TARGET_WIDTH}x{TARGET_HEIGHT} @ 24fps")
    print(f"Clip Duration: {CLIP_DURATION}s")

    # Load cues
    with open(CUES_JSON) as f:
        data = json.load(f)
    cues = data['cues']
    print(f"\nLoaded {len(cues)} cues")

    # Build clip -> audio segments map
    print("Building audio map with split handling...")
    clip_audio_map = build_clip_audio_map(cues, vo_dir)

    # Report splits
    for clip_id, segments in sorted(clip_audio_map.items()):
        if len(segments) > 1 or any(s.source_start > 0 for s in segments):
            seg_info = ', '.join([f"{s.cue_id}[{s.source_start:.1f}-{s.source_end:.1f}s]" for s in segments])
            print(f"   Clip {clip_id:02d}: {seg_info}")

    # Determine clips to process
    if args.clips:
        clips_to_process = args.clips
    else:
        clips_to_process = list(range(1, 42))

    print(f"\nProcessing {len(clips_to_process)} clips...")

    results = []
    for clip_id in clips_to_process:
        segments = clip_audio_map.get(clip_id, [])
        print(f"\n   Clip {clip_id:02d}: {len(segments)} segments")

        for seg in segments:
            print(f"      - {seg.cue_id}: {seg.source_start:.2f}s-{seg.source_end:.2f}s @ clip {seg.clip_start:.2f}s")

        result = process_clip(clip_id, segments, sfx_dir, output_dir, temp_dir)
        results.append(result)

        if result['success']:
            print(f"      ✅ {Path(result.get('output', '')).name}")
        else:
            print(f"      ❌ {result.get('error', 'Unknown error')}")

    # Cleanup
    import shutil
    shutil.rmtree(temp_dir, ignore_errors=True)

    # Save results
    results_file = output_dir / 'marry_results_v2.json'
    with open(results_file, 'w') as f:
        json.dump({
            'timestamp': datetime.now().isoformat(),
            'version': 'v2_coherent_splits',
            'clips_processed': len(results),
            'successful': sum(1 for r in results if r['success']),
            'results': results
        }, f, indent=2)

    successful = sum(1 for r in results if r['success'])
    print(f"\n{'='*80}")
    print(f"✅ COMPLETE: {successful}/{len(results)} clips processed")
    print(f"{'='*80}")


if __name__ == '__main__':
    main()
