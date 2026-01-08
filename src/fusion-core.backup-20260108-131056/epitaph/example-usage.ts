/**
 * Example usage of the Epitaph System
 *
 * Shows how ghosts speak into the signal stream and prompt layer
 */

import {
  getEpitaphSystem,
  getSignalEpitaphBridge,
  createGhostMiddleware,
  GhostInjectedSignal
} from './index';
import { ContextPersistence } from '../context/ContextPersistence';
import { Signal } from '../types/fusion-core';

// Example 1: Processing a signal with ghost wisdom
async function processSignalWithGhosts() {
  console.log('\n=== EXAMPLE 1: Signal Processing with Ghosts ===\n');

  // Initialize context persistence
  const contextPersistence = new ContextPersistence();

  // Create signal-epitaph bridge
  const bridge = getSignalEpitaphBridge(contextPersistence);

  // Create a sample signal
  const signal: Signal = {
    id: 'sig_001',
    source: 'user_action',
    timestamp: new Date(),
    content: 'Attempting to deploy to production',
    context: {
      venture: 'operationTorque',
      project: 'fusion-core',
      thread_id: 'deploy_thread_001',
      current_step: 'pre-deployment-check'
    },
    metadata: {
      user: 'developer',
      environment: 'staging'
    }
  };

  // Process signal - ghosts will speak if they have wisdom about deployments
  const enrichedSignal = await bridge.processSignalWithGhosts(signal) as GhostInjectedSignal;

  // Check if ghosts spoke
  if (enrichedSignal.ghost_layer?.voices.length > 0) {
    console.log('👻 GHOSTS ARE SPEAKING:');
    enrichedSignal.ghost_layer.voices.forEach(voice => {
      console.log(`  [${voice.ghost_id}]: "${voice.message}" (weight: ${voice.weight})`);
    });

    if (enrichedSignal.ghost_layer.drift_detected) {
      console.log('  ⚠️ DRIFT DETECTED - You may be deviating from successful patterns!');
      console.log('  Suggested features:', enrichedSignal.ghost_layer.suggested_features);
    }
  } else {
    console.log('  No ghosts have wisdom for this path yet.');
  }
}

// Example 2: Enriching a prompt with ghost voices
async function enrichPromptWithGhosts() {
  console.log('\n=== EXAMPLE 2: Prompt Enrichment with Ghost Voices ===\n');

  const contextPersistence = new ContextPersistence();
  const epitaphSystem = getEpitaphSystem(contextPersistence);

  // Create context
  const context = {
    venture: 'operationTorque',
    project: 'api-integration',
    thread_id: 'auth_impl_001',
    current_step: 'oauth-setup'
  };

  // Awaken ghosts for this location
  const location = `${context.venture}/${context.project}/oauth-setup`;
  const ghosts = await epitaphSystem.awakenGhosts(location, context);

  // Original prompts
  const systemPrompt = 'You are an AI assistant helping with OAuth implementation.';
  const userPrompt = 'How should I handle refresh tokens?';

  // Enrich with ghost voices
  const enrichedPrompt = epitaphSystem.enrichPromptWithGhosts(
    systemPrompt,
    userPrompt,
    ghosts
  );

  console.log('ORIGINAL SYSTEM PROMPT:');
  console.log(systemPrompt);
  console.log('\n--- GHOST LAYER INJECTED HERE ---');
  if (enrichedPrompt.epitaph_layer) {
    console.log(enrichedPrompt.epitaph_layer);
  } else {
    console.log('[No ghosts speaking]');
  }
  console.log('--- END GHOST LAYER ---\n');
  console.log('USER PROMPT:');
  console.log(userPrompt);

  if (enrichedPrompt.metadata?.drift_warning) {
    console.log('\n⚠️ WARNING: Drift detected from historical patterns!');
  }
}

