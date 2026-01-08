/**
 * EESystem Podcast Stream Adapter
 *
 * Integrates Everything's Energy podcast episodes into the correlation engine
 * Connects to the existing eesystem-podcast-pipeline-prod SQLite database
 *
 * Features:
 * - SQLite database integration with better-sqlite3
 * - Episode to signal transformation
 * - Guest extraction from descriptions
 * - Topic detection from titles and content
 * - Transcript URL tracking
 * - Incremental sync (only new episodes)
 * - RSS feed fetching capability
 */

import { StreamAdapter, StreamSignal, StreamHealth, ExtractedEntity } from '../types.js';
import Database from 'better-sqlite3';
import crypto from 'crypto';
import { promises as fs } from 'fs';
import path from 'path';

// RSS feed constants
const RSS_FEED_URL = 'https://feeds.transistor.fm/everythings-energy';

export interface PodcastEpisode {
  id: number;
  guid: string;
  title: string;
  link: string;
  description_html: string;
  content_html: string;
  pub_date_rfc822: string;
  pub_date: string;  // ISO 8601
  author: string;
  episode_number: number | null;
  episode_type: string;
  explicit: number;
  duration_raw: string;
  duration_seconds: number | null;
  audio_url: string;
  audio_length: number | null;
  audio_type: string;
  image_url: string;
  keywords: string;
  people_json: string;  // JSON array of podcast:person entries
  transcript_url: string;
  transcript_type: string;
  chapters_url: string;
  chapters_type: string;
  content_hash: string;
  created_at: string;
  updated_at: string | null;
}

export interface PodcastPerson {
  name: string;
  role?: string;
  href?: string;
  img?: string;
}

export class EESystemPodcastAdapter implements StreamAdapter {
  readonly source = 'eesystem-podcast' as const;
  private db: Database.Database | null = null;
  private dbPath: string;
  private _isHealthy = false;
  private lastFetch?: Date;
  private errorCount = 0;
  private lastSyncedEpisodeId: number = 0;

  constructor(dbPath = '/Users/breydentaylor/eesystem-podcast-pipeline-prod/pipeline.db') {
    this.dbPath = dbPath;
  }

  get isHealthy(): boolean {
    return this._isHealthy;
  }

  async initialize(): Promise<void> {
    try {
      // Check if database file exists
      await fs.access(this.dbPath);

      // Open database connection
      this.db = new Database(this.dbPath, { readonly: true });

      // Test the connection with a simple query
      const row = this.db.prepare('SELECT COUNT(*) as count FROM eeshow_anth').get() as { count: number };

      console.log(`[EESystemPodcastAdapter] Connected to database with ${row.count} episodes`);

      // Get the latest episode ID for incremental sync
      const latestEpisode = this.db.prepare('SELECT MAX(id) as max_id FROM eeshow_anth').get() as { max_id: number | null };
      this.lastSyncedEpisodeId = latestEpisode.max_id || 0;

      this._isHealthy = true;
      console.log('[EESystemPodcastAdapter] Initialized successfully');
    } catch (error) {
      this._isHealthy = false;
      this.errorCount++;
      console.error('[EESystemPodcastAdapter] Initialization failed:', error);
      throw error;
    }
  }

  async fetchSignals(since?: Date, limit = 50): Promise<StreamSignal[]> {
    if (!this.db) {
      throw new Error('[EESystemPodcastAdapter] Database not initialized');
    }

    try {
      // Build query to fetch episodes
      let query = 'SELECT * FROM eeshow_anth';
      const params: any[] = [];

      if (since) {
        query += ' WHERE pub_date >= ?';
        params.push(since.toISOString());
      }

      query += ' ORDER BY pub_date DESC LIMIT ?';
      params.push(limit);

      // Fetch episodes
      const episodes = this.db.prepare(query).all(...params) as PodcastEpisode[];

      console.log(`[EESystemPodcastAdapter] Fetched ${episodes.length} episodes`);

      // Convert to StreamSignals
      const signals: StreamSignal[] = [];
      for (const episode of episodes) {
        const signal = this.convertEpisodeToSignal(episode);
        signals.push(signal);
      }

      this.lastFetch = new Date();
      this.errorCount = 0;
      this._isHealthy = true;

      return signals;
    } catch (error) {
      this.errorCount++;
      this._isHealthy = false;
      console.error('[EESystemPodcastAdapter] Failed to fetch signals:', error);
      throw error;
    }
  }

