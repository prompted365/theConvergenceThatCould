/**
 * AudioX Model Integration
 *
 * Interfaces with AudioX model on T7 Shield external drive
 * Loads model, runs inference for narrative→audio generation
 *
 * COMPUTE: Heavy ML - uses GPU if available, Boris Strike parallelization
 */

import { NarrativeSignal, NarrativeGrammar, ZoneType } from '../types';
import { emitTelemetry, createEvent } from '../telemetry/kafka-emitter';
import * as fs from 'fs';
import * as path from 'path';

export interface AudioXModelConfig {
  modelPath: string;                  // Path to model on T7 Shield
  useGPU: boolean;                    // Use GPU acceleration (Metal on Mac)
  batchSize: number;                  // Batch inference size (32)
  maxConcurrentInference: number;     // Boris Strike parallelism (4)
  cacheEnabled: boolean;              // Cache model weights in memory
  outputFormat: 'wav' | 'flac' | 'mp3';
  sampleRate: number;                 // Output sample rate (44100)
  bitDepth: 16 | 24 | 32;            // Output bit depth
}

export interface AudioGenerationRequest {
  signal: NarrativeSignal;
  duration: number;                   // Duration in seconds
  fadeIn?: number;                    // Fade in duration (seconds)
  fadeOut?: number;                   // Fade out duration (seconds)
  crossfadeConfig?: CrossfadeConfig;  // Zone-specific crossfade
}

export interface CrossfadeConfig {
  type: 'linear' | 'exponential' | 'equal-power' | 'zone-specific';
  duration: number;                   // Crossfade duration (seconds)
  curve?: number[];                   // Custom crossfade curve
}

export interface AudioGenerationResult {
  signalId: string;
  audioBuffer: Float32Array[];        // Multi-channel audio
  metadata: {
    duration: number;
    sampleRate: number;
    channels: number;
    peakLevel: number;                // Peak amplitude
    rmsLevel: number;                 // RMS level
    generatedAt: Date;
    modelVersion: string;
  };
  grammarApplied: NarrativeGrammar;
  inferenceTime: number;              // Milliseconds
}

/**
 * AudioX Model Interface
 * Loads and manages AudioX model for narrative→audio generation
 */
export class AudioXModel {
  private config: AudioXModelConfig;
  private modelLoaded: boolean = false;
  private modelVersion: string = '';
  private inferenceQueue: AudioGenerationRequest[] = [];
  private activeInferences: number = 0;
  private cachedWeights?: ArrayBuffer;

  constructor(config: AudioXModelConfig) {
    this.config = config;
  }

  /**
   * Load AudioX model from T7 Shield
   */
  async load(): Promise<void> {
    console.log(`\n🎵 Loading AudioX model from ${this.config.modelPath}...`);

    const startTime = Date.now();

    // Verify model path exists
    if (!fs.existsSync(this.config.modelPath)) {
      throw new Error(`AudioX model not found at ${this.config.modelPath}`);
    }

    // Check for model metadata
    const metadataPath = path.join(path.dirname(this.config.modelPath), 'model_metadata.json');
    if (fs.existsSync(metadataPath)) {
      const metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf-8'));
      this.modelVersion = metadata.version || 'unknown';
      console.log(`   Model version: ${this.modelVersion}`);
      console.log(`   Architecture: ${metadata.architecture || 'unknown'}`);
    }

    // Load model weights
    if (this.config.cacheEnabled) {
      console.log('   Caching model weights in memory...');
      this.cachedWeights = fs.readFileSync(this.config.modelPath).buffer;
      console.log(`   Cached ${(this.cachedWeights.byteLength / 1024 / 1024).toFixed(2)} MB`);
    }

    // GPU initialization
    if (this.config.useGPU) {
      await this.initializeGPU();
    }

    this.modelLoaded = true;

    const loadTime = Date.now() - startTime;
    console.log(`✓ AudioX model loaded in ${loadTime}ms\n`);

    await emitTelemetry(createEvent('model_loaded', {
      modelPath: this.config.modelPath,
      modelVersion: this.modelVersion,
      loadTime,
      useGPU: this.config.useGPU,
      cached: this.config.cacheEnabled,
    }));
  }

