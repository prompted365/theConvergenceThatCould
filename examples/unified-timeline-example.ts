/**
 * Unified Timeline Usage Example
 *
 * Demonstrates how to use the unified timeline system
 * to merge events from all streams and navigate through them
 */

import { getUnifiedTimeline, TimelineVisualization } from '../src/fusion-core/timeline/index.js';
import { MeetGeekAdapter } from '../src/fusion-core/correlate/adapters/meetgeek-adapter.js';
import { ScreenpipeAdapter } from '../src/fusion-core/correlate/adapters/screenpipe-adapter.js';
import { FilesystemAdapter } from '../src/fusion-core/correlate/adapters/filesystem-adapter.js';
import { GitHubAdapter } from '../src/fusion-core/correlate/adapters/github-adapter.js';
import { getCommandPalette } from '../src/torque-ui/CommandPalette.js';
import { getContextPersistence } from '../src/fusion-core/context/ContextPersistence.js';

async function main() {
  console.log('=== Unified Timeline Example ===\n');

  // 1. Initialize timeline
  console.log('1. Initializing timeline...');
  const timeline = getUnifiedTimeline({
    retentionDays: 30,
    maxEventsInMemory: 100000,
    correlationWindowMinutes: 15,
    autoCorrelate: true
  });

  // 2. Initialize stream adapters
  console.log('2. Initializing stream adapters...');

  const meetgeekAdapter = new MeetGeekAdapter();
  const screenpipeAdapter = new ScreenpipeAdapter();
  const filesystemAdapter = new FilesystemAdapter([process.cwd()]);

  // Note: GitHub adapter requires config
  // const githubAdapter = new GitHubAdapter({
  //   token: process.env.GITHUB_TOKEN!,
  //   repos: [{ owner: 'your-org', repo: 'your-repo' }]
  // });

  await meetgeekAdapter.initialize();
  await screenpipeAdapter.initialize();
  await filesystemAdapter.initialize();
  // await githubAdapter.initialize();

  console.log('   ✓ Adapters initialized\n');

  // 3. Fetch signals from all streams
  console.log('3. Fetching signals from streams...');

  const [meetgeekSignals, screenpipeSignals, filesystemSignals] = await Promise.all([
    meetgeekAdapter.fetchSignals(undefined, 50),
    screenpipeAdapter.fetchSignals(undefined, 50),
    filesystemAdapter.fetchSignals(undefined, 50)
  ]);

  console.log(`   ✓ MeetGeek: ${meetgeekSignals.length} signals`);
  console.log(`   ✓ Screenpipe: ${screenpipeSignals.length} signals`);
  console.log(`   ✓ Filesystem: ${filesystemSignals.length} signals\n`);

  // 4. Add all signals to timeline
  console.log('4. Merging signals into unified timeline...');
  const allSignals = [...meetgeekSignals, ...screenpipeSignals, ...filesystemSignals];

  const startTime = Date.now();
  await timeline.addSignals(allSignals);
  const mergeTime = Date.now() - startTime;

  console.log(`   ✓ Merged ${allSignals.length} signals in ${mergeTime}ms\n`);

  // 5. Query timeline
  console.log('5. Querying timeline...');

  const events = await timeline.query({
    startTime: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),  // Last 7 days
    limit: 20
  });

  console.log(`   ✓ Found ${events.length} events\n`);

  // 6. Show timeline statistics
  console.log('6. Timeline Statistics:');
  const stats = await timeline.getStats();
  const statsView = TimelineVisualization.renderStats(stats);
  console.log(statsView);
  console.log('');

  // 7. Show ASCII timeline
  console.log('7. ASCII Timeline View (last 10 events):');
  const asciiView = TimelineVisualization.renderAsciiTimeline(
    events.slice(0, 10),
    {
      format: 'ascii',
      showSources: true,
      highlightDecisions: true,
      highlightBlockers: true
    }
  );
  console.log(asciiView);
  console.log('');

  // 8. Navigate to next decision
  console.log('8. Navigation Example:');
  const decisionResult = await timeline.navigateToNextDecision();

  if (decisionResult.event) {
    console.log('   Next Decision Found:');
    console.log(`   Time: ${decisionResult.event.timestamp.toLocaleString()}`);
    console.log(`   Description: ${decisionResult.event.description}`);
    console.log(`   Importance: ${decisionResult.event.importance.score}/100`);
    console.log(`   Sources: ${decisionResult.event.sources.join(', ')}`);
  } else {
    console.log('   No decisions found in timeline');
  }
  console.log('');

  // 9. Find correlated events
  console.log('9. Finding correlated events...');
  if (events.length > 0) {
    const firstEvent = events[0];
    const correlations = await timeline.findCorrelatedEvents(firstEvent.id);

    if (correlations) {
      console.log(`   ✓ Found correlation group with ${correlations.events.length} events`);
      console.log(`   Type: ${correlations.correlationType}`);
      console.log(`   Confidence: ${(correlations.confidence * 100).toFixed(0)}%`);
      console.log(`   Summary: ${correlations.summary}`);
    } else {
      console.log('   No correlations found for first event');
    }
  }
  console.log('');

  // 10. Context-based filtering
  console.log('10. Context Filtering:');
  const contextEvents = await timeline.getContextTimeline(
    { venture: 'sunlink' },
    24  // Last 24 hours
  );
  console.log(`   Found ${contextEvents.length} events in Sunlink context\n`);

  // 11. Show hierarchical view
  if (events.length > 0) {
    console.log('11. Hierarchical Timeline View:');
    const correlationGroups = await timeline.eventCorrelator.getCorrelationGroups();
    const hierarchicalView = TimelineVisualization.renderHierarchical(
      events.slice(0, 5),
      correlationGroups.slice(0, 2),
      {
        format: 'hierarchical',
        showSources: true,
        showCorrelations: true
      }
    );
    console.log(hierarchicalView);
    console.log('');
  }

  // 12. Performance metrics
  console.log('12. Performance Metrics:');
  const perfStats = timeline.getPerformanceStats();
  console.log(`   Events in memory: ${perfStats.eventsInMemory}`);
  console.log(`   Average merge time: ${perfStats.avgMergeTime.toFixed(2)}ms`);
  console.log(`   Average query time: ${perfStats.avgQueryTime.toFixed(2)}ms`);
  console.log(`   Correlation groups: ${perfStats.correlationGroups}`);
  console.log('');

  // 13. Integration with Command Palette
  console.log('13. Command Palette Integration:');
  const contextPersistence = getContextPersistence();
  const commandPalette = getCommandPalette(contextPersistence);

  // Listen for timeline events
  commandPalette.on('timeline-next-decision', async (data) => {
    console.log('   Command: Navigate to next decision');
    const result = await timeline.navigateToNextDecision();
    if (result.event) {
      console.log(`   → ${result.event.description}`);
    }
  });

  commandPalette.on('timeline-stats', async () => {
    console.log('   Command: Show timeline statistics');
    const stats = await timeline.getStats();
    console.log(`   → ${stats.totalEvents} events, ${stats.decisions} decisions`);
  });

  console.log('   ✓ Command palette integrated with timeline\n');

  // 14. Cleanup
  console.log('14. Cleanup...');
  await meetgeekAdapter.cleanup();
  await screenpipeAdapter.cleanup();
  await filesystemAdapter.cleanup();
  console.log('   ✓ Done\n');

  console.log('=== Example Complete ===');
}

// Run example
main().catch(error => {
  console.error('Error:', error);
  process.exit(1);
});
