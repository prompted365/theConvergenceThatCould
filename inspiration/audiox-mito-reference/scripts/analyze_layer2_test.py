#!/usr/bin/env python3
"""
Analyze differences between Layer 2 test outputs:
- Test A: WITH audio conditioning
- Test B: WITHOUT audio conditioning

Compares spectral characteristics, dynamics, and temporal patterns.
"""

import os
import json
import numpy as np
import soundfile as sf
from pathlib import Path
from scipy import signal
from scipy.stats import pearsonr
import matplotlib
matplotlib.use('Agg')  # Non-interactive backend
import matplotlib.pyplot as plt

# Paths
TEST_A_DIR = Path("/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/layer2_test/20260115_174736_with_audio")
TEST_B_DIR = Path("/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/layer2_test/20260115_174736_no_audio")
OUTPUT_DIR = Path("/Volumes/T7 Shield/audioXWorkBench/AudioX/outputs/layer2_test/analysis")


def load_audio(path):
    """Load audio file and return mono waveform + sample rate"""
    audio, sr = sf.read(path)
    if audio.ndim > 1:
        audio = np.mean(audio, axis=1)  # Convert to mono
    return audio, sr


def compute_rms_envelope(audio, sr, frame_ms=50):
    """Compute RMS energy envelope"""
    frame_len = int(sr * frame_ms / 1000)
    hop_len = frame_len // 2

    rms = []
    for i in range(0, len(audio) - frame_len, hop_len):
        frame = audio[i:i+frame_len]
        rms.append(np.sqrt(np.mean(frame**2)))

    return np.array(rms)


def compute_spectral_centroid(audio, sr, n_fft=2048, hop_length=512):
    """Compute spectral centroid over time"""
    centroids = []
    for i in range(0, len(audio) - n_fft, hop_length):
        frame = audio[i:i+n_fft]
        spectrum = np.abs(np.fft.rfft(frame * np.hanning(n_fft)))
        freqs = np.fft.rfftfreq(n_fft, 1/sr)

        if np.sum(spectrum) > 0:
            centroid = np.sum(freqs * spectrum) / np.sum(spectrum)
        else:
            centroid = 0
        centroids.append(centroid)

    return np.array(centroids)


def compute_spectral_bandwidth(audio, sr, n_fft=2048, hop_length=512):
    """Compute spectral bandwidth over time"""
    bandwidths = []
    for i in range(0, len(audio) - n_fft, hop_length):
        frame = audio[i:i+n_fft]
        spectrum = np.abs(np.fft.rfft(frame * np.hanning(n_fft)))
        freqs = np.fft.rfftfreq(n_fft, 1/sr)

        if np.sum(spectrum) > 0:
            centroid = np.sum(freqs * spectrum) / np.sum(spectrum)
            bandwidth = np.sqrt(np.sum(((freqs - centroid)**2) * spectrum) / np.sum(spectrum))
        else:
            bandwidth = 0
        bandwidths.append(bandwidth)

    return np.array(bandwidths)


def compute_frequency_bands(audio, sr):
    """Compute energy in different frequency bands"""
    # Define bands
    bands = {
        'sub_bass': (20, 60),      # Rumble, impacts
        'bass': (60, 250),          # Body, warmth
        'low_mid': (250, 500),      # Fullness
        'mid': (500, 2000),         # Presence, voice
        'high_mid': (2000, 4000),   # Clarity, detail
        'high': (4000, 8000),       # Brilliance, air
        'ultra_high': (8000, 20000) # Sparkle
    }

    # Compute FFT
    n_fft = min(len(audio), 8192)
    spectrum = np.abs(np.fft.rfft(audio, n_fft))
    freqs = np.fft.rfftfreq(n_fft, 1/sr)

    band_energy = {}
    total_energy = np.sum(spectrum**2)

    for name, (low, high) in bands.items():
        mask = (freqs >= low) & (freqs < high)
        band_energy[name] = np.sum(spectrum[mask]**2) / total_energy if total_energy > 0 else 0

    return band_energy


def compute_dynamics(audio):
    """Compute dynamic range characteristics"""
    # Peak and RMS
    peak = np.max(np.abs(audio))
    rms = np.sqrt(np.mean(audio**2))

    # Crest factor (peak/RMS ratio)
    crest_factor = peak / rms if rms > 0 else 0

    # Dynamic range (dB)
    if rms > 0 and peak > 0:
        dynamic_range_db = 20 * np.log10(peak / (rms + 1e-10))
    else:
        dynamic_range_db = 0

    return {
        'peak': float(peak),
        'rms': float(rms),
        'crest_factor': float(crest_factor),
        'dynamic_range_db': float(dynamic_range_db)
    }


