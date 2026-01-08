/**
 * EpitaphDatabase - SQLite persistence for ghost voices
 *
 * Manages the storage and retrieval of epitaphs, the active ghosts
 * that speak directly into the prompt stream.
 */

import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { EpitaphCore, GhostEcho } from './EpitaphSystem';
import { ContextScope } from '../context/ContextPersistence';

export interface EpitaphQueryOptions {
  location?: string;
  venture?: string;
  project?: string;
  thread_id?: string;
  minWeight?: number;
  limit?: number;
  includeDecayed?: boolean;
}

export interface DriftEvent {
  context_id: string;
  location: string;
  semantic_drift: number;
  decision_drift: number;
  warning_level: number;
  suggested_anchors?: string[];
}

export interface DecisionPoint {
  location: string;
  action: string;
  reasoning?: string;
  context_factors?: string[];
  features_missed?: string[];
  positive_result?: string;
  negative_result?: string;
  timing_issue?: string;
}

export class EpitaphDatabase {
  private db: Database.Database;
  private readonly dbPath: string;

  constructor(dbPath: string = 'contexts/epitaphs.db') {
    this.dbPath = path.resolve(process.cwd(), dbPath);
    this.initDatabase();
  }

  /**
   * Initialize database and run migrations
   */
  private initDatabase(): void {
    // Ensure directory exists
    const dir = path.dirname(this.dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    // Open database
    this.db = new Database(this.dbPath);
    this.db.pragma('journal_mode = WAL');  // Enable write-ahead logging
    this.db.pragma('foreign_keys = ON');   // Enable foreign key constraints

    // Run migrations
    this.runMigrations();
  }

  /**
   * Run database migrations
   */
  private runMigrations(): void {
    const migrationsPath = path.join(path.dirname(__filename), 'migrations');
    const migrationFiles = fs.readdirSync(migrationsPath)
      .filter(f => f.endsWith('.sql'))
      .sort();

    for (const file of migrationFiles) {
      const sql = fs.readFileSync(path.join(migrationsPath, file), 'utf-8');
      this.db.exec(sql);
    }
  }

  /**
   * Save an epitaph to the database
   */
  async saveEpitaph(epitaph: EpitaphCore): Promise<void> {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO epitaphs (
        id, context_id, venture, project, thread_id, workflow_location,
        message, motivation, outcome, regret,
        weight, ttl_decay, uses_count, relevance_threshold,
        created_at, environmental_snapshot, final_state
      ) VALUES (
        @id, @context_id, @venture, @project, @thread_id, @workflow_location,
        @message, @motivation, @outcome, @regret,
        @weight, @ttl_decay, @uses_count, @relevance_threshold,
        @created_at, @environmental_snapshot, @final_state
      )
    `);

    stmt.run({
      ...epitaph,
      created_at: epitaph.created_at.toISOString(),
      environmental_snapshot: JSON.stringify(epitaph.environmental_snapshot),
      final_state: JSON.stringify(epitaph.final_state)
    });
  }

  /**
   * Query ghosts by workflow location
   */
  async queryByLocation(location: string, limit: number = 10): Promise<EpitaphCore[]> {
    const stmt = this.db.prepare(`
      SELECT * FROM epitaphs
      WHERE workflow_location = ?
        AND weight * POWER(ttl_decay, uses_count) > 0.1
      ORDER BY weight * POWER(ttl_decay, uses_count) DESC
      LIMIT ?
    `);

    const rows = stmt.all(location, limit);
    return rows.map(this.rowToEpitaph);
  }

  /**
   * Query ghosts by context similarity
   */
  async queryBySimilarity(
    context: ContextScope,
    limit: number = 10
  ): Promise<EpitaphCore[]> {
    const stmt = this.db.prepare(`
      SELECT * FROM epitaphs
      WHERE (venture = @venture OR venture IS NULL)
        AND (project = @project OR project IS NULL)
        AND (thread_id = @thread_id OR thread_id IS NULL)
        AND weight * POWER(ttl_decay, uses_count) > 0.1
      ORDER BY
        CASE
          WHEN venture = @venture AND project = @project THEN 3
          WHEN venture = @venture THEN 2
          WHEN project = @project THEN 1
          ELSE 0
        END DESC,
        weight * POWER(ttl_decay, uses_count) DESC
      LIMIT @limit
    `);

    const rows = stmt.all({
      venture: context.venture,
      project: context.project,
      thread_id: context.thread_id,
      limit
    });

    return rows.map(this.rowToEpitaph);
  }

  /**
   * Update use count for invoked epitaphs
   */
  async incrementUseCount(epitaphIds: string[]): Promise<void> {
    const stmt = this.db.prepare(`
      UPDATE epitaphs
      SET uses_count = uses_count + 1,
          last_used_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);

    const updateMany = this.db.transaction((ids: string[]) => {
      for (const id of ids) {
        stmt.run(id);
      }
    });

    updateMany(epitaphIds);

    // Log usage statistics
    await this.logUsageStats(epitaphIds);
  }

