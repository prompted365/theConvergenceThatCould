#!/usr/bin/env ts-node
/**
 * Detect Podcast Patterns
 *
 * Analyzes podcast episodes to detect recurring patterns:
 * - Guest selection patterns (industries, backgrounds, roles)
 * - Topic evolution over time
 * - Narrative patterns across episodes
 * - Seasonal trends
 * - Cross-references with ventures
 *
 * Triggered by cron job after tagging
 *
 * Usage:
 *   npx ts-node src/fusion-core/patterns/detect-podcast-patterns.ts
 *   npx ts-node src/fusion-core/patterns/detect-podcast-patterns.ts --window 90
 */

import * as sqlite3 from 'sqlite3';
import { promisify } from 'util';
import { PatternDetector } from './PatternDetector.js';

// ============================================================================
// Types
// ============================================================================

interface PodcastEpisode {
  id: number;
  title: string;
  description: string;
  published_at: string;
  duration: number;
  guest_name?: string;
  topics?: string[];
  enrichment_data?: any;
}

interface EpisodeTag {
  episode_id: number;
  tag_name: string;
  tag_category: string;
  confidence: number;
}

interface PodcastPattern {
  type: string;
  name: string;
  description: string;
  occurrences: number;
  confidence: number;
  examples: number[];
  insights: string[];
  trend?: 'increasing' | 'stable' | 'decreasing';
}

// ============================================================================
// Podcast Pattern Detector
// ============================================================================

class PodcastPatternDetector {
  private db: any;
  private dbPath = '/Users/breydentaylor/eesystem-podcast-pipeline-prod/pipeline.db';
  private patterns: PodcastPattern[] = [];
  private episodes: PodcastEpisode[] = [];
  private tags: Map<number, EpisodeTag[]> = new Map();

  async initialize(): Promise<void> {
    try {
      console.log('[PodcastPatternDetector] Connecting to database...');

      this.db = new sqlite3.Database(this.dbPath, sqlite3.OPEN_READONLY, (err) => {
        if (err) {
          console.error('[PodcastPatternDetector] Failed to connect:', err);
          throw err;
        }
      });

      this.db.all = promisify(this.db.all);
      this.db.get = promisify(this.db.get);

      console.log('[PodcastPatternDetector] Initialized successfully');
    } catch (error) {
      console.error('[PodcastPatternDetector] Initialization failed:', error);
      throw error;
    }
  }

