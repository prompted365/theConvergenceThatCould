/**
 * Example Usage: EESystem Podcast Adapter
 *
 * Demonstrates how to integrate the podcast adapter with the correlation engine
 */

import { EESystemPodcastAdapter } from './eesystem-podcast-adapter.js';
import { CorrelationEngine } from '../correlation-engine.js';
import { ContextPersistence } from '../../context/ContextPersistence.js';
import { PersistenceBridge } from '../persistence-bridge.js';

async function exampleUsage() {
  console.log('=== EESystem Podcast Adapter Example ===\n');

  // 1. Initialize the podcast adapter
  const podcastAdapter = new EESystemPodcastAdapter();
  await podcastAdapter.initialize();

  // Check health
  const health = await podcastAdapter.getHealth();
  console.log('Adapter Health:', health);
  console.log();

  // 2. Get database statistics
  const stats = await podcastAdapter.getStats();
  console.log('Database Statistics:');
  console.log(`  Total Episodes: ${stats.total_episodes}`);
  console.log(`  Total Duration: ${stats.total_duration_hours} hours`);
  if (stats.latest_episode) {
    console.log(`  Latest Episode: #${stats.latest_episode.number} - ${stats.latest_episode.title}`);
    console.log(`  Published: ${stats.latest_episode.date}`);
  }
  console.log('\n  Episodes by Month:');
  stats.episode_count_by_month.forEach(month => {
    console.log(`    ${month.month}: ${month.count} episodes`);
  });
  console.log();

  // 3. Fetch recent episodes
  console.log('=== Fetching Recent Episodes ===');
  const recentSignals = await podcastAdapter.fetchSignals(undefined, 5);
  console.log(`Fetched ${recentSignals.length} recent episodes\n`);

  recentSignals.forEach(signal => {
    const episode = signal.metadata.raw_payload;
    console.log(`Episode ${episode.episode_number}: ${signal.content.text?.split('\n')[0]}`);
    console.log(`  Timestamp: ${signal.timestamp.toISOString()}`);
    console.log(`  Duration: ${signal.temporal.duration_seconds}s`);
    console.log(`  Participants: ${signal.context.participants?.join(', ')}`);
    console.log(`  Keywords: ${signal.content.keywords?.slice(0, 5).join(', ')}`);
    console.log(`  Topics: ${signal.correlation_hints.thread_markers?.filter(t => !t.startsWith('episode-')).slice(0, 3).join(', ')}`);
    console.log(`  Transcript: ${episode.transcript_url || 'N/A'}`);
    console.log();
  });

  // 4. Search episodes
  console.log('=== Searching for "energy healing" ===');
  const searchResults = await podcastAdapter.searchEpisodes('energy healing', 3);
  console.log(`Found ${searchResults.length} matching episodes\n`);

  searchResults.forEach(signal => {
    const episode = signal.metadata.raw_payload;
    console.log(`Episode ${episode.episode_number}: ${signal.content.text?.split('\n')[0]}`);
    console.log(`  Match Score: High`);
    console.log();
  });

  // 5. Get specific episode by number
  console.log('=== Getting Episode #13 ===');
  const episodeSignal = await podcastAdapter.getEpisodeByNumber(13);
  if (episodeSignal) {
    console.log(`Title: ${episodeSignal.content.text?.split('\n')[0]}`);
    console.log(`Published: ${episodeSignal.timestamp.toISOString()}`);
    console.log(`Duration: ${episodeSignal.temporal.duration_seconds}s`);
    console.log(`\nEntities Extracted:`);
    episodeSignal.content.entities?.forEach(entity => {
      console.log(`  - ${entity.type}: ${entity.value} (confidence: ${entity.confidence})`);
    });
    console.log();
  }

  // 6. Integration with Correlation Engine
  console.log('=== Integrating with Correlation Engine ===');

  // Initialize context persistence (you would use your actual data directory)
  const contextPersistence = new ContextPersistence('./data/context');

  // Create correlation engine
  const correlationEngine = new CorrelationEngine(contextPersistence);

  // Register the podcast adapter
  await correlationEngine.registerAdapter(podcastAdapter);

  // You can also register other adapters here
  // await correlationEngine.registerAdapter(meetgeekAdapter);
  // await correlationEngine.registerAdapter(githubAdapter);

  // Start the engine
  await correlationEngine.start();

  // Fetch all signals (will include podcasts)
  const allSignals = await correlationEngine.fetchAllSignals();
  console.log(`Fetched signals from ${allSignals.size} sources`);

  allSignals.forEach((signals, source) => {
    console.log(`  ${source}: ${signals.length} signals`);
  });

  // Correlate signals
  const correlations = await correlationEngine.correlateAllSignals();
  console.log(`\nFound ${correlations.length} correlations`);

  // Build timeline for eesystem venture
  const endTime = new Date();
  const startTime = new Date(endTime.getTime() - 30 * 24 * 60 * 60 * 1000);  // Last 30 days

  const timeline = await correlationEngine.buildTimeline(
    { venture: 'eesystem' },
    startTime,
    endTime
  );

  console.log(`\nTimeline for EESystem (last 30 days):`);
  console.log(`  Total Events: ${timeline.stats.total_events}`);
  console.log(`  Correlations: ${timeline.stats.correlation_count}`);
  console.log(`  Participants: ${timeline.stats.participants.size}`);
  console.log();

  // 7. Persistence Bridge Example
  console.log('=== Using Persistence Bridge ===');

  const bridge = new PersistenceBridge(correlationEngine, contextPersistence);

  // Persist a podcast signal to context
  if (recentSignals.length > 0) {
    const signal = recentSignals[0];
    await bridge.persistStreamSignal(signal, { venture: 'eesystem', project: 'podcast' });
    console.log('Persisted podcast signal to context storage');
  }

  // Query signals from context
  const contextSignals = await bridge.querySignals(
    { venture: 'eesystem' },
    startTime,
    endTime
  );
  console.log(`Retrieved ${contextSignals.length} signals from context storage`);
  console.log();

  // 8. Fetch only new episodes (incremental sync)
  console.log('=== Incremental Sync (New Episodes) ===');
  const newEpisodes = await podcastAdapter.fetchNewEpisodes();
  console.log(`Found ${newEpisodes.length} new episodes since last sync`);
  console.log();

  // 9. Get episodes by guest
  console.log('=== Episodes by Guest ===');
  // Note: This would work if you have guest data in your database
  // const guestEpisodes = await podcastAdapter.getEpisodesByGuest('John Doe');
  // console.log(`Found ${guestEpisodes.length} episodes featuring John Doe`);

  // Cleanup
  await correlationEngine.stop();
  await podcastAdapter.cleanup();

  console.log('=== Example Complete ===');
}

// Run example if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  exampleUsage().catch(error => {
    console.error('Example failed:', error);
    process.exit(1);
  });
}

export { exampleUsage };
