#!/usr/bin/env tsx
/**
 * Quick test of Claude's command set - focus on structure
 */

import { claudeCommands } from '../tools/claude-command-set';
import pino from 'pino';

const logger = pino({ level: 'info', transport: { target: 'pino-pretty' } });

async function quickTest() {
  logger.info('🚀 Quick Command Set Test\n');
  
  // Test 1: Create tasks without waiting
  logger.info('📝 Test 1: Task Creation');
  
  const task1 = await claudeCommands.searchKnowledge('test query');
  const task2 = await claudeCommands.askQ('test question');
  const task3 = await claudeCommands.findRelated(
    '/Users/breydentaylor/Library/Mobile Documents/iCloud~md~obsidian/Documents/casial4/casial4/Welcome.md'
  );
  
  logger.info({ 
    searchTask: task1,
    askTask: task2,
    relatedTask: task3
  }, 'Tasks created');
  
  // Test 2: Batch creation
  logger.info('\n📝 Test 2: Batch Operations');
  
  const parallelBatch = await claudeCommands.executeBatch([
    { type: 'search', params: { query: 'test1' } },
    { type: 'search', params: { query: 'test2' } },
  ], true);
  
  const sequentialBatch = await claudeCommands.executeBatch([
    { type: 'search', params: { query: 'test3' } },
    { type: 'search', params: { query: 'test4' } },
  ], false);
  
  logger.info({ parallelBatch, sequentialBatch }, 'Batches created');
  
  // Test 3: Context mesh
  logger.info('\n📝 Test 3: Redis Context Mesh');
  
  // Store various types of context
  await claudeCommands.storeContext('test:simple', 'Simple string data');
  await claudeCommands.storeContext('test:object', {
    type: 'complex',
    data: [1, 2, 3],
    nested: { foo: 'bar' }
  });
  await claudeCommands.storeContext('test:ttl', 'Expires in 10 seconds', 10);
  
  // Retrieve them
  const simple = await claudeCommands.retrieveContext('test:simple');
  const object = await claudeCommands.retrieveContext('test:object');
  const ttl = await claudeCommands.retrieveContext('test:ttl');
  
  logger.info({ simple, object, ttl }, 'Context retrieved');
  
  // Test 4: Task status checking
  logger.info('\n📝 Test 4: Task Status');
  
  const status1 = await claudeCommands.getTaskStatus(task1);
  const activeCount = await claudeCommands.getActiveTaskCount();
  
  logger.info({ 
    taskStatus: status1?.status,
    activeTaskCount: activeCount 
  }, 'Task monitoring');
  
  // Test 5: Demonstrate non-blocking nature
  logger.info('\n📝 Test 5: Non-Blocking Execution');
  
  const startTime = Date.now();
  
  // Fire off multiple tasks without waiting
  const promises = [];
  for (let i = 0; i < 5; i++) {
    promises.push(
      claudeCommands.searchKnowledge(`query ${i}`, { limit: 1 })
    );
  }
  
  const taskIds = await Promise.all(promises);
  const fireTime = Date.now() - startTime;
  
  logger.info({ 
    taskIds,
    fireTimeMs: fireTime,
    avgPerTask: fireTime / 5
  }, 'Non-blocking task creation');
  
  // Test 6: Conversation storage
  logger.info('\n📝 Test 6: Conversation Management');
  
  const convId = await claudeCommands.converseWithQ([
    { role: 'user', content: 'Hello Q' },
    { role: 'assistant', content: 'Hello!' }
  ]);
  
  // Check if conversation is stored
  setTimeout(async () => {
    const conv = await claudeCommands.retrieveContext(`conversation:${convId}`);
    logger.info({ 
      conversationStored: !!conv,
      messageCount: conv?.data?.messages?.length 
    }, 'Conversation in mesh');
  }, 2000);
  
  // Wait for TTL test
  logger.info('\n⏳ Waiting 12 seconds for TTL test...');
  await new Promise(resolve => setTimeout(resolve, 12000));
  
  const expiredTtl = await claudeCommands.retrieveContext('test:ttl');
  logger.info({ expired: expiredTtl === null }, 'TTL expiration test');
  
  // Cleanup
  await claudeCommands.cleanup(0);
  logger.info('\n✅ Quick test complete!');
}

// Test the actual integration 
async function integrationTest() {
  logger.info('\n🎯 Integration Test\n');
  
  // Do one real search to verify it works
  const searchId = await claudeCommands.searchKnowledge('MCP RAG Orchestrator', {
    limit: 2
  });
  
  logger.info({ searchId }, 'Real search initiated');
  
  try {
    const result = await claudeCommands.getTaskResult(searchId, 10000);
    logger.info({ 
      success: true,
      hits: result.hits,
      firstResult: result.documents?.[0]?.path?.split('/').pop()
    }, 'Search completed');
  } catch (error) {
    logger.error({ error: error.message }, 'Search failed');
  }
}

if (require.main === module) {
  quickTest()
    .then(() => integrationTest())
    .then(() => {
      logger.info('\n🎉 All tests complete!');
      // Keep alive for async operations
      setTimeout(() => process.exit(0), 3000);
    })
    .catch((error) => {
      logger.error({ error }, 'Test failed');
      process.exit(1);
    });
}
