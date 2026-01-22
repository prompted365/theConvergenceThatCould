#!/usr/bin/env python3
"""
Mito Video Multilingual Production Pipeline
============================================
Generates localized versions of the Mito video with:
- Translated VO (duration-matched to English)
- Same SFX layers (Layer 1 + Layer 2)
- Exact same timing and cuts

Usage:
  python multilingual_production.py --lang es --locale ES  # Spanish (Spain)
  python multilingual_production.py --lang fr --locale FR  # French (France)
  python multilingual_production.py --lang nl --locale NL  # Dutch (Netherlands)
  python multilingual_production.py --lang es --locale MX  # Spanish (Mexico)

Requires:
  - ELEVENLABS_API_KEY environment variable
  - ffmpeg installed
"""

import os
import sys
import json
import time
import argparse
import subprocess
from pathlib import Path
from datetime import datetime
from typing import Dict, List, Optional
from urllib.request import Request, urlopen
import urllib.parse

# Paths
SCRIPT_DIR = Path(__file__).parent
ASSETS_DIR = SCRIPT_DIR / "assets"
OUTPUTS_DIR = SCRIPT_DIR / "outputs"
EN_VO_CUE_SHEET = ASSETS_DIR / "mito_vo_cues_v2.json"
EN_VO_DIR = OUTPUTS_DIR / "mito_vo_v2" / "full_20260115_171852"
PRODUCTION_DIR = OUTPUTS_DIR / "production"

# Language configurations
LANGUAGE_CONFIG = {
    "es": {
        "name": "Spanish",
        "locales": {
            "ES": {"name": "Spain", "google_code": "es"},
            "MX": {"name": "Mexico", "google_code": "es"},
            "AR": {"name": "Argentina", "google_code": "es"}
        },
        "default_voice": "DGTOOUoGpoP6UZ9uSWfA"  # User-specified Spanish voice
    },
    "fr": {
        "name": "French",
        "locales": {
            "FR": {"name": "France", "google_code": "fr"}
        },
        "default_voice": None  # Will need to be specified
    },
    "nl": {
        "name": "Dutch",
        "locales": {
            "NL": {"name": "Netherlands", "google_code": "nl"}
        },
        "default_voice": None
    },
    "de": {
        "name": "German",
        "locales": {
            "DE": {"name": "Germany", "google_code": "de"}
        },
        "default_voice": None
    },
    "pt": {
        "name": "Portuguese",
        "locales": {
            "BR": {"name": "Brazil", "google_code": "pt"},
            "PT": {"name": "Portugal", "google_code": "pt"}
        },
        "default_voice": None
    }
}


def translate_text_google(text: str, target_lang: str = 'es') -> str:
    """
    Translate text using Google Translate (unofficial API).
    From eesystem-podcast-pipeline-prod translation mechanics.
    """
    try:
        url = "https://translate.googleapis.com/translate_a/single"
        params = {
            'client': 'gtx',
            'sl': 'en',
            'tl': target_lang,
            'dt': 't',
            'q': text
        }

        full_url = f"{url}?{urllib.parse.urlencode(params)}"
        request = Request(full_url, headers={'User-Agent': 'Mozilla/5.0'})

        with urlopen(request, timeout=15) as response:
            result = json.loads(response.read().decode())
            translated = ''
            for sentence in result[0]:
                if sentence[0]:
                    translated += sentence[0]
            return translated

    except Exception as e:
        print(f"Translation error: {e}")
        return None


def get_english_vo_duration(cue_id: str) -> Optional[float]:
    """Get actual duration of English VO file for a cue."""
    # Map cue_id to filename pattern
    cue_type = "onscreen" if cue_id.startswith("1.") else "vo"

    # Find the file
    pattern = f"cue_{cue_id}_{cue_type}_*.mp3"
    matches = list(EN_VO_DIR.glob(pattern))

    if not matches:
        return None

    # Get duration with ffprobe
    cmd = [
        'ffprobe', '-v', 'error',
        '-show_entries', 'format=duration',
        '-of', 'csv=p=0',
        str(matches[0])
    ]
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode == 0:
        return float(result.stdout.strip())
    return None