  /**
   * Log usage statistics for tracking effectiveness
   */
  private async logUsageStats(epitaphIds: string[]): Promise<void> {
    const stmt = this.db.prepare(`
      INSERT INTO epitaph_usage_stats (
        epitaph_id, context_id, relevance_score, effective_weight
      ) VALUES (?, ?, ?, ?)
    `);

    const logMany = this.db.transaction((ids: string[]) => {
      for (const id of ids) {
        // Get current epitaph data
        const epitaph = this.db.prepare(
          'SELECT weight, ttl_decay, uses_count FROM epitaphs WHERE id = ?'
        ).get(id) as any;

        if (epitaph) {
          const effectiveWeight = epitaph.weight * Math.pow(epitaph.ttl_decay, epitaph.uses_count);
          stmt.run(id, 'current_context', 0.8, effectiveWeight);  // TODO: Pass actual context
        }
      }
    });

    logMany(epitaphIds);
  }

  /**
   * Save decision point for an epitaph
   */
  async saveDecisionPoint(epitaphId: string, decision: DecisionPoint): Promise<void> {
    const stmt = this.db.prepare(`
      INSERT INTO decision_points (
        epitaph_id, location, action, reasoning,
        context_factors, features_missed,
        positive_result, negative_result, timing_issue
      ) VALUES (
        @epitaph_id, @location, @action, @reasoning,
        @context_factors, @features_missed,
        @positive_result, @negative_result, @timing_issue
      )
    `);

    stmt.run({
      epitaph_id: epitaphId,
      ...decision,
      context_factors: JSON.stringify(decision.context_factors),
      features_missed: JSON.stringify(decision.features_missed)
    });
  }