  /**
   * Fetch only new episodes since last sync
   */
  async fetchNewEpisodes(): Promise<StreamSignal[]> {
    if (!this.db) {
      throw new Error('[EESystemPodcastAdapter] Database not initialized');
    }

    try {
      const query = 'SELECT * FROM eeshow_anth WHERE id > ? ORDER BY pub_date DESC';
      const episodes = this.db.prepare(query).all(this.lastSyncedEpisodeId) as PodcastEpisode[];

      if (episodes.length > 0) {
        console.log(`[EESystemPodcastAdapter] Found ${episodes.length} new episodes`);

        // Update last synced ID
        const maxId = Math.max(...episodes.map(e => e.id));
        this.lastSyncedEpisodeId = maxId;
      }

      return episodes.map(ep => this.convertEpisodeToSignal(ep));
    } catch (error) {
      console.error('[EESystemPodcastAdapter] Failed to fetch new episodes:', error);
      throw error;
    }
  }

  /**
   * Search episodes by text (title, description, content)
   */
  async searchEpisodes(searchText: string, limit = 20): Promise<StreamSignal[]> {
    if (!this.db) {
      throw new Error('[EESystemPodcastAdapter] Database not initialized');
    }

    try {
      const query = `
        SELECT * FROM eeshow_anth
        WHERE title LIKE ?
          OR description_html LIKE ?
          OR content_html LIKE ?
          OR keywords LIKE ?
        ORDER BY pub_date DESC
        LIMIT ?
      `;

      const searchPattern = `%${searchText}%`;
      const episodes = this.db.prepare(query).all(
        searchPattern,
        searchPattern,
        searchPattern,
        searchPattern,
        limit
      ) as PodcastEpisode[];

      console.log(`[EESystemPodcastAdapter] Found ${episodes.length} episodes matching "${searchText}"`);

      return episodes.map(ep => this.convertEpisodeToSignal(ep));
    } catch (error) {
      console.error('[EESystemPodcastAdapter] Search failed:', error);
      throw error;
    }
  }

  /**
   * Get episode by episode number
   */
  async getEpisodeByNumber(episodeNumber: number): Promise<StreamSignal | null> {
    if (!this.db) {
      throw new Error('[EESystemPodcastAdapter] Database not initialized');
    }

    try {
      const episode = this.db.prepare('SELECT * FROM eeshow_anth WHERE episode_number = ?').get(episodeNumber) as PodcastEpisode | undefined;

      if (!episode) {
        return null;
      }

      return this.convertEpisodeToSignal(episode);
    } catch (error) {
      console.error('[EESystemPodcastAdapter] Failed to get episode:', error);
      throw error;
    }
  }

  /**
   * Get episodes by guest name
   */
  async getEpisodesByGuest(guestName: string): Promise<StreamSignal[]> {
    if (!this.db) {
      throw new Error('[EESystemPodcastAdapter] Database not initialized');
    }

    try {
      const query = `
        SELECT * FROM eeshow_anth
        WHERE people_json LIKE ?
        ORDER BY pub_date DESC
      `;

      const episodes = this.db.prepare(query).all(`%${guestName}%`) as PodcastEpisode[];

      console.log(`[EESystemPodcastAdapter] Found ${episodes.length} episodes with guest "${guestName}"`);

      return episodes.map(ep => this.convertEpisodeToSignal(ep));
    } catch (error) {
      console.error('[EESystemPodcastAdapter] Failed to get episodes by guest:', error);
      throw error;
    }
  }

