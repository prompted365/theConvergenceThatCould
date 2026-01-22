/**
 * Render-Stage Observed Metrics Emitter
 *
 * Baselines targets vs actual automatically
 * Tracks performance across pipeline stages
 */

import { RenderStageMetrics } from '../types';
import { emitTelemetry, createEvent } from '../telemetry/kafka-emitter';

/**
 * Metrics collector for a single render stage
 */
export class StageMetricsCollector {
  private stageId: string;
  private stageName: string;
  private targetMetrics: {
    coherence: number;
    latency: number;
    throughput: number;
  };
  private observations: {
    coherence: number[];
    latency: number[];
    throughput: number[];
  } = {
    coherence: [],
    latency: [],
    throughput: [],
  };

  constructor(
    stageId: string,
    stageName: string,
    targetMetrics: {
      coherence: number;
      latency: number;
      throughput: number;
    }
  ) {
    this.stageId = stageId;
    this.stageName = stageName;
    this.targetMetrics = targetMetrics;
  }

  /**
   * Record observation
   */
  observe(metrics: {
    coherence: number;
    latency: number;
    throughput: number;
  }): void {
    this.observations.coherence.push(metrics.coherence);
    this.observations.latency.push(metrics.latency);
    this.observations.throughput.push(metrics.throughput);

    // Keep window size manageable
    const maxWindow = 1000;
    if (this.observations.coherence.length > maxWindow) {
      this.observations.coherence.shift();
      this.observations.latency.shift();
      this.observations.throughput.shift();
    }
  }

  /**
   * Get current observed metrics (average of recent window)
   */
  getObservedMetrics(windowSize: number = 100): {
    coherence: number;
    latency: number;
    throughput: number;
  } {
    const recentCoherence = this.observations.coherence.slice(-windowSize);
    const recentLatency = this.observations.latency.slice(-windowSize);
    const recentThroughput = this.observations.throughput.slice(-windowSize);

    return {
      coherence: this.avg(recentCoherence),
      latency: this.avg(recentLatency),
      throughput: this.avg(recentThroughput),
    };
  }

  /**
   * Emit metrics to Kafka
   */
  async emit(venture?: string): Promise<void> {
    const observed = this.getObservedMetrics();

    const metrics: RenderStageMetrics = {
      stageId: this.stageId,
      stageName: this.stageName,
      targetMetrics: this.targetMetrics,
      observedMetrics: observed,
      delta: {
        coherence: observed.coherence - this.targetMetrics.coherence,
        latency: observed.latency - this.targetMetrics.latency,
        throughput: observed.throughput - this.targetMetrics.throughput,
      },
      timestamp: new Date(),
    };

    // Emit to Kafka
    await emitTelemetry(
      createEvent(
        'signal_ingested', // Reuse event type, could create 'render_stage_metrics'
        {
          stage: this.stageId,
          metrics,
        },
        this.determineSeverity(metrics.delta),
        venture
      )
    );
  }

  /**
   * Get summary statistics
   */
  getSummary(): {
    observations: number;
    coherence: { min: number; max: number; avg: number; std: number };
    latency: { min: number; max: number; avg: number; std: number };
    throughput: { min: number; max: number; avg: number; std: number };
  } {
    return {
      observations: this.observations.coherence.length,
      coherence: this.getStats(this.observations.coherence),
      latency: this.getStats(this.observations.latency),
      throughput: this.getStats(this.observations.throughput),
    };
  }

  private avg(arr: number[]): number {
    if (arr.length === 0) return 0;
    return arr.reduce((sum, val) => sum + val, 0) / arr.length;
  }

  private getStats(arr: number[]): { min: number; max: number; avg: number; std: number } {
    if (arr.length === 0) {
      return { min: 0, max: 0, avg: 0, std: 0 };
    }

    const min = Math.min(...arr);
    const max = Math.max(...arr);
    const avg = this.avg(arr);
    const variance = arr.reduce((sum, val) => sum + Math.pow(val - avg, 2), 0) / arr.length;
    const std = Math.sqrt(variance);

    return { min, max, avg, std };
  }

