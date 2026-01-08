/**
 * Pattern Library for operationTorque
 *
 * Persistent storage and retrieval system for patterns.
 * Stores 10,000+ patterns efficiently with fast querying.
 *
 * Features:
 * - Disk persistence with JSON storage
 * - In-memory caching for fast access
 * - Indexing by venture, type, and characteristics
 * - Pattern versioning and history
 */

import { promises as fs } from 'fs';
import path from 'path';
import { EventEmitter } from 'events';
import { Pattern, PatternType } from './PatternDetector.js';
import { Venture } from '../context/ContextPersistence.js';

// ============================================================================
// LIBRARY TYPES
// ============================================================================

export interface PatternQuery {
  id?: string;
  type?: PatternType;
  venture?: Venture;
  ventures?: Venture[];
  minConfidence?: number;
  minOccurrences?: number;
  tags?: string[];
  searchText?: string;
  dateRange?: {
    start: Date;
    end: Date;
  };
  limit?: number;
  sortBy?: 'confidence' | 'occurrences' | 'impact' | 'lastSeen';
  sortOrder?: 'asc' | 'desc';
}

export interface PatternIndex {
  byId: Map<string, Pattern>;
  byType: Map<PatternType, Set<string>>;
  byVenture: Map<Venture, Set<string>>;
  byTag: Map<string, Set<string>>;
  byParticipant: Map<string, Set<string>>;
}

export interface LibraryStats {
  totalPatterns: number;
  patternsByType: Map<PatternType, number>;
  patternsByVenture: Map<Venture, number>;
  totalOccurrences: number;
  averageConfidence: number;
  storageSize: number;  // bytes
  lastUpdate: Date;
}

export interface PatternVersion {
  version: number;
  timestamp: Date;
  pattern: Pattern;
  changes: string[];
}

// ============================================================================
// PATTERN LIBRARY
// ============================================================================

export class PatternLibrary extends EventEmitter {
  private storagePath: string;
  private index: PatternIndex;
  private versionHistory: Map<string, PatternVersion[]> = new Map();

  // Performance settings
  private readonly maxInMemory = 10000;
  private readonly autosaveInterval = 60000; // 1 minute
  private autosaveTimer?: NodeJS.Timeout;

  // Stats
  private stats: LibraryStats = {
    totalPatterns: 0,
    patternsByType: new Map(),
    patternsByVenture: new Map(),
    totalOccurrences: 0,
    averageConfidence: 0,
    storageSize: 0,
    lastUpdate: new Date()
  };

  constructor(storagePath?: string) {
    super();

    this.storagePath = storagePath || path.join(process.cwd(), 'contexts', 'patterns');

    this.index = {
      byId: new Map(),
      byType: new Map(),
      byVenture: new Map(),
      byTag: new Map(),
      byParticipant: new Map()
    };

    this.initialize();
  }

  /**
   * Initialize library and load existing patterns
   */
  private async initialize(): Promise<void> {
    try {
      await fs.mkdir(this.storagePath, { recursive: true });
      await this.loadFromDisk();
      this.startAutosave();
    } catch (error) {
      console.error('[PatternLibrary] Initialization failed:', error);
    }
  }

  /**
   * Store a pattern in the library
   */
  async storePattern(pattern: Pattern): Promise<void> {
    try {
      // Check if pattern exists
      const existing = this.index.byId.get(pattern.id);

      if (existing) {
        // Update existing pattern
        this.recordVersion(existing);
        this.updateIndices(existing, pattern);
      } else {
        // Add new pattern
        this.addToIndices(pattern);
      }

      // Store in main index
      this.index.byId.set(pattern.id, pattern);

      // Update stats
      this.updateStats();

      // Emit event
      this.emit('pattern-stored', pattern);

      // Check memory limits
      this.enforceMemoryLimits();
    } catch (error) {
      console.error('[PatternLibrary] Failed to store pattern:', error);
      throw error;
    }
  }

  /**
   * Store multiple patterns
   */
  async storePatterns(patterns: Pattern[]): Promise<void> {
    for (const pattern of patterns) {
      await this.storePattern(pattern);
    }
  }

  /**
   * Retrieve a pattern by ID
   */
  async getPattern(id: string): Promise<Pattern | null> {
    const pattern = this.index.byId.get(id);

    if (!pattern) {
      // Try loading from disk if not in memory
      return await this.loadPatternFromDisk(id);
    }

    return pattern;
  }

