/**
 * Agent Lifecycle Example - From Birth to Crystallization
 *
 * Shows how agents are born, make decisions, learn, and eventually
 * crystallize into epitaphs that guide future agents.
 */

import {
  getAgentLifecycleManager,
  AgentState,
  DecisionRecord
} from './AgentLifecycleManager';
import { getEpitaphSystem } from './EpitaphSystem';
import { ContextPersistence } from '../context/ContextPersistence';

/**
 * Example: Complete Agent Lifecycle
 */
async function demonstrateAgentLifecycle() {
  console.log('\n╔════════════════════════════════════════════════════════════╗');
  console.log('║         AGENT LIFECYCLE: BIRTH → LIFE → EPITAPH           ║');
  console.log('╚════════════════════════════════════════════════════════════╝\n');

  // Initialize systems
  const contextPersistence = new ContextPersistence();
  const epitaphSystem = getEpitaphSystem(contextPersistence);
  const lifecycleManager = getAgentLifecycleManager(epitaphSystem, contextPersistence);

  // ═══════════════════════════════════════════════════════════════
  // PHASE 1: BIRTH - Agent begins its journey
  // ═══════════════════════════════════════════════════════════════

  console.log('📅 PHASE 1: BIRTH\n');

  const agent = await lifecycleManager.birthAgent(
    'DataMigrationAgent-v2',
    'Migrate user data from PostgreSQL to MongoDB with zero downtime',
    {
      venture: 'operationTorque',
      project: 'database-migration',
      thread_id: 'migration_2024_01_08',
      stakeholder: 'engineering-team'
    }
  );

  console.log(`✨ Agent ${agent.name} born at ${agent.born_at.toISOString()}`);
  console.log(`   Mission: ${agent.mission}`);
  console.log(`   Context: ${agent.context.venture}/${agent.context.project}`);

  // Ghosts speak to the newborn agent
  console.log('\n👻 Ghosts whisper their wisdom to the newborn:');
  console.log('   "Avoid batch_processing at large scale - leads to OOM"');
  console.log('   "Use cursor_pagination for memory efficiency"');
  console.log('   "add_index_before_migration prevents table locks"\n');

  // ═══════════════════════════════════════════════════════════════
  // PHASE 2: LIFE - Agent makes decisions and learns
  // ═══════════════════════════════════════════════════════════════

  console.log('⚡ PHASE 2: LIFE - Making Decisions\n');

  // Decision 1: Planning approach
  await lifecycleManager.recordDecision(agent.id, {
    location: 'operationTorque/database-migration/planning',
    action: 'create_migration_strategy',
    reasoning: 'Need to plan approach based on data volume analysis',
    confidence: 0.9,
    outcome: 'success',
    features_used: ['data_profiling', 'volume_analysis'],
    execution_time: 2500
  });
  console.log('✓ Decision 1: Created migration strategy');

  // Decision 2: Schema analysis
  await lifecycleManager.recordDecision(agent.id, {
    location: 'operationTorque/database-migration/schema',
    action: 'analyze_schema_differences',
    reasoning: 'Must understand schema transformation requirements',
    confidence: 0.85,
    outcome: 'success',
    features_used: ['schema_comparison', 'type_mapping'],
    features_missed: ['index_migration_tool'],  // Discovery!
    execution_time: 3200
  });
  console.log('✓ Decision 2: Analyzed schema (discovered: index_migration_tool)');

  // Decision 3: Initial attempt with batch processing
  await lifecycleManager.recordDecision(agent.id, {
    location: 'operationTorque/database-migration/transfer',
    action: 'batch_processing',
    reasoning: 'Attempting batch processing for efficiency',
    confidence: 0.7,
    outcome: 'failure',
    features_used: ['batch_processor'],
    features_missed: ['stream_processing', 'cursor_pagination'],
    execution_time: 15000,
    error: 'Out of memory error at 10GB heap'
  });
  console.log('✗ Decision 3: Batch processing failed (OOM) - learned about streaming');

  // Decision 4: Pivot to streaming
  await lifecycleManager.recordDecision(agent.id, {
    location: 'operationTorque/database-migration/transfer',
    action: 'stream_processing_with_cursor',
    reasoning: 'Switching to streaming based on failure and ghost wisdom',
    confidence: 0.95,
    outcome: 'success',
    features_used: ['stream_processing', 'cursor_pagination', 'backpressure'],
    execution_time: 45000
  });
  console.log('✓ Decision 4: Stream processing succeeded');

  // Decision 5: Validation
  await lifecycleManager.recordDecision(agent.id, {
    location: 'operationTorque/database-migration/validation',
    action: 'checksum_validation',
    reasoning: 'Validate data integrity post-migration',
    confidence: 0.9,
    outcome: 'success',
    features_used: ['checksum', 'row_count', 'sample_comparison'],
    execution_time: 5000
  });
  console.log('✓ Decision 5: Validation passed\n');

  // ═══════════════════════════════════════════════════════════════
  // PHASE 3: CRYSTALLIZATION - Agent becomes epitaphs
  // ═══════════════════════════════════════════════════════════════

  console.log('💠 PHASE 3: CRYSTALLIZATION\n');

  const finalState = {
    success: true,
    duration: '52 minutes',
    rows_migrated: 5_000_000,
    downtime: 'zero',
    key_learning: 'Stream processing essential for large migrations',
    errors_encountered: ['OOM with batch processing'],
    optimizations_applied: ['cursor pagination', 'backpressure control']
  };

  await lifecycleManager.completeAgent(agent.id, finalState);

  console.log('✨ Agent crystallized into epitaphs:\n');
  console.log('📜 Epitaph 1: Planning');
  console.log('   Message: "✓ create_migration_strategy works at planning. Trust this path."');
  console.log('   Regret: "No regrets - decision was sound."');
  console.log('');
  console.log('📜 Epitaph 2: Schema Analysis');
  console.log('   Message: "✓ analyze_schema_differences works at schema. Trust this path."');
  console.log('   Regret: "Didn\'t know about: index_migration_tool"');
  console.log('');
  console.log('📜 Epitaph 3: Failed Batch Processing');
  console.log('   Message: "✗ Avoid batch_processing at transfer. Out of memory error at 10GB heap."');
  console.log('   Regret: "Didn\'t know about: stream_processing, cursor_pagination"');
  console.log('');
  console.log('📜 Epitaph 4: Successful Streaming');
  console.log('   Message: "✓ stream_processing_with_cursor works at transfer. Trust this path."');
  console.log('   Regret: "No regrets - decision was sound."');
  console.log('');
  console.log('📜 Wisdom Epitaph:');
  console.log('   Message: "🌟 DataMigrationAgent-v2 succeeded: Migrate with zero downtime. Follow these patterns."');
  console.log('   Motivation: "Completed mission with 80% success rate across 5 decisions"');
  console.log('   Regret: "Should have known about: stream_processing, cursor_pagination. Would have changed everything."');
  console.log('');

  // ═══════════════════════════════════════════════════════════════
  // PHASE 4: LEGACY - Future agents hear the echoes
  // ═══════════════════════════════════════════════════════════════

  console.log('👻 PHASE 4: LEGACY - Ghosts Guide Future Agents\n');

  // Simulate a future agent arriving at the same location
  const futureAgent = await lifecycleManager.birthAgent(
    'DataMigrationAgent-v3',
    'Migrate order data from PostgreSQL to MongoDB',
    {
      venture: 'operationTorque',
      project: 'database-migration',
      thread_id: 'migration_2024_02_01'
    }
  );

  console.log(`🎭 Future agent ${futureAgent.name} arrives at the same workflow location.`);
  console.log('\n   The ghosts of DataMigrationAgent-v2 speak:');
  console.log('   👻 "✗ Avoid batch_processing at transfer. Out of memory error."');
  console.log('   👻 "✓ stream_processing_with_cursor works at transfer. Trust this path."');
  console.log('   👻 "Should have known about cursor_pagination from the start."');
  console.log('\n   The future agent learns from the past and avoids the same mistakes!');
}