def compute_onset_density(audio, sr, threshold=0.1):
    """Estimate onset/transient density"""
    # Compute spectral flux
    n_fft = 2048
    hop = 512

    prev_spectrum = None
    flux = []

    for i in range(0, len(audio) - n_fft, hop):
        frame = audio[i:i+n_fft]
        spectrum = np.abs(np.fft.rfft(frame * np.hanning(n_fft)))

        if prev_spectrum is not None:
            diff = spectrum - prev_spectrum
            diff[diff < 0] = 0
            flux.append(np.sum(diff))

        prev_spectrum = spectrum

    flux = np.array(flux)

    # Count peaks above threshold
    if len(flux) > 0:
        flux_norm = flux / (np.max(flux) + 1e-10)
        peaks = signal.find_peaks(flux_norm, height=threshold, distance=5)[0]
        duration_sec = len(audio) / sr
        onset_density = len(peaks) / duration_sec
    else:
        onset_density = 0

    return float(onset_density)


def analyze_clip(wav_path):
    """Full analysis of a single audio clip"""
    audio, sr = load_audio(wav_path)

    return {
        'duration': len(audio) / sr,
        'sample_rate': sr,
        'dynamics': compute_dynamics(audio),
        'frequency_bands': compute_frequency_bands(audio, sr),
        'onset_density': compute_onset_density(audio, sr),
        'spectral_centroid_mean': float(np.mean(compute_spectral_centroid(audio, sr))),
        'spectral_bandwidth_mean': float(np.mean(compute_spectral_bandwidth(audio, sr))),
        'rms_envelope_std': float(np.std(compute_rms_envelope(audio, sr)))
    }


def compare_clips(analysis_a, analysis_b):
    """Compare two clip analyses"""
    comparison = {
        'dynamics_diff': {
            'peak_diff': analysis_a['dynamics']['peak'] - analysis_b['dynamics']['peak'],
            'rms_diff': analysis_a['dynamics']['rms'] - analysis_b['dynamics']['rms'],
            'crest_diff': analysis_a['dynamics']['crest_factor'] - analysis_b['dynamics']['crest_factor']
        },
        'spectral_diff': {
            'centroid_diff': analysis_a['spectral_centroid_mean'] - analysis_b['spectral_centroid_mean'],
            'bandwidth_diff': analysis_a['spectral_bandwidth_mean'] - analysis_b['spectral_bandwidth_mean']
        },
        'onset_density_diff': analysis_a['onset_density'] - analysis_b['onset_density'],
        'rms_variance_diff': analysis_a['rms_envelope_std'] - analysis_b['rms_envelope_std'],
        'band_energy_diff': {}
    }

    for band in analysis_a['frequency_bands']:
        comparison['band_energy_diff'][band] = (
            analysis_a['frequency_bands'][band] - analysis_b['frequency_bands'][band]
        )

    return comparison


