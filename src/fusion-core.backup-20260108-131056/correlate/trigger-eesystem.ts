#!/usr/bin/env ts-node
/**
 * EESystem Podcast Correlation Trigger
 *
 * Triggered by cron job to:
 * 1. Connect to EESystem pipeline.db
 * 2. Fetch recent episodes
 * 3. Transform to StreamSignals
 * 4. Correlate with existing signals (meetings, commits, etc)
 * 5. Persist correlations to context persistence layer
 *
 * Usage:
 *   npx ts-node src/fusion-core/correlate/trigger-eesystem.ts
 *   npx ts-node src/fusion-core/correlate/trigger-eesystem.ts --since "2024-01-01"
 *   npx ts-node src/fusion-core/correlate/trigger-eesystem.ts --episode-id 123
 */

import * as sqlite3 from 'sqlite3';
import { promisify } from 'util';
import { CorrelationEngine } from './correlation-engine.js';
import { ContextPersistence } from '../context/ContextPersistence.js';
import { StreamAdapter, StreamSignal, StreamHealth, ExtractedEntity } from './types.js';

// ============================================================================
// Types
// ============================================================================

interface PodcastEpisode {
  id: number;
  title: string;
  description: string;
  published_at: string;
  duration: number;
  transcript_url?: string;
  transcript_text?: string;
  guest_name?: string;
  topics?: string[];
  processing_status?: string;
  enrichment_data?: any;
}

// ============================================================================
// EESystem Podcast Adapter
// ============================================================================

class EESystemPodcastAdapter implements StreamAdapter {
  readonly source = 'podcast' as any; // Extend StreamSource type
  private db: any;
  private dbPath = '/Users/breydentaylor/eesystem-podcast-pipeline-prod/pipeline.db';
  private lastFetchTime?: Date;
  public isHealthy = false;

  async initialize(): Promise<void> {
    try {
      // Open SQLite connection
      this.db = new sqlite3.Database(this.dbPath, sqlite3.OPEN_READONLY, (err) => {
        if (err) {
          console.error('[EESystemAdapter] Failed to connect to database:', err);
          throw err;
        }
      });

      // Promisify database methods
      this.db.all = promisify(this.db.all);
      this.db.get = promisify(this.db.get);

      this.isHealthy = true;
      console.log('[EESystemAdapter] Initialized successfully');
    } catch (error) {
      console.error('[EESystemAdapter] Initialization failed:', error);
      this.isHealthy = false;
      throw error;
    }
  }

  async fetchSignals(since?: Date, limit: number = 50): Promise<StreamSignal[]> {
    if (!this.db) {
      throw new Error('Adapter not initialized');
    }

    try {
      const signals: StreamSignal[] = [];

      // Fetch recent episodes from database
      const query = since
        ? 'SELECT * FROM eeshow_anth WHERE published_at > ? ORDER BY published_at DESC LIMIT ?'
        : 'SELECT * FROM eeshow_anth ORDER BY published_at DESC LIMIT ?';

      const params = since
        ? [since.toISOString(), limit]
        : [limit];

      const episodes: PodcastEpisode[] = await this.db.all(query, params);

      console.log(`[EESystemAdapter] Fetched ${episodes.length} episodes`);

      // Transform each episode to StreamSignal
      for (const episode of episodes) {
        const signal = this.episodeToSignal(episode);
        signals.push(signal);
      }

      this.lastFetchTime = new Date();
      return signals;
    } catch (error) {
      console.error('[EESystemAdapter] Fetch failed:', error);
      throw error;
    }
  }

  private episodeToSignal(episode: PodcastEpisode): StreamSignal {
    // Extract entities from transcript and description
    const entities = this.extractEntities(episode);

    // Extract keywords from title and description
    const keywords = this.extractKeywords(episode);

    // Parse enrichment data if available
    let enrichmentData: any = {};
    if (episode.enrichment_data) {
      try {
        enrichmentData = typeof episode.enrichment_data === 'string'
          ? JSON.parse(episode.enrichment_data)
          : episode.enrichment_data;
      } catch (e) {
        console.warn(`[EESystemAdapter] Failed to parse enrichment data for episode ${episode.id}`);
      }
    }

    return {
      id: `podcast-episode-${episode.id}`,
      timestamp: new Date(episode.published_at),
      source: 'podcast' as any,
      metadata: {
        source: 'podcast' as any,
        sourceId: episode.id.toString(),
        confidence: 0.9,
        processing_version: '1.0.0',
        raw_payload: episode
      },
      content: {
        text: `${episode.title}\n\n${episode.description}${episode.transcript_text ? `\n\nTranscript: ${episode.transcript_text.substring(0, 500)}...` : ''}`,
        entities,
        keywords,
        sentiment: this.detectSentiment(episode.description)
      },
      context: {
        participants: this.extractParticipants(episode),
        artifacts: this.extractArtifacts(episode),
        location: episode.transcript_url
      },
      temporal: {
        duration_seconds: episode.duration,
        start_time: new Date(episode.published_at),
        timezone: 'America/Los_Angeles'
      },
      correlation_hints: {
        project_markers: this.extractProjectMarkers(episode, enrichmentData),
        thread_markers: [`podcast-${episode.id}`]
      }
    };
  }

