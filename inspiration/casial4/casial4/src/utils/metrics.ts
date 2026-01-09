import pino from 'pino';
import { config } from '../config';

export interface MetricData {
  name: string;
  value: number;
  timestamp: Date;
  tags?: Record<string, string>;
}

export interface PerformanceMetrics {
  requestCount: number;
  errorCount: number;
  averageLatency: number;
  p50Latency: number;
  p95Latency: number;
  p99Latency: number;
  embeddingGenerationTime: number;
  searchTime: number;
  totalCost: number;
}

export class MetricsTracker {
  private logger = pino({ level: config.logLevel });
  private metrics: MetricData[] = [];
  private latencies: number[] = [];
  private costs: number[] = [];
  private embeddingTimes: number[] = [];
  private searchTimes: number[] = [];
  private requestCount = 0;
  private errorCount = 0;
  
  private readonly maxMetricsSize = 10000; // Keep last 10k metrics
  private readonly maxLatencySize = 1000;  // Keep last 1k latencies for percentiles

  track(name: string, value: number, tags?: Record<string, string>): void {
    const metric: MetricData = {
      name,
      value,
      timestamp: new Date(),
      tags
    };

    this.metrics.push(metric);
    
    // Maintain size limits
    if (this.metrics.length > this.maxMetricsSize) {
      this.metrics.shift();
    }

    // Track specific metrics for performance analysis
    switch (name) {
      case 'request.latency':
        this.latencies.push(value);
        if (this.latencies.length > this.maxLatencySize) {
          this.latencies.shift();
        }
        break;
      case 'request.count':
        this.requestCount++;
        break;
      case 'request.error':
        this.errorCount++;
        break;
      case 'embedding.generation_time':
        this.embeddingTimes.push(value);
        if (this.embeddingTimes.length > this.maxLatencySize) {
          this.embeddingTimes.shift();
        }
        break;
      case 'search.query_time':
        this.searchTimes.push(value);
        if (this.searchTimes.length > this.maxLatencySize) {
          this.searchTimes.shift();
        }
        break;
      case 'request.cost':
        this.costs.push(value);
        if (this.costs.length > this.maxLatencySize) {
          this.costs.shift();
        }
        break;
    }

    // Log metrics in debug mode
    this.logger.debug({ metric }, 'Metric tracked');
  }

  increment(name: string, tags?: Record<string, string>): void {
    this.track(name, 1, tags);
  }

  timer(): { end: () => number } {
    const start = Date.now();
    return {
      end: () => {
        const duration = Date.now() - start;
        return duration;
      }
    };
  }

  getPerformanceMetrics(): PerformanceMetrics {
    return {
      requestCount: this.requestCount,
      errorCount: this.errorCount,
      averageLatency: this.calculateAverage(this.latencies),
      p50Latency: this.calculatePercentile(this.latencies, 0.5),
      p95Latency: this.calculatePercentile(this.latencies, 0.95),
      p99Latency: this.calculatePercentile(this.latencies, 0.99),
      embeddingGenerationTime: this.calculateAverage(this.embeddingTimes),
      searchTime: this.calculateAverage(this.searchTimes),
      totalCost: this.costs.reduce((sum, cost) => sum + cost, 0)
    };
  }

  getMetricsByName(name: string, limit = 100): MetricData[] {
    return this.metrics
      .filter(m => m.name === name)
      .slice(-limit);
  }

  getMetricsByTimeRange(startTime: Date, endTime: Date): MetricData[] {
    return this.metrics.filter(
      m => m.timestamp >= startTime && m.timestamp <= endTime
    );
  }

  reset(): void {
    this.metrics = [];
    this.latencies = [];
    this.costs = [];
    this.embeddingTimes = [];
    this.searchTimes = [];
    this.requestCount = 0;
    this.errorCount = 0;
    this.logger.info('Metrics reset');
  }

  private calculateAverage(values: number[]): number {
    if (values.length === 0) return 0;
    return values.reduce((sum, val) => sum + val, 0) / values.length;
  }

  private calculatePercentile(values: number[], percentile: number): number {
    if (values.length === 0) return 0;
    
    const sorted = [...values].sort((a, b) => a - b);
    const index = Math.ceil(sorted.length * percentile) - 1;
    return sorted[Math.max(0, Math.min(index, sorted.length - 1))];
  }

  // Export metrics in Prometheus format
  exportPrometheus(): string {
    const metrics = this.getPerformanceMetrics();
    const lines: string[] = [];

    // Request metrics
    lines.push(`# HELP qwen3_rag_request_count Total number of requests`);
    lines.push(`# TYPE qwen3_rag_request_count counter`);
    lines.push(`qwen3_rag_request_count ${metrics.requestCount}`);

    lines.push(`# HELP qwen3_rag_error_count Total number of errors`);
    lines.push(`# TYPE qwen3_rag_error_count counter`);
    lines.push(`qwen3_rag_error_count ${metrics.errorCount}`);

    // Latency metrics
    lines.push(`# HELP qwen3_rag_latency_milliseconds Request latency in milliseconds`);
    lines.push(`# TYPE qwen3_rag_latency_milliseconds summary`);
    lines.push(`qwen3_rag_latency_milliseconds{quantile="0.5"} ${metrics.p50Latency}`);
    lines.push(`qwen3_rag_latency_milliseconds{quantile="0.95"} ${metrics.p95Latency}`);
    lines.push(`qwen3_rag_latency_milliseconds{quantile="0.99"} ${metrics.p99Latency}`);
    lines.push(`qwen3_rag_latency_milliseconds_sum ${metrics.averageLatency * metrics.requestCount}`);
    lines.push(`qwen3_rag_latency_milliseconds_count ${metrics.requestCount}`);

    // Embedding and search time
    lines.push(`# HELP qwen3_rag_embedding_time_milliseconds Embedding generation time`);
    lines.push(`# TYPE qwen3_rag_embedding_time_milliseconds gauge`);
    lines.push(`qwen3_rag_embedding_time_milliseconds ${metrics.embeddingGenerationTime}`);

    lines.push(`# HELP qwen3_rag_search_time_milliseconds Search query time`);
    lines.push(`# TYPE qwen3_rag_search_time_milliseconds gauge`);
    lines.push(`qwen3_rag_search_time_milliseconds ${metrics.searchTime}`);

    // Cost metrics
    lines.push(`# HELP qwen3_rag_total_cost_usd Total cost in USD`);
    lines.push(`# TYPE qwen3_rag_total_cost_usd gauge`);
    lines.push(`qwen3_rag_total_cost_usd ${metrics.totalCost}`);

    return lines.join('\n');
  }
}

// Singleton instance
export const metrics = new MetricsTracker();