  /**
   * Query patterns with filters
   */
  async query(query: PatternQuery): Promise<Pattern[]> {
    let results = Array.from(this.index.byId.values());

    // Apply filters
    if (query.id) {
      const pattern = await this.getPattern(query.id);
      return pattern ? [pattern] : [];
    }

    if (query.type) {
      const ids = this.index.byType.get(query.type);
      if (!ids) return [];
      results = results.filter(p => ids.has(p.id));
    }

    if (query.venture) {
      const ids = this.index.byVenture.get(query.venture);
      if (!ids) return [];
      results = results.filter(p => ids.has(p.id));
    }

    if (query.ventures && query.ventures.length > 0) {
      results = results.filter(p =>
        p.ventures.some(v => query.ventures!.includes(v))
      );
    }

    if (query.minConfidence !== undefined) {
      results = results.filter(p => p.metrics.confidence >= query.minConfidence!);
    }

    if (query.minOccurrences !== undefined) {
      results = results.filter(p => p.metrics.totalOccurrences >= query.minOccurrences!);
    }

    if (query.tags && query.tags.length > 0) {
      results = results.filter(p =>
        query.tags!.some(tag =>
          p.characteristics.contextMarkers.tags.includes(tag)
        )
      );
    }

    if (query.searchText) {
      const searchLower = query.searchText.toLowerCase();
      results = results.filter(p =>
        p.name.toLowerCase().includes(searchLower) ||
        p.description.toLowerCase().includes(searchLower) ||
        p.characteristics.signature.some(s => s.toLowerCase().includes(searchLower))
      );
    }

    if (query.dateRange) {
      results = results.filter(p =>
        p.lastSeen >= query.dateRange!.start &&
        p.lastSeen <= query.dateRange!.end
      );
    }

    // Sort results
    const sortBy = query.sortBy || 'confidence';
    const sortOrder = query.sortOrder || 'desc';

    results.sort((a, b) => {
      let aValue: number, bValue: number;

      switch (sortBy) {
        case 'confidence':
          aValue = a.metrics.confidence;
          bValue = b.metrics.confidence;
          break;
        case 'occurrences':
          aValue = a.metrics.totalOccurrences;
          bValue = b.metrics.totalOccurrences;
          break;
        case 'impact':
          aValue = a.metrics.impactScore;
          bValue = b.metrics.impactScore;
          break;
        case 'lastSeen':
          aValue = a.lastSeen.getTime();
          bValue = b.lastSeen.getTime();
          break;
        default:
          aValue = a.metrics.confidence;
          bValue = b.metrics.confidence;
      }

      return sortOrder === 'desc' ? bValue - aValue : aValue - bValue;
    });

    // Apply limit
    if (query.limit) {
      results = results.slice(0, query.limit);
    }

    return results;
  }

  /**
   * Get patterns by type
   */
  async getPatternsByType(type: PatternType): Promise<Pattern[]> {
    return this.query({ type });
  }

  /**
   * Get patterns by venture
   */
  async getPatternsByVenture(venture: Venture): Promise<Pattern[]> {
    return this.query({ venture });
  }

  /**
   * Get most impactful patterns
   */
  async getTopPatterns(limit = 10): Promise<Pattern[]> {
    return this.query({ sortBy: 'impact', sortOrder: 'desc', limit });
  }

  /**
   * Get recently updated patterns
   */
  async getRecentPatterns(limit = 10): Promise<Pattern[]> {
    return this.query({ sortBy: 'lastSeen', sortOrder: 'desc', limit });
  }

  /**
   * Get pattern version history
   */
  getVersionHistory(patternId: string): PatternVersion[] {
    return this.versionHistory.get(patternId) || [];
  }

  /**
   * Delete a pattern
   */
  async deletePattern(id: string): Promise<boolean> {
    const pattern = this.index.byId.get(id);
    if (!pattern) return false;

    // Remove from indices
    this.removeFromIndices(pattern);

    // Remove from memory
    this.index.byId.delete(id);

    // Delete from disk
    await this.deletePatternFromDisk(id);

    // Update stats
    this.updateStats();

    // Emit event
    this.emit('pattern-deleted', id);

    return true;
  }

  /**
   * Get library statistics
   */
  getStats(): LibraryStats {
    return { ...this.stats };
  }