  private extractEntities(episode: PodcastEpisode): ExtractedEntity[] {
    const entities: ExtractedEntity[] = [];

    // Extract guest name
    if (episode.guest_name) {
      entities.push({
        type: 'person',
        value: episode.guest_name,
        confidence: 0.95
      });
    }

    // Host is always Michael Scalar
    entities.push({
      type: 'person',
      value: 'Michael Scalar',
      confidence: 1.0
    });

    // Extract mentioned projects/companies from description
    const projectPatterns = [
      /\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)\s+(?:Inc|LLC|Corporation|Corp|Company)/g,
      /\b([A-Z][A-Z0-9]+)\b/g  // Acronyms
    ];

    const text = `${episode.title} ${episode.description}`;

    projectPatterns.forEach(pattern => {
      const matches = text.matchAll(pattern);
      for (const match of matches) {
        entities.push({
          type: 'project',
          value: match[1],
          confidence: 0.7,
          context: match[0]
        });
      }
    });

    // Extract topics if available
    if (episode.topics) {
      episode.topics.forEach(topic => {
        entities.push({
          type: 'project',
          value: topic,
          confidence: 0.8
        });
      });
    }

    return entities;
  }

  private extractKeywords(episode: PodcastEpisode): string[] {
    const text = `${episode.title} ${episode.description}`.toLowerCase();

    // Common energy/tech keywords
    const keywords: string[] = [];
    const keywordPatterns = [
      'energy', 'renewable', 'solar', 'wind', 'battery', 'grid',
      'carbon', 'climate', 'innovation', 'technology', 'startup',
      'venture', 'funding', 'investment', 'market', 'policy'
    ];

    keywordPatterns.forEach(keyword => {
      if (text.includes(keyword)) {
        keywords.push(keyword);
      }
    });

    return [...new Set(keywords)];
  }

  private extractParticipants(episode: PodcastEpisode): string[] {
    const participants = ['Michael Scalar'];

    if (episode.guest_name) {
      participants.push(episode.guest_name);
    }

    return participants;
  }

  private extractArtifacts(episode: PodcastEpisode): string[] {
    const artifacts: string[] = [];

    if (episode.transcript_url) {
      artifacts.push(episode.transcript_url);
    }

    // Add any mentioned URLs from description
    const urlPattern = /https?:\/\/[^\s]+/g;
    const urls = episode.description.match(urlPattern);

    if (urls) {
      artifacts.push(...urls);
    }

    return artifacts;
  }

  private extractProjectMarkers(episode: PodcastEpisode, enrichmentData: any): string[] {
    const markers: string[] = ['eesystem-podcast'];

    // Add topics as project markers
    if (episode.topics) {
      markers.push(...episode.topics.map(t => t.toLowerCase().replace(/\s+/g, '-')));
    }

    // Add enrichment-derived markers
    if (enrichmentData.categories) {
      markers.push(...enrichmentData.categories.map((c: string) => c.toLowerCase().replace(/\s+/g, '-')));
    }

    return [...new Set(markers)];
  }

  private detectSentiment(text: string): 'positive' | 'negative' | 'neutral' {
    // Simple sentiment detection based on keywords
    const positiveWords = ['success', 'great', 'excellent', 'innovative', 'breakthrough', 'amazing'];
    const negativeWords = ['challenge', 'problem', 'crisis', 'difficult', 'failure'];

    const lowerText = text.toLowerCase();

    let positiveCount = 0;
    let negativeCount = 0;

    positiveWords.forEach(word => {
      if (lowerText.includes(word)) positiveCount++;
    });

    negativeWords.forEach(word => {
      if (lowerText.includes(word)) negativeCount++;
    });

    if (positiveCount > negativeCount) return 'positive';
    if (negativeCount > positiveCount) return 'negative';
    return 'neutral';
  }

  async getHealth(): Promise<StreamHealth> {
    return {
      source: 'podcast' as any,
      status: this.isHealthy ? 'healthy' : 'down',
      lastSuccessfulFetch: this.lastFetchTime,
      errorCount: 0,
      message: this.isHealthy ? 'Connected to pipeline.db' : 'Failed to connect to database'
    };
  }

  async cleanup(): Promise<void> {
    if (this.db) {
      await new Promise<void>((resolve, reject) => {
        this.db.close((err: Error) => {
          if (err) reject(err);
          else resolve();
        });
      });
      console.log('[EESystemAdapter] Cleaned up database connection');
    }
  }
}