def generate_elevenlabs_tts(
    text: str,
    voice_id: str,
    output_path: Path,
    stability: float = 0.4,
    similarity_boost: float = 0.75,
    style: float = 0.5
) -> bool:
    """Generate TTS using ElevenLabs API."""
    api_key = os.environ.get('ELEVENLABS_API_KEY')
    if not api_key:
        print("ERROR: ELEVENLABS_API_KEY not set")
        return False

    url = f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}"

    headers = {
        'Accept': 'audio/mpeg',
        'Content-Type': 'application/json',
        'xi-api-key': api_key
    }

    data = {
        'text': text,
        'model_id': 'eleven_multilingual_v2',
        'voice_settings': {
            'stability': stability,
            'similarity_boost': similarity_boost,
            'style': style,
            'use_speaker_boost': True
        }
    }

    try:
        import urllib.request
        req = urllib.request.Request(
            url,
            data=json.dumps(data).encode('utf-8'),
            headers=headers,
            method='POST'
        )

        with urllib.request.urlopen(req, timeout=60) as response:
            output_path.parent.mkdir(parents=True, exist_ok=True)
            with open(output_path, 'wb') as f:
                f.write(response.read())
            return True

    except Exception as e:
        print(f"ElevenLabs error: {e}")
        return False


def duration_match_audio(input_path: Path, output_path: Path, target_duration: float) -> bool:
    """
    Time-stretch audio to match exact target duration using ffmpeg.
    Uses atempo filter (0.5-2.0 range, chains for larger adjustments).
    """
    # Get current duration
    cmd = ['ffprobe', '-v', 'error', '-show_entries', 'format=duration',
           '-of', 'csv=p=0', str(input_path)]
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        return False

    current_duration = float(result.stdout.strip())

    # Calculate tempo factor
    tempo = current_duration / target_duration

    # atempo range is 0.5 to 2.0, chain if needed
    atempo_chain = []
    remaining_tempo = tempo

    while remaining_tempo > 2.0:
        atempo_chain.append("atempo=2.0")
        remaining_tempo /= 2.0
    while remaining_tempo < 0.5:
        atempo_chain.append("atempo=0.5")
        remaining_tempo /= 0.5

    atempo_chain.append(f"atempo={remaining_tempo:.6f}")
    filter_str = ",".join(atempo_chain)

    # Apply tempo adjustment
    cmd = [
        'ffmpeg', '-y', '-i', str(input_path),
        '-filter:a', filter_str,
        '-c:a', 'libmp3lame', '-q:a', '2',
        str(output_path)
    ]
    result = subprocess.run(cmd, capture_output=True)
    return result.returncode == 0


def translate_cue_sheet(cue_sheet: Dict, lang_code: str, locale: str) -> Dict:
    """Translate the entire cue sheet to target language."""
    google_code = LANGUAGE_CONFIG[lang_code]["locales"][locale]["google_code"]

    translated = cue_sheet.copy()
    translated['language'] = lang_code
    translated['locale'] = locale
    translated['translated_at'] = datetime.now().isoformat()
    translated['cues'] = []

    print(f"\nTranslating {len(cue_sheet['cues'])} cues to {LANGUAGE_CONFIG[lang_code]['name']} ({locale})...")

    for i, cue in enumerate(cue_sheet['cues']):
        translated_cue = cue.copy()

        # Translate the text
        original_text = cue['text']
        translated_text = translate_text_google(original_text, google_code)

        if translated_text:
            translated_cue['text'] = translated_text
            translated_cue['original_text'] = original_text
            print(f"  [{cue['cue_id']}] {original_text[:40]}... -> {translated_text[:40]}...")
        else:
            print(f"  [{cue['cue_id']}] TRANSLATION FAILED, keeping original")

        translated['cues'].append(translated_cue)

        # Rate limiting
        if i < len(cue_sheet['cues']) - 1:
            time.sleep(0.5)

    return translated


