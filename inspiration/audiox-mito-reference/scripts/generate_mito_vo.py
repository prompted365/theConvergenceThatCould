#!/usr/bin/env python3
"""
Generate Mito Voiceover Audio using ElevenLabs TTS
Reads mito_vo_cues.json and generates audio files for each cue.

Usage:
    python3 generate_mito_vo.py --test          # First 5 cues only (~$0.50)
    python3 generate_mito_vo.py --full          # All cues (~$8.00)
    python3 generate_mito_vo.py --cue 1.1       # Single cue
    python3 generate_mito_vo.py --clip 15       # All cues for clip 15
"""

import os
import json
import argparse
import subprocess
from pathlib import Path
from typing import List, Dict, Optional
from datetime import datetime
from dotenv import load_dotenv

load_dotenv()

# Paths
SCRIPT_DIR = Path(__file__).parent
ASSETS_DIR = SCRIPT_DIR / "assets"
CUES_JSON = ASSETS_DIR / "mito_vo_cues.json"
OUTPUT_DIR = SCRIPT_DIR / "outputs" / "mito_vo"

# Voice config (from cues JSON, can be overridden)
DEFAULT_VOICE_ID = "qx8DBkEGDnCiqnIEMqei"  # Mito Voice Test
ALT_VOICE_ID = "wtQQHWfMy9WeIYuth5ga"      # Previous voice
MODEL_ID = "eleven_multilingual_v2"


def load_cues() -> Dict:
    """Load cue sheet JSON"""
    with open(CUES_JSON, 'r') as f:
        return json.load(f)


def generate_audio_segment(client, text: str, voice_id: str, output_file: Path, speed: float = 0.85) -> Dict:
    """Generate audio for a single cue with timing data"""
    import base64

    print(f"      Generating: \"{text[:60]}...\"" if len(text) > 60 else f"      Generating: \"{text}\"")

    response = client.text_to_speech.convert_with_timestamps(
        voice_id=voice_id,
        text=text,
        model_id=MODEL_ID,
        output_format="mp3_44100_128",
        voice_settings={
            "stability": 0.4,           # Lower = more emotional range
            "similarity_boost": 0.75,
            "style": 0.5,               # Amplify character style
            "speed": speed              # 0.85 = 15% slower
        }
    )

    # Decode and save
    audio_data = base64.b64decode(response.audio_base_64)
    with open(output_file, 'wb') as f:
        f.write(audio_data)

    # Get duration
    word_count = len(text.split())
    if response.alignment and response.alignment.character_end_times_seconds:
        duration = response.alignment.character_end_times_seconds[-1]
    else:
        result = subprocess.run([
            'ffprobe', '-v', 'error',
            '-show_entries', 'format=duration',
            '-of', 'default=noprint_wrappers=1:nokey=1',
            str(output_file)
        ], capture_output=True, text=True)
        duration = float(result.stdout.strip())

    return {
        'file': str(output_file),
        'duration': duration,
        'word_count': word_count,
        'wpm': (word_count / duration) * 60 if duration > 0 else 0
    }


def create_silence(duration_seconds: float, output_file: Path):
    """Create silent audio file"""
    cmd = [
        'ffmpeg',
        '-f', 'lavfi',
        '-i', f'anullsrc=channel_layout=stereo:sample_rate=44100',
        '-t', str(duration_seconds),
        '-c:a', 'libmp3lame',
        '-q:a', '2',
        '-y',
        str(output_file)
    ]
    subprocess.run(cmd, capture_output=True, check=True)


def stitch_with_timing(segment_files: List[Dict], output_file: Path):
    """Stitch audio segments with timing gaps preserved"""
    temp_dir = output_file.parent / 'temp_stitch'
    temp_dir.mkdir(exist_ok=True)

    concat_file = temp_dir / 'concat.txt'

    with open(concat_file, 'w') as f:
        for i, seg in enumerate(segment_files):
            f.write(f"file '{seg['file']}'\n")

            # Add gap before next segment if needed
            if i < len(segment_files) - 1:
                next_seg = segment_files[i + 1]
                gap = next_seg['start_time'] - seg['end_time']

                if gap > 0.05:  # More than 50ms gap
                    silence_file = temp_dir / f'silence_{i:03d}.mp3'
                    create_silence(gap, silence_file)
                    f.write(f"file '{silence_file}'\n")

    cmd = [
        'ffmpeg',
        '-f', 'concat',
        '-safe', '0',
        '-i', str(concat_file),
        '-c:a', 'libmp3lame',
        '-q:a', '2',
        '-y',
        str(output_file)
    ]

    result = subprocess.run(cmd, capture_output=True, text=True)

    if result.returncode != 0:
        raise Exception(f"FFmpeg stitch failed: {result.stderr[:500]}")

    # Cleanup
    import shutil
    shutil.rmtree(temp_dir)


