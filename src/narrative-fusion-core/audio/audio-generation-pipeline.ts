/**
 * Audio Generation Pipeline
 *
 * End-to-end pipeline: Narrative Signals → Audio Files
 * Integrates AudioX model, zone crossfades, Boris Strike parallelization
 *
 * FLOW: Signals → Model → Crossfades → Output
 */

import { NarrativeSignal, ZoneType } from '../types';
import { AudioXModel, createAudioXModel, AudioGenerationRequest, AudioGenerationResult } from './audiox-model';
import { ZoneCrossfadeEngine, createZoneCrossfadeEngine } from './zone-crossfades';
import { BorisStrikeEngine, createBorisStrikeEngine } from './boris-strike-parallelization';
import { emitTelemetry, createEvent } from '../telemetry/kafka-emitter';
import * as fs from 'fs';
import * as path from 'path';

export interface AudioGenerationPipelineConfig {
  modelPath: string;                 // AudioX model path
  outputDir: string;                 // Output directory for audio files
  useBorisStrike: boolean;           // Enable parallelization
  numWorkers: number;                // Boris Strike workers (4-8)
  applyCrossfades: boolean;          // Apply zone crossfades
  outputFormat: 'wav' | 'flac';      // Output format
  normalizeOutput: boolean;          // Normalize to -1 dBFS peak
  venture?: string;                  // Venture identifier for telemetry
}

export interface AudioSegment {
  signal: NarrativeSignal;
  result: AudioGenerationResult;
  zone: ZoneType;
  startTime: number;                 // Start time in final mix (seconds)
  duration: number;
}

export interface FinalMix {
  audioBuffer: Float32Array[];
  segments: AudioSegment[];
  metadata: {
    totalDuration: number;
    sampleRate: number;
    channels: number;
    peakLevel: number;
    rmsLevel: number;
    numSegments: number;
    zoneSequence: ZoneType[];
  };
}

/**
 * Audio Generation Pipeline
 * Converts narrative signals to audio files
 */
export class AudioGenerationPipeline {
  private config: AudioGenerationPipelineConfig;
  private model: AudioXModel;
  private crossfadeEngine: ZoneCrossfadeEngine;
  private borisStrike?: BorisStrikeEngine;

  constructor(config: AudioGenerationPipelineConfig) {
    this.config = config;

    // Initialize model
    this.model = createAudioXModel({
      modelPath: config.modelPath,
      outputFormat: 'wav',  // Internal format
    });

    // Initialize crossfade engine
    this.crossfadeEngine = createZoneCrossfadeEngine();

    // Initialize Boris Strike if enabled
    if (config.useBorisStrike) {
      this.borisStrike = createBorisStrikeEngine(this.model, {
        numWorkers: config.numWorkers,
        queueStrategy: 'zone-based',
      });
    }
  }

  /**
   * Initialize pipeline
   */
  async initialize(): Promise<void> {
    console.log('\n🎵 Initializing Audio Generation Pipeline...');

    // Load AudioX model
    await this.model.load();

    // Initialize Boris Strike
    if (this.borisStrike) {
      await this.borisStrike.initialize();
    }

    // Create output directory
    if (!fs.existsSync(this.config.outputDir)) {
      fs.mkdirSync(this.config.outputDir, { recursive: true });
      console.log(`✓ Created output directory: ${this.config.outputDir}`);
    }

    console.log('✓ Audio Generation Pipeline ready\n');

    await emitTelemetry(createEvent('audio_pipeline_initialized', {
      modelPath: this.config.modelPath,
      outputDir: this.config.outputDir,
      useBorisStrike: this.config.useBorisStrike,
      numWorkers: this.config.numWorkers,
      venture: this.config.venture,
    }));
  }

  /**
   * Generate audio for single signal
   */
  async generateSingle(signal: NarrativeSignal, duration?: number): Promise<AudioGenerationResult> {
    console.log(`\n🎵 Generating audio for signal ${signal.id}...`);

    const actualDuration = duration || signal.narrative.emission.duration;

    const request: AudioGenerationRequest = {
      signal,
      duration: actualDuration,
      fadeIn: 0.1,   // 100ms fade in
      fadeOut: 0.5,  // 500ms fade out
    };

    const result = await this.model.generate(request);

    console.log(`✓ Generated ${actualDuration}s audio for ${signal.id}`);

    return result;
  }

