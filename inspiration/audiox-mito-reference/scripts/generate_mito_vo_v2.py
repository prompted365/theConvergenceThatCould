#!/usr/bin/env python3
"""
Generate Mito Voiceover Audio v2 - Zone-Based Emotional Settings
Reads mito_vo_cues_v2.json with emotional zones and per-cue direction.

Emotional Zones:
  - OPENER: Matter of fact, grateful (clips 1-2)
  - WASTELAND: Dread building to wonder (clips 3-13)
  - MODERN_WORLD: Animated, educational urgency (clips 14-22)
  - EESYSTEM: Excited, warm, hopeful (clips 23-41)

Usage:
    python3 generate_mito_vo_v2.py --test          # First 5 cues only
    python3 generate_mito_vo_v2.py --full          # All cues
    python3 generate_mito_vo_v2.py --cue 1.1       # Single cue
    python3 generate_mito_vo_v2.py --zone WASTELAND # All cues in zone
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
CUES_JSON = ASSETS_DIR / "mito_vo_cues_v2.json"
OUTPUT_DIR = SCRIPT_DIR / "outputs" / "mito_vo_v2"

# Model
MODEL_ID = "eleven_multilingual_v2"


def load_cues() -> Dict:
    """Load cue sheet JSON with zones"""
    with open(CUES_JSON, 'r') as f:
        return json.load(f)


def get_zone_settings(data: Dict, zone_name: str) -> Dict:
    """Get voice settings for a specific zone"""
    zones = data.get('emotional_zones', {})
    zone = zones.get(zone_name, {})
    return zone.get('voice_settings', data['voice_config']['base_settings'])


def generate_audio_segment(client, text: str, voice_id: str, output_file: Path,
                          voice_settings: Dict, direction: str = "") -> Dict:
    """Generate audio for a single cue with zone-specific settings"""
    import base64

    # Truncate display text
    display_text = f'"{text[:50]}..."' if len(text) > 50 else f'"{text}"'
    print(f"      {display_text}")
    if direction:
        print(f"      Direction: {direction[:60]}...")

    # Apply voice settings
    settings = {
        "stability": voice_settings.get('stability', 0.4),
        "similarity_boost": voice_settings.get('similarity_boost', 0.75),
        "style": voice_settings.get('style', 0.5),
        "speed": voice_settings.get('speed', 1.0)
    }

    print(f"      Settings: stab={settings['stability']}, style={settings['style']}, speed={settings['speed']}")

    response = client.text_to_speech.convert_with_timestamps(
        voice_id=voice_id,
        text=text,
        model_id=MODEL_ID,
        output_format="mp3_44100_128",
        voice_settings=settings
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
        'wpm': (word_count / duration) * 60 if duration > 0 else 0,
        'voice_settings': settings
    }


def generate_cues(data: Dict, cues: List[Dict], output_dir: Path) -> List[Dict]:
    """Generate audio for a list of cues with zone-aware settings"""
    from elevenlabs.client import ElevenLabs

    api_key = os.getenv('ELEVENLABS_API_KEY')
    if not api_key:
        raise ValueError("ELEVENLABS_API_KEY not found in environment")

    client = ElevenLabs(api_key=api_key)
    voice_id = data['voice_config']['voice_id']

    output_dir.mkdir(parents=True, exist_ok=True)
    results = []

    current_zone = None

    for i, cue in enumerate(cues):
        cue_id = cue['cue_id']
        clip_id = cue['clip_id']
        cue_type = cue['type']
        text = cue['text']
        zone = cue.get('zone', 'EESYSTEM')
        direction = cue.get('direction', '')
        max_duration = cue.get('max_duration', 5.0)

        # Print zone header when it changes
        if zone != current_zone:
            current_zone = zone
            zone_info = data['emotional_zones'].get(zone, {})
            print(f"\n   {'='*60}")
            print(f"   ZONE: {zone}")
            print(f"   Tone: {zone_info.get('tone', 'Default')[:70]}")
            print(f"   {'='*60}")

        print(f"\n   [{i+1}/{len(cues)}] Cue {cue_id} (Clip {clip_id}, {cue_type})")

        # Get zone-specific voice settings
        voice_settings = get_zone_settings(data, zone)

        # Output filename
        type_prefix = "onscreen" if "ONSCREEN" in cue_type else "vo"
        output_file = output_dir / f"cue_{cue_id}_{type_prefix}_clip{clip_id:02d}.mp3"

        try:
            result = generate_audio_segment(
                client, text, voice_id, output_file,
                voice_settings, direction
            )

            result.update({
                'cue_id': cue_id,
                'clip_id': clip_id,
                'type': cue_type,
                'zone': zone,
                'start_time': cue['start_time'],
                'end_time': cue['end_time'],
                'text': text,
                'direction': direction,
                'max_duration': max_duration
            })
            results.append(result)

            # Duration check
            status = "OK" if result['duration'] <= max_duration else "OVER"
            print(f"      Duration: {result['duration']:.2f}s (max: {max_duration}s) [{status}]")

            if result['duration'] > max_duration:
                overage = result['duration'] - max_duration
                print(f"      WARNING: {overage:.2f}s over budget!")

        except Exception as e:
            print(f"      ERROR: {e}")
            raise

    return results


def main():
    parser = argparse.ArgumentParser(description='Generate Mito voiceover v2 with emotional zones')
    parser.add_argument('--test', action='store_true', help='Test mode: first 5 cues only')
    parser.add_argument('--full', action='store_true', help='Full generation: all cues')
    parser.add_argument('--cue', type=str, help='Generate specific cue by ID (e.g., 1.1)')
    parser.add_argument('--clip', type=int, help='Generate all cues for a specific clip')
    parser.add_argument('--zone', type=str, choices=['OPENER', 'WASTELAND', 'MODERN_WORLD', 'EESYSTEM'],
                       help='Generate all cues in a specific emotional zone')

    args = parser.parse_args()

    if not any([args.test, args.full, args.cue, args.clip, args.zone]):
        print("Must specify one mode: --test, --full, --cue, --clip, or --zone")
        print("\nUsage examples:")
        print("   python3 generate_mito_vo_v2.py --test              # First 5 cues")
        print("   python3 generate_mito_vo_v2.py --full              # All cues")
        print("   python3 generate_mito_vo_v2.py --zone WASTELAND    # All wasteland cues")
        print("   python3 generate_mito_vo_v2.py --cue 1.1           # Single cue")
        return 1

    # Load cue sheet
    print(f"\n{'='*80}")
    print("MITO VOICEOVER GENERATION v2 - Emotional Zones")
    print(f"{'='*80}")

    data = load_cues()
    all_cues = data['cues']

    print(f"\n   Loaded {len(all_cues)} cues from {CUES_JSON.name}")
    print(f"   Character: {data.get('character_notes', 'Mito')[:60]}...")

    # Print zone summary
    print(f"\n   Emotional Zones:")
    for zone_name, zone_info in data['emotional_zones'].items():
        clips = zone_info.get('clips', [])
        print(f"      {zone_name}: clips {min(clips)}-{max(clips)} | {zone_info.get('tone', '')[:40]}...")

    voice_id = data['voice_config']['voice_id']
    print(f"\n   Voice ID: {voice_id}")

    # Filter cues based on mode
    if args.cue:
        cues = [c for c in all_cues if c['cue_id'] == args.cue]
        if not cues:
            print(f"Cue {args.cue} not found")
            return 1
        mode = f"cue_{args.cue}"
    elif args.clip:
        cues = [c for c in all_cues if c['clip_id'] == args.clip]
        if not cues:
            print(f"No cues found for clip {args.clip}")
            return 1
        mode = f"clip_{args.clip:02d}"
    elif args.zone:
        cues = [c for c in all_cues if c.get('zone') == args.zone]
        if not cues:
            print(f"No cues found for zone {args.zone}")
            return 1
        mode = f"zone_{args.zone.lower()}"
    elif args.test:
        cues = all_cues[:5]
        mode = "test"
    else:  # full
        cues = all_cues
        mode = "full"

    print(f"\n   Mode: {mode} ({len(cues)} cues)")

    # Estimate cost
    total_chars = sum(len(c['text']) for c in cues)
    est_cost = (total_chars / 1000) * 0.15
    print(f"   Estimated cost: ${est_cost:.2f} ({total_chars} characters)")

    # Output directory
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    output_dir = OUTPUT_DIR / f"{mode}_{timestamp}"

    print(f"   Output: {output_dir}")

    # Generate
    print(f"\n   Generating audio with zone-based emotional settings...")

    try:
        results = generate_cues(data, cues, output_dir)

        # Analyze results by zone
        zone_stats = {}
        for r in results:
            zone = r.get('zone', 'UNKNOWN')
            if zone not in zone_stats:
                zone_stats[zone] = {'count': 0, 'duration': 0, 'over_budget': 0}
            zone_stats[zone]['count'] += 1
            zone_stats[zone]['duration'] += r['duration']
            if r['duration'] > r.get('max_duration', 5.0):
                zone_stats[zone]['over_budget'] += 1

        # Save manifest
        manifest = {
            'generated': timestamp,
            'mode': mode,
            'voice_id': voice_id,
            'voice_name': data['voice_config']['voice_name'],
            'total_cues': len(results),
            'total_duration': sum(r['duration'] for r in results),
            'zone_stats': zone_stats,
            'cues': results
        }

        manifest_file = output_dir / 'manifest.json'
        with open(manifest_file, 'w') as f:
            json.dump(manifest, f, indent=2)

        # Summary
        print(f"\n{'='*80}")
        print("GENERATION COMPLETE")
        print(f"{'='*80}")
        print(f"   Total cues: {len(results)}")
        print(f"   Total duration: {manifest['total_duration']:.1f}s")

        print(f"\n   Zone breakdown:")
        for zone, stats in zone_stats.items():
            over = f" ({stats['over_budget']} over budget)" if stats['over_budget'] > 0 else ""
            print(f"      {zone}: {stats['count']} cues, {stats['duration']:.1f}s{over}")

        # Check if we're within budget
        target_duration = 205.0  # 41 clips x 5s
        if manifest['total_duration'] > target_duration:
            overage = manifest['total_duration'] - target_duration
            print(f"\n   WARNING: Total duration exceeds video capacity by {overage:.1f}s")
            print(f"   Consider: --zone to regenerate problem zones, or edit cue text")
        else:
            headroom = target_duration - manifest['total_duration']
            print(f"\n   TIMING OK: {headroom:.1f}s headroom within {target_duration}s video")

        print(f"\n   Output: {output_dir}")
        print(f"   Manifest: {manifest_file.name}")

        return 0

    except Exception as e:
        print(f"\nGeneration failed: {e}")
        import traceback
        traceback.print_exc()
        return 1


if __name__ == '__main__':
    exit(main())