  /**
   * Export patterns to JSON
   */
  async exportPatterns(outputPath: string, query?: PatternQuery): Promise<void> {
    const patterns = await this.query(query || {});

    const exportData = {
      exportedAt: new Date().toISOString(),
      totalPatterns: patterns.length,
      patterns: patterns
    };

    await fs.writeFile(
      outputPath,
      JSON.stringify(exportData, null, 2),
      'utf-8'
    );

    this.emit('patterns-exported', { path: outputPath, count: patterns.length });
  }

  /**
   * Import patterns from JSON
   */
  async importPatterns(inputPath: string): Promise<number> {
    const data = await fs.readFile(inputPath, 'utf-8');
    const parsed = JSON.parse(data);

    const patterns = parsed.patterns as Pattern[];
    await this.storePatterns(patterns);

    this.emit('patterns-imported', { count: patterns.length });

    return patterns.length;
  }

  /**
   * Save all patterns to disk
   */
  async save(): Promise<void> {
    try {
      const patterns = Array.from(this.index.byId.values());

      // Save main index
      await fs.writeFile(
        path.join(this.storagePath, 'patterns.json'),
        JSON.stringify({
          version: '1.0',
          savedAt: new Date().toISOString(),
          patterns
        }, null, 2),
        'utf-8'
      );

      // Save stats
      await fs.writeFile(
        path.join(this.storagePath, 'stats.json'),
        JSON.stringify(this.stats, null, 2),
        'utf-8'
      );

      // Calculate storage size
      const stats = await fs.stat(path.join(this.storagePath, 'patterns.json'));
      this.stats.storageSize = stats.size;
      this.stats.lastUpdate = new Date();

      this.emit('library-saved', { patterns: patterns.length });
    } catch (error) {
      console.error('[PatternLibrary] Save failed:', error);
      throw error;
    }
  }

  /**
   * Clear all patterns
   */
  async clear(): Promise<void> {
    this.index.byId.clear();
    this.index.byType.clear();
    this.index.byVenture.clear();
    this.index.byTag.clear();
    this.index.byParticipant.clear();
    this.versionHistory.clear();

    this.updateStats();

    this.emit('library-cleared');
  }

  /**
   * Cleanup and shutdown
   */
  async shutdown(): Promise<void> {
    if (this.autosaveTimer) {
      clearInterval(this.autosaveTimer);
    }

    await this.save();
  }

  // === Private Helper Methods ===

  /**
   * Load patterns from disk
   */
  private async loadFromDisk(): Promise<void> {
    try {
      const dataPath = path.join(this.storagePath, 'patterns.json');
      const data = await fs.readFile(dataPath, 'utf-8');
      const parsed = JSON.parse(data);

      const patterns = parsed.patterns as Pattern[];

      for (const pattern of patterns) {
        // Reconstruct dates
        pattern.firstSeen = new Date(pattern.firstSeen);
        pattern.lastSeen = new Date(pattern.lastSeen);

        pattern.occurrences = pattern.occurrences.map(o => ({
          ...o,
          timestamp: new Date(o.timestamp)
        }));

        // Add to indices
        this.addToIndices(pattern);
        this.index.byId.set(pattern.id, pattern);
      }

      // Load stats
      try {
        const statsData = await fs.readFile(
          path.join(this.storagePath, 'stats.json'),
          'utf-8'
        );
        this.stats = JSON.parse(statsData);
        this.stats.lastUpdate = new Date(this.stats.lastUpdate);
      } catch {
        this.updateStats();
      }

      this.emit('library-loaded', { patterns: patterns.length });
    } catch (error) {
      // No existing data - start fresh
      console.log('[PatternLibrary] No existing data found, starting fresh');
    }
  }

  /**
   * Load a single pattern from disk
   */
  private async loadPatternFromDisk(id: string): Promise<Pattern | null> {
    // For now, all patterns are in memory or in main file
    // Could implement per-pattern files for very large libraries
    return null;
  }

  /**
   * Delete pattern from disk
   */
  private async deletePatternFromDisk(id: string): Promise<void> {
    // Pattern deletion is handled by saving the updated index
    // Could implement per-pattern file deletion if needed
  }

