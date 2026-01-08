/**
 * Quick Test: EESystem Podcast Adapter
 *
 * Simple test to verify the adapter can connect and fetch data
 */

import { EESystemPodcastAdapter } from './eesystem-podcast-adapter.js';

async function testAdapter() {
  console.log('Testing EESystem Podcast Adapter...\n');

  try {
    // Initialize adapter
    console.log('1. Initializing adapter...');
    const adapter = new EESystemPodcastAdapter();
    await adapter.initialize();
    console.log('   ✓ Adapter initialized successfully\n');

    // Check health
    console.log('2. Checking health...');
    const health = await adapter.getHealth();
    console.log(`   Status: ${health.status}`);
    console.log(`   Message: ${health.message}`);
    console.log(`   Healthy: ${adapter.isHealthy}\n`);

    // Get stats
    console.log('3. Getting database statistics...');
    const stats = await adapter.getStats();
    console.log(`   Total Episodes: ${stats.total_episodes}`);
    console.log(`   Total Duration: ${stats.total_duration_hours} hours`);
    if (stats.latest_episode) {
      console.log(`   Latest: Episode #${stats.latest_episode.number}`);
      console.log(`   Title: ${stats.latest_episode.title}`);
    }
    console.log();

    // Fetch signals
    console.log('4. Fetching recent signals...');
    const signals = await adapter.fetchSignals(undefined, 3);
    console.log(`   ✓ Fetched ${signals.length} signals\n`);

    if (signals.length > 0) {
      const signal = signals[0];
      console.log('5. Inspecting first signal:');
      console.log(`   ID: ${signal.id}`);
      console.log(`   Source: ${signal.source}`);
      console.log(`   Timestamp: ${signal.timestamp.toISOString()}`);
      console.log(`   Confidence: ${signal.metadata.confidence}`);
      console.log(`   Text Preview: ${signal.content.text?.substring(0, 100)}...`);
      console.log(`   Entities: ${signal.content.entities?.length || 0}`);
      console.log(`   Keywords: ${signal.content.keywords?.slice(0, 5).join(', ')}`);
      console.log(`   Participants: ${signal.context.participants?.join(', ')}`);
      console.log(`   Duration: ${signal.temporal.duration_seconds}s`);
      console.log(`   Topics: ${signal.correlation_hints.thread_markers?.slice(0, 3).join(', ')}`);
      console.log();

      console.log('   Sample Entities:');
      signal.content.entities?.slice(0, 5).forEach(entity => {
        console.log(`     - ${entity.type}: ${entity.value} (${entity.confidence})`);
      });
      console.log();
    }

    // Test search
    console.log('6. Testing search functionality...');
    const searchResults = await adapter.searchEpisodes('energy', 2);
    console.log(`   ✓ Found ${searchResults.length} results for "energy"\n`);

    // Test episode by number
    console.log('7. Testing get episode by number...');
    const episode = await adapter.getEpisodeByNumber(13);
    if (episode) {
      console.log(`   ✓ Found Episode #13`);
      console.log(`   Title: ${episode.content.text?.split('\n')[0]}\n`);
    } else {
      console.log('   Episode #13 not found\n');
    }

    // Test new episodes
    console.log('8. Testing incremental sync...');
    const newEpisodes = await adapter.fetchNewEpisodes();
    console.log(`   Found ${newEpisodes.length} new episodes since last sync\n`);

    // Cleanup
    console.log('9. Cleaning up...');
    await adapter.cleanup();
    console.log('   ✓ Cleanup complete\n');

    console.log('✅ All tests passed!');
    return true;
  } catch (error) {
    console.error('❌ Test failed:', error);
    return false;
  }
}

// Run test if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  testAdapter()
    .then(success => {
      process.exit(success ? 0 : 1);
    })
    .catch(error => {
      console.error('Fatal error:', error);
      process.exit(1);
    });
}

export { testAdapter };