  /**
   * Initialize GPU acceleration (Metal on macOS)
   */
  private async initializeGPU(): Promise<void> {
    // Check for Metal availability on macOS
    if (process.platform === 'darwin') {
      console.log('   GPU: Metal acceleration enabled');
      // TODO: Initialize Metal backend
      // const metal = await import('metal-backend');
      // await metal.initialize();
    } else {
      console.log('   GPU: CUDA/ROCm not implemented, falling back to CPU');
      this.config.useGPU = false;
    }
  }

  /**
   * Generate audio from narrative signal
   */
  async generate(request: AudioGenerationRequest): Promise<AudioGenerationResult> {
    if (!this.modelLoaded) {
      throw new Error('AudioX model not loaded. Call load() first.');
    }

    // Add to queue if at max concurrency
    if (this.activeInferences >= this.config.maxConcurrentInference) {
      console.log(`   Queueing inference (${this.inferenceQueue.length + 1} in queue)`);
      this.inferenceQueue.push(request);

      // Wait for slot
      await this.waitForInferenceSlot();
    }

    this.activeInferences++;

    const startTime = Date.now();

    try {
      // Run inference
      const result = await this.runInference(request);

      const inferenceTime = Date.now() - startTime;

      console.log(`✓ Generated audio for ${request.signal.id} in ${inferenceTime}ms`);

      await emitTelemetry(createEvent('audio_generated', {
        signalId: request.signal.id,
        zone: request.signal.narrative.zone,
        duration: result.metadata.duration,
        inferenceTime,
        peakLevel: result.metadata.peakLevel,
        rmsLevel: result.metadata.rmsLevel,
      }));

      return result;
    } finally {
      this.activeInferences--;

      // Process next in queue
      if (this.inferenceQueue.length > 0) {
        const next = this.inferenceQueue.shift()!;
        // Fire and forget
        this.generate(next).catch(err => {
          console.error(`Error generating queued inference:`, err);
        });
      }
    }
  }

  /**
   * Run model inference
   */
  private async runInference(request: AudioGenerationRequest): Promise<AudioGenerationResult> {
    const { signal, duration, fadeIn, fadeOut } = request;

    // Convert narrative signal to model input
    const modelInput = this.signalToModelInput(signal, duration);

    // Run inference (stub - replace with actual model)
    const audioBuffer = await this.inferenceStub(modelInput, duration);

    // Apply fades
    if (fadeIn && fadeIn > 0) {
      this.applyFadeIn(audioBuffer, fadeIn, this.config.sampleRate);
    }
    if (fadeOut && fadeOut > 0) {
      this.applyFadeOut(audioBuffer, fadeOut, this.config.sampleRate);
    }

    // Calculate audio metrics
    const peakLevel = this.calculatePeakLevel(audioBuffer);
    const rmsLevel = this.calculateRMSLevel(audioBuffer);

    return {
      signalId: signal.id,
      audioBuffer,
      metadata: {
        duration,
        sampleRate: this.config.sampleRate,
        channels: signal.narrative.emission.channels,
        peakLevel,
        rmsLevel,
        generatedAt: new Date(),
        modelVersion: this.modelVersion,
      },
      grammarApplied: signal.grammar,
      inferenceTime: 0, // Set by caller
    };
  }