def create_comparison_plot(clip_analyses, output_path):
    """Create visual comparison of all clips"""
    clips = sorted(clip_analyses.keys())

    fig, axes = plt.subplots(3, 2, figsize=(14, 12))
    fig.suptitle('Layer 2 Test: Audio Conditioning Comparison', fontsize=14)

    # 1. RMS Energy
    ax = axes[0, 0]
    rms_a = [clip_analyses[c]['test_a']['dynamics']['rms'] for c in clips]
    rms_b = [clip_analyses[c]['test_b']['dynamics']['rms'] for c in clips]
    x = np.arange(len(clips))
    ax.bar(x - 0.2, rms_a, 0.4, label='With Audio', color='#2ecc71')
    ax.bar(x + 0.2, rms_b, 0.4, label='No Audio', color='#e74c3c')
    ax.set_xticks(x)
    ax.set_xticklabels([f'Clip {c}' for c in clips])
    ax.set_ylabel('RMS Energy')
    ax.set_title('Overall Volume Level')
    ax.legend()

    # 2. Spectral Centroid
    ax = axes[0, 1]
    cent_a = [clip_analyses[c]['test_a']['spectral_centroid_mean'] for c in clips]
    cent_b = [clip_analyses[c]['test_b']['spectral_centroid_mean'] for c in clips]
    ax.bar(x - 0.2, cent_a, 0.4, label='With Audio', color='#2ecc71')
    ax.bar(x + 0.2, cent_b, 0.4, label='No Audio', color='#e74c3c')
    ax.set_xticks(x)
    ax.set_xticklabels([f'Clip {c}' for c in clips])
    ax.set_ylabel('Frequency (Hz)')
    ax.set_title('Spectral Centroid (Brightness)')
    ax.legend()

    # 3. Onset Density
    ax = axes[1, 0]
    onset_a = [clip_analyses[c]['test_a']['onset_density'] for c in clips]
    onset_b = [clip_analyses[c]['test_b']['onset_density'] for c in clips]
    ax.bar(x - 0.2, onset_a, 0.4, label='With Audio', color='#2ecc71')
    ax.bar(x + 0.2, onset_b, 0.4, label='No Audio', color='#e74c3c')
    ax.set_xticks(x)
    ax.set_xticklabels([f'Clip {c}' for c in clips])
    ax.set_ylabel('Onsets/sec')
    ax.set_title('Transient Density (Events)')
    ax.legend()

    # 4. Dynamic Range
    ax = axes[1, 1]
    dyn_a = [clip_analyses[c]['test_a']['dynamics']['crest_factor'] for c in clips]
    dyn_b = [clip_analyses[c]['test_b']['dynamics']['crest_factor'] for c in clips]
    ax.bar(x - 0.2, dyn_a, 0.4, label='With Audio', color='#2ecc71')
    ax.bar(x + 0.2, dyn_b, 0.4, label='No Audio', color='#e74c3c')
    ax.set_xticks(x)
    ax.set_xticklabels([f'Clip {c}' for c in clips])
    ax.set_ylabel('Crest Factor')
    ax.set_title('Dynamic Range')
    ax.legend()

    # 5. Frequency Band Distribution (Test A)
    ax = axes[2, 0]
    bands = ['sub_bass', 'bass', 'low_mid', 'mid', 'high_mid', 'high']
    band_labels = ['Sub', 'Bass', 'LowMid', 'Mid', 'HiMid', 'High']

    avg_bands_a = {b: np.mean([clip_analyses[c]['test_a']['frequency_bands'][b] for c in clips]) for b in bands}
    avg_bands_b = {b: np.mean([clip_analyses[c]['test_b']['frequency_bands'][b] for c in clips]) for b in bands}

    bx = np.arange(len(bands))
    ax.bar(bx - 0.2, [avg_bands_a[b] for b in bands], 0.4, label='With Audio', color='#2ecc71')
    ax.bar(bx + 0.2, [avg_bands_b[b] for b in bands], 0.4, label='No Audio', color='#e74c3c')
    ax.set_xticks(bx)
    ax.set_xticklabels(band_labels)
    ax.set_ylabel('Energy Ratio')
    ax.set_title('Frequency Band Distribution (Average)')
    ax.legend()

    # 6. RMS Variance (Temporal Dynamics)
    ax = axes[2, 1]
    var_a = [clip_analyses[c]['test_a']['rms_envelope_std'] for c in clips]
    var_b = [clip_analyses[c]['test_b']['rms_envelope_std'] for c in clips]
    ax.bar(x - 0.2, var_a, 0.4, label='With Audio', color='#2ecc71')
    ax.bar(x + 0.2, var_b, 0.4, label='No Audio', color='#e74c3c')
    ax.set_xticks(x)
    ax.set_xticklabels([f'Clip {c}' for c in clips])
    ax.set_ylabel('RMS Std Dev')
    ax.set_title('Volume Variation Over Time')
    ax.legend()

    plt.tight_layout()
    plt.savefig(output_path, dpi=150, bbox_inches='tight')
    plt.close()

    return output_path


