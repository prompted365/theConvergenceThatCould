#!/usr/bin/env python3
"""
Comprehensive analysis of all Layer 2 test versions:
- Original (100 steps, basic prompts)
- Enhanced (150 steps, layered prompts)
- v2 (150 steps, embedded negative prompting)

Shows all 4 conditions: With/Without Audio × each version
"""

import os
import json
import numpy as np
import soundfile as sf
from pathlib import Path
from scipy import signal
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

# Test directories
TESTS = {
    'original': {
        'with_audio': Path("/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/layer2_test/20260115_174736_with_audio"),
        'no_audio': Path("/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/layer2_test/20260115_174736_no_audio"),
        'pattern': 'clip_{:03d}_{}.wav'
    },
    'enhanced': {
        'with_audio': Path("/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/layer2_enhanced/20260115_180549_with_audio"),
        'no_audio': Path("/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/layer2_enhanced/20260115_180549_no_audio"),
        'pattern': 'clip_{:03d}_enhanced_{}.wav'
    },
    'v2': {
        'with_audio': Path("/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/layer2_v2/20260115_185014_with_audio"),
        'no_audio': Path("/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/layer2_v2/20260115_185014_no_audio"),
        'pattern': 'clip_{:03d}_v2_{}.wav'
    }
}

OUTPUT_DIR = Path("/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/analysis_all")


def load_audio(path):
    audio, sr = sf.read(path)
    if audio.ndim > 1:
        audio = np.mean(audio, axis=1)
    return audio, sr


