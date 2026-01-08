/**
 * Persistence Bridge
 *
 * Bridges the correlation engine with ContextPersistence layer
 * Converts StreamSignals to ContextualSignals and stores correlations
 */

import { CorrelationEngine } from './correlation-engine.js';
import { StreamSignal, CorrelationResult, UnifiedTimeline } from './types.js';
import { ContextPersistence, ContextScope, ContextualSignal } from '../context/ContextPersistence.js';
import crypto from 'crypto';

export class PersistenceBridge {
  private correlationEngine: CorrelationEngine;
  private contextPersistence: ContextPersistence;

  constructor(
    correlationEngine: CorrelationEngine,
    contextPersistence: ContextPersistence
  ) {
    this.correlationEngine = correlationEngine;
    this.contextPersistence = contextPersistence;

    // Listen to correlation events and persist them
    this.setupEventListeners();
  }

  /**
   * Convert StreamSignal to ContextualSignal for persistence
   */
  streamSignalToContextual(streamSignal: StreamSignal, scope: ContextScope): ContextualSignal {
    // Extract entities from stream signal
    const extracted_entities: ContextualSignal['extracted_entities'] = {
      people: [],
      projects: [],
      decisions: [],
      blockers: [],
      commitments: []
    };

    streamSignal.content.entities?.forEach(entity => {
      switch (entity.type) {
        case 'person':
          extracted_entities.people?.push(entity.value);
          break;
        case 'project':
          extracted_entities.projects?.push(entity.value);
          break;
        case 'decision':
          extracted_entities.decisions?.push(entity.value);
          break;
        case 'blocker':
          extracted_entities.blockers?.push(entity.value);
          break;
        case 'commitment':
          extracted_entities.commitments?.push(entity.value);
          break;
      }
    });

    // Map stream source to contextual source
    const sourceMap: Record<string, ContextualSignal['source']> = {
      'meetgeek': 'meetgeek',
      'github': 'github',
      'filesystem': 'filesystem',
      'screenpipe': 'manual',  // Screenpipe doesn't have direct mapping
      'eesystem-podcast': 'manual'  // Podcast content mapped as manual
    };

    return {
      id: streamSignal.id,
      scope,
      timestamp: streamSignal.timestamp.toISOString(),
      source: sourceMap[streamSignal.source] || 'manual',
      content: {
        text: streamSignal.content.text,
        metadata: streamSignal.metadata.raw_payload,
        keywords: streamSignal.content.keywords,
        sentiment: streamSignal.content.sentiment,
        entities: streamSignal.content.entities
      },
      correlations: this.correlationEngine.getCorrelationsForSignal(streamSignal.id).map(c => c.id),
      extracted_entities
    };
  }

  /**
   * Persist a stream signal to the appropriate context
   */
  async persistStreamSignal(streamSignal: StreamSignal, scope?: ContextScope): Promise<void> {
    // Infer scope if not provided
    const inferredScope = scope || this.inferScope(streamSignal);

    // Convert to contextual signal
    const contextualSignal = this.streamSignalToContextual(streamSignal, inferredScope);

    // Persist using ContextPersistence
    await this.contextPersistence.persistSignal(contextualSignal, inferredScope);
  }

  /**
   * Persist multiple signals in batch
   */
  async persistBatch(signals: StreamSignal[], scope?: ContextScope): Promise<void> {
    for (const signal of signals) {
      await this.persistStreamSignal(signal, scope);
    }
  }

  /**
   * Persist a correlation result as a special signal
   */
  async persistCorrelation(correlation: CorrelationResult, scope: ContextScope): Promise<void> {
    const correlationSignal: ContextualSignal = {
      id: `correlation-${correlation.id}`,
      scope,
      timestamp: correlation.timestamp.toISOString(),
      source: 'manual',
      content: {
        correlation_type: correlation.correlation_type,
        signal_ids: correlation.signals.map(s => s.id),
        insights: correlation.insights,
        confidence: correlation.confidence
      },
      correlations: correlation.signals.map(s => s.id),
      extracted_entities: {
        people: correlation.insights.key_entities
          .filter(e => e.type === 'person')
          .map(e => e.value),
        projects: correlation.insights.key_entities
          .filter(e => e.type === 'project')
          .map(e => e.value)
      }
    };

    await this.contextPersistence.persistSignal(correlationSignal, scope);
  }

  /**
   * Persist a unified timeline
   */
  async persistTimeline(timeline: UnifiedTimeline): Promise<void> {
    // Store timeline as a special context artifact
    const context = await this.contextPersistence.getContext(timeline.scope);

    // Store timeline in contextual memory
    context.contextual.set('timeline', {
      start_time: timeline.start_time,
      end_time: timeline.end_time,
      events: timeline.events,
      correlations: timeline.correlations,
      stats: {
        total_events: timeline.stats.total_events,
        events_by_source: Array.from(timeline.stats.events_by_source.entries()),
        events_by_type: Array.from(timeline.stats.events_by_type.entries()),
        correlation_count: timeline.stats.correlation_count,
        participants: Array.from(timeline.stats.participants),
        artifacts: Array.from(timeline.stats.artifacts)
      }
    });

    // Save context
    await this.contextPersistence['saveContext'](timeline.scope, context);
  }

