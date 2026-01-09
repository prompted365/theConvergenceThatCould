#!/usr/bin/env tsx
/**
 * Test Claude's command set with Q
 */

import { claudeCommands } from '../tools/claude-command-set';
import pino from 'pino';

const logger = pino({ level: 'info', transport: { target: 'pino-pretty' } });

async function testCommands() {
  logger.info('🚀 Testing Claude Command Set\n');
  
  // Test 1: Single search command
  logger.info('📝 Test 1: Search Knowledge');
  const searchTaskId = await claudeCommands.searchKnowledge('Casial 4.0 development', {
    limit: 3,
    thinking: true
  });
  logger.info({ taskId: searchTaskId }, 'Search task created');
  
  // Test 2: Ask Q a question
  logger.info('\n📝 Test 2: Ask Q');
  const askTaskId = await claudeCommands.askQ(
    'What is the MCP RAG Orchestrator architecture?',
    'Focus on Qwen3 integration'
  );
  logger.info({ taskId: askTaskId }, 'Ask Q task created');
  
  // Test 3: Batch execution - parallel
  logger.info('\n📝 Test 3: Batch Execution (Parallel)');
  const batchId = await claudeCommands.executeBatch([
    {
      type: 'search',
      params: { query: 'autonomous document processing', limit: 2 }
    },
    {
      type: 'search', 
      params: { query: 'screenpipe integration', limit: 2 }
    },
    {
      type: 'ask',
      params: { question: 'How does the intelligent pipeline work?' }
    }
  ], true);
  logger.info({ batchId }, 'Parallel batch created');
  
  // Wait a bit for parallel execution
  await new Promise(resolve => setTimeout(resolve, 2000));
  
  // Test 4: Sequential batch
  logger.info('\n📝 Test 4: Batch Execution (Sequential)');
  const seqBatchId = await claudeCommands.executeBatch([
    {
      type: 'search',
      params: { query: 'development logs' }
    },
    {
      type: 'analyze',
      params: { 
        filePaths: ['/Users/breydentaylor/Library/Mobile Documents/iCloud~md~obsidian/Documents/casial4/casial4/Projects/MCP-RAG-Orchestrator-Project.md'],
        analysisType: 'summary'
      }
    }
  ], false);
  logger.info({ batchId: seqBatchId }, 'Sequential batch created');
  
  // Test 5: Get task results
  logger.info('\n📝 Test 5: Retrieving Results');
  
  try {
    // Get search result
    const searchResult = await claudeCommands.getTaskResult(searchTaskId, 10000);
    logger.info({ 
      hits: searchResult.hits,
      firstDoc: searchResult.documents?.[0]?.path 
    }, 'Search result');
    
    // Get Q's answer
    const qAnswer = await claudeCommands.getTaskResult(askTaskId, 15000);
    logger.info({ 
      answerPreview: qAnswer.answer?.substring(0, 100) + '...' 
    }, 'Q answered');
    
  } catch (error) {
    logger.error({ error }, 'Failed to get results');
  }
  
  // Test 6: Conversational interface
  logger.info('\n📝 Test 6: Conversational Q');
  const convTaskId = await claudeCommands.converseWithQ([
    { role: 'user', content: 'Hello Q! Can you help me understand the vault structure?' },
    { role: 'assistant', content: 'Hello! I\'d be happy to help you understand the vault structure.' },
    { role: 'user', content: 'What documents do we have about architecture?' }
  ]);
  logger.info({ taskId: convTaskId }, 'Conversation started');
  
  // Test 7: Find related documents
  logger.info('\n📝 Test 7: Find Related Documents');
  const relatedTaskId = await claudeCommands.findRelated(
    '/Users/breydentaylor/Library/Mobile Documents/iCloud~md~obsidian/Documents/casial4/casial4/Architecture/autonomous-document-processing.md',
    2
  );
  logger.info({ taskId: relatedTaskId }, 'Related search started');
  
  // Test 8: Context mesh storage/retrieval
  logger.info('\n📝 Test 8: Context Mesh');
  
  // Store some context
  await claudeCommands.storeContext('test-context', {
    timestamp: new Date(),
    data: 'This is test context data',
    metadata: { source: 'test-script' }
  });
  
  // Retrieve it
  const retrieved = await claudeCommands.retrieveContext('test-context');
  logger.info({ retrieved }, 'Context retrieved from mesh');
  
  // Test 9: Monitor active tasks
  logger.info('\n📝 Test 9: Task Monitoring');
  const activeCount = await claudeCommands.getActiveTaskCount();
  logger.info({ activeTaskCount: activeCount }, 'Active tasks');
  
  // Wait for all tasks to complete
  logger.info('\n⏳ Waiting for all tasks to complete...');
  await new Promise(resolve => setTimeout(resolve, 5000));
  
  // Test 10: Get batch results
  logger.info('\n📝 Test 10: Batch Results');
  try {
    const batchResults = await claudeCommands.getBatchResults(batchId);
    logger.info({ 
      totalResults: batchResults.size,
      tasks: Array.from(batchResults.keys())
    }, 'Batch results retrieved');
    
    // Show a sample result
    for (const [taskId, result] of batchResults.entries()) {
      if (!result.error) {
        logger.info({ taskId, resultType: typeof result }, 'Task completed');
        break;
      }
    }
  } catch (error) {
    logger.error({ error }, 'Failed to get batch results');
  }
  
  // Cleanup
  await claudeCommands.cleanup(0); // Clean all completed tasks
  logger.info('\n✅ Command set testing complete!');
}

// Test error handling
async function testErrorHandling() {
  logger.info('\n🔥 Testing Error Handling');
  
  // Test with invalid document
  const badTaskId = await claudeCommands.analyzeDocuments(
    ['/non/existent/file.md'],
    'summary'
  );
  
  try {
    await claudeCommands.getTaskResult(badTaskId, 5000);
  } catch (error) {
    logger.info({ error: error.message }, 'Handled error correctly');
  }
}

if (require.main === module) {
  testCommands()
    .then(() => testErrorHandling())
    .then(() => {
      logger.info('\n🎉 All tests complete!');
      process.exit(0);
    })
    .catch((error) => {
      logger.error({ error }, 'Test suite failed');
      process.exit(1);
    });
}

export { testCommands };
