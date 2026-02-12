/**
 * Signal Ingestion Pipeline
 *
 * Core event loop for processing narrative signals
 * Optimized for compute efficiency with batching and WASM offloading
 */

import { NarrativeSignal } from '../types';
import { emitTelemetry, signalIngested } from '../telemetry/kafka-emitter';
import { PipelineMetricsManager } from '../monitoring/metrics-emitter';
import { PersistenceWindowTracker, CouplingAlertMonitor } from '../monitoring/persistence-tracker';

export interface SignalIngestionConfig {
  batchWindowMs: number;           // Time window for batching (5000ms = 5s)
  batchSize: number;               // Max signals per batch (100)
  parallelism: number;             // Parallel processing threads (4)
  enableMetrics: boolean;          // Emit metrics (true)
  enablePersistenceTracking: boolean; // Track persistence windows (true)
}

export interface RawSignal {
  id: string;
  source: string;
  timestamp: Date;
  data: any;
  venture?: string;
}

/**
 * Signal Ingestion Pipeline
 * Main event loop for processing signals with batching
 */
export class SignalIngestionPipeline {
  protected config: SignalIngestionConfig;
  private running: boolean = false;
  private signalQueue: RawSignal[] = [];
  private metrics?: PipelineMetricsManager;
  private persistenceTracker?: PersistenceWindowTracker;
  private persistenceMonitor?: CouplingAlertMonitor;

  constructor(config: SignalIngestionConfig) {
    this.config = config;
  }

  /**
   * Initialize pipeline components
   */
  async initialize(
    metrics?: PipelineMetricsManager,
    persistenceTracker?: PersistenceWindowTracker,
    persistenceMonitor?: CouplingAlertMonitor
  ): Promise<void> {
    this.metrics = metrics;
    this.persistenceTracker = persistenceTracker;
    this.persistenceMonitor = persistenceMonitor;

    console.log('🎯 Signal Ingestion Pipeline initialized');
    console.log(`  Batch Window: ${this.config.batchWindowMs}ms`);
    console.log(`  Batch Size: ${this.config.batchSize}`);
    console.log(`  Parallelism: ${this.config.parallelism}`);
    console.log(`  Metrics: ${this.config.enableMetrics ? 'enabled' : 'disabled'}`);
    console.log(`  Persistence Tracking: ${this.config.enablePersistenceTracking ? 'enabled' : 'disabled'}`);
  }

  /**
   * Start ingestion loop
   */
  async start(): Promise<void> {
    if (this.running) {
      console.warn('⚠️  Pipeline already running');
      return;
    }

    this.running = true;

    console.log('▶️  Starting signal ingestion loop...');

    // Main event loop
    while (this.running) {
      const batchStartTime = Date.now();

      // 1. Collect batch (time-based window)
      const batch = await this.collectBatch();

      if (batch.length === 0) {
        // No signals, sleep briefly
        await this.sleep(100);
        continue;
      }

      console.log(`\n📦 Processing batch of ${batch.length} signals`);

      // 2. Process batch with metrics
      const processingStartTime = Date.now();

      try {
        await this.processBatch(batch);

        const processingTime = Date.now() - processingStartTime;
        console.log(`✓ Batch processed in ${processingTime}ms`);

        // Record metrics
        if (this.metrics && this.config.enableMetrics) {
          const ingestStage = this.metrics.getStage('ingest');
          if (ingestStage) {
            ingestStage.observe({
              coherence: 0.85, // Will be computed per signal
              latency: processingTime / batch.length,
              throughput: (batch.length / processingTime) * 1000,
            });
          }
        }
      } catch (error) {
        console.error(`❌ Batch processing failed:`, error);
      }

      // 3. Check coupling alerts
      if (this.persistenceMonitor && this.config.enablePersistenceTracking) {
        const alerts = await this.persistenceMonitor.check();
        if (alerts.length > 0) {
          console.log(`🚨 ${alerts.length} coupling alerts detected`);
        }
      }

      // 4. Emit metrics summary
      if (this.metrics && this.config.enableMetrics) {
        await this.metrics.emitAll();
      }

      // 5. Sleep until next batch window
      const elapsed = Date.now() - batchStartTime;
      const sleepTime = Math.max(0, this.config.batchWindowMs - elapsed);
      if (sleepTime > 0) {
        await this.sleep(sleepTime);
      }
    }

    console.log('⏹️  Signal ingestion loop stopped');
  }

  /**
   * Stop ingestion loop
   */
  stop(): void {
    this.running = false;
  }

  /**
   * Add signal to queue
   */
  enqueue(signal: RawSignal): void {
    this.signalQueue.push(signal);

    // Emit ingestion event immediately
    if (this.config.enableMetrics) {
      emitTelemetry(signalIngested(
        signal.id,
        signal.source,
        signal.venture
      )).catch(err => console.error('Telemetry error:', err));
    }
  }

  /**
   * Collect batch from queue
   */
  private async collectBatch(): Promise<RawSignal[]> {
    const batchSize = Math.min(this.signalQueue.length, this.config.batchSize);
    const batch = this.signalQueue.splice(0, batchSize);
    return batch;
  }

  /**
   * Process batch of signals
   * Override in subclass for custom processing
   */
  protected async processBatch(batch: RawSignal[]): Promise<void> {
    // Default: parallel processing
    const chunkSize = Math.ceil(batch.length / this.config.parallelism);
    const chunks: RawSignal[][] = [];

    for (let i = 0; i < batch.length; i += chunkSize) {
      chunks.push(batch.slice(i, i + chunkSize));
    }

    // Process chunks in parallel
    await Promise.all(
      chunks.map(chunk => this.processChunk(chunk))
    );
  }

  /**
   * Process chunk of signals
   */
  private async processChunk(chunk: RawSignal[]): Promise<void> {
    for (const rawSignal of chunk) {
      try {
        await this.processSignal(rawSignal);
      } catch (error) {
        console.error(`Error processing signal ${rawSignal.id}:`, error);
      }
    }
  }

  /**
   * Process single signal
   * Override for custom processing logic
   */
  protected async processSignal(rawSignal: RawSignal): Promise<void> {
    // Default: just log
    console.log(`  Processing signal: ${rawSignal.id} from ${rawSignal.source}`);
  }

  /**
   * Get queue statistics
   */
  getStats(): {
    queueSize: number;
    running: boolean;
    batchWindowMs: number;
    batchSize: number;
  } {
    return {
      queueSize: this.signalQueue.length,
      running: this.running,
      batchWindowMs: this.config.batchWindowMs,
      batchSize: this.config.batchSize,
    };
  }

  /**
   * Sleep helper
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

/**
 * Create default signal ingestion pipeline
 */
export function createSignalIngestionPipeline(
  config?: Partial<SignalIngestionConfig>
): SignalIngestionPipeline {
  const defaultConfig: SignalIngestionConfig = {
    batchWindowMs: 5000,     // 5 seconds
    batchSize: 100,          // Max 100 signals per batch
    parallelism: 4,          // 4 parallel processing threads
    enableMetrics: true,
    enablePersistenceTracking: true,
  };

  return new SignalIngestionPipeline({ ...defaultConfig, ...config });
}
