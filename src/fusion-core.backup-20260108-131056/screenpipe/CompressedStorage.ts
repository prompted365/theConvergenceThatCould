/**
 * Compressed Storage for Screenpipe Timeline
 *
 * Efficient storage of 30 days of screen history
 * - Compressed JSON for old data
 * - Fast indexing for search
 * - Memory-efficient (< 200MB resident)
 * - Sub-second search across full history
 */

import { promises as fs } from 'fs';
import path from 'path';
import { gzip, gunzip } from 'zlib';
import { promisify } from 'util';
import { TimelineEvent } from './TimelineBuilder.js';

const gzipAsync = promisify(gzip);
const gunzipAsync = promisify(gunzip);

export interface StorageConfig {
  basePath: string;
  retentionDays: number;
  compressionThresholdHours: number;  // Compress data older than this
  indexIntervalMinutes: number;  // Create index every N minutes
}

export interface StorageIndex {
  time_range: {
    start: Date;
    end: Date;
  };
  event_count: number;
  ventures: Set<string>;
  applications: Set<string>;
  keywords: string[];
  file_path: string;
}

export interface StorageStats {
  total_events: number;
  compressed_chunks: number;
  uncompressed_chunks: number;
  total_size_mb: number;
  compressed_size_mb: number;
  retention_days: number;
  oldest_event: Date;
  newest_event: Date;
}

export class CompressedStorage {
  private config: StorageConfig;
  private indices: StorageIndex[] = [];
  private hotCache: Map<string, TimelineEvent[]> = new Map();  // Recent uncompressed data
  private maxCacheSize = 1000;  // Max events in hot cache

  constructor(config?: Partial<StorageConfig>) {
    this.config = {
      basePath: path.join(process.cwd(), 'data', 'screenpipe', 'timeline'),
      retentionDays: 30,
      compressionThresholdHours: 24,
      indexIntervalMinutes: 60,
      ...config
    };

    this.ensureDirectories();
  }

  private async ensureDirectories(): Promise<void> {
    const dirs = [
      this.config.basePath,
      path.join(this.config.basePath, 'hot'),
      path.join(this.config.basePath, 'compressed'),
      path.join(this.config.basePath, 'indices')
    ];

    for (const dir of dirs) {
      await fs.mkdir(dir, { recursive: true });
    }
  }

  /**
   * Store new events (goes to hot cache first)
   */
  async storeEvents(events: TimelineEvent[]): Promise<void> {
    if (events.length === 0) return;

    // Group events by hour for efficient storage
    const byHour = this.groupEventsByHour(events);

    for (const [hourKey, hourEvents] of byHour.entries()) {
      const filePath = this.getHotFilePath(hourKey);

      // Load existing events for this hour
      let existing: TimelineEvent[] = [];
      try {
        const content = await fs.readFile(filePath, 'utf-8');
        existing = JSON.parse(content);
      } catch {
        // File doesn't exist yet
      }

      // Merge and dedupe
      const merged = this.mergeEvents(existing, hourEvents);

      // Save back
      await fs.writeFile(filePath, JSON.stringify(merged, null, 2));

      // Update hot cache
      this.hotCache.set(hourKey, merged);
    }

    // Maintain cache size
    await this.evictOldCache();

    // Check if we need to compress old data
    await this.compressOldData();
  }