  /**
   * Get database statistics
   */
  async getStats(): Promise<{
    total_episodes: number;
    total_duration_hours: number;
    episode_count_by_month: Array<{ month: string; count: number }>;
    latest_episode: { number: number; title: string; date: string } | null;
  }> {
    if (!this.db) {
      throw new Error('[EESystemPodcastAdapter] Database not initialized');
    }

    try {
      // Total episodes
      const totalRow = this.db.prepare('SELECT COUNT(*) as count FROM eeshow_anth').get() as { count: number };

      // Total duration
      const durationRow = this.db.prepare('SELECT SUM(duration_seconds) as total FROM eeshow_anth').get() as { total: number | null };
      const totalDurationHours = (durationRow.total || 0) / 3600;

      // Episodes by month
      const monthlyRows = this.db.prepare(`
        SELECT strftime('%Y-%m', pub_date) as month, COUNT(*) as count
        FROM eeshow_anth
        GROUP BY month
        ORDER BY month DESC
        LIMIT 12
      `).all() as Array<{ month: string; count: number }>;

      // Latest episode
      const latestRow = this.db.prepare(`
        SELECT episode_number, title, pub_date
        FROM eeshow_anth
        ORDER BY pub_date DESC
        LIMIT 1
      `).get() as { episode_number: number; title: string; pub_date: string } | undefined;

      return {
        total_episodes: totalRow.count,
        total_duration_hours: Math.round(totalDurationHours * 10) / 10,
        episode_count_by_month: monthlyRows,
        latest_episode: latestRow ? {
          number: latestRow.episode_number,
          title: latestRow.title,
          date: latestRow.pub_date
        } : null
      };
    } catch (error) {
      console.error('[EESystemPodcastAdapter] Failed to get stats:', error);
      throw error;
    }
  }

  async getHealth(): Promise<StreamHealth> {
    let message = 'Connected to EESystem podcast database';

    if (this.db && this._isHealthy) {
      try {
        const stats = await this.getStats();
        message = `${stats.total_episodes} episodes, ${stats.total_duration_hours}h total content`;
      } catch (error) {
        // Ignore stats error for health check
      }
    }

    return {
      source: this.source as any,
      status: this._isHealthy ? 'healthy' : 'down',
      lastSuccessfulFetch: this.lastFetch,
      errorCount: this.errorCount,
      message
    };
  }

  async cleanup(): Promise<void> {
    if (this.db) {
      this.db.close();
      this.db = null;
      console.log('[EESystemPodcastAdapter] Database connection closed');
    }
  }

  // === Private Helper Methods ===

  /**
   * Convert podcast episode to StreamSignal
   */
  private convertEpisodeToSignal(episode: PodcastEpisode): StreamSignal {
    const timestamp = new Date(episode.pub_date);
    const duration = episode.duration_seconds || 0;

    // Parse people JSON
    const people = this.parsePeopleJson(episode.people_json);

    // Extract entities
    const entities = this.extractEntities(episode, people);

    // Extract keywords
    const keywords = this.extractKeywords(episode);

    // Extract guests from description and people
    const guests = this.extractGuests(episode, people);

    // Detect topics
    const topics = this.detectTopics(episode);

    // Combine text content
    const fullText = this.combineTextContent(episode);

    return {
      id: this.generateSignalId(episode),
      timestamp,
      source: this.source as any,
      metadata: {
        source: this.source as any,
        sourceId: episode.guid,
        confidence: 0.95,  // Podcast metadata is high quality
        processing_version: '1.0.0',
        raw_payload: {
          episode_number: episode.episode_number,
          duration_seconds: episode.duration_seconds,
          audio_url: episode.audio_url,
          transcript_url: episode.transcript_url,
          chapters_url: episode.chapters_url,
          image_url: episode.image_url,
          link: episode.link,
          explicit: episode.explicit === 1,
          episode_type: episode.episode_type
        }
      },
      content: {
        text: fullText,
        entities,
        keywords,
        sentiment: this.detectSentiment(fullText)
      },
      context: {
        scope: { venture: 'eesystem', project: 'podcast' },
        participants: [episode.author, ...guests],
        artifacts: [
          episode.audio_url,
          episode.transcript_url,
          episode.link
        ].filter(Boolean),
        location: episode.link
      },
      temporal: {
        duration_seconds: duration,
        start_time: timestamp,
        end_time: new Date(timestamp.getTime() + duration * 1000),
        timezone: 'UTC'
      },
      correlation_hints: {
        project_markers: ['eesystem', 'podcast', 'everythings-energy'],
        thread_markers: [
          `episode-${episode.episode_number}`,
          episode.guid,
          ...topics
        ],
        related_signals: []
      }
    };
  }

