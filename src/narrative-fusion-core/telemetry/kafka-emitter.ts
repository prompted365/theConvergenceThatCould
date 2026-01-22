/**
 * Kafka Telemetry Emitter - Sentinel Emit Helper
 *
 * Publishes telemetry events to Kafka for:
 * - Real-time monitoring
 * - Audit trail
 * - Cross-venture correlation
 * - Performance analysis
 */

import { Kafka, Producer, RecordMetadata } from 'kafkajs';
import { TelemetryEvent, KafkaTelemetryConfig } from '../types';

export class KafkaTelemetryEmitter {
  private kafka: Kafka;
  private producer: Producer;
  private config: KafkaTelemetryConfig;
  private connected: boolean = false;
  private batchQueue: TelemetryEvent[] = [];
  private batchTimer: NodeJS.Timeout | null = null;

  constructor(config: KafkaTelemetryConfig) {
    this.config = config;
    this.kafka = new Kafka({
      clientId: config.clientId,
      brokers: config.brokers,
    });
    this.producer = this.kafka.producer();
  }

  /**
   * Connect to Kafka cluster
   */
  async connect(): Promise<void> {
    if (this.connected) return;

    await this.producer.connect();
    this.connected = true;

    console.log('✓ Kafka telemetry emitter connected');
    console.log(`  Topic: ${this.config.topic}`);
    console.log(`  Batching: ${this.config.enableBatching ? 'enabled' : 'disabled'}`);

    if (this.config.enableBatching) {
      this.startBatchTimer();
    }
  }

  /**
   * Disconnect from Kafka
   */
  async disconnect(): Promise<void> {
    if (!this.connected) return;

    // Flush any remaining batched events
    if (this.batchQueue.length > 0) {
      await this.flushBatch();
    }

    if (this.batchTimer) {
      clearInterval(this.batchTimer);
      this.batchTimer = null;
    }

    await this.producer.disconnect();
    this.connected = false;

    console.log('✓ Kafka telemetry emitter disconnected');
  }

  /**
   * Emit telemetry event (sentinel emit helper)
   *
   * Publishes to Kafka with automatic batching if enabled
   */
  async emit(event: TelemetryEvent): Promise<void> {
    if (!this.connected) {
      throw new Error('Kafka emitter not connected - call connect() first');
    }

    if (this.config.enableBatching) {
      // Add to batch queue
      this.batchQueue.push(event);

      // Flush if batch size reached
      if (this.batchQueue.length >= (this.config.batchSize || 100)) {
        await this.flushBatch();
      }
    } else {
      // Send immediately
      await this.sendEvent(event);
    }
  }

  /**
   * Emit multiple events (batch convenience method)
   */
  async emitBatch(events: TelemetryEvent[]): Promise<void> {
    if (!this.connected) {
      throw new Error('Kafka emitter not connected');
    }

    await this.sendBatch(events);
  }

  /**
   * Send single event to Kafka
   */
  private async sendEvent(event: TelemetryEvent): Promise<RecordMetadata[]> {
    const message = {
      key: event.eventType,
      value: JSON.stringify({
        timestamp: event.timestamp.toISOString(),
        eventType: event.eventType,
        metadata: event.metadata,
        severity: event.severity,
        venture: event.venture,
      }),
      headers: {
        'event-type': event.eventType,
        severity: event.severity,
        ...(event.venture && { venture: event.venture }),
      },
    };

    return await this.producer.send({
      topic: this.config.topic,
      messages: [message],
    });
  }

  /**
   * Send batch of events to Kafka
   */
  private async sendBatch(events: TelemetryEvent[]): Promise<RecordMetadata[]> {
    if (events.length === 0) return [];

    const messages = events.map(event => ({
      key: event.eventType,
      value: JSON.stringify({
        timestamp: event.timestamp.toISOString(),
        eventType: event.eventType,
        metadata: event.metadata,
        severity: event.severity,
        venture: event.venture,
      }),
      headers: {
        'event-type': event.eventType,
        severity: event.severity,
        ...(event.venture && { venture: event.venture }),
      },
    }));

    return await this.producer.send({
      topic: this.config.topic,
      messages,
    });
  }

