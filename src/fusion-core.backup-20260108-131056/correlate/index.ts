/**
 * Multi-Stream Correlation Engine - Main Export
 *
 * Public API for the correlation system
 */

export * from './types.js';
export * from './correlation-engine.js';
export * from './persistence-bridge.js';

// Adapter exports
export { MeetGeekAdapter } from './adapters/meetgeek-adapter.js';
export { ScreenpipeAdapter } from './adapters/screenpipe-adapter.js';
export { FilesystemAdapter } from './adapters/filesystem-adapter.js';
export { GitHubAdapter } from './adapters/github-adapter.js';
export { EESystemPodcastAdapter } from './adapters/eesystem-podcast-adapter.js';

import { CorrelationEngine } from './correlation-engine.js';
import { PersistenceBridge, createPersistenceBridge } from './persistence-bridge.js';
import { getContextPersistence } from '../context/ContextPersistence.js';
import { MeetGeekAdapter } from './adapters/meetgeek-adapter.js';
import { ScreenpipeAdapter } from './adapters/screenpipe-adapter.js';
import { FilesystemAdapter } from './adapters/filesystem-adapter.js';
import { GitHubAdapter, GitHubConfig } from './adapters/github-adapter.js';
import { EESystemPodcastAdapter } from './adapters/eesystem-podcast-adapter.js';

/**
 * Initialize the full correlation system with all adapters
 */
export async function initializeCorrelationSystem(config?: {
  github?: GitHubConfig;
  screenpipe_path?: string;
  filesystem_paths?: string[];
  podcast_db_path?: string;
}): Promise<{
  engine: CorrelationEngine;
  bridge: PersistenceBridge;
}> {
  const contextPersistence = getContextPersistence();
  const engine = new CorrelationEngine(contextPersistence);

  // Register MeetGeek adapter
  try {
    const meetgeekAdapter = new MeetGeekAdapter();
    await engine.registerAdapter(meetgeekAdapter);
    console.log('[CorrelationSystem] MeetGeek adapter registered');
  } catch (error) {
    console.warn('[CorrelationSystem] Failed to register MeetGeek adapter:', error);
  }

  // Register EESystem Podcast adapter
  try {
    const podcastAdapter = new EESystemPodcastAdapter(config?.podcast_db_path);
    await engine.registerAdapter(podcastAdapter);
    console.log('[CorrelationSystem] EESystem Podcast adapter registered');
  } catch (error) {
    console.warn('[CorrelationSystem] Failed to register EESystem Podcast adapter:', error);
  }

  // Register Screenpipe adapter if configured
  if (config?.screenpipe_path) {
    try {
      const screenpipeAdapter = new ScreenpipeAdapter(config.screenpipe_path);
      await engine.registerAdapter(screenpipeAdapter);
      console.log('[CorrelationSystem] Screenpipe adapter registered');
    } catch (error) {
      console.warn('[CorrelationSystem] Failed to register Screenpipe adapter:', error);
    }
  }

  // Register Filesystem adapter
  try {
    const filesystemAdapter = new FilesystemAdapter(config?.filesystem_paths);
    await engine.registerAdapter(filesystemAdapter);
    console.log('[CorrelationSystem] Filesystem adapter registered');
  } catch (error) {
    console.warn('[CorrelationSystem] Failed to register Filesystem adapter:', error);
  }

  // Register GitHub adapter if configured
  if (config?.github) {
    try {
      const githubAdapter = new GitHubAdapter(config.github);
      await engine.registerAdapter(githubAdapter);
      console.log('[CorrelationSystem] GitHub adapter registered');
    } catch (error) {
      console.warn('[CorrelationSystem] Failed to register GitHub adapter:', error);
    }
  }

  // Create persistence bridge
  const bridge = createPersistenceBridge(engine, contextPersistence);

  console.log('[CorrelationSystem] Initialization complete');

  return { engine, bridge };
}

/**
 * Singleton instance
 */
let correlationSystemInstance: {
  engine: CorrelationEngine;
  bridge: PersistenceBridge;
} | null = null;

export async function getCorrelationSystem(config?: {
  github?: GitHubConfig;
  screenpipe_path?: string;
  filesystem_paths?: string[];
  podcast_db_path?: string;
}): Promise<{
  engine: CorrelationEngine;
  bridge: PersistenceBridge;
}> {
  if (!correlationSystemInstance) {
    correlationSystemInstance = await initializeCorrelationSystem(config);
  }
  return correlationSystemInstance;
}