  /**
   * Load events for a time range
   */
  async loadEvents(startTime: Date, endTime: Date): Promise<TimelineEvent[]> {
    const startMs = startTime.getTime();
    const endMs = endTime.getTime();

    // Find relevant indices
    const relevantIndices = this.indices.filter(idx => {
      const idxStart = idx.time_range.start.getTime();
      const idxEnd = idx.time_range.end.getTime();
      return (idxStart <= endMs && idxEnd >= startMs);
    });

    // Load from hot cache and compressed files
    const allEvents: TimelineEvent[] = [];

    // Load from hot cache
    for (const [hourKey, events] of this.hotCache.entries()) {
      const filtered = events.filter(e =>
        e.timestamp.getTime() >= startMs && e.timestamp.getTime() <= endMs
      );
      allEvents.push(...filtered);
    }

    // Load from hot files (not in cache)
    const hotFiles = await this.listHotFiles();
    for (const file of hotFiles) {
      const hourKey = this.extractHourKeyFromPath(file);
      if (!this.hotCache.has(hourKey)) {
        try {
          const content = await fs.readFile(file, 'utf-8');
          const events: TimelineEvent[] = JSON.parse(content);
          const filtered = events.filter(e =>
            e.timestamp.getTime() >= startMs && e.timestamp.getTime() <= endMs
          );
          allEvents.push(...filtered);
        } catch (error) {
          console.error(`[CompressedStorage] Failed to load hot file ${file}:`, error);
        }
      }
    }

    // Load from compressed files
    for (const index of relevantIndices) {
      try {
        const events = await this.loadCompressedChunk(index.file_path);
        const filtered = events.filter(e =>
          e.timestamp.getTime() >= startMs && e.timestamp.getTime() <= endMs
        );
        allEvents.push(...filtered);
      } catch (error) {
        console.error(`[CompressedStorage] Failed to load compressed chunk ${index.file_path}:`, error);
      }
    }

    // Sort by timestamp
    allEvents.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

    return allEvents;
  }

  /**
   * Search events efficiently using indices
   */
  async search(query: {
    text?: string;
    venture?: string;
    application?: string;
    startTime?: Date;
    endTime?: Date;
  }): Promise<TimelineEvent[]> {
    // Filter indices first to reduce search space
    let relevantIndices = this.indices;

    if (query.startTime || query.endTime) {
      const startMs = query.startTime?.getTime() || 0;
      const endMs = query.endTime?.getTime() || Date.now();

      relevantIndices = relevantIndices.filter(idx => {
        const idxStart = idx.time_range.start.getTime();
        const idxEnd = idx.time_range.end.getTime();
        return (idxStart <= endMs && idxEnd >= startMs);
      });
    }

    if (query.venture) {
      relevantIndices = relevantIndices.filter(idx =>
        idx.ventures.has(query.venture!)
      );
    }

    if (query.application) {
      relevantIndices = relevantIndices.filter(idx =>
        idx.applications.has(query.application!)
      );
    }

    if (query.text) {
      const searchLower = query.text.toLowerCase();
      relevantIndices = relevantIndices.filter(idx =>
        idx.keywords.some(kw => kw.includes(searchLower))
      );
    }

    // Load events from relevant indices
    const allEvents = await this.loadEvents(
      query.startTime || new Date(0),
      query.endTime || new Date()
    );

    // Apply text filter if present
    let results = allEvents;
    if (query.text) {
      const searchLower = query.text.toLowerCase();
      results = results.filter(e =>
        e.content.cleaned_text.toLowerCase().includes(searchLower) ||
        e.window_title?.toLowerCase().includes(searchLower)
      );
    }

    if (query.venture) {
      results = results.filter(e =>
        e.context?.venture === query.venture ||
        e.content.entities.some(ent => ent.type === 'project' && ent.value === query.venture)
      );
    }

    if (query.application) {
      results = results.filter(e => e.application === query.application);
    }

    return results;
  }

  /**
   * Get storage statistics
   */
  async getStats(): Promise<StorageStats> {
    const hotFiles = await this.listHotFiles();
    const compressedFiles = await this.listCompressedFiles();

    let totalSize = 0;
    let compressedSize = 0;
    let totalEvents = 0;

    // Calculate hot file sizes
    for (const file of hotFiles) {
      const stats = await fs.stat(file);
      totalSize += stats.size;
    }

    // Calculate compressed file sizes
    for (const file of compressedFiles) {
      const stats = await fs.stat(file);
      compressedSize += stats.size;
      totalSize += stats.size;
    }

    // Count events from indices
    totalEvents = this.indices.reduce((sum, idx) => sum + idx.event_count, 0);

    // Add hot cache events
    for (const events of this.hotCache.values()) {
      totalEvents += events.length;
    }

    // Find oldest and newest
    let oldest = new Date();
    let newest = new Date(0);

    for (const idx of this.indices) {
      if (idx.time_range.start < oldest) oldest = idx.time_range.start;
      if (idx.time_range.end > newest) newest = idx.time_range.end;
    }

    return {
      total_events: totalEvents,
      compressed_chunks: compressedFiles.length,
      uncompressed_chunks: hotFiles.length,
      total_size_mb: totalSize / (1024 * 1024),
      compressed_size_mb: compressedSize / (1024 * 1024),
      retention_days: this.config.retentionDays,
      oldest_event: oldest,
      newest_event: newest
    };
  }