def generate_cues(cues: List[Dict], voice_id: str, output_dir: Path) -> List[Dict]:
    """Generate audio for a list of cues"""
    from elevenlabs.client import ElevenLabs

    api_key = os.getenv('ELEVENLABS_API_KEY')
    if not api_key:
        raise ValueError("ELEVENLABS_API_KEY not found in environment")

    client = ElevenLabs(api_key=api_key)

    output_dir.mkdir(parents=True, exist_ok=True)
    results = []

    for i, cue in enumerate(cues):
        cue_id = cue['cue_id']
        clip_id = cue['clip_id']
        cue_type = cue['type']
        text = cue['text']

        print(f"\n   [{i+1}/{len(cues)}] Cue {cue_id} (Clip {clip_id}, {cue_type})")

        # Output filename
        type_prefix = "onscreen" if "ONSCREEN" in cue_type else "vo"
        output_file = output_dir / f"cue_{cue_id}_{type_prefix}_clip{clip_id:02d}.mp3"

        try:
            result = generate_audio_segment(client, text, voice_id, output_file)
            result.update({
                'cue_id': cue_id,
                'clip_id': clip_id,
                'type': cue_type,
                'start_time': cue['start_time'],
                'end_time': cue['end_time'],
                'text': text
            })
            results.append(result)

            print(f"      Duration: {result['duration']:.2f}s, WPM: {result['wpm']:.1f}")

        except Exception as e:
            print(f"      ERROR: {e}")
            raise

    return results


def main():
    parser = argparse.ArgumentParser(description='Generate Mito voiceover audio')
    parser.add_argument('--test', action='store_true', help='Test mode: first 5 cues only')
    parser.add_argument('--full', action='store_true', help='Full generation: all cues')
    parser.add_argument('--cue', type=str, help='Generate specific cue by ID (e.g., 1.1)')
    parser.add_argument('--clip', type=int, help='Generate all cues for a specific clip')
    parser.add_argument('--voice', choices=['mito', 'callum'], default='mito',
                       help='Voice to use (default: mito - Chance/MartyMcFly energy)')
    parser.add_argument('--stitch', action='store_true', help='Stitch all generated audio into one file')

    args = parser.parse_args()

    if not any([args.test, args.full, args.cue, args.clip]):
        print("❌ Must specify one mode: --test, --full, --cue, or --clip")
        print("\n📋 Usage examples:")
        print("   python3 generate_mito_vo.py --test              # First 5 cues (~$0.50)")
        print("   python3 generate_mito_vo.py --full              # All cues (~$8.00)")
        print("   python3 generate_mito_vo.py --cue 1.1           # Single cue")
        print("   python3 generate_mito_vo.py --clip 15           # All cues for clip 15")
        print("   python3 generate_mito_vo.py --full --stitch     # Generate all + stitch")
        return 1

    # Load cue sheet
    print(f"\n{'='*80}")
    print("MITO VOICEOVER GENERATION")
    print(f"{'='*80}")

    data = load_cues()
    all_cues = data['cues']

    print(f"\n📄 Loaded {len(all_cues)} cues from {CUES_JSON.name}")

    # Select voice
    voice_id = DEFAULT_VOICE_ID if args.voice == 'mito' else ALT_VOICE_ID
    voice_name = "Mito Voice" if args.voice == 'mito' else "Backup Voice"

    print(f"🎙️  Voice: {voice_name} ({voice_id})")

    # Filter cues based on mode
    if args.cue:
        cues = [c for c in all_cues if c['cue_id'] == args.cue]
        if not cues:
            print(f"❌ Cue {args.cue} not found")
            return 1
        mode = f"cue_{args.cue}"
    elif args.clip:
        cues = [c for c in all_cues if c['clip_id'] == args.clip]
        if not cues:
            print(f"❌ No cues found for clip {args.clip}")
            return 1
        mode = f"clip_{args.clip:02d}"
    elif args.test:
        cues = all_cues[:5]
        mode = "test"
    else:  # full
        cues = all_cues
        mode = "full"

    print(f"📊 Generating {len(cues)} cues ({mode} mode)")

    # Estimate cost (~$0.15 per 1000 chars)
    total_chars = sum(len(c['text']) for c in cues)
    est_cost = (total_chars / 1000) * 0.15
    print(f"💰 Estimated cost: ${est_cost:.2f} ({total_chars} characters)")

    # Output directory
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    output_dir = OUTPUT_DIR / f"{mode}_{timestamp}"

    print(f"📁 Output: {output_dir}")

    # Generate
    print(f"\n🎬 Generating audio...")

    try:
        results = generate_cues(cues, voice_id, output_dir)

        # Save results manifest
        manifest = {
            'generated': timestamp,
            'mode': mode,
            'voice_id': voice_id,
            'voice_name': voice_name,
            'total_cues': len(results),
            'total_duration': sum(r['duration'] for r in results),
            'cues': results
        }

        manifest_file = output_dir / 'manifest.json'
        with open(manifest_file, 'w') as f:
            json.dump(manifest, f, indent=2)

        print(f"\n✅ GENERATION COMPLETE!")
        print(f"   Cues generated: {len(results)}")
        print(f"   Total duration: {manifest['total_duration']:.1f}s")
        print(f"   Output: {output_dir}")
        print(f"   Manifest: {manifest_file.name}")

        # Stitch if requested
        if args.stitch and len(results) > 1:
            print(f"\n🔗 Stitching audio...")

            stitch_input = []
            for r in sorted(results, key=lambda x: x['start_time']):
                stitch_input.append({
                    'file': r['file'],
                    'start_time': r['start_time'],
                    'end_time': r['start_time'] + r['duration']
                })

            stitched_file = output_dir / f'mito_vo_{mode}_stitched.mp3'
            stitch_with_timing(stitch_input, stitched_file)

            print(f"   ✅ Stitched: {stitched_file.name}")

        # Playback hint
        if results:
            first_file = results[0]['file']
            print(f"\n🎧 Listen:")
            print(f"   afplay \"{first_file}\"")

        return 0

    except Exception as e:
        print(f"\n❌ Generation failed: {e}")
        import traceback
        traceback.print_exc()
        return 1


if __name__ == '__main__':
    exit(main())