  async loadData(windowDays: number = 180): Promise<void> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - windowDays);

    console.log(`[PodcastPatternDetector] Loading episodes since ${cutoffDate.toISOString().split('T')[0]}`);

    // Load episodes
    const episodeQuery = `
      SELECT * FROM eeshow_anth
      WHERE published_at > ?
      ORDER BY published_at ASC
    `;
    this.episodes = await this.db.all(episodeQuery, [cutoffDate.toISOString()]);
    console.log(`Loaded ${this.episodes.length} episodes`);

    // Load tags
    const tagQuery = `
      SELECT * FROM episode_tags
      WHERE episode_id IN (${this.episodes.map(e => e.id).join(',')})
    `;

    if (this.episodes.length > 0) {
      const allTags: EpisodeTag[] = await this.db.all(tagQuery);

      // Group tags by episode
      allTags.forEach(tag => {
        if (!this.tags.has(tag.episode_id)) {
          this.tags.set(tag.episode_id, []);
        }
        this.tags.get(tag.episode_id)!.push(tag);
      });

      console.log(`Loaded tags for ${this.tags.size} episodes`);
    }
  }

  async detectAllPatterns(): Promise<void> {
    console.log('\n[PodcastPatternDetector] Detecting patterns...\n');

    // Detect guest patterns
    await this.detectGuestPatterns();

    // Detect topic patterns
    await this.detectTopicPatterns();

    // Detect temporal patterns
    await this.detectTemporalPatterns();

    // Detect narrative patterns
    await this.detectNarrativePatterns();

    // Detect energy sector patterns
    await this.detectEnergySectorPatterns();

    // Detect cross-venture patterns
    await this.detectCrossVenturePatterns();
  }

  private async detectGuestPatterns(): Promise<void> {
    console.log('[Pattern Detection] Analyzing guest patterns...');

    // Count guests by role/background
    const guestRoles = new Map<string, number[]>();

    this.episodes.forEach(episode => {
      if (!episode.guest_name) return;

      const tags = this.tags.get(episode.id) || [];

      // Classify guest role from tags/description
      const role = this.classifyGuestRole(episode, tags);

      if (!guestRoles.has(role)) {
        guestRoles.set(role, []);
      }
      guestRoles.get(role)!.push(episode.id);
    });

    // Find significant patterns
    guestRoles.forEach((episodes, role) => {
      if (episodes.length >= 3) {
        this.patterns.push({
          type: 'guest-selection',
          name: `${role} Guests`,
          description: `Recurring pattern of featuring ${role.toLowerCase()} guests`,
          occurrences: episodes.length,
          confidence: Math.min(0.9, episodes.length / 10),
          examples: episodes.slice(0, 5),
          insights: [
            `${episodes.length} episodes feature ${role.toLowerCase()} guests`,
            this.calculateTrend(episodes)
          ],
          trend: this.getTrendDirection(episodes)
        });
      }
    });

    console.log(`  Found ${guestRoles.size} guest role patterns`);
  }

  private classifyGuestRole(episode: PodcastEpisode, tags: EpisodeTag[]): string {
    const description = episode.description.toLowerCase();
    const title = episode.title.toLowerCase();
    const text = `${title} ${description}`;

    // Role classification rules
    if (text.match(/\b(founder|ceo|entrepreneur|startup)\b/)) return 'Founder/Entrepreneur';
    if (text.match(/\b(investor|vc|venture|capital)\b/)) return 'Investor';
    if (text.match(/\b(researcher|scientist|professor|phd)\b/)) return 'Researcher';
    if (text.match(/\b(policy|regulator|government|senator|congressman)\b/)) return 'Policy Maker';
    if (text.match(/\b(engineer|technical|cto|architect)\b/)) return 'Technical Expert';
    if (text.match(/\b(analyst|consultant|advisor)\b/)) return 'Analyst/Consultant';

    return 'Industry Expert';
  }

  private async detectTopicPatterns(): Promise<void> {
    console.log('[Pattern Detection] Analyzing topic patterns...');

    const topicSequences = this.findTopicSequences();

    topicSequences.forEach(sequence => {
      if (sequence.episodes.length >= 2) {
        this.patterns.push({
          type: 'topic-evolution',
          name: sequence.name,
          description: sequence.description,
          occurrences: sequence.episodes.length,
          confidence: 0.8,
          examples: sequence.episodes,
          insights: sequence.insights,
          trend: this.getTrendDirection(sequence.episodes)
        });
      }
    });

    console.log(`  Found ${topicSequences.length} topic patterns`);
  }

  private findTopicSequences(): Array<{
    name: string;
    description: string;
    episodes: number[];
    insights: string[];
  }> {
    const sequences: Array<any> = [];

    // Group episodes by topic tags
    const topicGroups = new Map<string, number[]>();

    this.episodes.forEach(episode => {
      const tags = this.tags.get(episode.id) || [];
      const topicTags = tags.filter(t => t.tag_category === 'topic');

      topicTags.forEach(tag => {
        if (!topicGroups.has(tag.tag_name)) {
          topicGroups.set(tag.tag_name, []);
        }
        topicGroups.get(tag.tag_name)!.push(episode.id);
      });
    });

    // Find recurring topics
    topicGroups.forEach((episodes, topic) => {
      if (episodes.length >= 2) {
        sequences.push({
          name: `${topic.charAt(0).toUpperCase() + topic.slice(1)} Series`,
          description: `Multiple episodes exploring ${topic}`,
          episodes,
          insights: [
            `${episodes.length} episodes discuss ${topic}`,
            `Topic appears regularly in the podcast`
          ]
        });
      }
    });

    // Find topic progressions (A -> B -> C)
    const topicProgressions = this.findProgressions(topicGroups);
    sequences.push(...topicProgressions);

    return sequences;
  }

  private findProgressions(topicGroups: Map<string, number[]>): Array<any> {
    const progressions: Array<any> = [];

    // Define known progression patterns
    const progressionPatterns = [
      ['research', 'innovation', 'deployment'],
      ['policy', 'market-trends', 'investment'],
      ['climate-change', 'sustainability', 'innovation']
    ];

    progressionPatterns.forEach(pattern => {
      const episodesInPattern: number[] = [];

      pattern.forEach(topic => {
        const episodes = topicGroups.get(topic) || [];
        episodesInPattern.push(...episodes);
      });

      if (episodesInPattern.length >= pattern.length) {
        progressions.push({
          name: `${pattern.join(' → ')} Progression`,
          description: `Series exploring ${pattern.join(', then ')}`,
          episodes: [...new Set(episodesInPattern)],
          insights: [
            `Covers full progression: ${pattern.join(' → ')}`,
            'Provides comprehensive view of the topic'
          ]
        });
      }
    });

    return progressions;
  }

  private async detectTemporalPatterns(): Promise<void> {
    console.log('[Pattern Detection] Analyzing temporal patterns...');

    // Analyze publishing frequency
    const publishDates = this.episodes.map(e => new Date(e.published_at));
    const intervals = this.calculateIntervals(publishDates);

    if (intervals.length > 0) {
      const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
      const stdDev = Math.sqrt(
        intervals.reduce((sq, n) => sq + Math.pow(n - avgInterval, 2), 0) / intervals.length
      );

      const consistency = 1 - Math.min(stdDev / avgInterval, 1);

      this.patterns.push({
        type: 'temporal',
        name: 'Publishing Cadence',
        description: `Episodes published approximately every ${Math.round(avgInterval)} days`,
        occurrences: this.episodes.length,
        confidence: consistency,
        examples: this.episodes.slice(-5).map(e => e.id),
        insights: [
          `Average interval: ${Math.round(avgInterval)} days`,
          `Consistency score: ${(consistency * 100).toFixed(0)}%`,
          stdDev < avgInterval * 0.3 ? 'Highly consistent schedule' : 'Variable schedule'
        ]
      });
    }

    console.log('  Analyzed publishing cadence');
  }

  private calculateIntervals(dates: Date[]): number[] {
    const intervals: number[] = [];

    for (let i = 1; i < dates.length; i++) {
      const interval = (dates[i].getTime() - dates[i - 1].getTime()) / (1000 * 60 * 60 * 24);
      intervals.push(interval);
    }

    return intervals;
  }

  private async detectNarrativePatterns(): Promise<void> {
    console.log('[Pattern Detection] Analyzing narrative patterns...');

    // Detect episode structure patterns
    const narrativeTypes = new Map<string, number[]>();

    this.episodes.forEach(episode => {
      const tags = this.tags.get(episode.id) || [];
      const episodeTypeTags = tags.filter(t => t.tag_category === 'episodeType');

      episodeTypeTags.forEach(tag => {
        if (!narrativeTypes.has(tag.tag_name)) {
          narrativeTypes.set(tag.tag_name, []);
        }
        narrativeTypes.get(tag.tag_name)!.push(episode.id);
      });
    });

    narrativeTypes.forEach((episodes, type) => {
      if (episodes.length >= 2) {
        this.patterns.push({
          type: 'narrative',
          name: `${type.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')} Format`,
          description: `Recurring narrative format: ${type}`,
          occurrences: episodes.length,
          confidence: 0.85,
          examples: episodes.slice(0, 3),
          insights: [
            `${episodes.length} episodes use this narrative format`,
            `Represents ${((episodes.length / this.episodes.length) * 100).toFixed(0)}% of recent episodes`
          ]
        });
      }
    });

    console.log(`  Found ${narrativeTypes.size} narrative patterns`);
  }

  private async detectEnergySectorPatterns(): Promise<void> {
    console.log('[Pattern Detection] Analyzing energy sector patterns...');

    const sectorCoverage = new Map<string, number[]>();

    this.episodes.forEach(episode => {
      const tags = this.tags.get(episode.id) || [];
      const technologyTags = tags.filter(t => t.tag_category === 'technology');

      technologyTags.forEach(tag => {
        if (!sectorCoverage.has(tag.tag_name)) {
          sectorCoverage.set(tag.tag_name, []);
        }
        sectorCoverage.get(tag.tag_name)!.push(episode.id);
      });
    });

    // Find sector focus patterns
    const sortedSectors = Array.from(sectorCoverage.entries())
      .sort((a, b) => b[1].length - a[1].length);

    if (sortedSectors.length > 0) {
      const topSector = sortedSectors[0];

      this.patterns.push({
        type: 'energy-sector',
        name: `${topSector[0].charAt(0).toUpperCase() + topSector[0].slice(1)} Focus`,
        description: `Strong focus on ${topSector[0]} energy sector`,
        occurrences: topSector[1].length,
        confidence: 0.9,
        examples: topSector[1].slice(0, 5),
        insights: [
          `${topSector[1].length} episodes cover ${topSector[0]}`,
          `Represents ${((topSector[1].length / this.episodes.length) * 100).toFixed(0)}% of episodes`,
          this.getTrendDirection(topSector[1]) === 'increasing'
            ? 'Coverage is increasing over time'
            : 'Consistent coverage level'
        ],
        trend: this.getTrendDirection(topSector[1])
      });
    }

    console.log(`  Analyzed ${sectorCoverage.size} energy sectors`);
  }

  private async detectCrossVenturePatterns(): Promise<void> {
    console.log('[Pattern Detection] Analyzing cross-venture patterns...');

    // Look for episodes that reference specific companies, projects, or technologies
    // that might correlate with ventures in operationTorque

    const mentionedEntities = new Map<string, number[]>();

    this.episodes.forEach(episode => {
      // Extract company/project mentions from description
      const entities = this.extractEntities(episode);

      entities.forEach(entity => {
        if (!mentionedEntities.has(entity)) {
          mentionedEntities.set(entity, []);
        }
        mentionedEntities.get(entity)!.push(episode.id);
      });
    });

    // Find frequently mentioned entities
    const frequentEntities = Array.from(mentionedEntities.entries())
      .filter(([_, episodes]) => episodes.length >= 2)
      .sort((a, b) => b[1].length - a[1].length);

    frequentEntities.forEach(([entity, episodes]) => {
      this.patterns.push({
        type: 'cross-venture',
        name: `${entity} References`,
        description: `Multiple episodes reference ${entity}`,
        occurrences: episodes.length,
        confidence: 0.75,
        examples: episodes.slice(0, 3),
        insights: [
          `${entity} mentioned in ${episodes.length} episodes`,
          'Potential correlation with operationTorque ventures',
          'Consider adding to relationship graph'
        ]
      });
    });

    console.log(`  Found ${frequentEntities.length} cross-venture patterns`);
  }

  private extractEntities(episode: PodcastEpisode): string[] {
    const text = `${episode.title} ${episode.description}`;
    const entities: string[] = [];

    // Extract capitalized multi-word entities (company names, project names)
    const entityPattern = /\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)\b/g;
    const matches = text.matchAll(entityPattern);

    for (const match of matches) {
      entities.push(match[1]);
    }

    return [...new Set(entities)];
  }

  private calculateTrend(episodeIds: number[]): string {
    const episodes = this.episodes.filter(e => episodeIds.includes(e.id))
      .sort((a, b) => new Date(a.published_at).getTime() - new Date(b.published_at).getTime());

    if (episodes.length < 3) return 'Insufficient data for trend';

    const midpoint = Math.floor(episodes.length / 2);
    const firstHalf = episodes.slice(0, midpoint).length;
    const secondHalf = episodes.slice(midpoint).length;

    if (secondHalf > firstHalf * 1.5) return 'Increasing frequency';
    if (firstHalf > secondHalf * 1.5) return 'Decreasing frequency';
    return 'Stable frequency';
  }

  private getTrendDirection(episodeIds: number[]): 'increasing' | 'stable' | 'decreasing' {
    const trend = this.calculateTrend(episodeIds);

    if (trend.includes('Increasing')) return 'increasing';
    if (trend.includes('Decreasing')) return 'decreasing';
    return 'stable';
  }

  printPatterns(): void {
    console.log('\n' + '='.repeat(60));
    console.log('Detected Patterns Summary');
    console.log('='.repeat(60));
    console.log(`Total patterns detected: ${this.patterns.length}\n`);

    // Group by type
    const byType = new Map<string, PodcastPattern[]>();
    this.patterns.forEach(pattern => {
      if (!byType.has(pattern.type)) {
        byType.set(pattern.type, []);
      }
      byType.get(pattern.type)!.push(pattern);
    });

    // Print by type
    byType.forEach((patterns, type) => {
      console.log(`\n${type.toUpperCase().replace(/-/g, ' ')}`);
      console.log('-'.repeat(60));

      patterns.forEach(pattern => {
        console.log(`\n${pattern.name}`);
        console.log(`  ${pattern.description}`);
        console.log(`  Occurrences: ${pattern.occurrences}`);
        console.log(`  Confidence: ${(pattern.confidence * 100).toFixed(0)}%`);

        if (pattern.trend) {
          const trendIcon = pattern.trend === 'increasing' ? '↑' : pattern.trend === 'decreasing' ? '↓' : '→';
          console.log(`  Trend: ${trendIcon} ${pattern.trend}`);
        }

        console.log(`  Insights:`);
        pattern.insights.forEach(insight => {
          console.log(`    - ${insight}`);
        });
      });
    });

    console.log('\n' + '='.repeat(60));
  }

  async cleanup(): Promise<void> {
    if (this.db) {
      await new Promise<void>((resolve, reject) => {
        this.db.close((err: Error) => {
          if (err) reject(err);
          else resolve();
        });
      });
      console.log('[PodcastPatternDetector] Database connection closed');
    }
  }
}

