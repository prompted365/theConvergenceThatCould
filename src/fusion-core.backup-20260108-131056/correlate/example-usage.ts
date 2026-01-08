/**
 * Multi-Stream Correlation Engine - Example Usage
 *
 * This demonstrates how to set up and use the correlation system
 */

import { getCorrelationSystem } from './index.js';
import { getContextPersistence } from '../context/ContextPersistence.js';

/**
 * Example 1: Basic Setup
 */
export async function exampleBasicSetup() {
  console.log('=== Example 1: Basic Setup ===\n');

  // Initialize with minimal config
  const { engine, bridge } = await getCorrelationSystem({
    filesystem_paths: [process.cwd()],
    // github and screenpipe are optional
  });

  // Start the engine
  await engine.start();

  // Check health
  const health = await engine.getHealthStatus();
  console.log('Health Status:', health);

  // Stop when done
  await engine.stop();
}

/**
 * Example 2: Full Configuration
 */
export async function exampleFullSetup() {
  console.log('=== Example 2: Full Configuration ===\n');

  const { engine, bridge } = await getCorrelationSystem({
    // GitHub configuration
    github: {
      token: process.env.GITHUB_TOKEN || 'your-token',
      repos: [
        { owner: 'your-org', repo: 'sunlink' },
        { owner: 'your-org', repo: 'voicelens' }
      ],
      include_events: ['push', 'pull_request', 'issues']
    },

    // Screenpipe data path
    screenpipe_path: '/path/to/screenpipe/data',

    // Filesystem paths to watch
    filesystem_paths: [
      process.cwd(),
      '/Users/you/projects/sunlink',
      '/Users/you/projects/voicelens'
    ]
  });

  await engine.start();
  console.log('Correlation engine started with all adapters');
}

/**
 * Example 3: Fetch and Correlate Signals
 */
export async function exampleFetchAndCorrelate() {
  console.log('=== Example 3: Fetch and Correlate ===\n');

  const { engine, bridge } = await getCorrelationSystem();
  await engine.start();

  // Fetch signals from last 24 hours
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const signals = await engine.fetchAllSignals(yesterday);

  console.log(`Fetched signals from ${signals.size} sources:`);
  for (const [source, sourceSignals] of signals.entries()) {
    console.log(`  ${source}: ${sourceSignals.length} signals`);
  }

  // Run correlation
  const correlations = await engine.correlateAllSignals();
  console.log(`\nFound ${correlations.length} correlations:`);

  correlations.slice(0, 5).forEach(corr => {
    console.log(`\n  Type: ${corr.correlation_type}`);
    console.log(`  Confidence: ${corr.confidence.toFixed(2)}`);
    console.log(`  Signals: ${corr.signals.length}`);
    console.log(`  Summary: ${corr.insights.summary}`);
  });

  await engine.stop();
}

/**
 * Example 4: Build Unified Timeline
 */
export async function exampleBuildTimeline() {
  console.log('=== Example 4: Build Unified Timeline ===\n');

  const { engine, bridge } = await getCorrelationSystem();
  await engine.start();

  // Fetch recent signals
  const lastWeek = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  await engine.fetchAllSignals(lastWeek);
  await engine.correlateAllSignals();

  // Build timeline for Sunlink project
  const timeline = await engine.buildTimeline(
    { venture: 'sunlink' },
    lastWeek,
    new Date()
  );

  console.log('Timeline Stats:');
  console.log(`  Total Events: ${timeline.stats.total_events}`);
  console.log(`  Correlations: ${timeline.stats.correlation_count}`);
  console.log(`  Participants: ${timeline.stats.participants.size}`);
  console.log(`  Artifacts: ${timeline.stats.artifacts.size}`);

  console.log('\nEvents by Source:');
  for (const [source, count] of timeline.stats.events_by_source.entries()) {
    console.log(`  ${source}: ${count}`);
  }

  console.log('\nRecent Events:');
  timeline.events.slice(0, 10).forEach(event => {
    console.log(`  [${event.timestamp.toLocaleString()}] ${event.source}: ${event.description}`);
  });

  // Persist timeline
  await bridge.persistTimeline(timeline);
  console.log('\nTimeline persisted to context storage');

  await engine.stop();
}

/**
 * Example 5: Query Persisted Signals
 */
export async function exampleQuerySignals() {
  console.log('=== Example 5: Query Persisted Signals ===\n');

  const { engine, bridge } = await getCorrelationSystem();

  // Query signals for a specific scope and time range
  const startTime = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const endTime = new Date();

  const signals = await bridge.querySignals(
    { venture: 'sunlink' },
    startTime,
    endTime
  );

  console.log(`Found ${signals.length} signals for Sunlink in the last week`);

  // Group by source
  const bySource = new Map<string, number>();
  signals.forEach(signal => {
    bySource.set(signal.source, (bySource.get(signal.source) || 0) + 1);
  });

  console.log('\nSignals by source:');
  for (const [source, count] of bySource.entries()) {
    console.log(`  ${source}: ${count}`);
  }

  // Get correlation insights
  const insights = await bridge.getCorrelationInsights({ venture: 'sunlink' });
  console.log(`\nCorrelation Insights:`);
  console.log(`  Total Correlations: ${insights.total_correlations}`);
  console.log(`  Key Patterns:`, insights.key_patterns.slice(0, 5));
}