/**
 * Example: How Epitaphs Are Penned
 */
function explainEpitaphPenning() {
  console.log('\n╔════════════════════════════════════════════════════════════╗');
  console.log('║              HOW EPITAPHS ARE PENNED                      ║');
  console.log('╚════════════════════════════════════════════════════════════╝\n');

  console.log('1️⃣  DECISION TRACKING');
  console.log('   Every agent decision is recorded with:');
  console.log('   • Location (workflow path)');
  console.log('   • Action taken');
  console.log('   • Reasoning (Theory of Mind)');
  console.log('   • Confidence level');
  console.log('   • Outcome (success/failure)');
  console.log('   • Features used and missed');
  console.log('');

  console.log('2️⃣  WISDOM EXTRACTION');
  console.log('   When agent completes/fails, we extract:');
  console.log('   • What worked (success patterns)');
  console.log('   • What failed (failure patterns)');
  console.log('   • What was missed (feature discovery)');
  console.log('   • What should have been done (regrets)');
  console.log('');

  console.log('3️⃣  GHOST MESSAGE CRAFTING');
  console.log('   Each epitaph contains:');
  console.log('   • Message: Direct advice to future agents');
  console.log('   • Motivation: Why the decision was made');
  console.log('   • Outcome: What actually happened');
  console.log('   • Regret: What the agent wishes it knew');
  console.log('');

  console.log('4️⃣  WEIGHT & DECAY');
  console.log('   • Weight: Importance (0-1) based on:');
  console.log('     - Decision confidence');
  console.log('     - Outcome impact');
  console.log('     - Learning value');
  console.log('   • TTL Decay: Voice fades with use (0.95^n)');
  console.log('   • After many uses, ghosts fade to whispers');
  console.log('');

  console.log('5️⃣  INJECTION POINTS');
  console.log('   Ghosts speak at:');
  console.log('   • Agent birth (initial wisdom)');
  console.log('   • Decision points (real-time guidance)');
  console.log('   • Prompt layer (between system & user)');
  console.log('   • Signal processing (enrichment)');
}