  /**
   * Add pattern to all indices
   */
  private addToIndices(pattern: Pattern): void {
    // Type index
    if (!this.index.byType.has(pattern.type)) {
      this.index.byType.set(pattern.type, new Set());
    }
    this.index.byType.get(pattern.type)!.add(pattern.id);

    // Venture index
    for (const venture of pattern.ventures) {
      if (!this.index.byVenture.has(venture)) {
        this.index.byVenture.set(venture, new Set());
      }
      this.index.byVenture.get(venture)!.add(pattern.id);
    }

    // Tag index
    for (const tag of pattern.characteristics.contextMarkers.tags) {
      if (!this.index.byTag.has(tag)) {
        this.index.byTag.set(tag, new Set());
      }
      this.index.byTag.get(tag)!.add(pattern.id);
    }

    // Participant index
    for (const participant of pattern.characteristics.participants) {
      if (!this.index.byParticipant.has(participant)) {
        this.index.byParticipant.set(participant, new Set());
      }
      this.index.byParticipant.get(participant)!.add(pattern.id);
    }
  }

  /**
   * Remove pattern from all indices
   */
  private removeFromIndices(pattern: Pattern): void {
    this.index.byType.get(pattern.type)?.delete(pattern.id);

    for (const venture of pattern.ventures) {
      this.index.byVenture.get(venture)?.delete(pattern.id);
    }

    for (const tag of pattern.characteristics.contextMarkers.tags) {
      this.index.byTag.get(tag)?.delete(pattern.id);
    }

    for (const participant of pattern.characteristics.participants) {
      this.index.byParticipant.get(participant)?.delete(pattern.id);
    }
  }

  /**
   * Update indices when pattern changes
   */
  private updateIndices(oldPattern: Pattern, newPattern: Pattern): void {
    this.removeFromIndices(oldPattern);
    this.addToIndices(newPattern);
  }

  /**
   * Record pattern version
   */
  private recordVersion(pattern: Pattern): void {
    if (!this.versionHistory.has(pattern.id)) {
      this.versionHistory.set(pattern.id, []);
    }

    const history = this.versionHistory.get(pattern.id)!;
    const version: PatternVersion = {
      version: history.length + 1,
      timestamp: new Date(),
      pattern: { ...pattern },
      changes: ['Pattern updated']
    };

    history.push(version);

    // Keep only last 10 versions
    if (history.length > 10) {
      history.shift();
    }
  }

  /**
   * Update library statistics
   */
  private updateStats(): void {
    const patterns = Array.from(this.index.byId.values());

    this.stats.totalPatterns = patterns.length;

    // By type
    this.stats.patternsByType.clear();
    for (const [type, ids] of this.index.byType) {
      this.stats.patternsByType.set(type, ids.size);
    }

    // By venture
    this.stats.patternsByVenture.clear();
    for (const [venture, ids] of this.index.byVenture) {
      this.stats.patternsByVenture.set(venture, ids.size);
    }

    // Total occurrences
    this.stats.totalOccurrences = patterns.reduce(
      (sum, p) => sum + p.metrics.totalOccurrences,
      0
    );

    // Average confidence
    this.stats.averageConfidence = patterns.length > 0
      ? patterns.reduce((sum, p) => sum + p.metrics.confidence, 0) / patterns.length
      : 0;

    this.stats.lastUpdate = new Date();
  }

  /**
   * Enforce memory limits
   */
  private enforceMemoryLimits(): void {
    if (this.index.byId.size <= this.maxInMemory) return;

    // Remove least confident patterns
    const patterns = Array.from(this.index.byId.values());
    patterns.sort((a, b) => a.metrics.confidence - b.metrics.confidence);

    const toRemove = patterns.slice(0, Math.floor(this.maxInMemory * 0.1));

    for (const pattern of toRemove) {
      this.removeFromIndices(pattern);
      this.index.byId.delete(pattern.id);
    }

    this.emit('memory-pruned', { removed: toRemove.length });
  }

  /**
   * Start autosave timer
   */
  private startAutosave(): void {
    this.autosaveTimer = setInterval(() => {
      this.save().catch(error =>
        console.error('[PatternLibrary] Autosave failed:', error)
      );
    }, this.autosaveInterval);
  }
}

// Singleton instance
let patternLibraryInstance: PatternLibrary | null = null;

export function getPatternLibrary(storagePath?: string): PatternLibrary {
  if (!patternLibraryInstance) {
    patternLibraryInstance = new PatternLibrary(storagePath);
  }
  return patternLibraryInstance;
}