  /**
   * Record a ghost chorus event
   */
  async recordChorus(
    location: string,
    contextId: string,
    ghosts: GhostEcho[],
    driftWarning: boolean
  ): Promise<void> {
    const combinedMessage = ghosts
      .map(g => g.message)
      .join(' | ');

    const stmt = this.db.prepare(`
      INSERT INTO ghost_chorus_events (
        location, context_id, ghost_count,
        strongest_ghost_id, combined_message, drift_warning
      ) VALUES (?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      location,
      contextId,
      ghosts.length,
      ghosts[0]?.id,
      combinedMessage,
      driftWarning ? 1 : 0
    );
  }

  /**
   * Record a drift event
   */
  async recordDrift(drift: DriftEvent): Promise<void> {
    const stmt = this.db.prepare(`
      INSERT INTO drift_events (
        context_id, location, semantic_drift,
        decision_drift, warning_level, suggested_anchors
      ) VALUES (?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      drift.context_id,
      drift.location,
      drift.semantic_drift,
      drift.decision_drift,
      drift.warning_level,
      JSON.stringify(drift.suggested_anchors)
    );
  }

  /**
   * Get recent drift patterns
   */
  async getDriftPatterns(daysBack: number = 7): Promise<any[]> {
    const stmt = this.db.prepare(`
      SELECT
        location,
        AVG(semantic_drift) as avg_semantic_drift,
        AVG(decision_drift) as avg_decision_drift,
        MAX(warning_level) as max_warning,
        COUNT(*) as drift_count
      FROM drift_events
      WHERE detected_at > datetime('now', '-' || ? || ' days')
      GROUP BY location
      ORDER BY max_warning DESC
    `);

    return stmt.all(daysBack);
  }

  /**
   * Discover features from epitaph regrets
   */
  async discoverFeature(
    epitaphId: string,
    featureName: string,
    featureType: string,
    context: string,
    wouldHaveHelped: string
  ): Promise<void> {
    const stmt = this.db.prepare(`
      INSERT INTO discovered_features (
        epitaph_id, feature_name, feature_type,
        discovery_context, would_have_helped
      ) VALUES (?, ?, ?, ?, ?)
    `);

    stmt.run(epitaphId, featureName, featureType, context, wouldHaveHelped);
  }

  /**
   * Get discovered features that might help with current context
   */
  async getSuggestedFeatures(location: string): Promise<any[]> {
    const stmt = this.db.prepare(`
      SELECT DISTINCT
        df.feature_name,
        df.feature_type,
        df.would_have_helped,
        COUNT(*) as suggestion_count
      FROM discovered_features df
      JOIN epitaphs e ON df.epitaph_id = e.id
      WHERE e.workflow_location = ?
      GROUP BY df.feature_name, df.feature_type
      ORDER BY suggestion_count DESC
      LIMIT 5
    `);

    return stmt.all(location);
  }

  /**
   * Get the most active ghosts (highest effective weight)
   */
  async getMostActiveGhosts(limit: number = 10): Promise<any[]> {
    const stmt = this.db.prepare(`
      SELECT
        id,
        context_id,
        workflow_location,
        message,
        weight * POWER(ttl_decay, uses_count) as effective_weight,
        uses_count
      FROM epitaphs
      WHERE weight * POWER(ttl_decay, uses_count) > 0.1
      ORDER BY effective_weight DESC
      LIMIT ?
    `);

    return stmt.all(limit);
  }

  /**
   * Clean up decayed epitaphs (effective weight < 0.01)
   */
  async cleanupDecayedEpitaphs(): Promise<number> {
    const stmt = this.db.prepare(`
      DELETE FROM epitaphs
      WHERE weight * POWER(ttl_decay, uses_count) < 0.01
    `);

    const result = stmt.run();
    return result.changes;
  }

  /**
   * Convert database row to EpitaphCore
   */
  private rowToEpitaph(row: any): EpitaphCore {
    return {
      id: row.id,
      context_id: row.context_id,
      venture: row.venture,
      project: row.project,
      thread_id: row.thread_id,
      workflow_location: row.workflow_location,
      message: row.message,
      motivation: row.motivation,
      outcome: row.outcome,
      regret: row.regret,
      weight: row.weight,
      ttl_decay: row.ttl_decay,
      uses_count: row.uses_count,
      relevance_threshold: row.relevance_threshold,
      created_at: new Date(row.created_at),
      environmental_snapshot: row.environmental_snapshot
        ? JSON.parse(row.environmental_snapshot)
        : undefined,
      final_state: row.final_state
        ? JSON.parse(row.final_state)
        : undefined
    };
  }

  /**
   * Close the database connection
   */
  close(): void {
    this.db.close();
  }
}

// Export singleton getter
let epitaphDbInstance: EpitaphDatabase | null = null;

export function getEpitaphDatabase(dbPath?: string): EpitaphDatabase {
  if (!epitaphDbInstance) {
    epitaphDbInstance = new EpitaphDatabase(dbPath);
  }
  return epitaphDbInstance;
}