  /**
   * Generate audio for multiple signals with crossfades
   */
  async generateSequence(signals: NarrativeSignal[]): Promise<FinalMix> {
    console.log(`\n🎵 Generating audio sequence for ${signals.length} signals...`);

    const startTime = Date.now();

    // Prepare generation requests
    const requests: AudioGenerationRequest[] = signals.map(signal => ({
      signal,
      duration: signal.narrative.emission.duration,
      fadeIn: 0,   // No individual fades (crossfades will handle)
      fadeOut: 0,
    }));

    // Generate audio (parallel or sequential)
    let results: AudioGenerationResult[];

    if (this.borisStrike) {
      console.log('⚡ Using Boris Strike parallel generation...');
      const borisResult = await this.borisStrike.batchGenerate(requests);
      results = borisResult.results;

      console.log(`⚡ Boris Strike speedup: ${borisResult.speedup.toFixed(2)}x`);
    } else {
      console.log('🔄 Using sequential generation...');
      results = await this.model.batchGenerate(requests);
    }

    // Create segments
    const segments: AudioSegment[] = [];
    let currentTime = 0;

    for (let i = 0; i < signals.length; i++) {
      segments.push({
        signal: signals[i],
        result: results[i],
        zone: signals[i].narrative.zone,
        startTime: currentTime,
        duration: results[i].metadata.duration,
      });

      currentTime += results[i].metadata.duration;
    }

    // Apply crossfades if enabled
    let finalBuffer: Float32Array[];

    if (this.config.applyCrossfades && segments.length > 1) {
      console.log('\n🔀 Applying zone-specific crossfades...');

      const crossfadeSegments = segments.map(seg => ({
        buffer: seg.result.audioBuffer,
        zone: seg.zone,
      }));

      finalBuffer = this.crossfadeEngine.batchCrossfade(
        crossfadeSegments,
        results[0].metadata.sampleRate
      );

      console.log('✓ Crossfades applied');
    } else {
      // Concatenate without crossfades
      console.log('🔗 Concatenating segments...');
      finalBuffer = this.concatenateBuffers(results.map(r => r.audioBuffer));
    }

    // Normalize if enabled
    if (this.config.normalizeOutput) {
      console.log('📊 Normalizing output to -1 dBFS...');
      this.normalizeBuffer(finalBuffer, -1.0);
    }

    // Calculate final metrics
    const peakLevel = this.calculatePeakLevel(finalBuffer);
    const rmsLevel = this.calculateRMSLevel(finalBuffer);
    const totalDuration = finalBuffer[0].length / results[0].metadata.sampleRate;

    const totalTime = Date.now() - startTime;

    console.log(`\n✓ Audio sequence complete:`);
    console.log(`   Total duration: ${totalDuration.toFixed(2)}s`);
    console.log(`   Segments: ${segments.length}`);
    console.log(`   Peak level: ${peakLevel.toFixed(2)} dBFS`);
    console.log(`   RMS level: ${rmsLevel.toFixed(2)} dBFS`);
    console.log(`   Generation time: ${totalTime}ms`);

    await emitTelemetry(createEvent('audio_sequence_generated', {
      numSignals: signals.length,
      totalDuration,
      peakLevel,
      rmsLevel,
      generationTime: totalTime,
      useBorisStrike: this.config.useBorisStrike,
      venture: this.config.venture,
    }));

    return {
      audioBuffer: finalBuffer,
      segments,
      metadata: {
        totalDuration,
        sampleRate: results[0].metadata.sampleRate,
        channels: results[0].metadata.channels,
        peakLevel,
        rmsLevel,
        numSegments: segments.length,
        zoneSequence: segments.map(s => s.zone),
      },
    };
  }

  /**
   * Generate and save audio sequence to file
   */
  async generateAndSave(signals: NarrativeSignal[], outputFilename: string): Promise<string> {
    // Generate audio
    const mix = await this.generateSequence(signals);

    // Save to file
    const outputPath = path.join(this.config.outputDir, outputFilename);
    await this.saveAudioFile(mix.audioBuffer, mix.metadata.sampleRate, outputPath);

    console.log(`\n✓ Saved audio to: ${outputPath}`);

    // Save metadata
    const metadataPath = outputPath.replace(/\.\w+$/, '.json');
    fs.writeFileSync(metadataPath, JSON.stringify({
      metadata: mix.metadata,
      segments: mix.segments.map(s => ({
        signalId: s.signal.id,
        zone: s.zone,
        startTime: s.startTime,
        duration: s.duration,
        intent: s.signal.narrative.intent,
      })),
    }, null, 2));

    console.log(`✓ Saved metadata to: ${metadataPath}`);

    await emitTelemetry(createEvent('audio_file_saved', {
      outputPath,
      numSegments: mix.segments.length,
      duration: mix.metadata.totalDuration,
      venture: this.config.venture,
    }));

    return outputPath;
  }

  /**
   * Concatenate audio buffers
   */
  private concatenateBuffers(buffers: Float32Array[][]): Float32Array[] {
    if (buffers.length === 0) return [];

    const channels = buffers[0].length;
    const totalLength = buffers.reduce((sum, buf) => sum + buf[0].length, 0);

    const result: Float32Array[] = [];

    for (let ch = 0; ch < channels; ch++) {
      const channel = new Float32Array(totalLength);
      let offset = 0;

      for (const buffer of buffers) {
        channel.set(buffer[ch], offset);
        offset += buffer[ch].length;
      }

      result.push(channel);
    }

    return result;
  }