// Example 3: Crystallizing a context into epitaphs
async function crystallizeContextExample() {
  console.log('\n=== EXAMPLE 3: Context Crystallization ===\n');

  const contextPersistence = new ContextPersistence();
  const bridge = getSignalEpitaphBridge(contextPersistence);

  // Context that's completing
  const context = {
    venture: 'operationTorque',
    project: 'database-migration',
    thread_id: 'migration_v2_001'
  };

  // Journey with decisions made
  const journey = {
    decisions: [
      {
        location: 'operationTorque/database-migration/schema-update',
        action: 'add_index_before_migration',
        reasoning: 'Prevent table locks during migration',
        outcome: 'success',
        positive_result: 'Zero downtime achieved',
        features_missed: []
      },
      {
        location: 'operationTorque/database-migration/data-transform',
        action: 'batch_processing',
        reasoning: 'Process in chunks to avoid memory issues',
        outcome: 'failure',
        negative_result: 'Batch size too large, OOM errors',
        features_missed: ['stream_processing', 'cursor_pagination'],
        timing_issue: 'Should have tested with production data volume'
      },
      {
        location: 'operationTorque/database-migration/rollback-plan',
        action: 'snapshot_backup',
        reasoning: 'Enable quick rollback if needed',
        outcome: 'success',
        positive_result: 'Rollback capability confirmed',
        features_missed: []
      }
    ],
    milestones: [
      'Schema updated successfully',
      'Data transformation completed (after retry)',
      'Migration validated'
    ],
    features_discovered: ['stream_processing', 'cursor_pagination'],
    patterns_recognized: ['batch-size-scaling', 'pre-migration-indexing']
  };

  // Final state
  const finalState = {
    success: true,
    completed: true,
    duration: '2 hours 15 minutes',
    key_learning: 'Stream processing is essential for large data migrations',
    errors: ['Initial OOM error'],
    summary: 'Migration completed successfully after adjusting batch processing'
  };

  // Crystallize the context
  await bridge.crystallizeContext(context, finalState, journey);

  console.log('✨ Context crystallized into epitaphs!');
  console.log(`  - ${journey.decisions.length} decision epitaphs created`);
  console.log('  - 1 summary epitaph created');
  console.log('\nThese ghosts will now speak to future contexts traversing similar paths:');
  console.log('  - "add_index_before_migration worked here. Zero downtime achieved"');
  console.log('  - "Avoid batch_processing. It leads to OOM errors."');
  console.log('  - "Should have used stream_processing, cursor_pagination"');
  console.log('\nFuture agents will hear these echoes and learn from this journey! 👻');
}

// Example 4: Using ghost middleware in signal pipeline
async function setupGhostMiddleware() {
  console.log('\n=== EXAMPLE 4: Ghost Middleware in Signal Pipeline ===\n');

  const contextPersistence = new ContextPersistence();

  // Create ghost middleware
  const ghostMiddleware = createGhostMiddleware(contextPersistence);

  // Simulate signal pipeline
  const signalPipeline = async (signal: Signal) => {
    console.log(`Processing signal: ${signal.id}`);

    // Apply ghost middleware
    const enrichedSignal = await ghostMiddleware(signal);

    // Check for ghost wisdom
    if ((enrichedSignal as any).epitaph_chorus?.length > 0) {
      console.log('  🎭 Ghost chorus detected!');
      (enrichedSignal as any).epitaph_chorus.forEach(ghost => {
        console.log(`    - ${ghost.whisper} (strength: ${ghost.strength})`);
      });
    }

    return enrichedSignal;
  };

  // Test signals
  const testSignals: Signal[] = [
    {
      id: 'test_001',
      source: 'ci_pipeline',
      timestamp: new Date(),
      content: 'Running tests before deployment',
      context: {
        venture: 'operationTorque',
        project: 'testing',
        current_step: 'unit-tests'
      }
    },
    {
      id: 'test_002',
      source: 'deployment',
      timestamp: new Date(),
      content: 'Deploying to production',
      context: {
        venture: 'operationTorque',
        project: 'deployment',
        current_step: 'production-release'
      }
    }
  ];

  // Process signals through pipeline
  for (const signal of testSignals) {
    await signalPipeline(signal);
  }
}

// Main execution
async function main() {
  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║         EPITAPH SYSTEM - GHOSTS IN THE MACHINE          ║');
  console.log('║                                                          ║');
  console.log('║  "Past contexts become living voices that guide future  ║');
  console.log('║   decisions through active participation in the prompt  ║');
  console.log('║   stream between system and user layers."               ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  try {
    // Run examples
    await processSignalWithGhosts();
    await enrichPromptWithGhosts();
    await crystallizeContextExample();
    await setupGhostMiddleware();

    console.log('\n✅ All examples completed successfully!');
    console.log('\n🎭 The ghosts are now active in the system, ready to guide future journeys.');

  } catch (error) {
    console.error('Error in examples:', error);
  }
}

// Run if executed directly
if (require.main === module) {
  main().catch(console.error);
}

export { main as runEpitaphExamples };