  /**
   * Query signals from a specific time range and scope
   */
  async querySignals(
    scope: ContextScope,
    startTime?: Date,
    endTime?: Date
  ): Promise<ContextualSignal[]> {
    const context = await this.contextPersistence.getContext(scope);
    const signals: ContextualSignal[] = [];

    // Search through working memory
    for (const [key, value] of context.working.entries()) {
      const signal = value as ContextualSignal;

      if (startTime && new Date(signal.timestamp) < startTime) continue;
      if (endTime && new Date(signal.timestamp) > endTime) continue;

      signals.push(signal);
    }

    return signals;
  }

  /**
   * Get correlation insights for a scope
   */
  async getCorrelationInsights(scope: ContextScope): Promise<{
    total_correlations: number;
    by_type: Map<string, number>;
    key_patterns: any[];
  }> {
    const context = await this.contextPersistence.getContext(scope);

    // Count correlations by type
    const byType = new Map<string, number>();
    let totalCorrelations = 0;

    for (const [key, value] of context.pattern.entries()) {
      if (key.startsWith('correlation:')) {
        totalCorrelations++;
        const type = key.split(':')[1];
        byType.set(type, (byType.get(type) || 0) + 1);
      }
    }

    // Extract key patterns
    const keyPatterns = Array.from(context.pattern.entries())
      .filter(([key]) => !key.startsWith('correlation:'))
      .sort((a, b) => (b[1] as number) - (a[1] as number))
      .slice(0, 10)
      .map(([pattern, count]) => ({ pattern, count }));

    return {
      total_correlations: totalCorrelations,
      by_type: byType,
      key_patterns: keyPatterns
    };
  }

  /**
   * Auto-sync: periodically persist signals from correlation engine
   */
  startAutoSync(intervalMinutes = 5): void {
    setInterval(async () => {
      try {
        // This would fetch recent signals from the engine and persist them
        console.log('[PersistenceBridge] Auto-sync running...');

        // Get health status to see how many signals are cached
        const health = await this.correlationEngine.getHealthStatus();
        const engineStatus = health.get('engine');

        if (engineStatus && engineStatus.signalsCached > 0) {
          console.log(`[PersistenceBridge] ${engineStatus.signalsCached} signals cached, ${engineStatus.correlationsCached} correlations found`);
        }
      } catch (error) {
        console.error('[PersistenceBridge] Auto-sync failed:', error);
      }
    }, intervalMinutes * 60 * 1000);
  }

  // === Private Methods ===

  private setupEventListeners(): void {
    // Listen to signal fetch events
    this.correlationEngine.on('signals-fetched', async (data: { source: string; count: number }) => {
      console.log(`[PersistenceBridge] ${data.count} signals fetched from ${data.source}`);
    });

    // Listen to correlation completion events
    this.correlationEngine.on('correlations-completed', async (data: { count: number }) => {
      console.log(`[PersistenceBridge] ${data.count} correlations completed`);
    });

    // Listen to adapter errors
    this.correlationEngine.on('adapter-error', (data: { source: string; error: any }) => {
      console.error(`[PersistenceBridge] Adapter error from ${data.source}:`, data.error);
    });
  }

  private inferScope(streamSignal: StreamSignal): ContextScope {
    // Try to infer venture/project from signal
    const scope: ContextScope = {};

    // Check project markers
    const projectMarkers = streamSignal.correlation_hints.project_markers || [];

    if (projectMarkers.includes('sunlink')) {
      scope.venture = 'sunlink';
    } else if (projectMarkers.includes('voicelens')) {
      scope.venture = 'voicelens';
    } else if (projectMarkers.includes('eesystem')) {
      scope.venture = 'eesystem';
    } else if (projectMarkers.includes('forge')) {
      scope.venture = 'forge';
    } else if (projectMarkers.includes('ubiquity')) {
      scope.venture = 'ubiquity';
    }

    // Use first participant as stakeholder if available
    if (streamSignal.context.participants && streamSignal.context.participants.length > 0) {
      scope.stakeholder = streamSignal.context.participants[0];
    }

    // Use timestamp as temporal marker
    scope.temporal_marker = streamSignal.timestamp.toISOString().split('T')[0];  // YYYY-MM-DD

    return scope;
  }
}

/**
 * Factory function to create a fully wired persistence bridge
 */
export function createPersistenceBridge(
  correlationEngine: CorrelationEngine,
  contextPersistence: ContextPersistence
): PersistenceBridge {
  const bridge = new PersistenceBridge(correlationEngine, contextPersistence);

  // Start auto-sync by default
  bridge.startAutoSync(5);

  return bridge;
}