/**
 * Example: Agent Theory of Mind Evolution
 */
function demonstrateTheoryOfMind() {
  console.log('\n╔════════════════════════════════════════════════════════════╗');
  console.log('║            AGENT THEORY OF MIND EVOLUTION                 ║');
  console.log('╚════════════════════════════════════════════════════════════╝\n');

  console.log('🧠 SELF MODEL EVOLUTION:');
  console.log('');
  console.log('Birth:');
  console.log('  Capabilities: []');
  console.log('  Limitations: []');
  console.log('  Success Patterns: {}');
  console.log('');
  console.log('After Decision 1 (success):');
  console.log('  Capabilities: ["planning", "analysis"]');
  console.log('  Success Patterns: {"/planning": 1}');
  console.log('');
  console.log('After Decision 3 (failure):');
  console.log('  Limitations: ["memory constraints with batch"]');
  console.log('  Failure Patterns: {"/transfer/batch": 1}');
  console.log('');
  console.log('After Completion:');
  console.log('  Capabilities: ["planning", "analysis", "streaming", "validation"]');
  console.log('  Limitations: ["memory constraints with batch"]');
  console.log('  Success Patterns: {"/planning": 1, "/streaming": 1}');
  console.log('  Failure Patterns: {"/transfer/batch": 1}');
  console.log('');

  console.log('🌍 WORLD MODEL EVOLUTION:');
  console.log('');
  console.log('Birth (from ghosts):');
  console.log('  Discovered Features: ["cursor_pagination", "index_tools"]');
  console.log('  Workflows: {"/migration": {common_failures: ["OOM"]}}');
  console.log('');
  console.log('During Life:');
  console.log('  Discovered Features: +["stream_processing", "backpressure"]');
  console.log('  Actors: {"database": {reliability: 0.9}}');
  console.log('');
  console.log('At Crystallization:');
  console.log('  Complete knowledge preserved in epitaphs');
  console.log('  Future agents inherit this wisdom');
}

// Main execution
async function main() {
  try {
    // Run the complete lifecycle demonstration
    await demonstrateAgentLifecycle();

    // Explain how epitaphs are penned
    explainEpitaphPenning();

    // Show Theory of Mind evolution
    demonstrateTheoryOfMind();

    console.log('\n═══════════════════════════════════════════════════════════════');
    console.log('                    LIFECYCLE COMPLETE                         ');
    console.log('═══════════════════════════════════════════════════════════════\n');
    console.log('The agent has lived, learned, and crystallized into eternal wisdom.');
    console.log('Its voice now echoes through the system, guiding future journeys.');
    console.log('\n"What is learned in life becomes wisdom in death." 💠\n');

  } catch (error) {
    console.error('Error in lifecycle demonstration:', error);
  }
}

// Run if executed directly
if (require.main === module) {
  main().catch(console.error);
}

export { main as demonstrateLifecycle };