  private determineSeverity(delta: {
    coherence: number;
    latency: number;
    throughput: number;
  }): 'info' | 'warning' | 'error' | 'critical' {
    // Coherence delta (negative is bad)
    if (delta.coherence < -0.2) return 'critical';
    if (delta.coherence < -0.1) return 'error';

    // Latency delta (positive is bad)
    if (delta.latency > 500) return 'critical';
    if (delta.latency > 200) return 'warning';

    // Throughput delta (negative is bad)
    if (delta.throughput < -50) return 'critical';
    if (delta.throughput < -20) return 'warning';

    return 'info';
  }
}

/**
 * Pipeline Metrics Manager
 * Manages metrics collectors for all stages
 */
export class PipelineMetricsManager {
  private stages: Map<string, StageMetricsCollector> = new Map();
  private emitInterval: NodeJS.Timeout | null = null;

  /**
   * Register a stage
   */
  registerStage(
    stageId: string,
    stageName: string,
    targetMetrics: {
      coherence: number;
      latency: number;
      throughput: number;
    }
  ): StageMetricsCollector {
    const collector = new StageMetricsCollector(stageId, stageName, targetMetrics);
    this.stages.set(stageId, collector);
    return collector;
  }

  /**
   * Get stage collector
   */
  getStage(stageId: string): StageMetricsCollector | undefined {
    return this.stages.get(stageId);
  }

  /**
   * Start automatic emission (every N seconds)
   */
  startAutoEmit(intervalMs: number = 10000, venture?: string): void {
    if (this.emitInterval) {
      clearInterval(this.emitInterval);
    }

    this.emitInterval = setInterval(async () => {
      await this.emitAll(venture);
    }, intervalMs);

    console.log(`✓ Auto-emit started: ${intervalMs}ms interval`);
  }

  /**
   * Stop automatic emission
   */
  stopAutoEmit(): void {
    if (this.emitInterval) {
      clearInterval(this.emitInterval);
      this.emitInterval = null;
      console.log('✓ Auto-emit stopped');
    }
  }

  /**
   * Emit all stage metrics
   */
  async emitAll(venture?: string): Promise<void> {
    for (const collector of this.stages.values()) {
      await collector.emit(venture);
    }
  }

  /**
   * Get summary for all stages
   */
  getSummary(): Record<string, ReturnType<StageMetricsCollector['getSummary']>> {
    const summary: Record<string, ReturnType<StageMetricsCollector['getSummary']>> = {};

    for (const [stageId, collector] of this.stages.entries()) {
      summary[stageId] = collector.getSummary();
    }

    return summary;
  }

  /**
   * Print summary to console
   */
  printSummary(): void {
    const summary = this.getSummary();

    console.log('\n📊 Pipeline Metrics Summary');
    console.log('='.repeat(80));

    for (const [stageId, stats] of Object.entries(summary)) {
      console.log(`\n${stageId}:`);
      console.log(`  Observations: ${stats.observations}`);
      console.log(`  Coherence: avg=${stats.coherence.avg.toFixed(2)} std=${stats.coherence.std.toFixed(2)}`);
      console.log(`  Latency: avg=${stats.latency.avg.toFixed(0)}ms std=${stats.latency.std.toFixed(0)}ms`);
      console.log(`  Throughput: avg=${stats.throughput.avg.toFixed(1)}/s std=${stats.throughput.std.toFixed(1)}/s`);
    }

    console.log('='.repeat(80));
  }
}

/**
 * Create default pipeline metrics manager
 */
export function createPipelineMetrics(): PipelineMetricsManager {
  const manager = new PipelineMetricsManager();

  // Register default stages with target metrics
  manager.registerStage('ingest', 'Signal Ingestion', {
    coherence: 0.85,
    latency: 50,
    throughput: 100,
  });

  manager.registerStage('classify', 'Zone Classification', {
    coherence: 0.90,
    latency: 100,
    throughput: 80,
  });

  manager.registerStage('correlate', 'Correlation', {
    coherence: 0.95,
    latency: 200,
    throughput: 50,
  });

  manager.registerStage('fuse', 'Zone Fusion', {
    coherence: 0.92,
    latency: 150,
    throughput: 60,
  });

  manager.registerStage('ethical-check', 'Motivation Check', {
    coherence: 1.0,
    latency: 50,
    throughput: 100,
  });

  manager.registerStage('enrich', 'Enrichment', {
    coherence: 0.88,
    latency: 300,
    throughput: 40,
  });

  return manager;
}
