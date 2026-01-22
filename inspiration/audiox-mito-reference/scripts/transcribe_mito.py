#!/usr/bin/env python3
"""
Transcribe Mito video with word-level timestamps using Whisper.
Uses same approach as eesystem-podcast-pipeline-prod.

Usage:
    python3 transcribe_mito.py                    # Default (base model)
    python3 transcribe_mito.py --model small     # Better accuracy
    python3 transcribe_mito.py --model medium    # Best accuracy
"""
import whisper
import json
import subprocess
import argparse
from pathlib import Path
from datetime import datetime

# Config
SCRIPT_DIR = Path(__file__).parent
VIDEO_PATH = SCRIPT_DIR / "outputs/final_with_vo/EESystem_Mito_VO_FINAL_v4.mp4"
OUTPUT_DIR = SCRIPT_DIR / "outputs/final_with_vo/transcripts"


def extract_audio(video_path: Path, audio_path: Path):
    """Extract 16kHz mono WAV for Whisper"""
    print(f"   Input: {video_path.name}")
    print(f"   Output: {audio_path.name}")

    cmd = [
        'ffmpeg', '-y', '-hide_banner', '-loglevel', 'error',
        '-i', str(video_path),
        '-ar', '16000', '-ac', '1', '-c:a', 'pcm_s16le',
        str(audio_path)
    ]
    result = subprocess.run(cmd, capture_output=True, text=True)

    if result.returncode != 0:
        raise RuntimeError(f"FFmpeg failed: {result.stderr}")

    # Get duration
    probe = subprocess.run([
        'ffprobe', '-v', 'error',
        '-show_entries', 'format=duration',
        '-of', 'default=noprint_wrappers=1:nokey=1',
        str(audio_path)
    ], capture_output=True, text=True)

    duration = float(probe.stdout.strip())
    print(f"   Duration: {duration:.2f}s")
    return duration


def transcribe_with_words(audio_path: Path, model_size: str = "base"):
    """Run Whisper with word timestamps"""
    print(f"   Model: {model_size}")
    print("   Loading model...")

    model = whisper.load_model(model_size)

    print("   Transcribing...")
    result = model.transcribe(
        str(audio_path),
        language='en',
        word_timestamps=True,
        fp16=False,
        verbose=False
    )

    return result


def extract_word_index(result: dict) -> list:
    """Extract flat word array from Whisper result"""
    words = []

    for seg_id, segment in enumerate(result['segments']):
        for word_data in segment.get('words', []):
            words.append({
                'word': word_data['word'].strip(),
                'start': round(word_data['start'], 3),
                'end': round(word_data['end'], 3),
                'segment_id': seg_id
            })

    return words


def format_timestamp(seconds: float) -> str:
    """Format seconds as MM:SS.ss"""
    mins, secs = divmod(seconds, 60)
    return f"{int(mins):02d}:{secs:05.2f}"


def main():
    parser = argparse.ArgumentParser(description='Transcribe Mito video with word-level timestamps')
    parser.add_argument('--model', choices=['tiny', 'base', 'small', 'medium', 'large'],
                       default='base', help='Whisper model size (default: base)')
    parser.add_argument('--video', type=str, help='Custom video path (default: final v4)')

    args = parser.parse_args()

    video_path = Path(args.video) if args.video else VIDEO_PATH

    if not video_path.exists():
        print(f"Error: Video not found: {video_path}")
        return 1

    print(f"\n{'='*70}")
    print("MITO VIDEO TRANSCRIPTION (Word-Level)")
    print(f"{'='*70}")
    print(f"Video: {video_path}")
    print(f"Model: {args.model}")
    print(f"Output: {OUTPUT_DIR}")

    # Setup output directory
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    audio_path = OUTPUT_DIR / "mito_audio.wav"

    # Step 1: Extract audio
    print(f"\n[1/3] Extracting audio...")
    duration = extract_audio(video_path, audio_path)

    # Step 2: Transcribe
    print(f"\n[2/3] Running Whisper transcription...")
    result = transcribe_with_words(audio_path, args.model)

    # Step 3: Process and save outputs
    print(f"\n[3/3] Saving outputs...")

    # Full transcript JSON
    transcript_file = OUTPUT_DIR / "mito_transcript.json"
    with open(transcript_file, 'w') as f:
        json.dump(result, f, indent=2)
    print(f"   Transcript: {transcript_file.name}")

    # Word index JSON
    word_index = extract_word_index(result)
    word_index_file = OUTPUT_DIR / "mito_word_index.json"
    with open(word_index_file, 'w') as f:
        json.dump(word_index, f, indent=2)
    print(f"   Word index: {word_index_file.name} ({len(word_index)} words)")

    # Readable transcript
    readable_file = OUTPUT_DIR / "mito_readable.txt"
    with open(readable_file, 'w') as f:
        f.write(f"# Mito Video Transcript\n")
        f.write(f"# Generated: {datetime.now().isoformat()}\n")
        f.write(f"# Model: whisper-{args.model}\n")
        f.write(f"# Duration: {format_timestamp(duration)}\n\n")

        for seg in result['segments']:
            start = seg['start']
            text = seg['text'].strip()
            f.write(f"[{format_timestamp(start)}] {text}\n")
    print(f"   Readable: {readable_file.name}")

    # Summary manifest
    manifest = {
        'generated': datetime.now().isoformat(),
        'video': str(video_path),
        'model': args.model,
        'duration': duration,
        'segments': len(result['segments']),
        'words': len(word_index),
        'files': {
            'transcript': str(transcript_file),
            'word_index': str(word_index_file),
            'readable': str(readable_file),
            'audio': str(audio_path)
        }
    }
    manifest_file = OUTPUT_DIR / "manifest.json"
    with open(manifest_file, 'w') as f:
        json.dump(manifest, f, indent=2)
    print(f"   Manifest: {manifest_file.name}")

    # Stats
    print(f"\n{'='*70}")
    print(f"TRANSCRIPTION COMPLETE")
    print(f"{'='*70}")
    print(f"   Duration: {format_timestamp(duration)}")
    print(f"   Segments: {len(result['segments'])}")
    print(f"   Words: {len(word_index)}")
    print(f"   Output: {OUTPUT_DIR}")

    # Show first few words as sample
    if word_index:
        print(f"\nSample (first 10 words):")
        for w in word_index[:10]:
            print(f"   [{w['start']:6.2f}s - {w['end']:6.2f}s] {w['word']}")

    print(f"\nView readable transcript:")
    print(f"   cat \"{readable_file}\"")

    return 0


if __name__ == '__main__':
    exit(main())