  /**
   * Prune old data beyond retention period
   */
  async pruneOldData(): Promise<number> {
    const cutoffTime = new Date(Date.now() - this.config.retentionDays * 24 * 60 * 60 * 1000);
    let removedCount = 0;

    // Remove old compressed chunks
    const compressedFiles = await this.listCompressedFiles();
    for (const file of compressedFiles) {
      const hourKey = this.extractHourKeyFromPath(file);
      const hourDate = this.hourKeyToDate(hourKey);

      if (hourDate < cutoffTime) {
        await fs.unlink(file);
        removedCount++;
      }
    }

    // Remove old hot files
    const hotFiles = await this.listHotFiles();
    for (const file of hotFiles) {
      const hourKey = this.extractHourKeyFromPath(file);
      const hourDate = this.hourKeyToDate(hourKey);

      if (hourDate < cutoffTime) {
        await fs.unlink(file);
        removedCount++;
      }
    }

    // Remove old indices
    this.indices = this.indices.filter(idx => idx.time_range.end >= cutoffTime);

    return removedCount;
  }

  /**
   * Initialize storage (load indices)
   */
  async initialize(): Promise<void> {
    await this.ensureDirectories();
    await this.loadIndices();
  }

  // === Private Helper Methods ===

  private groupEventsByHour(events: TimelineEvent[]): Map<string, TimelineEvent[]> {
    const grouped = new Map<string, TimelineEvent[]>();

    for (const event of events) {
      const hourKey = this.getHourKey(event.timestamp);
      const existing = grouped.get(hourKey) || [];
      existing.push(event);
      grouped.set(hourKey, existing);
    }

    return grouped;
  }

  private getHourKey(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hour = String(date.getHours()).padStart(2, '0');
    return `${year}-${month}-${day}-${hour}`;
  }

  private hourKeyToDate(hourKey: string): Date {
    const [year, month, day, hour] = hourKey.split('-').map(Number);
    return new Date(year, month - 1, day, hour);
  }

  private getHotFilePath(hourKey: string): string {
    return path.join(this.config.basePath, 'hot', `${hourKey}.json`);
  }

  private getCompressedFilePath(hourKey: string): string {
    return path.join(this.config.basePath, 'compressed', `${hourKey}.json.gz`);
  }

  private mergeEvents(existing: TimelineEvent[], newEvents: TimelineEvent[]): TimelineEvent[] {
    const byId = new Map<string, TimelineEvent>();

    // Add existing
    existing.forEach(e => byId.set(e.id, e));

    // Add new (overwrites duplicates)
    newEvents.forEach(e => byId.set(e.id, e));

    return Array.from(byId.values())
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  }

  private async evictOldCache(): Promise<void> {
    if (this.hotCache.size <= this.maxCacheSize / 2) return;

    // Convert to array and sort by time
    const entries = Array.from(this.hotCache.entries());
    entries.sort((a, b) => {
      const dateA = this.hourKeyToDate(a[0]);
      const dateB = this.hourKeyToDate(b[0]);
      return dateA.getTime() - dateB.getTime();
    });

    // Keep only newest half
    const toKeep = entries.slice(Math.floor(entries.length / 2));
    this.hotCache = new Map(toKeep);
  }

  private async compressOldData(): Promise<void> {
    const compressionThreshold = new Date(
      Date.now() - this.config.compressionThresholdHours * 60 * 60 * 1000
    );

    const hotFiles = await this.listHotFiles();

    for (const file of hotFiles) {
      const hourKey = this.extractHourKeyFromPath(file);
      const hourDate = this.hourKeyToDate(hourKey);

      if (hourDate < compressionThreshold) {
        await this.compressFile(file, hourKey);
      }
    }
  }