def main():
    print(f"\n{'='*70}")
    print("Layer 2 Audio Analysis: With vs Without Audio Conditioning")
    print(f"{'='*70}")

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    clip_analyses = {}

    # Analyze clips 1-6
    for clip_id in range(1, 7):
        print(f"\n   Analyzing Clip {clip_id}...")

        wav_a = TEST_A_DIR / f"clip_{clip_id:03d}_with_audio.wav"
        wav_b = TEST_B_DIR / f"clip_{clip_id:03d}_no_audio.wav"

        if wav_a.exists() and wav_b.exists():
            analysis_a = analyze_clip(wav_a)
            analysis_b = analyze_clip(wav_b)
            comparison = compare_clips(analysis_a, analysis_b)

            clip_analyses[clip_id] = {
                'test_a': analysis_a,
                'test_b': analysis_b,
                'comparison': comparison
            }

            print(f"      Test A (with audio): RMS={analysis_a['dynamics']['rms']:.4f}, Onsets={analysis_a['onset_density']:.1f}/s")
            print(f"      Test B (no audio):   RMS={analysis_b['dynamics']['rms']:.4f}, Onsets={analysis_b['onset_density']:.1f}/s")
        else:
            print(f"      WARNING: Missing files for clip {clip_id}")

    # Create comparison plot
    print(f"\n   Creating comparison visualization...")
    plot_path = create_comparison_plot(clip_analyses, OUTPUT_DIR / "comparison_plot.png")
    print(f"      Saved: {plot_path}")

    # Compute aggregate statistics
    print(f"\n{'='*70}")
    print("AGGREGATE ANALYSIS")
    print(f"{'='*70}")

    all_clips = list(clip_analyses.keys())

    # Average differences
    avg_rms_diff = np.mean([clip_analyses[c]['comparison']['dynamics_diff']['rms_diff'] for c in all_clips])
    avg_onset_diff = np.mean([clip_analyses[c]['comparison']['onset_density_diff'] for c in all_clips])
    avg_centroid_diff = np.mean([clip_analyses[c]['comparison']['spectral_diff']['centroid_diff'] for c in all_clips])
    avg_variance_diff = np.mean([clip_analyses[c]['comparison']['rms_variance_diff'] for c in all_clips])

    print(f"\n   Average differences (Test A - Test B):")
    print(f"   ─────────────────────────────────────")
    print(f"   RMS Energy:        {avg_rms_diff:+.4f} {'(A louder)' if avg_rms_diff > 0 else '(B louder)'}")
    print(f"   Onset Density:     {avg_onset_diff:+.1f}/s {'(A more events)' if avg_onset_diff > 0 else '(B more events)'}")
    print(f"   Spectral Centroid: {avg_centroid_diff:+.0f} Hz {'(A brighter)' if avg_centroid_diff > 0 else '(B brighter)'}")
    print(f"   RMS Variance:      {avg_variance_diff:+.4f} {'(A more dynamic)' if avg_variance_diff > 0 else '(B more dynamic)'}")

    # Band-wise analysis
    print(f"\n   Frequency band differences (avg energy ratio):")
    print(f"   ─────────────────────────────────────────────")
    bands = ['sub_bass', 'bass', 'low_mid', 'mid', 'high_mid', 'high']
    for band in bands:
        avg_diff = np.mean([clip_analyses[c]['comparison']['band_energy_diff'][band] for c in all_clips])
        pct_diff = avg_diff * 100
        direction = "(A has more)" if avg_diff > 0 else "(B has more)"
        print(f"   {band:12s}: {pct_diff:+.1f}% {direction}")

    # Key findings
    print(f"\n{'='*70}")
    print("KEY FINDINGS")
    print(f"{'='*70}")

    findings = []

    if abs(avg_rms_diff) > 0.01:
        if avg_rms_diff > 0:
            findings.append("Audio conditioning produces LOUDER output - the model references input levels")
        else:
            findings.append("No-audio mode produces LOUDER output - model generates more confidently without reference")

    if abs(avg_onset_diff) > 1:
        if avg_onset_diff > 0:
            findings.append("Audio conditioning produces MORE transients - model adds complementary events")
        else:
            findings.append("No-audio mode produces MORE transients - model freely generates events from video")

    if abs(avg_centroid_diff) > 200:
        if avg_centroid_diff > 0:
            findings.append("Audio conditioning produces BRIGHTER sound - high frequency content preserved")
        else:
            findings.append("No-audio mode produces BRIGHTER sound - model emphasizes detail without masking concern")

    if abs(avg_variance_diff) > 0.01:
        if avg_variance_diff > 0:
            findings.append("Audio conditioning produces more DYNAMIC variation - model tracks input dynamics")
        else:
            findings.append("No-audio mode produces more DYNAMIC variation - model creates its own envelope")

    for i, finding in enumerate(findings, 1):
        print(f"   {i}. {finding}")

    # Save full analysis
    report = {
        'test_a_dir': str(TEST_A_DIR),
        'test_b_dir': str(TEST_B_DIR),
        'clips_analyzed': all_clips,
        'aggregate': {
            'avg_rms_diff': float(avg_rms_diff),
            'avg_onset_diff': float(avg_onset_diff),
            'avg_centroid_diff': float(avg_centroid_diff),
            'avg_variance_diff': float(avg_variance_diff)
        },
        'findings': findings,
        'per_clip': clip_analyses
    }

    report_path = OUTPUT_DIR / "analysis_report.json"
    with open(report_path, 'w') as f:
        json.dump(report, f, indent=2, default=float)

    print(f"\n   Full report saved: {report_path}")
    print(f"   Visualization: {plot_path}")
    print(f"\n{'='*70}\n")

    return report


if __name__ == '__main__':
    main()