  /**
   * Parse the people_json field
   */
  private parsePeopleJson(peopleJson: string): PodcastPerson[] {
    try {
      if (!peopleJson || peopleJson === '[]') {
        return [];
      }
      return JSON.parse(peopleJson) as PodcastPerson[];
    } catch (error) {
      console.warn('[EESystemPodcastAdapter] Failed to parse people_json:', error);
      return [];
    }
  }

  /**
   * Extract entities from episode
   */
  private extractEntities(episode: PodcastEpisode, people: PodcastPerson[]): ExtractedEntity[] {
    const entities: ExtractedEntity[] = [];

    // Add host as person entity
    if (episode.author) {
      entities.push({
        type: 'person',
        value: episode.author,
        confidence: 1.0,
        context: 'host'
      });
    }

    // Add guests from people_json
    people.forEach(person => {
      if (person.name && person.role !== 'host') {
        entities.push({
          type: 'person',
          value: person.name,
          confidence: 0.95,
          context: person.role || 'guest'
        });
      }
    });

    // Extract topics as project entities
    const topics = this.detectTopics(episode);
    topics.forEach(topic => {
      entities.push({
        type: 'project',
        value: topic,
        confidence: 0.7,
        context: 'podcast_topic'
      });
    });

    // Extract URLs from content
    const content = episode.content_html || episode.description_html;
    const urlPattern = /https?:\/\/[^\s<>"]+/g;
    const urls = content.match(urlPattern) || [];

    urls.slice(0, 5).forEach(url => {  // Limit to first 5 URLs
      entities.push({
        type: 'url',
        value: url,
        confidence: 0.9,
        context: 'episode_content'
      });
    });

    return entities;
  }

  /**
   * Extract keywords from episode
   */
  private extractKeywords(episode: PodcastEpisode): string[] {
    const keywords = new Set<string>();

    // Add explicit keywords if available
    if (episode.keywords) {
      episode.keywords.split(',').forEach(kw => {
        const cleaned = kw.trim().toLowerCase();
        if (cleaned) keywords.add(cleaned);
      });
    }

    // Extract from title (remove common words)
    const titleWords = this.extractSignificantWords(episode.title);
    titleWords.forEach(word => keywords.add(word));

    // Extract from description (limit to top words)
    const descText = this.stripHtml(episode.description_html);
    const descWords = this.extractSignificantWords(descText);
    descWords.slice(0, 10).forEach(word => keywords.add(word));

    return Array.from(keywords);
  }

  /**
   * Extract guest names from description and people
   */
  private extractGuests(episode: PodcastEpisode, people: PodcastPerson[]): string[] {
    const guests = new Set<string>();

    // Add from people_json (exclude host)
    people.forEach(person => {
      if (person.name && person.role !== 'host') {
        guests.add(person.name);
      }
    });

    // Try to extract from description using common patterns
    const descText = this.stripHtml(episode.description_html);
    const guestPatterns = [
      /(?:guest|featuring|with|joined by):\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)/gi,
      /(?:interviewing|talking with|speaking with)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)/gi
    ];

    guestPatterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(descText)) !== null) {
        const guestName = match[1].trim();
        if (guestName && guestName !== episode.author) {
          guests.add(guestName);
        }
      }
    });

    return Array.from(guests);
  }

  /**
   * Detect topics from title and content
   */
  private detectTopics(episode: PodcastEpisode): string[] {
    const topics = new Set<string>();

    const text = `${episode.title} ${this.stripHtml(episode.description_html)}`.toLowerCase();

    // Common EESystem topics
    const topicKeywords = {
      'energy-healing': ['energy', 'healing', 'chakra', 'frequency'],
      'consciousness': ['consciousness', 'awareness', 'mindfulness', 'meditation'],
      'holistic-health': ['holistic', 'wellness', 'health', 'body'],
      'spirituality': ['spiritual', 'soul', 'divine', 'sacred'],
      'quantum': ['quantum', 'physics', 'science'],
      'relationships': ['relationship', 'love', 'connection'],
      'transformation': ['transform', 'change', 'growth', 'evolution'],
      'emotions': ['emotion', 'feeling', 'emotional'],
      'mindset': ['mindset', 'belief', 'thought', 'mental']
    };

    for (const [topic, keywords] of Object.entries(topicKeywords)) {
      if (keywords.some(kw => text.includes(kw))) {
        topics.add(topic);
      }
    }

    return Array.from(topics);
  }

  /**
   * Combine all text content from episode
   */
  private combineTextContent(episode: PodcastEpisode): string {
    const parts: string[] = [
      `Episode ${episode.episode_number}: ${episode.title}`,
      '',
      `Published: ${episode.pub_date}`,
      `Host: ${episode.author}`,
      `Duration: ${this.formatDuration(episode.duration_seconds)}`,
      ''
    ];

    if (episode.description_html) {
      parts.push('Description:');
      parts.push(this.stripHtml(episode.description_html));
      parts.push('');
    }

    if (episode.content_html && episode.content_html !== episode.description_html) {
      parts.push('Content:');
      parts.push(this.stripHtml(episode.content_html));
      parts.push('');
    }

    if (episode.transcript_url) {
      parts.push(`Transcript: ${episode.transcript_url}`);
    }

    return parts.join('\n');
  }

  /**
   * Strip HTML tags from text
   */
  private stripHtml(html: string): string {
    if (!html) return '';

    return html
      .replace(/<[^>]*>/g, ' ')  // Remove HTML tags
      .replace(/&nbsp;/g, ' ')   // Replace &nbsp;
      .replace(/&amp;/g, '&')    // Replace &amp;
      .replace(/&lt;/g, '<')     // Replace &lt;
      .replace(/&gt;/g, '>')     // Replace &gt;
      .replace(/&quot;/g, '"')   // Replace &quot;
      .replace(/&#39;/g, "'")    // Replace &#39;
      .replace(/\s+/g, ' ')      // Normalize whitespace
      .trim();
  }

  /**
   * Extract significant words (filter out stop words)
   */
  private extractSignificantWords(text: string): string[] {
    const stopWords = new Set([
      'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
      'of', 'with', 'by', 'from', 'as', 'is', 'was', 'are', 'were', 'been',
      'be', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would',
      'could', 'should', 'may', 'might', 'must', 'can', 'this', 'that',
      'these', 'those', 'i', 'you', 'he', 'she', 'it', 'we', 'they', 'what',
      'which', 'who', 'when', 'where', 'why', 'how', 'all', 'each', 'every',
      'both', 'few', 'more', 'most', 'other', 'some', 'such', 'no', 'not',
      'only', 'own', 'same', 'so', 'than', 'too', 'very', 'just', 'about',
      'energy', 'energys', 'ep', 'episode', 'everything', 'everythings'
    ]);

    const words = this.stripHtml(text)
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length > 3 && !stopWords.has(w));

    // Count frequency
    const freq = new Map<string, number>();
    words.forEach(w => {
      freq.set(w, (freq.get(w) || 0) + 1);
    });

    // Return top words
    return Array.from(freq.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([word]) => word)
      .slice(0, 15);
  }

  /**
   * Simple sentiment detection
   */
  private detectSentiment(text: string): 'positive' | 'negative' | 'neutral' {
    const positive = ['healing', 'growth', 'wisdom', 'love', 'peace', 'joy', 'transform', 'empower', 'thrive', 'abundance'];
    const negative = ['pain', 'suffering', 'fear', 'anxiety', 'stress', 'trauma', 'block', 'struggle'];

    const lowerText = text.toLowerCase();
    let score = 0;

    positive.forEach(word => {
      if (lowerText.includes(word)) score++;
    });

    negative.forEach(word => {
      if (lowerText.includes(word)) score--;
    });

    if (score > 2) return 'positive';
    if (score < -2) return 'negative';
    return 'neutral';
  }

  /**
   * Format duration in seconds to readable format
   */
  private formatDuration(seconds: number | null): string {
    if (!seconds) return 'Unknown';

    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hours > 0) {
      return `${hours}h ${minutes}m ${secs}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${secs}s`;
    } else {
      return `${secs}s`;
    }
  }

  /**
   * Generate unique signal ID from episode
   */
  private generateSignalId(episode: PodcastEpisode): string {
    return crypto.createHash('sha256')
      .update(`eesystem-podcast-${episode.guid}`)
      .digest('hex')
      .substring(0, 16);
  }
}