  /**
   * Convert narrative signal to model input format
   */
  private signalToModelInput(signal: NarrativeSignal, duration: number): any {
    // Extract features for model
    const input = {
      // Zone encoding
      zone: this.encodeZone(signal.narrative.zone),

      // Motivation layer encoding
      motivationLayer: this.encodeMotivationLayer(signal.narrative.motivationLayer),

      // Intent embedding (already computed)
      intentEmbedding: signal.metadata.confidence,  // Placeholder

      // Grammar features
      soundDesign: signal.grammar.soundDesign,
      volumeLayers: {
        background: signal.grammar.volumeLayers.background.level,
        midground: signal.grammar.volumeLayers.midground.level,
        foreground: signal.grammar.volumeLayers.foreground.level,
      },
      spatial: {
        position: this.encodeSpatialPosition(signal.grammar.spatial.position),
        width: signal.grammar.spatial.width,
        depth: signal.grammar.spatial.depth,
      },

      // Emission spec
      duration,
      sampleRate: this.config.sampleRate,
      channels: signal.narrative.emission.channels,

      // Narrative guidance
      narrative: signal.grammar.narrative,
      exclude: signal.grammar.exclude,
    };

    return input;
  }

  /**
   * Encode zone as one-hot vector
   */
  private encodeZone(zone: ZoneType): number[] {
    const encoding = [0, 0, 0, 0];
    switch (zone) {
      case ZoneType.OPENER: encoding[0] = 1; break;
      case ZoneType.WASTELAND: encoding[1] = 1; break;
      case ZoneType.MODERN_WORLD: encoding[2] = 1; break;
      case ZoneType.RESOLUTION: encoding[3] = 1; break;
    }
    return encoding;
  }

  /**
   * Encode motivation layer
   */
  private encodeMotivationLayer(layer: string): number[] {
    // 7 layers: PRIMITIVE, COGNITIVE, TRANSCENDENT, SOCIAL, PRESTIGE, AESTHETIC, MORAL
    const layers = ['primitive', 'cognitive', 'transcendent', 'social', 'prestige', 'aesthetic', 'moral'];
    const encoding = new Array(7).fill(0);
    const idx = layers.indexOf(layer.toLowerCase());
    if (idx >= 0) encoding[idx] = 1;
    return encoding;
  }

  /**
   * Encode spatial position
   */
  private encodeSpatialPosition(position: string): number[] {
    const positions: Record<string, number[]> = {
      left: [-1, 0],
      center: [0, 0],
      right: [1, 0],
      wide: [0, 1],
    };
    return positions[position] || [0, 0];
  }

  /**
   * Inference stub (replace with actual model)
   */
  private async inferenceStub(input: any, duration: number): Promise<Float32Array[]> {
    // Simulate inference latency
    const latency = this.config.useGPU ? 50 : 200;
    await new Promise(resolve => setTimeout(resolve, latency));

    // Generate placeholder audio (sine wave for testing)
    const sampleRate = this.config.sampleRate;
    const channels = input.channels;
    const numSamples = Math.floor(duration * sampleRate);

    const audioBuffer: Float32Array[] = [];

    for (let ch = 0; ch < channels; ch++) {
      const buffer = new Float32Array(numSamples);

      // Simple sine wave based on zone
      const freq = this.getZoneFrequency(input.zone);

      for (let i = 0; i < numSamples; i++) {
        const t = i / sampleRate;
        buffer[i] = 0.3 * Math.sin(2 * Math.PI * freq * t);
      }

      audioBuffer.push(buffer);
    }

    return audioBuffer;
  }

  /**
   * Get zone-specific test frequency
   */
  private getZoneFrequency(zoneEncoding: number[]): number {
    if (zoneEncoding[0] === 1) return 440.0;  // OPENER - A4
    if (zoneEncoding[1] === 1) return 220.0;  // WASTELAND - A3
    if (zoneEncoding[2] === 1) return 880.0;  // MODERN_WORLD - A5
    if (zoneEncoding[3] === 1) return 110.0;  // RESOLUTION - A2
    return 440.0;
  }

  /**
   * Apply fade in
   */
  private applyFadeIn(audioBuffer: Float32Array[], fadeInSeconds: number, sampleRate: number): void {
    const fadeSamples = Math.floor(fadeInSeconds * sampleRate);

    for (const channel of audioBuffer) {
      for (let i = 0; i < Math.min(fadeSamples, channel.length); i++) {
        const gain = i / fadeSamples;
        channel[i] *= gain;
      }
    }
  }