def generate_vo_for_language(
    translated_cue_sheet: Dict,
    voice_id: str,
    output_dir: Path,
    en_durations: Dict[str, float]
) -> Dict:
    """Generate VO audio for all cues in target language."""
    results = {
        'success': [],
        'failed': [],
        'duration_matched': []
    }

    raw_dir = output_dir / "raw"
    matched_dir = output_dir / "matched"
    raw_dir.mkdir(parents=True, exist_ok=True)
    matched_dir.mkdir(parents=True, exist_ok=True)

    for cue in translated_cue_sheet['cues']:
        cue_id = cue['cue_id']
        clip_id = cue['clip_id']
        text = cue['text']
        zone = cue['zone']

        # Get voice settings for zone
        zone_settings = translated_cue_sheet['emotional_zones'].get(zone, {}).get('voice_settings', {})
        stability = zone_settings.get('stability', 0.4)
        similarity = zone_settings.get('similarity_boost', 0.75)
        style = zone_settings.get('style', 0.5)

        cue_type = "onscreen" if cue_id.startswith("1.") else "vo"
        raw_file = raw_dir / f"cue_{cue_id}_{cue_type}_clip{clip_id:02d}.mp3"
        matched_file = matched_dir / f"cue_{cue_id}_{cue_type}_clip{clip_id:02d}.mp3"

        print(f"\n[{cue_id}] Generating: {text[:50]}...")

        # Generate TTS
        success = generate_elevenlabs_tts(
            text, voice_id, raw_file,
            stability=stability,
            similarity_boost=similarity,
            style=style
        )

        if not success:
            results['failed'].append(cue_id)
            print(f"  FAILED to generate")
            continue

        results['success'].append(cue_id)

        # Duration matching
        target_duration = en_durations.get(cue_id)
        if target_duration:
            if duration_match_audio(raw_file, matched_file, target_duration):
                results['duration_matched'].append(cue_id)
                print(f"  Generated & matched to {target_duration:.3f}s")
            else:
                # Copy raw if matching fails
                import shutil
                shutil.copy(raw_file, matched_file)
                print(f"  Generated (duration match failed)")
        else:
            import shutil
            shutil.copy(raw_file, matched_file)
            print(f"  Generated (no English reference)")

        # Rate limiting for API
        time.sleep(0.5)

    return results


def create_clip_vo_files(vo_dir: Path, cue_sheet: Dict, output_dir: Path) -> Dict[int, Path]:
    """Combine cues into per-clip VO files matching English structure."""
    clip_vo_map = {}
    matched_dir = vo_dir / "matched"

    # Group cues by clip
    clip_cues = {}
    for cue in cue_sheet['cues']:
        clip_id = cue['clip_id']
        if clip_id not in clip_cues:
            clip_cues[clip_id] = []
        clip_cues[clip_id].append(cue)

    # For each clip, concatenate its cues
    for clip_id, cues in clip_cues.items():
        if len(cues) == 1:
            # Single cue - just copy/link
            cue = cues[0]
            cue_type = "onscreen" if cue['cue_id'].startswith("1.") else "vo"
            src = matched_dir / f"cue_{cue['cue_id']}_{cue_type}_clip{clip_id:02d}.mp3"
            if src.exists():
                clip_vo_map[clip_id] = src
        else:
            # Multiple cues - would need to concatenate
            # For now, use the first one (most clips have single cue)
            cue = cues[0]
            cue_type = "onscreen" if cue['cue_id'].startswith("1.") else "vo"
            src = matched_dir / f"cue_{cue['cue_id']}_{cue_type}_clip{clip_id:02d}.mp3"
            if src.exists():
                clip_vo_map[clip_id] = src

    return clip_vo_map