// ============================================================================
// Main Execution
// ============================================================================

async function main() {
  console.log('='.repeat(60));
  console.log('Detect Podcast Patterns');
  console.log('='.repeat(60));
  console.log(`Started at: ${new Date().toISOString()}`);
  console.log('');

  try {
    // Parse command-line arguments
    const args = process.argv.slice(2);
    let windowDays = 180;

    for (let i = 0; i < args.length; i++) {
      if (args[i] === '--window' && args[i + 1]) {
        windowDays = parseInt(args[i + 1], 10);
        console.log(`Analysis window: ${windowDays} days`);
      }
    }

    // Initialize detector
    const detector = new PodcastPatternDetector();
    await detector.initialize();

    // Load data
    await detector.loadData(windowDays);

    // Detect patterns
    await detector.detectAllPatterns();

    // Print results
    detector.printPatterns();

    // Cleanup
    await detector.cleanup();

    console.log('');
    console.log('='.repeat(60));
    console.log('Pattern detection completed successfully');
    console.log(`Completed at: ${new Date().toISOString()}`);
    console.log('='.repeat(60));

    process.exit(0);
  } catch (error) {
    console.error('');
    console.error('='.repeat(60));
    console.error('ERROR: Pattern detection failed');
    console.error('='.repeat(60));
    console.error(error);
    process.exit(1);
  }
}

// Run if executed directly
if (require.main === module) {
  main();
}

export { PodcastPatternDetector };