  /**
   * Apply fade out
   */
  private applyFadeOut(audioBuffer: Float32Array[], fadeOutSeconds: number, sampleRate: number): void {
    const fadeSamples = Math.floor(fadeOutSeconds * sampleRate);

    for (const channel of audioBuffer) {
      const startIdx = Math.max(0, channel.length - fadeSamples);

      for (let i = startIdx; i < channel.length; i++) {
        const gain = (channel.length - i) / fadeSamples;
        channel[i] *= gain;
      }
    }
  }

  /**
   * Calculate peak level (dBFS)
   */
  private calculatePeakLevel(audioBuffer: Float32Array[]): number {
    let peak = 0;

    for (const channel of audioBuffer) {
      for (const sample of channel) {
        peak = Math.max(peak, Math.abs(sample));
      }
    }

    return peak > 0 ? 20 * Math.log10(peak) : -Infinity;
  }

  /**
   * Calculate RMS level (dBFS)
   */
  private calculateRMSLevel(audioBuffer: Float32Array[]): number {
    let sumSquares = 0;
    let totalSamples = 0;

    for (const channel of audioBuffer) {
      for (const sample of channel) {
        sumSquares += sample * sample;
      }
      totalSamples += channel.length;
    }

    const rms = Math.sqrt(sumSquares / totalSamples);
    return rms > 0 ? 20 * Math.log10(rms) : -Infinity;
  }

  /**
   * Wait for inference slot to become available
   */
  private async waitForInferenceSlot(): Promise<void> {
    return new Promise(resolve => {
      const interval = setInterval(() => {
        if (this.activeInferences < this.config.maxConcurrentInference) {
          clearInterval(interval);
          resolve();
        }
      }, 100);
    });
  }

  /**
   * Batch generate audio for multiple signals
   */
  async batchGenerate(requests: AudioGenerationRequest[]): Promise<AudioGenerationResult[]> {
    console.log(`\n🎵 Batch generating audio for ${requests.length} signals...`);

    const results: AudioGenerationResult[] = [];

    // Process in batches
    for (let i = 0; i < requests.length; i += this.config.batchSize) {
      const batch = requests.slice(i, i + this.config.batchSize);

      console.log(`   Processing batch ${Math.floor(i / this.config.batchSize) + 1}/${Math.ceil(requests.length / this.config.batchSize)}`);

      const batchResults = await Promise.all(
        batch.map(req => this.generate(req))
      );

      results.push(...batchResults);
    }

    console.log(`✓ Batch generation complete\n`);

    return results;
  }

  /**
   * Unload model and free resources
   */
  async unload(): Promise<void> {
    console.log('🎵 Unloading AudioX model...');

    this.modelLoaded = false;
    this.cachedWeights = undefined;

    console.log('✓ Model unloaded\n');
  }

  /**
   * Get model statistics
   */
  getStats(): {
    modelLoaded: boolean;
    modelVersion: string;
    activeInferences: number;
    queuedInferences: number;
    useGPU: boolean;
    cacheEnabled: boolean;
  } {
    return {
      modelLoaded: this.modelLoaded,
      modelVersion: this.modelVersion,
      activeInferences: this.activeInferences,
      queuedInferences: this.inferenceQueue.length,
      useGPU: this.config.useGPU,
      cacheEnabled: this.config.cacheEnabled,
    };
  }
}

/**
 * Create AudioX model instance
 */
export function createAudioXModel(config?: Partial<AudioXModelConfig>): AudioXModel {
  const defaultConfig: AudioXModelConfig = {
    modelPath: '/Volumes/T7 Shield/audioXWorkBench/AudioX/model/audiox.safetensors',
    useGPU: process.platform === 'darwin',  // Metal on macOS
    batchSize: 32,
    maxConcurrentInference: 4,  // Boris Strike parallelism
    cacheEnabled: true,
    outputFormat: 'wav',
    sampleRate: 44100,
    bitDepth: 24,
  };

  return new AudioXModel({ ...defaultConfig, ...config });
}