  /**
   * Flush batch queue
   */
  private async flushBatch(): Promise<void> {
    if (this.batchQueue.length === 0) return;

    const batch = [...this.batchQueue];
    this.batchQueue = [];

    await this.sendBatch(batch);

    console.log(`✓ Flushed ${batch.length} telemetry events to Kafka`);
  }

  /**
   * Start batch flush timer
   */
  private startBatchTimer(): void {
    const timeout = this.config.batchTimeoutMs || 5000;

    this.batchTimer = setInterval(async () => {
      await this.flushBatch();
    }, timeout);
  }
}

/**
 * Sentinel Emit Helper - Convenience Functions
 */

let _globalEmitter: KafkaTelemetryEmitter | null = null;

/**
 * Initialize global emitter
 */
export function initTelemetryEmitter(config: KafkaTelemetryConfig): void {
  _globalEmitter = new KafkaTelemetryEmitter(config);
}

/**
 * Get global emitter instance
 */
export function getEmitter(): KafkaTelemetryEmitter {
  if (!_globalEmitter) {
    throw new Error('Telemetry emitter not initialized - call initTelemetryEmitter() first');
  }
  return _globalEmitter;
}

/**
 * Quick emit - Sentinel helper
 */
export async function emitTelemetry(event: TelemetryEvent): Promise<void> {
  await getEmitter().emit(event);
}

/**
 * Create telemetry event (builder pattern)
 */
export function createEvent(
  eventType: TelemetryEvent['eventType'],
  metadata: Record<string, unknown>,
  severity: TelemetryEvent['severity'] = 'info',
  venture?: string
): TelemetryEvent {
  return {
    timestamp: new Date(),
    eventType,
    metadata,
    severity,
    venture,
  };
}

/**
 * Common telemetry event creators
 */

export function signalIngested(
  signalId: string,
  source: string,
  venture?: string
): TelemetryEvent {
  return createEvent(
    'signal_ingested',
    { signalId, source },
    'info',
    venture
  );
}

export function zoneClassified(
  signalId: string,
  zone: string,
  confidence: number,
  venture?: string
): TelemetryEvent {
  return createEvent(
    'zone_classified',
    { signalId, zone, confidence },
    'info',
    venture
  );
}

export function grammarExtracted(
  signalId: string,
  grammarSections: string[],
  venture?: string
): TelemetryEvent {
  return createEvent(
    'grammar_extracted',
    { signalId, grammarSections },
    'info',
    venture
  );
}

export function correlationDetected(
  signal1: string,
  signal2: string,
  correlationType: string,
  confidence: number,
  venture?: string
): TelemetryEvent {
  return createEvent(
    'correlation_detected',
    { signal1, signal2, correlationType, confidence },
    'info',
    venture
  );
}

export function ethicalViolation(
  signalId: string,
  violationType: string,
  layer: string,
  severity: 'critical' | 'high' | 'medium' | 'low',
  remediation: string,
  venture?: string
): TelemetryEvent {
  return createEvent(
    'ethical_violation',
    { signalId, violationType, layer, remediation },
    severity === 'critical' ? 'critical' : severity === 'high' ? 'error' : 'warning',
    venture
  );
}

export function audioGenerated(
  signalId: string,
  duration: number,
  zone: string,
  generationTimeMs: number,
  venture?: string
): TelemetryEvent {
  return createEvent(
    'audio_generated',
    { signalId, duration, zone, generationTimeMs },
    'info',
    venture
  );
}

export function manifoldOperatorApplied(
  operatorId: string,
  signalId: string,
  beforeState: unknown,
  afterState: unknown,
  prediction: unknown,
  venture?: string
): TelemetryEvent {
  return createEvent(
    'manifold_operator_applied',
    { operatorId, signalId, beforeState, afterState, prediction },
    'info',
    venture
  );
}

export function persistenceAlert(
  alertType: string,
  severity: 'warning' | 'critical',
  description: string,
  metrics: unknown,
  venture?: string
): TelemetryEvent {
  return createEvent(
    'persistence_alert',
    { alertType, description, metrics },
    severity === 'critical' ? 'critical' : 'warning',
    venture
  );
}
