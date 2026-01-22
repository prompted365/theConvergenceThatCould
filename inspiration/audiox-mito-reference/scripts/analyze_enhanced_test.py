#!/usr/bin/env python3
"""
Analyze enhanced Layer 2 test results and compare with original test.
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
ORIGINAL_A = Path("/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/layer2_test/20260115_174736_with_audio")
ORIGINAL_B = Path("/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/layer2_test/20260115_174736_no_audio")
ENHANCED_A = Path("/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/layer2_enhanced/20260115_180549_with_audio")
ENHANCED_B = Path("/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/layer2_enhanced/20260115_180549_no_audio")
OUTPUT_DIR = Path("/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/layer2_enhanced/analysis")


def load_audio(path):
    audio, sr = sf.read(path)
    if audio.ndim > 1:
        audio = np.mean(audio, axis=1)
    return audio, sr


def compute_metrics(audio, sr):
    """Compute comprehensive audio metrics"""
    # Basic dynamics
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
    centroid_std = np.std(centroids) if centroids else 0

    # Frequency bands
    n_fft = min(len(audio), 8192)
    spectrum = np.abs(np.fft.rfft(audio, n_fft))
    freqs = np.fft.rfftfreq(n_fft, 1/sr)
    total_energy = np.sum(spectrum**2)

    bands = {
        'sub_bass': (20, 60),
        'bass': (60, 250),
        'mid': (250, 2000),
        'high': (2000, 8000)
    }
    band_energy = {}
    for name, (low, high) in bands.items():
        mask = (freqs >= low) & (freqs < high)
        band_energy[name] = np.sum(spectrum[mask]**2) / total_energy if total_energy > 0 else 0

    # RMS envelope variance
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

    return {
        'rms': rms,
        'peak': peak,
        'crest_factor': crest,
        'centroid_mean': centroid_mean,
        'centroid_variation': centroid_std,
        'rms_variance': rms_variance,
        'onset_density': onset_density,
        'band_energy': band_energy
    }


def main():
    print(f"\n{'='*70}")
    print("Enhanced vs Original Layer 2 Analysis")
    print(f"{'='*70}")

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    results = {
        'original_with_audio': {},
        'original_no_audio': {},
        'enhanced_with_audio': {},
        'enhanced_no_audio': {}
    }

    # Analyze all clips
    for clip_id in range(1, 7):
        print(f"\n   Clip {clip_id}:")

        # Original
        orig_a = ORIGINAL_A / f"clip_{clip_id:03d}_with_audio.wav"
        orig_b = ORIGINAL_B / f"clip_{clip_id:03d}_no_audio.wav"

        if orig_a.exists():
            audio, sr = load_audio(orig_a)
            results['original_with_audio'][clip_id] = compute_metrics(audio, sr)

        if orig_b.exists():
            audio, sr = load_audio(orig_b)
            results['original_no_audio'][clip_id] = compute_metrics(audio, sr)

        # Enhanced
        enh_a = ENHANCED_A / f"clip_{clip_id:03d}_enhanced_with_audio.wav"
        enh_b = ENHANCED_B / f"clip_{clip_id:03d}_enhanced_no_audio.wav"

        if enh_a.exists():
            audio, sr = load_audio(enh_a)
            results['enhanced_with_audio'][clip_id] = compute_metrics(audio, sr)
            print(f"      Enhanced A: RMS={results['enhanced_with_audio'][clip_id]['rms']:.4f}, "
                  f"Onsets={results['enhanced_with_audio'][clip_id]['onset_density']:.1f}/s")

        if enh_b.exists():
            audio, sr = load_audio(enh_b)
            results['enhanced_no_audio'][clip_id] = compute_metrics(audio, sr)
            print(f"      Enhanced B: RMS={results['enhanced_no_audio'][clip_id]['rms']:.4f}, "
                  f"Onsets={results['enhanced_no_audio'][clip_id]['onset_density']:.1f}/s")

    # Compute comparisons
    print(f"\n{'='*70}")
    print("COMPARISON: Enhanced vs Original (Average)")
    print(f"{'='*70}")

    clips = list(results['enhanced_with_audio'].keys())

    # Enhanced vs Original (with audio)
    if results['original_with_audio'] and results['enhanced_with_audio']:
        orig_rms = np.mean([results['original_with_audio'][c]['rms'] for c in clips if c in results['original_with_audio']])
        enh_rms = np.mean([results['enhanced_with_audio'][c]['rms'] for c in clips])
        orig_onset = np.mean([results['original_with_audio'][c]['onset_density'] for c in clips if c in results['original_with_audio']])
        enh_onset = np.mean([results['enhanced_with_audio'][c]['onset_density'] for c in clips])
        orig_var = np.mean([results['original_with_audio'][c]['rms_variance'] for c in clips if c in results['original_with_audio']])
        enh_var = np.mean([results['enhanced_with_audio'][c]['rms_variance'] for c in clips])

        print(f"\n   WITH AUDIO CONDITIONING:")
        print(f"   ─────────────────────────")
        print(f"   RMS Energy:     Original={orig_rms:.4f} → Enhanced={enh_rms:.4f} ({(enh_rms/orig_rms-1)*100:+.1f}%)")
        print(f"   Onset Density:  Original={orig_onset:.1f}/s → Enhanced={enh_onset:.1f}/s ({(enh_onset/orig_onset-1)*100:+.1f}%)")
        print(f"   RMS Variance:   Original={orig_var:.4f} → Enhanced={enh_var:.4f} ({(enh_var/orig_var-1)*100:+.1f}%)")

    # Enhanced vs Original (no audio)
    if results['original_no_audio'] and results['enhanced_no_audio']:
        orig_rms = np.mean([results['original_no_audio'][c]['rms'] for c in clips if c in results['original_no_audio']])
        enh_rms = np.mean([results['enhanced_no_audio'][c]['rms'] for c in clips])
        orig_onset = np.mean([results['original_no_audio'][c]['onset_density'] for c in clips if c in results['original_no_audio']])
        enh_onset = np.mean([results['enhanced_no_audio'][c]['onset_density'] for c in clips])
        orig_var = np.mean([results['original_no_audio'][c]['rms_variance'] for c in clips if c in results['original_no_audio']])
        enh_var = np.mean([results['enhanced_no_audio'][c]['rms_variance'] for c in clips])

        print(f"\n   WITHOUT AUDIO CONDITIONING:")
        print(f"   ────────────────────────────")
        print(f"   RMS Energy:     Original={orig_rms:.4f} → Enhanced={enh_rms:.4f} ({(enh_rms/orig_rms-1)*100:+.1f}%)")
        print(f"   Onset Density:  Original={orig_onset:.1f}/s → Enhanced={enh_onset:.1f}/s ({(enh_onset/orig_onset-1)*100:+.1f}%)")
        print(f"   RMS Variance:   Original={orig_var:.4f} → Enhanced={enh_var:.4f} ({(enh_var/orig_var-1)*100:+.1f}%)")

    # Per-clip narrative analysis
    print(f"\n{'='*70}")
    print("PER-CLIP NARRATIVE IMPACT")
    print(f"{'='*70}")

    narrative_beats = {
        1: "intimate_presence",
        2: "intimate_presence",
        3: "tension_build",
        4: "tension_build",
        5: "muted_climax",
        6: "tension_build"
    }

    for clip_id in clips:
        beat = narrative_beats.get(clip_id, "unknown")
        if clip_id in results['enhanced_with_audio']:
            m = results['enhanced_with_audio'][clip_id]

            # Evaluate if metrics match narrative intent
            if beat == "intimate_presence":
                score = "Good" if m['rms'] < 0.08 and m['onset_density'] < 5 else "Needs tuning"
            elif beat == "tension_build":
                score = "Good" if m['rms_variance'] > 0.02 and m['onset_density'] > 3 else "Needs tuning"
            elif beat == "muted_climax":
                score = "Good" if m['crest_factor'] > 3 and m['rms_variance'] > 0.02 else "Needs tuning"
            else:
                score = "Unknown"

            print(f"\n   Clip {clip_id} ({beat}):")
            print(f"      RMS={m['rms']:.4f}, Onset={m['onset_density']:.1f}/s, Variance={m['rms_variance']:.4f}")
            print(f"      Narrative Match: {score}")

    # Create comprehensive comparison visualization - ALL 4 CONDITIONS
    fig, axes = plt.subplots(3, 2, figsize=(14, 14))
    fig.suptitle('Enhanced vs Original Layer 2 Comparison\n(All Conditions: With/Without Audio × Original/Enhanced)', fontsize=14)

    x = np.arange(len(clips))
    clip_labels = [f'Clip {c}' for c in clips]
    width = 0.2

    # RMS Comparison - All 4 conditions
    ax = axes[0, 0]
    orig_a = [results['original_with_audio'].get(c, {}).get('rms', 0) for c in clips]
    orig_b = [results['original_no_audio'].get(c, {}).get('rms', 0) for c in clips]
    enh_a = [results['enhanced_with_audio'].get(c, {}).get('rms', 0) for c in clips]
    enh_b = [results['enhanced_no_audio'].get(c, {}).get('rms', 0) for c in clips]
    ax.bar(x - 1.5*width, orig_a, width, label='Orig+Audio', color='#3498db', alpha=0.8)
    ax.bar(x - 0.5*width, orig_b, width, label='Orig NoAudio', color='#85c1e9', alpha=0.8)
    ax.bar(x + 0.5*width, enh_a, width, label='Enh+Audio', color='#e74c3c', alpha=0.8)
    ax.bar(x + 1.5*width, enh_b, width, label='Enh NoAudio', color='#f1948a', alpha=0.8)
    ax.set_xticks(x)
    ax.set_xticklabels(clip_labels)
    ax.set_ylabel('RMS Energy')
    ax.set_title('Volume Level (RMS)')
    ax.legend(loc='upper left', fontsize=8)

    # Onset Density - All 4 conditions
    ax = axes[0, 1]
    orig_a = [results['original_with_audio'].get(c, {}).get('onset_density', 0) for c in clips]
    orig_b = [results['original_no_audio'].get(c, {}).get('onset_density', 0) for c in clips]
    enh_a = [results['enhanced_with_audio'].get(c, {}).get('onset_density', 0) for c in clips]
    enh_b = [results['enhanced_no_audio'].get(c, {}).get('onset_density', 0) for c in clips]
    ax.bar(x - 1.5*width, orig_a, width, label='Orig+Audio', color='#3498db', alpha=0.8)
    ax.bar(x - 0.5*width, orig_b, width, label='Orig NoAudio', color='#85c1e9', alpha=0.8)
    ax.bar(x + 0.5*width, enh_a, width, label='Enh+Audio', color='#e74c3c', alpha=0.8)
    ax.bar(x + 1.5*width, enh_b, width, label='Enh NoAudio', color='#f1948a', alpha=0.8)
    ax.set_xticks(x)
    ax.set_xticklabels(clip_labels)
    ax.set_ylabel('Onsets/sec')
    ax.set_title('Transient Density (Events)')
    ax.legend(loc='upper left', fontsize=8)

    # RMS Variance - All 4 conditions
    ax = axes[1, 0]
    orig_a = [results['original_with_audio'].get(c, {}).get('rms_variance', 0) for c in clips]
    orig_b = [results['original_no_audio'].get(c, {}).get('rms_variance', 0) for c in clips]
    enh_a = [results['enhanced_with_audio'].get(c, {}).get('rms_variance', 0) for c in clips]
    enh_b = [results['enhanced_no_audio'].get(c, {}).get('rms_variance', 0) for c in clips]
    ax.bar(x - 1.5*width, orig_a, width, label='Orig+Audio', color='#3498db', alpha=0.8)
    ax.bar(x - 0.5*width, orig_b, width, label='Orig NoAudio', color='#85c1e9', alpha=0.8)
    ax.bar(x + 0.5*width, enh_a, width, label='Enh+Audio', color='#e74c3c', alpha=0.8)
    ax.bar(x + 1.5*width, enh_b, width, label='Enh NoAudio', color='#f1948a', alpha=0.8)
    ax.set_xticks(x)
    ax.set_xticklabels(clip_labels)
    ax.set_ylabel('RMS Std Dev')
    ax.set_title('Dynamic Variation Over Time')
    ax.legend(loc='upper left', fontsize=8)

    # Spectral Centroid - All 4 conditions
    ax = axes[1, 1]
    orig_a = [results['original_with_audio'].get(c, {}).get('centroid_mean', 0) for c in clips]
    orig_b = [results['original_no_audio'].get(c, {}).get('centroid_mean', 0) for c in clips]
    enh_a = [results['enhanced_with_audio'].get(c, {}).get('centroid_mean', 0) for c in clips]
    enh_b = [results['enhanced_no_audio'].get(c, {}).get('centroid_mean', 0) for c in clips]
    ax.bar(x - 1.5*width, orig_a, width, label='Orig+Audio', color='#3498db', alpha=0.8)
    ax.bar(x - 0.5*width, orig_b, width, label='Orig NoAudio', color='#85c1e9', alpha=0.8)
    ax.bar(x + 0.5*width, enh_a, width, label='Enh+Audio', color='#e74c3c', alpha=0.8)
    ax.bar(x + 1.5*width, enh_b, width, label='Enh NoAudio', color='#f1948a', alpha=0.8)
    ax.set_xticks(x)
    ax.set_xticklabels(clip_labels)
    ax.set_ylabel('Frequency (Hz)')
    ax.set_title('Spectral Centroid (Brightness)')
    ax.legend(loc='upper left', fontsize=8)

    # Frequency band comparison - Enhanced With vs Without Audio
    ax = axes[2, 0]
    bands = ['sub_bass', 'bass', 'mid', 'high']
    band_labels = ['Sub\nBass', 'Bass', 'Mid', 'High']
    bx = np.arange(len(bands))
    enh_a_bands = {b: np.mean([results['enhanced_with_audio'][c]['band_energy'].get(b, 0) for c in clips]) for b in bands}
    enh_b_bands = {b: np.mean([results['enhanced_no_audio'][c]['band_energy'].get(b, 0) for c in clips]) for b in bands}
    ax.bar(bx - 0.2, [enh_a_bands[b] for b in bands], 0.4, label='Enhanced+Audio', color='#e74c3c', alpha=0.8)
    ax.bar(bx + 0.2, [enh_b_bands[b] for b in bands], 0.4, label='Enhanced NoAudio', color='#f1948a', alpha=0.8)
    ax.set_xticks(bx)
    ax.set_xticklabels(band_labels)
    ax.set_ylabel('Energy Ratio')
    ax.set_title('Enhanced: Frequency Band Distribution')
    ax.legend()

    # Original vs Enhanced Aggregate Summary
    ax = axes[2, 1]
    metrics = ['RMS\nEnergy', 'Onset\nDensity', 'RMS\nVariance']
    mx = np.arange(len(metrics))

    # Calculate averages for each condition
    def safe_mean(data_dict, key):
        vals = [data_dict.get(c, {}).get(key, 0) for c in clips]
        return np.mean(vals) if vals else 0

    orig_a_avg = [safe_mean(results['original_with_audio'], 'rms'),
                  safe_mean(results['original_with_audio'], 'onset_density') / 15,  # Normalize
                  safe_mean(results['original_with_audio'], 'rms_variance')]
    orig_b_avg = [safe_mean(results['original_no_audio'], 'rms'),
                  safe_mean(results['original_no_audio'], 'onset_density') / 15,
                  safe_mean(results['original_no_audio'], 'rms_variance')]
    enh_a_avg = [safe_mean(results['enhanced_with_audio'], 'rms'),
                 safe_mean(results['enhanced_with_audio'], 'onset_density') / 15,
                 safe_mean(results['enhanced_with_audio'], 'rms_variance')]
    enh_b_avg = [safe_mean(results['enhanced_no_audio'], 'rms'),
                 safe_mean(results['enhanced_no_audio'], 'onset_density') / 15,
                 safe_mean(results['enhanced_no_audio'], 'rms_variance')]

    ax.bar(mx - 1.5*width, orig_a_avg, width, label='Orig+Audio', color='#3498db', alpha=0.8)
    ax.bar(mx - 0.5*width, orig_b_avg, width, label='Orig NoAudio', color='#85c1e9', alpha=0.8)
    ax.bar(mx + 0.5*width, enh_a_avg, width, label='Enh+Audio', color='#e74c3c', alpha=0.8)
    ax.bar(mx + 1.5*width, enh_b_avg, width, label='Enh NoAudio', color='#f1948a', alpha=0.8)
    ax.set_xticks(mx)
    ax.set_xticklabels(metrics)
    ax.set_ylabel('Normalized Value')
    ax.set_title('Aggregate Comparison (All Conditions)')
    ax.legend(loc='upper right', fontsize=8)

    plt.tight_layout()
    plot_path = OUTPUT_DIR / 'enhanced_comparison_full.png'
    plt.savefig(plot_path, dpi=150)
    plt.close()

    print(f"\n   Visualization saved: {plot_path}")

    # Save full report
    report = {
        'clips_analyzed': clips,
        'results': results
    }
    report_path = OUTPUT_DIR / 'enhanced_analysis.json'
    with open(report_path, 'w') as f:
        json.dump(report, f, indent=2, default=float)

    print(f"   Full report: {report_path}")
    print(f"\n{'='*70}\n")


if __name__ == '__main__':
    main()