  private async compressFile(filePath: string, hourKey: string): Promise<void> {
    try {
      // Read uncompressed data
      const content = await fs.readFile(filePath, 'utf-8');
      const events: TimelineEvent[] = JSON.parse(content);

      // Compress
      const compressed = await gzipAsync(Buffer.from(content, 'utf-8'));

      // Write compressed file
      const compressedPath = this.getCompressedFilePath(hourKey);
      await fs.writeFile(compressedPath, compressed);

      // Create index
      await this.createIndex(events, compressedPath);

      // Delete uncompressed file
      await fs.unlink(filePath);

      // Remove from hot cache
      this.hotCache.delete(hourKey);

      console.log(`[CompressedStorage] Compressed ${hourKey}: ${events.length} events`);
    } catch (error) {
      console.error(`[CompressedStorage] Failed to compress ${filePath}:`, error);
    }
  }

  private async loadCompressedChunk(filePath: string): Promise<TimelineEvent[]> {
    try {
      const compressed = await fs.readFile(filePath);
      const decompressed = await gunzipAsync(compressed);
      return JSON.parse(decompressed.toString('utf-8'));
    } catch (error) {
      console.error(`[CompressedStorage] Failed to load compressed chunk ${filePath}:`, error);
      return [];
    }
  }

  private async createIndex(events: TimelineEvent[], filePath: string): Promise<void> {
    if (events.length === 0) return;

    const ventures = new Set<string>();
    const applications = new Set<string>();
    const keywordSet = new Set<string>();

    events.forEach(e => {
      if (e.context?.venture) ventures.add(e.context.venture);
      if (e.application) applications.add(e.application);
      e.content.keywords.forEach(kw => keywordSet.add(kw));
    });

    const index: StorageIndex = {
      time_range: {
        start: new Date(Math.min(...events.map(e => e.timestamp.getTime()))),
        end: new Date(Math.max(...events.map(e => e.timestamp.getTime())))
      },
      event_count: events.length,
      ventures,
      applications,
      keywords: Array.from(keywordSet).slice(0, 50),  // Top 50 keywords
      file_path: filePath
    };

    this.indices.push(index);
    await this.saveIndices();
  }

  private async loadIndices(): Promise<void> {
    const indexPath = path.join(this.config.basePath, 'indices', 'index.json');

    try {
      const content = await fs.readFile(indexPath, 'utf-8');
      const data = JSON.parse(content);

      this.indices = data.map((idx: any) => ({
        ...idx,
        time_range: {
          start: new Date(idx.time_range.start),
          end: new Date(idx.time_range.end)
        },
        ventures: new Set(idx.ventures),
        applications: new Set(idx.applications)
      }));
    } catch {
      // Index file doesn't exist yet
      this.indices = [];
    }
  }

  private async saveIndices(): Promise<void> {
    const indexPath = path.join(this.config.basePath, 'indices', 'index.json');

    const serializable = this.indices.map(idx => ({
      ...idx,
      ventures: Array.from(idx.ventures),
      applications: Array.from(idx.applications)
    }));

    await fs.writeFile(indexPath, JSON.stringify(serializable, null, 2));
  }

  private async listHotFiles(): Promise<string[]> {
    const hotDir = path.join(this.config.basePath, 'hot');
    try {
      const files = await fs.readdir(hotDir);
      return files
        .filter(f => f.endsWith('.json'))
        .map(f => path.join(hotDir, f));
    } catch {
      return [];
    }
  }

  private async listCompressedFiles(): Promise<string[]> {
    const compressedDir = path.join(this.config.basePath, 'compressed');
    try {
      const files = await fs.readdir(compressedDir);
      return files
        .filter(f => f.endsWith('.json.gz'))
        .map(f => path.join(compressedDir, f));
    } catch {
      return [];
    }
  }

  private extractHourKeyFromPath(filePath: string): string {
    const filename = path.basename(filePath);
    return filename.replace('.json.gz', '').replace('.json', '');
  }
}
