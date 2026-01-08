/**
 * Filesystem Stream Adapter
 *
 * Converts filesystem changes into unified StreamSignals
 * Handles: file creation, modification, deletion, renames
 */

import { StreamAdapter, StreamSignal, StreamHealth, ExtractedEntity } from '../types.js';
import { promises as fs } from 'fs';
import path from 'path';
import crypto from 'crypto';
import { watch, FSWatcher } from 'fs';

export interface FilesystemEvent {
  timestamp: Date;
  type: 'created' | 'modified' | 'deleted' | 'renamed';
  file_path: string;
  old_path?: string;  // For renames
  size_bytes?: number;
  extension?: string;
  content_sample?: string;  // First 500 chars
  metadata?: any;
}

export class FilesystemAdapter implements StreamAdapter {
  readonly source = 'filesystem' as const;
  private _isHealthy = false;
  private lastFetch?: Date;
  private errorCount = 0;
  private watchPaths: string[];
  private watchers: FSWatcher[] = [];
  private eventLog: FilesystemEvent[] = [];
  private eventLogPath: string;
  private maxEvents = 10000;

  constructor(
    watchPaths: string[] = [process.cwd()],
    eventLogPath = path.join(process.cwd(), 'data', 'filesystem', 'events.jsonl')
  ) {
    this.watchPaths = watchPaths;
    this.eventLogPath = eventLogPath;
  }

  get isHealthy(): boolean {
    return this._isHealthy;
  }

  async initialize(): Promise<void> {
    try {
      // Ensure event log directory exists
      await fs.mkdir(path.dirname(this.eventLogPath), { recursive: true });

      // Load existing events from log
      await this.loadEventLog();

      // Start watching filesystem
      this.startWatching();

      this._isHealthy = true;
      console.log('[FilesystemAdapter] Initialized successfully, watching:', this.watchPaths);
    } catch (error) {
      this._isHealthy = false;
      this.errorCount++;
      console.error('[FilesystemAdapter] Initialization failed:', error);
      throw error;
    }
  }

  async fetchSignals(since?: Date, limit = 100): Promise<StreamSignal[]> {
    try {
      // Filter events by date
      let events = this.eventLog;

      if (since) {
        events = events.filter(e => e.timestamp >= since);
      }

      // Sort by timestamp (newest first)
      events.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

      // Limit results
      events = events.slice(0, limit);

      // Convert to signals
      const signals = events.map(event => this.convertEventToSignal(event));

      this.lastFetch = new Date();
      this.errorCount = 0;

      return signals;
    } catch (error) {
      this.errorCount++;
      console.error('[FilesystemAdapter] Failed to fetch signals:', error);
      throw error;
    }
  }

  async getHealth(): Promise<StreamHealth> {
    return {
      source: this.source,
      status: this._isHealthy ? 'healthy' : 'down',
      lastSuccessfulFetch: this.lastFetch,
      errorCount: this.errorCount,
      message: this._isHealthy
        ? `Watching ${this.watchPaths.length} paths, ${this.eventLog.length} events in memory`
        : 'Failed to watch filesystem'
    };
  }

  async cleanup(): Promise<void> {
    // Stop all watchers
    this.watchers.forEach(watcher => watcher.close());
    this.watchers = [];

    // Save event log
    await this.saveEventLog();

    console.log('[FilesystemAdapter] Cleanup complete');
  }

  // === Private Helpers ===

  private startWatching(): void {
    this.watchPaths.forEach(watchPath => {
      try {
        const watcher = watch(watchPath, { recursive: true }, async (eventType, filename) => {
          if (!filename) return;

          const filePath = path.join(watchPath, filename);

          // Skip node_modules and hidden files
          if (filePath.includes('node_modules') || filePath.includes('/.')) {
            return;
          }

          // Determine event type
          let type: FilesystemEvent['type'] = 'modified';

          try {
            const stats = await fs.stat(filePath);
            if (stats.mtimeMs === stats.ctimeMs) {
              type = 'created';
            }
          } catch {
            type = 'deleted';
          }

          // Create event
          const event: FilesystemEvent = {
            timestamp: new Date(),
            type,
            file_path: filePath,
            extension: path.extname(filePath)
          };

          // Add file size and content sample for created/modified files
          if (type !== 'deleted') {
            try {
              const stats = await fs.stat(filePath);
              event.size_bytes = stats.size;

              // Read content sample for text files
              if (this.isTextFile(filePath) && stats.size < 1000000) {
                try {
                  const content = await fs.readFile(filePath, 'utf-8');
                  event.content_sample = content.substring(0, 500);
                } catch {
                  // Not a text file or can't read
                }
              }
            } catch {
              // File already deleted or inaccessible
            }
          }

          await this.recordEvent(event);
        });

        this.watchers.push(watcher);
      } catch (error) {
        console.error(`[FilesystemAdapter] Failed to watch ${watchPath}:`, error);
      }
    });
  }

  private async recordEvent(event: FilesystemEvent): Promise<void> {
    // Add to in-memory log
    this.eventLog.unshift(event);

    // Trim if too large
    if (this.eventLog.length > this.maxEvents) {
      this.eventLog = this.eventLog.slice(0, this.maxEvents);
    }

    // Append to log file
    try {
      const line = JSON.stringify(event) + '\n';
      await fs.appendFile(this.eventLogPath, line);
    } catch (error) {
      console.error('[FilesystemAdapter] Failed to write event log:', error);
    }
  }