// ============================================================================
// Main Execution
// ============================================================================

async function main() {
  console.log('='.repeat(60));
  console.log('EESystem Podcast Correlation Trigger');
  console.log('='.repeat(60));
  console.log(`Started at: ${new Date().toISOString()}`);
  console.log('');

  try {
    // Parse command-line arguments
    const args = process.argv.slice(2);
    let sinceDate: Date | undefined;
    let episodeId: number | undefined;

    for (let i = 0; i < args.length; i++) {
      if (args[i] === '--since' && args[i + 1]) {
        sinceDate = new Date(args[i + 1]);
        console.log(`Fetching episodes since: ${sinceDate.toISOString()}`);
      }
      if (args[i] === '--episode-id' && args[i + 1]) {
        episodeId = parseInt(args[i + 1], 10);
        console.log(`Fetching specific episode: ${episodeId}`);
      }
    }

    // Initialize context persistence
    const contextPersistence = new ContextPersistence();

    // Initialize correlation engine
    const correlationEngine = new CorrelationEngine(contextPersistence);

    // Register EESystem podcast adapter
    const podcastAdapter = new EESystemPodcastAdapter();
    await correlationEngine.registerAdapter(podcastAdapter);

    // Fetch signals
    console.log('');
    console.log('Fetching podcast signals...');
    const signals = await correlationEngine.fetchAllSignals(sinceDate);

    const podcastSignals = signals.get('podcast') || [];
    console.log(`Found ${podcastSignals.length} podcast signals`);

    if (podcastSignals.length === 0) {
      console.log('No new episodes to process');
      await correlationEngine.stop();
      process.exit(0);
    }

    // Correlate with existing signals
    console.log('');
    console.log('Running correlation analysis...');
    const correlations = await correlationEngine.correlateAllSignals();
    console.log(`Found ${correlations.length} correlations`);

    // Print correlation summary
    if (correlations.length > 0) {
      console.log('');
      console.log('Correlation Summary:');
      console.log('-'.repeat(60));

      correlations.forEach((corr, idx) => {
        console.log(`${idx + 1}. ${corr.correlation_type.toUpperCase()} (confidence: ${(corr.confidence * 100).toFixed(1)}%)`);
        console.log(`   ${corr.insights.summary}`);
        console.log(`   Signals: ${corr.signals.map(s => s.source).join(', ')}`);
        console.log('');
      });
    }

    // Build timeline
    console.log('Building unified timeline...');
    const endTime = new Date();
    const startTime = sinceDate || new Date(endTime.getTime() - 30 * 24 * 60 * 60 * 1000); // Last 30 days

    const timeline = await correlationEngine.buildTimeline(
      { type: 'venture', id: 'eesystem-podcast' },
      startTime,
      endTime
    );

    console.log(`Timeline contains ${timeline.events.length} events`);
    console.log(`  - ${timeline.stats.correlation_count} correlations`);
    console.log(`  - ${timeline.stats.participants.size} participants`);
    console.log(`  - ${timeline.stats.artifacts.size} artifacts`);

    // Detect patterns
    console.log('');
    console.log('Detecting patterns...');
    const patterns = await correlationEngine.detectPatterns();
    console.log(`Detected ${patterns.length} patterns`);

    // Get health status
    console.log('');
    console.log('Adapter Health Status:');
    console.log('-'.repeat(60));
    const health = await correlationEngine.getHealthStatus();

    health.forEach((status, source) => {
      if (source === 'engine') {
        console.log(`Engine: ${status.isRunning ? 'Running' : 'Stopped'}`);
        console.log(`  Signals cached: ${status.signalsCached}`);
        console.log(`  Correlations cached: ${status.correlationsCached}`);
      } else {
        console.log(`${source}: ${status.status}`);
        if (status.message) {
          console.log(`  ${status.message}`);
        }
      }
    });

    // Cleanup
    await correlationEngine.stop();

    console.log('');
    console.log('='.repeat(60));
    console.log('Correlation trigger completed successfully');
    console.log(`Completed at: ${new Date().toISOString()}`);
    console.log('='.repeat(60));

    process.exit(0);
  } catch (error) {
    console.error('');
    console.error('='.repeat(60));
    console.error('ERROR: Correlation trigger failed');
    console.error('='.repeat(60));
    console.error(error);
    process.exit(1);
  }
}

// Run if executed directly
if (require.main === module) {
  main();
}

export { EESystemPodcastAdapter };
