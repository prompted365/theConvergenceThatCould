#!/usr/bin/env ts-node
/**
 * Auto-Tag Podcast Episodes
 *
 * Automatically tags new podcast episodes with relevant context:
 * - Guest names
 * - Topics discussed
 * - Energy sector categories
 * - Related ventures/projects
 * - Key themes
 *
 * Triggered by cron job after RSS sync
 *
 * Usage:
 *   npx ts-node src/fusion-core/tagging/auto-tag-podcast.ts
 *   npx ts-node src/fusion-core/tagging/auto-tag-podcast.ts --since "2024-01-01"
 */

import * as sqlite3 from 'sqlite3';
import { promisify } from 'util';
import { AutoTagger } from './AutoTagger.js';
import { Tag, TagType, TagCategory } from './types.js';
import { StreamSignal } from '../correlate/types.js';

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
  enrichment_data?: any;
}

interface TaggingStats {
  episodesProcessed: number;
  tagsApplied: number;
  categoriesDetected: Map<string, number>;
  topicsExtracted: Set<string>;
}

// ============================================================================
// Podcast Auto-Tagger
// ============================================================================

class PodcastAutoTagger {
  private db: any;
  private dbPath = '/Users/breydentaylor/eesystem-podcast-pipeline-prod/pipeline.db';
  private autoTagger: AutoTagger;
  private stats: TaggingStats;

  constructor() {
    this.autoTagger = new AutoTagger({
      confidence: {
        min_confidence_threshold: 0.6,
        auto_tag_threshold: 0.7,
        manual_review_threshold: 0.5
      },
      entity: {
        extract_entities: true,
        entity_confidence_threshold: 0.6
      },
      contextual: {
        enable_suggestions: true,
        use_relationship_graph: true
      },
      learning: {
        enabled: true,
        auto_apply_learned_patterns: true
      }
    });

    this.stats = {
      episodesProcessed: 0,
      tagsApplied: 0,
      categoriesDetected: new Map(),
      topicsExtracted: new Set()
    };
  }

  async initialize(): Promise<void> {
    try {
      console.log('[PodcastAutoTagger] Connecting to database...');

      this.db = new sqlite3.Database(this.dbPath, sqlite3.OPEN_READWRITE, (err) => {
        if (err) {
          console.error('[PodcastAutoTagger] Failed to connect:', err);
          throw err;
        }
      });

      this.db.all = promisify(this.db.all);
      this.db.get = promisify(this.db.get);
      this.db.run = promisify(this.db.run);

      // Create tags table if it doesn't exist
      await this.ensureTagsTable();

      // Register built-in podcast tags
      await this.registerPodcastTags();

      console.log('[PodcastAutoTagger] Initialized successfully');
    } catch (error) {
      console.error('[PodcastAutoTagger] Initialization failed:', error);
      throw error;
    }
  }

  private async ensureTagsTable(): Promise<void> {
    const createTableSQL = `
      CREATE TABLE IF NOT EXISTS episode_tags (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        episode_id INTEGER NOT NULL,
        tag_name TEXT NOT NULL,
        tag_category TEXT NOT NULL,
        confidence REAL NOT NULL,
        source TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (episode_id) REFERENCES eeshow_anth(id),
        UNIQUE(episode_id, tag_name)
      )
    `;

    await this.db.run(createTableSQL);
    console.log('[PodcastAutoTagger] Tags table ready');
  }

  private async registerPodcastTags(): Promise<void> {
    // Energy sector categories
    const energyCategories = [
      'solar', 'wind', 'hydro', 'nuclear', 'geothermal',
      'battery-storage', 'grid-infrastructure', 'smart-grid',
      'carbon-capture', 'hydrogen', 'fusion', 'biofuels'
    ];

    energyCategories.forEach(category => {
      this.autoTagger.registerTag({
        id: `energy-${category}`,
        name: category,
        display_name: category.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
        type: 'system',
        category: 'technology',
        color: '#10b981',
        metadata: {
          domain: 'energy',
          sector: category
        }
      });
    });

    // Topic categories
    const topics = [
      'policy', 'regulation', 'investment', 'innovation',
      'market-trends', 'sustainability', 'climate-change',
      'entrepreneurship', 'research', 'deployment'
    ];

    topics.forEach(topic => {
      this.autoTagger.registerTag({
        id: `topic-${topic}`,
        name: topic,
        display_name: topic.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
        type: 'contextual',
        category: 'topic',
        color: '#3b82f6',
        metadata: {
          domain: 'podcast',
          type: 'topic'
        }
      });
    });

    // Episode types
    const episodeTypes = [
      'founder-story', 'technical-deep-dive', 'market-analysis',
      'policy-discussion', 'investor-perspective', 'research-breakthrough'
    ];

    episodeTypes.forEach(type => {
      this.autoTagger.registerTag({
        id: `episode-type-${type}`,
        name: type,
        display_name: type.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
        type: 'automated',
        category: 'episodeType',
        color: '#8b5cf6',
        metadata: {
          domain: 'podcast',
          type: 'episode-classification'
        }
      });
    });

    console.log('[PodcastAutoTagger] Registered podcast-specific tags');
  }