  /**
   * Normalize buffer to target peak level (dBFS)
   */
  private normalizeBuffer(buffer: Float32Array[], targetPeakDB: number): void {
    const currentPeak = this.calculatePeakLinear(buffer);

    if (currentPeak === 0) return;

    const targetPeak = Math.pow(10, targetPeakDB / 20);
    const gain = targetPeak / currentPeak;

    for (const channel of buffer) {
      for (let i = 0; i < channel.length; i++) {
        channel[i] *= gain;
      }
    }
  }

  /**
   * Calculate peak level (linear)
   */
  private calculatePeakLinear(buffer: Float32Array[]): number {
    let peak = 0;

    for (const channel of buffer) {
      for (const sample of channel) {
        peak = Math.max(peak, Math.abs(sample));
      }
    }

    return peak;
  }

  /**
   * Calculate peak level (dBFS)
   */
  private calculatePeakLevel(buffer: Float32Array[]): number {
    const peak = this.calculatePeakLinear(buffer);
    return peak > 0 ? 20 * Math.log10(peak) : -Infinity;
  }

  /**
   * Calculate RMS level (dBFS)
   */
  private calculateRMSLevel(buffer: Float32Array[]): number {
    let sumSquares = 0;
    let totalSamples = 0;

    for (const channel of buffer) {
      for (const sample of channel) {
        sumSquares += sample * sample;
      }
      totalSamples += channel.length;
    }

    const rms = Math.sqrt(sumSquares / totalSamples);
    return rms > 0 ? 20 * Math.log10(rms) : -Infinity;
  }

  /**
   * Save audio buffer to WAV file
   */
  private async saveAudioFile(buffer: Float32Array[], sampleRate: number, outputPath: string): Promise<void> {
    // WAV file format:
    // - RIFF header
    // - fmt chunk (16 bytes for PCM)
    // - data chunk

    const channels = buffer.length;
    const bitsPerSample = 24;
    const bytesPerSample = bitsPerSample / 8;
    const numSamples = buffer[0].length;
    const dataSize = numSamples * channels * bytesPerSample;

    // Create WAV buffer
    const wavBuffer = Buffer.alloc(44 + dataSize);

    // RIFF header
    wavBuffer.write('RIFF', 0);
    wavBuffer.writeUInt32LE(36 + dataSize, 4);
    wavBuffer.write('WAVE', 8);

    // fmt chunk
    wavBuffer.write('fmt ', 12);
    wavBuffer.writeUInt32LE(16, 16);              // Chunk size
    wavBuffer.writeUInt16LE(1, 20);               // Audio format (PCM)
    wavBuffer.writeUInt16LE(channels, 22);
    wavBuffer.writeUInt32LE(sampleRate, 24);
    wavBuffer.writeUInt32LE(sampleRate * channels * bytesPerSample, 28); // Byte rate
    wavBuffer.writeUInt16LE(channels * bytesPerSample, 32); // Block align
    wavBuffer.writeUInt16LE(bitsPerSample, 34);

    // data chunk
    wavBuffer.write('data', 36);
    wavBuffer.writeUInt32LE(dataSize, 40);

    // Write interleaved samples (24-bit PCM)
    let offset = 44;

    for (let i = 0; i < numSamples; i++) {
      for (let ch = 0; ch < channels; ch++) {
        // Convert float to 24-bit PCM
        const sample = Math.max(-1, Math.min(1, buffer[ch][i]));
        const intSample = Math.round(sample * 0x7FFFFF);

        wavBuffer.writeIntLE(intSample, offset, 3);
        offset += 3;
      }
    }

    // Write file
    fs.writeFileSync(outputPath, wavBuffer);
  }

  /**
   * Shutdown pipeline
   */
  async shutdown(): Promise<void> {
    console.log('\n🎵 Shutting down Audio Generation Pipeline...');

    await this.model.unload();

    console.log('✓ Pipeline shutdown complete\n');
  }

  /**
   * Get pipeline statistics
   */
  getStats(): {
    modelStats: any;
    borisStrikeStats?: any;
  } {
    return {
      modelStats: this.model.getStats(),
      borisStrikeStats: this.borisStrike?.getWorkerStats(),
    };
  }
}

/**
 * Create audio generation pipeline
 */
export function createAudioGenerationPipeline(
  config?: Partial<AudioGenerationPipelineConfig>
): AudioGenerationPipeline {
  const defaultConfig: AudioGenerationPipelineConfig = {
    modelPath: '/Volumes/T7 Shield/audioXWorkBench/AudioX/model/audiox.safetensors',
    outputDir: './output/audio',
    useBorisStrike: true,
    numWorkers: 4,
    applyCrossfades: true,
    outputFormat: 'wav',
    normalizeOutput: true,
  };

  return new AudioGenerationPipeline({ ...defaultConfig, ...config });
}