/**
 * Example 6: Real-time Event Handling
 */
export async function exampleRealTimeEvents() {
  console.log('=== Example 6: Real-time Event Handling ===\n');

  const { engine, bridge } = await getCorrelationSystem();

  // Listen to correlation events
  engine.on('signals-fetched', (data) => {
    console.log(`[Event] Fetched ${data.count} signals from ${data.source}`);
  });

  engine.on('correlations-completed', (data) => {
    console.log(`[Event] Completed ${data.count} correlations`);
  });

  engine.on('adapter-error', (data) => {
    console.error(`[Event] Error from ${data.source}:`, data.error.message);
  });

  await engine.start();
  console.log('Engine started - listening for events...');

  // Let it run for 30 seconds
  await new Promise(resolve => setTimeout(resolve, 30000));

  await engine.stop();
  console.log('Engine stopped');
}

/**
 * Example 7: Working with Specific Signals
 */
export async function exampleWorkWithSignals() {
  console.log('=== Example 7: Working with Specific Signals ===\n');

  const { engine, bridge } = await getCorrelationSystem();
  await engine.start();

  // Fetch recent signals
  const signals = await engine.fetchAllSignals();

  // Find a meeting signal
  let meetingSignal;
  for (const [source, sourceSignals] of signals.entries()) {
    if (source === 'meetgeek' && sourceSignals.length > 0) {
      meetingSignal = sourceSignals[0];
      break;
    }
  }

  if (meetingSignal) {
    console.log('Found meeting signal:');
    console.log(`  ID: ${meetingSignal.id}`);
    console.log(`  Timestamp: ${meetingSignal.timestamp}`);
    console.log(`  Participants: ${meetingSignal.context.participants?.join(', ')}`);
    console.log(`  Keywords: ${meetingSignal.content.keywords?.join(', ')}`);

    // Find correlations for this signal
    await engine.correlateAllSignals();
    const correlations = engine.getCorrelationsForSignal(meetingSignal.id);

    console.log(`\nFound ${correlations.length} correlations for this meeting:`);
    correlations.forEach(corr => {
      console.log(`  - ${corr.correlation_type}: ${corr.insights.summary}`);
    });

    // Persist the signal
    await bridge.persistStreamSignal(meetingSignal, { venture: 'sunlink' });
    console.log('\nSignal persisted to context storage');
  }

  await engine.stop();
}

/**
 * Example 8: Command Palette Integration
 */
export async function exampleCommandPaletteIntegration() {
  console.log('=== Example 8: Command Palette Integration ===\n');

  const { engine, bridge } = await getCorrelationSystem();
  const contextPersistence = getContextPersistence();

  // Import command palette (would be done in main app)
  // const { getCommandPalette } = await import('../../torque-ui/CommandPalette.js');
  // const palette = getCommandPalette(contextPersistence);

  // Listen to command palette events
  // palette.on('correlate-all-streams', async (data) => {
  //   console.log('Running correlation for context:', data.context);
  //   await engine.fetchAllSignals();
  //   const correlations = await engine.correlateAllSignals();
  //   console.log(`Found ${correlations.length} correlations`);
  // });

  // palette.on('build-timeline', async (data) => {
  //   console.log('Building timeline for context:', data.context);
  //   const timeline = await engine.buildTimeline(
  //     data.context,
  //     new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
  //     new Date()
  //   );
  //   await bridge.persistTimeline(timeline);
  //   console.log('Timeline built and persisted');
  // });

  // palette.on('show-stream-health', async () => {
  //   const health = await engine.getHealthStatus();
  //   console.log('Stream Health:', health);
  // });

  console.log('Command palette integration configured');
  console.log('Available commands:');
  console.log('  - Cmd+Shift+S: Correlate All Streams');
  console.log('  - Cmd+Shift+L: Build Unified Timeline');
  console.log('  - Cmd+Shift+H: Check Stream Health');
}

/**
 * Run all examples
 */
export async function runAllExamples() {
  const examples = [
    exampleBasicSetup,
    exampleFetchAndCorrelate,
    exampleBuildTimeline,
    exampleQuerySignals,
    exampleWorkWithSignals,
    exampleCommandPaletteIntegration
  ];

  for (const example of examples) {
    try {
      await example();
      console.log('\n' + '='.repeat(60) + '\n');
    } catch (error) {
      console.error('Example failed:', error);
    }
  }
}

// Uncomment to run examples
// runAllExamples().catch(console.error);