  async tagRecentEpisodes(since?: Date): Promise<void> {
    console.log('[PodcastAutoTagger] Fetching episodes to tag...');

    const query = since
      ? 'SELECT * FROM eeshow_anth WHERE published_at > ? ORDER BY published_at DESC'
      : 'SELECT * FROM eeshow_anth ORDER BY published_at DESC LIMIT 10';

    const params = since ? [since.toISOString()] : [];
    const episodes: PodcastEpisode[] = await this.db.all(query, params);

    console.log(`[PodcastAutoTagger] Found ${episodes.length} episodes to process`);

    for (const episode of episodes) {
      await this.tagEpisode(episode);
    }
  }

  private async tagEpisode(episode: PodcastEpisode): Promise<void> {
    console.log(`\n[Episode ${episode.id}] ${episode.title}`);

    try {
      // Convert episode to StreamSignal format for tagging
      const signal = this.episodeToSignal(episode);

      // Auto-tag the episode
      const taggingResult = await this.autoTagger.tagSignal(signal);

      console.log(`  Assigned ${taggingResult.assignments.length} tags with confidence >= ${taggingResult.confidence.toFixed(2)}`);

      // Store tags in database
      for (const assignment of taggingResult.assignments) {
        await this.storeTag(episode.id, assignment);
        this.stats.tagsApplied++;
      }

      // Extract and categorize topics
      const topics = this.extractTopics(episode);
      topics.forEach(topic => this.stats.topicsExtracted.add(topic));

      // Detect energy sector categories
      const categories = this.detectEnergyCategories(episode);
      categories.forEach(cat => {
        this.stats.categoriesDetected.set(
          cat,
          (this.stats.categoriesDetected.get(cat) || 0) + 1
        );
      });

      this.stats.episodesProcessed++;

      // Print applied tags
      if (taggingResult.assignments.length > 0) {
        console.log('  Tags:');
        taggingResult.assignments.forEach(assignment => {
          console.log(`    - ${assignment.tag.display_name} (${(assignment.confidence * 100).toFixed(0)}%)`);
        });
      }

      // Print suggestions
      if (taggingResult.suggestions && taggingResult.suggestions.length > 0) {
        console.log('  Suggestions:');
        taggingResult.suggestions.slice(0, 3).forEach(suggestion => {
          console.log(`    - ${suggestion.tag.display_name} (${(suggestion.confidence * 100).toFixed(0)}%)`);
        });
      }

    } catch (error) {
      console.error(`  ERROR: Failed to tag episode ${episode.id}:`, error);
    }
  }