def compute_metrics(audio, sr):
    peak = np.max(np.abs(audio))
    rms = np.sqrt(np.mean(audio**2))
    crest = peak / rms if rms > 0 else 0

    # Spectral centroid
    n_fft = 2048
    centroids = []
    for i in range(0, len(audio) - n_fft, 512):
        frame = audio[i:i+n_fft]
        spectrum = np.abs(np.fft.rfft(frame * np.hanning(n_fft)))
        freqs = np.fft.rfftfreq(n_fft, 1/sr)
        if np.sum(spectrum) > 0:
            centroids.append(np.sum(freqs * spectrum) / np.sum(spectrum))
    centroid_mean = np.mean(centroids) if centroids else 0

    # RMS variance
    frame_len = int(sr * 0.05)
    rms_env = []
    for i in range(0, len(audio) - frame_len, frame_len // 2):
        rms_env.append(np.sqrt(np.mean(audio[i:i+frame_len]**2)))
    rms_variance = np.std(rms_env) if rms_env else 0

    # Onset density
    hop = 512
    prev_spec = None
    flux = []
    for i in range(0, len(audio) - 2048, hop):
        spec = np.abs(np.fft.rfft(audio[i:i+2048] * np.hanning(2048)))
        if prev_spec is not None:
            diff = spec - prev_spec
            diff[diff < 0] = 0
            flux.append(np.sum(diff))
        prev_spec = spec

    if flux:
        flux = np.array(flux)
        flux_norm = flux / (np.max(flux) + 1e-10)
        peaks = signal.find_peaks(flux_norm, height=0.1, distance=5)[0]
        onset_density = len(peaks) / (len(audio) / sr)
    else:
        onset_density = 0

    # Frequency bands
    n_fft = min(len(audio), 8192)
    spectrum = np.abs(np.fft.rfft(audio, n_fft))
    freqs = np.fft.rfftfreq(n_fft, 1/sr)
    total = np.sum(spectrum**2)

    bands = {}
    for name, (low, high) in [('sub_bass', (20, 60)), ('bass', (60, 250)),
                               ('mid', (250, 2000)), ('high', (2000, 8000))]:
        mask = (freqs >= low) & (freqs < high)
        bands[name] = np.sum(spectrum[mask]**2) / total if total > 0 else 0

    return {
        'rms': rms, 'peak': peak, 'crest': crest,
        'centroid': centroid_mean, 'rms_variance': rms_variance,
        'onset_density': onset_density, 'bands': bands
    }


def main():
    print(f"\n{'='*70}")
    print("Comprehensive Analysis: All Layer 2 Test Versions")
    print(f"{'='*70}")

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    all_results = {}

    for test_name, test_info in TESTS.items():
        all_results[test_name] = {'with_audio': {}, 'no_audio': {}}

        for condition in ['with_audio', 'no_audio']:
            base_dir = test_info[condition]
            pattern = test_info['pattern']
            suffix = 'with_audio' if condition == 'with_audio' else 'no_audio'

            print(f"\n   {test_name.upper()} - {condition}:")

            for clip_id in range(1, 7):
                wav_file = base_dir / pattern.format(clip_id, suffix)

                if wav_file.exists():
                    audio, sr = load_audio(wav_file)
                    metrics = compute_metrics(audio, sr)
                    all_results[test_name][condition][clip_id] = metrics
                    print(f"      Clip {clip_id}: RMS={metrics['rms']:.4f}, Onset={metrics['onset_density']:.1f}/s")

    # Create comprehensive visualization
    fig, axes = plt.subplots(3, 2, figsize=(16, 14))
    fig.suptitle('Layer 2 Test Comparison: Original vs Enhanced vs v2\n(All Conditions: With/Without Audio)', fontsize=14, fontweight='bold')

    clips = list(range(1, 7))
    x = np.arange(len(clips))
    clip_labels = [f'Clip {c}' for c in clips]
    width = 0.12

    colors = {
        'original_with': '#3498db',
        'original_no': '#85c1e9',
        'enhanced_with': '#e74c3c',
        'enhanced_no': '#f1948a',
        'v2_with': '#27ae60',
        'v2_no': '#82e0aa'
    }

    def get_values(test, condition, metric):
        return [all_results[test][condition].get(c, {}).get(metric, 0) for c in clips]

    # Plot 1: RMS Energy
    ax = axes[0, 0]
    positions = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5]
    for i, (test, cond, label) in enumerate([
        ('original', 'with_audio', 'Orig+Audio'), ('original', 'no_audio', 'Orig NoAudio'),
        ('enhanced', 'with_audio', 'Enh+Audio'), ('enhanced', 'no_audio', 'Enh NoAudio'),
        ('v2', 'with_audio', 'v2+Audio'), ('v2', 'no_audio', 'v2 NoAudio')
    ]):
        color_key = f"{test}_{'with' if 'with' in cond else 'no'}"
        ax.bar(x + positions[i]*width, get_values(test, cond, 'rms'), width,
               label=label, color=colors[color_key], alpha=0.85)
    ax.set_xticks(x)
    ax.set_xticklabels(clip_labels)
    ax.set_ylabel('RMS Energy')
    ax.set_title('Volume Level')
    ax.legend(loc='upper left', fontsize=7, ncol=2)

    # Plot 2: Onset Density
    ax = axes[0, 1]
    for i, (test, cond, label) in enumerate([
        ('original', 'with_audio', 'Orig+Audio'), ('original', 'no_audio', 'Orig NoAudio'),
        ('enhanced', 'with_audio', 'Enh+Audio'), ('enhanced', 'no_audio', 'Enh NoAudio'),
        ('v2', 'with_audio', 'v2+Audio'), ('v2', 'no_audio', 'v2 NoAudio')
    ]):
        color_key = f"{test}_{'with' if 'with' in cond else 'no'}"
        ax.bar(x + positions[i]*width, get_values(test, cond, 'onset_density'), width,
               label=label, color=colors[color_key], alpha=0.85)
    ax.set_xticks(x)
    ax.set_xticklabels(clip_labels)
    ax.set_ylabel('Onsets/sec')
    ax.set_title('Transient Density')
    ax.legend(loc='upper left', fontsize=7, ncol=2)

    # Plot 3: RMS Variance (Dynamic Range)
    ax = axes[1, 0]
    for i, (test, cond, label) in enumerate([
        ('original', 'with_audio', 'Orig+Audio'), ('original', 'no_audio', 'Orig NoAudio'),
        ('enhanced', 'with_audio', 'Enh+Audio'), ('enhanced', 'no_audio', 'Enh NoAudio'),
        ('v2', 'with_audio', 'v2+Audio'), ('v2', 'no_audio', 'v2 NoAudio')
    ]):
        color_key = f"{test}_{'with' if 'with' in cond else 'no'}"
        ax.bar(x + positions[i]*width, get_values(test, cond, 'rms_variance'), width,
               label=label, color=colors[color_key], alpha=0.85)
    ax.set_xticks(x)
    ax.set_xticklabels(clip_labels)
    ax.set_ylabel('RMS Std Dev')
    ax.set_title('Dynamic Variation')
    ax.legend(loc='upper left', fontsize=7, ncol=2)

    # Plot 4: Spectral Centroid
    ax = axes[1, 1]
    for i, (test, cond, label) in enumerate([
        ('original', 'with_audio', 'Orig+Audio'), ('original', 'no_audio', 'Orig NoAudio'),
        ('enhanced', 'with_audio', 'Enh+Audio'), ('enhanced', 'no_audio', 'Enh NoAudio'),
        ('v2', 'with_audio', 'v2+Audio'), ('v2', 'no_audio', 'v2 NoAudio')
    ]):
        color_key = f"{test}_{'with' if 'with' in cond else 'no'}"
        ax.bar(x + positions[i]*width, get_values(test, cond, 'centroid'), width,
               label=label, color=colors[color_key], alpha=0.85)
    ax.set_xticks(x)
    ax.set_xticklabels(clip_labels)
    ax.set_ylabel('Frequency (Hz)')
    ax.set_title('Spectral Centroid (Brightness)')
    ax.legend(loc='upper left', fontsize=7, ncol=2)

    # Plot 5: Aggregate Comparison
    ax = axes[2, 0]
    metrics = ['RMS', 'Onsets/10', 'Variance']
    mx = np.arange(len(metrics))

    def safe_avg(test, cond, key, divisor=1):
        vals = [all_results[test][cond].get(c, {}).get(key, 0) for c in clips]
        return np.mean(vals) / divisor if vals else 0

    for i, (test, cond, label) in enumerate([
        ('original', 'with_audio', 'Orig+A'), ('original', 'no_audio', 'Orig'),
        ('enhanced', 'with_audio', 'Enh+A'), ('enhanced', 'no_audio', 'Enh'),
        ('v2', 'with_audio', 'v2+A'), ('v2', 'no_audio', 'v2')
    ]):
        color_key = f"{test}_{'with' if 'with' in cond else 'no'}"
        vals = [safe_avg(test, cond, 'rms'),
                safe_avg(test, cond, 'onset_density', 10),
                safe_avg(test, cond, 'rms_variance')]
        ax.bar(mx + positions[i]*width, vals, width, label=label, color=colors[color_key], alpha=0.85)

    ax.set_xticks(mx)
    ax.set_xticklabels(metrics)
    ax.set_ylabel('Normalized')
    ax.set_title('Aggregate Metrics (Average All Clips)')
    ax.legend(loc='upper right', fontsize=7, ncol=2)

    # Plot 6: v2 Frequency Bands
    ax = axes[2, 1]
    bands = ['sub_bass', 'bass', 'mid', 'high']
    band_labels = ['Sub Bass', 'Bass', 'Mid', 'High']
    bx = np.arange(len(bands))

    def avg_band(test, cond, band):
        return np.mean([all_results[test][cond].get(c, {}).get('bands', {}).get(band, 0) for c in clips])

    ax.bar(bx - 0.3, [avg_band('original', 'with_audio', b) for b in bands], 0.2,
           label='Original', color='#3498db', alpha=0.85)
    ax.bar(bx - 0.1, [avg_band('enhanced', 'with_audio', b) for b in bands], 0.2,
           label='Enhanced', color='#e74c3c', alpha=0.85)
    ax.bar(bx + 0.1, [avg_band('v2', 'with_audio', b) for b in bands], 0.2,
           label='v2 (Embed Neg)', color='#27ae60', alpha=0.85)
    ax.bar(bx + 0.3, [avg_band('v2', 'no_audio', b) for b in bands], 0.2,
           label='v2 NoAudio', color='#82e0aa', alpha=0.85)

    ax.set_xticks(bx)
    ax.set_xticklabels(band_labels)
    ax.set_ylabel('Energy Ratio')
    ax.set_title('Frequency Distribution (With Audio)')
    ax.legend()

    plt.tight_layout()
    plot_path = OUTPUT_DIR / 'all_tests_comparison.png'
    plt.savefig(plot_path, dpi=150, bbox_inches='tight')
    plt.close()

    print(f"\n{'='*70}")
    print("SUMMARY")
    print(f"{'='*70}")
    print(f"\n   Visualization: {plot_path}")

    # Print summary table
    print(f"\n   Average Metrics (With Audio):")
    print(f"   {'Version':<12} {'RMS':>8} {'Onsets':>8} {'Variance':>10} {'Centroid':>10}")
    print(f"   {'-'*48}")
    for test in ['original', 'enhanced', 'v2']:
        rms = safe_avg(test, 'with_audio', 'rms')
        onset = safe_avg(test, 'with_audio', 'onset_density')
        var = safe_avg(test, 'with_audio', 'rms_variance')
        cent = safe_avg(test, 'with_audio', 'centroid')
        print(f"   {test:<12} {rms:>8.4f} {onset:>8.1f} {var:>10.4f} {cent:>10.0f}")

    print(f"\n   Average Metrics (No Audio):")
    print(f"   {'Version':<12} {'RMS':>8} {'Onsets':>8} {'Variance':>10} {'Centroid':>10}")
    print(f"   {'-'*48}")
    for test in ['original', 'enhanced', 'v2']:
        rms = safe_avg(test, 'no_audio', 'rms')
        onset = safe_avg(test, 'no_audio', 'onset_density')
        var = safe_avg(test, 'no_audio', 'rms_variance')
        cent = safe_avg(test, 'no_audio', 'centroid')
        print(f"   {test:<12} {rms:>8.4f} {onset:>8.1f} {var:>10.4f} {cent:>10.0f}")

    # Save report
    report = {'all_results': all_results}
    with open(OUTPUT_DIR / 'all_tests_report.json', 'w') as f:
        json.dump(report, f, indent=2, default=float)

    print(f"\n{'='*70}\n")


if __name__ == '__main__':
    main()