def run_production_pipeline(lang_code: str, locale: str, voice_id: str, use_existing: bool = False):
    """Run the full multilingual production pipeline."""
    lang_name = LANGUAGE_CONFIG[lang_code]['name']
    locale_name = LANGUAGE_CONFIG[lang_code]['locales'][locale]['name']

    print(f"\n{'='*70}")
    print(f"MULTILINGUAL PRODUCTION: {lang_name} ({locale_name})")
    print(f"Voice ID: {voice_id}")
    print(f"{'='*70}")

    # Setup output directories
    lang_dir = OUTPUTS_DIR / f"production_{lang_code}_{locale.lower()}"
    vo_dir = lang_dir / "vo"
    lang_dir.mkdir(parents=True, exist_ok=True)

    # Step 1: Load English cue sheet
    print("\n[1/5] Loading English cue sheet...")
    with open(EN_VO_CUE_SHEET) as f:
        en_cue_sheet = json.load(f)
    print(f"  Loaded {len(en_cue_sheet['cues'])} cues")

    # Step 2: Get English VO durations
    print("\n[2/5] Getting English VO durations...")
    en_durations = {}
    for cue in en_cue_sheet['cues']:
        cue_id = cue['cue_id']
        duration = get_english_vo_duration(cue_id)
        if duration:
            en_durations[cue_id] = duration
            print(f"  {cue_id}: {duration:.3f}s")

    # Step 3: Load or translate cue sheet
    existing_path = ASSETS_DIR / f"mito_vo_cues_{lang_code}_{locale.lower()}.json"

    if use_existing and existing_path.exists():
        print(f"\n[3/5] Loading existing translation from {existing_path}...")
        with open(existing_path, encoding='utf-8') as f:
            translated_sheet = json.load(f)
        print(f"  Loaded {len(translated_sheet['cues'])} cues")
    else:
        print("\n[3/5] Translating cue sheet...")
        translated_sheet = translate_cue_sheet(en_cue_sheet, lang_code, locale)

    # Save translated cue sheet to production dir
    translated_path = lang_dir / f"mito_vo_cues_{lang_code}_{locale.lower()}.json"
    with open(translated_path, 'w', encoding='utf-8') as f:
        json.dump(translated_sheet, f, indent=2, ensure_ascii=False)
    print(f"  Saved: {translated_path}")

    # Step 4: Generate VO with duration matching
    print("\n[4/5] Generating VO audio with duration matching...")
    gen_results = generate_vo_for_language(
        translated_sheet, voice_id, vo_dir, en_durations
    )

    print(f"\n  Results: {len(gen_results['success'])} success, "
          f"{len(gen_results['failed'])} failed, "
          f"{len(gen_results['duration_matched'])} duration-matched")

    # Step 5: Summary
    print(f"\n{'='*70}")
    print(f"PRODUCTION READY: {lang_name} ({locale_name})")
    print(f"{'='*70}")
    print(f"\nOutput directory: {lang_dir}")
    print(f"Translated cue sheet: {translated_path}")
    print(f"VO files (matched): {vo_dir}/matched/")
    print(f"\nNext steps:")
    print(f"  1. Review translations in {translated_path}")
    print(f"  2. Mix with existing SFX layers")
    print(f"  3. Create final video")

    # Save manifest
    manifest = {
        'language': lang_code,
        'locale': locale,
        'voice_id': voice_id,
        'created_at': datetime.now().isoformat(),
        'cues_total': len(en_cue_sheet['cues']),
        'cues_generated': len(gen_results['success']),
        'cues_duration_matched': len(gen_results['duration_matched']),
        'cues_failed': gen_results['failed'],
        'english_reference': str(EN_VO_DIR)
    }
    with open(lang_dir / "manifest.json", 'w') as f:
        json.dump(manifest, f, indent=2)

    return lang_dir


def main():
    parser = argparse.ArgumentParser(description="Mito Multilingual Production")
    parser.add_argument('--lang', required=True, choices=LANGUAGE_CONFIG.keys(),
                        help='Target language code (es, fr, nl, de, pt)')
    parser.add_argument('--locale', required=True,
                        help='Locale code (ES, MX, FR, NL, DE, BR, PT)')
    parser.add_argument('--voice', help='ElevenLabs voice ID (overrides default)')
    parser.add_argument('--translate-only', action='store_true',
                        help='Only translate, do not generate audio')
    parser.add_argument('--use-existing', action='store_true',
                        help='Use existing translation from assets folder instead of re-translating')

    args = parser.parse_args()

    # Validate locale
    if args.locale not in LANGUAGE_CONFIG[args.lang]['locales']:
        valid = list(LANGUAGE_CONFIG[args.lang]['locales'].keys())
        print(f"ERROR: Invalid locale '{args.locale}' for {args.lang}. Valid: {valid}")
        sys.exit(1)

    # Get voice ID
    voice_id = args.voice or LANGUAGE_CONFIG[args.lang].get('default_voice')
    if not voice_id and not args.translate_only:
        print(f"ERROR: No voice ID specified and no default for {args.lang}")
        print("Use --voice YOUR_VOICE_ID or --translate-only")
        sys.exit(1)

    if args.translate_only:
        # Just translate
        with open(EN_VO_CUE_SHEET) as f:
            en_cue_sheet = json.load(f)
        translated = translate_cue_sheet(en_cue_sheet, args.lang, args.locale)

        output_path = ASSETS_DIR / f"mito_vo_cues_{args.lang}_{args.locale.lower()}.json"
        with open(output_path, 'w', encoding='utf-8') as f:
            json.dump(translated, f, indent=2, ensure_ascii=False)
        print(f"\nTranslation saved: {output_path}")
    else:
        # Full pipeline
        run_production_pipeline(args.lang, args.locale, voice_id, use_existing=args.use_existing)


if __name__ == '__main__':
    main()