  private episodeToSignal(episode: PodcastEpisode): StreamSignal {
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
        text: `${episode.title}\n\n${episode.description}${episode.transcript_text || ''}`,
        entities: this.extractEntities(episode),
        keywords: this.extractKeywords(episode)
      },
      context: {
        participants: episode.guest_name ? ['Michael Scalar', episode.guest_name] : ['Michael Scalar']
      },
      temporal: {
        duration_seconds: episode.duration,
        start_time: new Date(episode.published_at)
      },
      correlation_hints: {
        project_markers: ['eesystem-podcast'],
        thread_markers: [`podcast-${episode.id}`]
      }
    };
  }

  private extractEntities(episode: PodcastEpisode): any[] {
    const entities: any[] = [];

    if (episode.guest_name) {
      entities.push({
        type: 'person',
        value: episode.guest_name,
        confidence: 0.95
      });
    }

    return entities;
  }

  private extractKeywords(episode: PodcastEpisode): string[] {
    const text = `${episode.title} ${episode.description}`.toLowerCase();
    const keywords: string[] = [];

    const patterns = [
      'energy', 'renewable', 'solar', 'wind', 'battery', 'grid',
      'carbon', 'climate', 'innovation', 'startup', 'venture',
      'policy', 'market', 'investment', 'technology', 'research'
    ];

    patterns.forEach(keyword => {
      if (text.includes(keyword)) {
        keywords.push(keyword);
      }
    });

    return [...new Set(keywords)];
  }

  private extractTopics(episode: PodcastEpisode): string[] {
    const topics: string[] = [];

    if (episode.topics) {
      topics.push(...episode.topics);
    }

    // Extract from description
    const text = episode.description.toLowerCase();

    const topicPatterns = [
      { pattern: /\b(policy|regulation|regulatory)\b/g, topic: 'policy' },
      { pattern: /\b(invest|funding|capital|venture)\b/g, topic: 'investment' },
      { pattern: /\b(innovati|breakthrough|novel)\b/g, topic: 'innovation' },
      { pattern: /\b(market|industry|sector)\b/g, topic: 'market-trends' },
      { pattern: /\b(climate|sustainability|carbon)\b/g, topic: 'climate-change' },
      { pattern: /\b(research|study|science)\b/g, topic: 'research' }
    ];

    topicPatterns.forEach(({ pattern, topic }) => {
      if (pattern.test(text)) {
        topics.push(topic);
      }
    });

    return [...new Set(topics)];
  }

  private detectEnergyCategories(episode: PodcastEpisode): string[] {
    const categories: string[] = [];
    const text = `${episode.title} ${episode.description}`.toLowerCase();

    const categoryPatterns = [
      { pattern: /\b(solar|photovoltaic|pv)\b/g, category: 'solar' },
      { pattern: /\b(wind|turbine)\b/g, category: 'wind' },
      { pattern: /\b(battery|storage|energy storage)\b/g, category: 'battery-storage' },
      { pattern: /\b(grid|transmission|distribution)\b/g, category: 'grid-infrastructure' },
      { pattern: /\b(nuclear|reactor|fission)\b/g, category: 'nuclear' },
      { pattern: /\b(hydrogen|h2)\b/g, category: 'hydrogen' },
      { pattern: /\b(carbon capture|ccs|ccus)\b/g, category: 'carbon-capture' },
      { pattern: /\b(geothermal)\b/g, category: 'geothermal' }
    ];

    categoryPatterns.forEach(({ pattern, category }) => {
      if (pattern.test(text)) {
        categories.push(category);
      }
    });

    return [...new Set(categories)];
  }

  private async storeTag(episodeId: number, assignment: any): Promise<void> {
    try {
      const sql = `
        INSERT OR REPLACE INTO episode_tags
        (episode_id, tag_name, tag_category, confidence, source, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `;

      await this.db.run(sql, [
        episodeId,
        assignment.tag.name,
        assignment.tag.category,
        assignment.confidence,
        assignment.source,
        new Date().toISOString()
      ]);
    } catch (error) {
      console.error(`Failed to store tag for episode ${episodeId}:`, error);
    }
  }

  printStatistics(): void {
    console.log('\n' + '='.repeat(60));
    console.log('Auto-Tagging Statistics');
    console.log('='.repeat(60));
    console.log(`Episodes processed: ${this.stats.episodesProcessed}`);
    console.log(`Tags applied: ${this.stats.tagsApplied}`);
    console.log(`Average tags per episode: ${(this.stats.tagsApplied / this.stats.episodesProcessed).toFixed(1)}`);

    if (this.stats.categoriesDetected.size > 0) {
      console.log('\nEnergy Categories Detected:');
      const sortedCategories = Array.from(this.stats.categoriesDetected.entries())
        .sort((a, b) => b[1] - a[1]);

      sortedCategories.forEach(([category, count]) => {
        console.log(`  - ${category}: ${count} episodes`);
      });
    }

    if (this.stats.topicsExtracted.size > 0) {
      console.log(`\nTopics Extracted: ${Array.from(this.stats.topicsExtracted).join(', ')}`);
    }

    console.log('='.repeat(60));
  }

  async cleanup(): Promise<void> {
    if (this.db) {
      await new Promise<void>((resolve, reject) => {
        this.db.close((err: Error) => {
          if (err) reject(err);
          else resolve();
        });
      });
      console.log('[PodcastAutoTagger] Database connection closed');
    }
  }
}

// ============================================================================
// Main Execution
// ============================================================================

async function main() {
  console.log('='.repeat(60));
  console.log('Auto-Tag Podcast Episodes');
  console.log('='.repeat(60));
  console.log(`Started at: ${new Date().toISOString()}`);
  console.log('');

  try {
    // Parse command-line arguments
    const args = process.argv.slice(2);
    let sinceDate: Date | undefined;

    for (let i = 0; i < args.length; i++) {
      if (args[i] === '--since' && args[i + 1]) {
        sinceDate = new Date(args[i + 1]);
        console.log(`Processing episodes since: ${sinceDate.toISOString()}`);
      }
    }

    // Initialize auto-tagger
    const tagger = new PodcastAutoTagger();
    await tagger.initialize();

    // Tag recent episodes
    await tagger.tagRecentEpisodes(sinceDate);

    // Print statistics
    tagger.printStatistics();

    // Cleanup
    await tagger.cleanup();

    console.log('');
    console.log('='.repeat(60));
    console.log('Auto-tagging completed successfully');
    console.log(`Completed at: ${new Date().toISOString()}`);
    console.log('='.repeat(60));

    process.exit(0);
  } catch (error) {
    console.error('');
    console.error('='.repeat(60));
    console.error('ERROR: Auto-tagging failed');
    console.error('='.repeat(60));
    console.error(error);
    process.exit(1);
  }
}

// Run if executed directly
if (require.main === module) {
  main();
}

export { PodcastAutoTagger };