  private async loadEventLog(): Promise<void> {
    try {
      const content = await fs.readFile(this.eventLogPath, 'utf-8');
      const lines = content.split('\n').filter(line => line.trim());

      this.eventLog = lines.map(line => {
        const event = JSON.parse(line);
        event.timestamp = new Date(event.timestamp);
        return event as FilesystemEvent;
      });

      console.log(`[FilesystemAdapter] Loaded ${this.eventLog.length} events from log`);
    } catch {
      // Log file doesn't exist yet
      this.eventLog = [];
    }
  }

  private async saveEventLog(): Promise<void> {
    try {
      const lines = this.eventLog.map(event => JSON.stringify(event)).join('\n') + '\n';
      await fs.writeFile(this.eventLogPath, lines);
    } catch (error) {
      console.error('[FilesystemAdapter] Failed to save event log:', error);
    }
  }

  private convertEventToSignal(event: FilesystemEvent): StreamSignal {
    const entities = this.extractEntities(event);
    const keywords = this.extractKeywords(event);

    return {
      id: this.generateSignalId(event),
      timestamp: event.timestamp,
      source: this.source,
      metadata: {
        source: this.source,
        sourceId: event.file_path,
        confidence: 1.0,  // Filesystem events are definitive
        processing_version: '1.0.0',
        raw_payload: event
      },
      content: {
        text: event.content_sample || '',
        entities,
        keywords,
        sentiment: 'neutral'
      },
      context: {
        location: event.file_path,
        artifacts: [event.file_path]
      },
      temporal: {
        timezone: 'UTC'
      },
      correlation_hints: {
        project_markers: this.extractProjectMarkers(event),
        thread_markers: [path.basename(event.file_path)]
      }
    };
  }

  private extractEntities(event: FilesystemEvent): ExtractedEntity[] {
    const entities: ExtractedEntity[] = [];

    // File itself is an entity
    entities.push({
      type: 'file',
      value: event.file_path,
      confidence: 1.0,
      context: event.type
    });

    // Extract from content sample if available
    if (event.content_sample) {
      // Extract URLs
      const urlPattern = /https?:\/\/[^\s]+/g;
      let match;
      while ((match = urlPattern.exec(event.content_sample)) !== null) {
        entities.push({
          type: 'url',
          value: match[0],
          confidence: 0.9,
          context: 'file_content'
        });
      }

      // Extract project names
      const projectPattern = /\b(sunlink|voicelens|eesystem|forge|ubiquity|prompted)\b/gi;
      while ((match = projectPattern.exec(event.content_sample)) !== null) {
        entities.push({
          type: 'project',
          value: match[0].toLowerCase(),
          confidence: 0.8,
          context: 'file_content'
        });
      }
    }

    return entities;
  }

  private extractKeywords(event: FilesystemEvent): string[] {
    const keywords: string[] = [];

    // Add file extension
    if (event.extension) {
      keywords.push(event.extension.replace('.', ''));
    }

    // Add path components
    const pathParts = event.file_path.split(path.sep);
    keywords.push(...pathParts.filter(p => p && !p.startsWith('.')));

    // Extract from content
    if (event.content_sample) {
      const words = event.content_sample.toLowerCase()
        .replace(/[^\w\s]/g, ' ')
        .split(/\s+/)
        .filter(w => w.length > 3);

      const freq = new Map<string, number>();
      words.forEach(w => {
        freq.set(w, (freq.get(w) || 0) + 1);
      });

      const topWords = Array.from(freq.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([word]) => word);

      keywords.push(...topWords);
    }

    return [...new Set(keywords)].slice(0, 10);
  }

  private extractProjectMarkers(event: FilesystemEvent): string[] {
    const markers: string[] = [];

    // Check path for project names
    const pathLower = event.file_path.toLowerCase();
    const projects = ['sunlink', 'voicelens', 'eesystem', 'forge', 'ubiquity', 'prompted'];

    projects.forEach(project => {
      if (pathLower.includes(project)) {
        markers.push(project);
      }
    });

    // Check content sample
    if (event.content_sample) {
      const projectPattern = /\b(sunlink|voicelens|eesystem|forge|ubiquity|prompted)\b/gi;
      let match;
      while ((match = projectPattern.exec(event.content_sample)) !== null) {
        markers.push(match[0].toLowerCase());
      }
    }

    return [...new Set(markers)];
  }

  private isTextFile(filePath: string): boolean {
    const textExtensions = [
      '.ts', '.js', '.tsx', '.jsx', '.json', '.md', '.txt', '.yaml', '.yml',
      '.toml', '.xml', '.html', '.css', '.scss', '.sql', '.sh', '.bash',
      '.py', '.rb', '.go', '.rs', '.c', '.cpp', '.h', '.java', '.kt'
    ];

    const ext = path.extname(filePath).toLowerCase();
    return textExtensions.includes(ext);
  }

  private generateSignalId(event: FilesystemEvent): string {
    const timestamp = event.timestamp.getTime();
    return crypto.createHash('sha256')
      .update(`filesystem-${event.file_path}-${timestamp}`)
      .digest('hex')
      .substring(0, 16);
  }
}
