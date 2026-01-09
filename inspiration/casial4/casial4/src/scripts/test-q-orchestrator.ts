#!/usr/bin/env tsx
/**
 * Test Q Orchestrator MCP Tool
 */

import { qOrchestrator } from '../tools/q-orchestrator';
import pino from 'pino';

const logger = pino({ level: 'info', transport: { target: 'pino-pretty' } });

async function testQOrchestrator() {
  logger.info('🤖 Testing Q Orchestrator MCP Tool\n');
  
  // Test 1: Async search
  logger.info('📝 Test 1: Async Search');
  const searchResult = await qOrchestrator.execute({
    command: 'search',
    params: {
      query: 'MCP RAG Orchestrator architecture',
      limit: 3,
      useThinking: false,
    },
    async: true,
  });
  logger.info(searchResult, 'Async search initiated');
  
  // Test 2: Sync search with thinking
  logger.info('\n📝 Test 2: Sync Search with Thinking');
  const thinkingSearch = await qOrchestrator.execute({
    command: 'search',
    params: {
      query: 'How does Casial 4.0 work?',
      limit: 2,
      useThinking: true,
    },
    async: false,
  });
  logger.info({
    originalQuery: thinkingSearch.originalQuery,
    refinedQuery: thinkingSearch.refinedQuery,
    resultCount: thinkingSearch.results?.length,
  }, 'Thinking search complete');
  
  // Test 3: Ask with retrieval
  logger.info('\n📝 Test 3: Ask Q with Retrieval');
  const askResult = await qOrchestrator.execute({
    command: 'ask',
    params: {
      question: 'What is the autonomous document processing system?',
      retrievalFirst: true,
    },
    async: false,
  });
  logger.info({
    question: askResult.question,
    answerPreview: askResult.answer?.substring(0, 100) + '...',
    contextUsed: !!askResult.contextUsed,
  }, 'Q answered');
  
  // Test 4: Analyze documents
  logger.info('\n📝 Test 4: Document Analysis');
  const analysisTask = await qOrchestrator.execute({
    command: 'analyze',
    params: {
      documents: [
        '/Users/breydentaylor/Library/Mobile Documents/iCloud~md~obsidian/Documents/casial4/casial4/Architecture/autonomous-document-processing.md',
        '/Users/breydentaylor/Library/Mobile Documents/iCloud~md~obsidian/Documents/casial4/casial4/Projects/MCP-RAG-Orchestrator-Project.md',
      ],
      analysis: 'relationships',
    },
    async: true,
  });
  logger.info(analysisTask, 'Analysis task created');
  
  // Test 5: Conversational interface
  logger.info('\n📝 Test 5: Conversational Q');
  const conversation = await qOrchestrator.execute({
    command: 'converse',
    params: {
      messages: [
        { role: 'user', content: 'Hi Q! Can you help me understand the vault structure?' },
        { role: 'assistant', content: 'Hello! I\'d be happy to help you understand the vault structure.' },
        { role: 'user', content: 'What architecture documents do we have?' },
      ],
      retrievalEnabled: true,
    },
    async: false,
  });
  logger.info({
    responsePreview: conversation.response?.substring(0, 100) + '...',
    conversationId: conversation.conversationId,
    contextUsed: conversation.contextUsed,
  }, 'Conversation response');
  
  // Wait a bit for async tasks
  logger.info('\n⏳ Checking async task status...');
  await new Promise(resolve => setTimeout(resolve, 3000));
  
  // Check task status
  if (searchResult.taskId) {
    const status = await qOrchestrator.getTaskStatus(searchResult.taskId);
    logger.info({
      taskId: searchResult.taskId,
      status: status?.status,
      hasResult: !!status?.result,
    }, 'Search task status');
  }
  
  if (analysisTask.taskId) {
    const status = await qOrchestrator.getTaskStatus(analysisTask.taskId);
    logger.info({
      taskId: analysisTask.taskId,
      status: status?.status,
      hasResult: !!status?.result,
    }, 'Analysis task status');
  }
  
  // Cleanup
  await qOrchestrator.cleanup();
  logger.info('\n✅ Q Orchestrator test complete!');
}

// Test error handling
async function testErrorHandling() {
  logger.info('\n🔥 Testing Error Handling');
  
  try {
    await qOrchestrator.execute({
      command: 'invalid_command' as any,
      params: {},
      async: false,
    });
  } catch (error) {
    logger.info({ error: error.message }, 'Handled invalid command');
  }
  
  try {
    await qOrchestrator.execute({
      command: 'analyze',
      params: {
        documents: ['/non/existent/file.md'],
        analysis: 'summary',
      },
      async: false,
    });
  } catch (error) {
    logger.info({ error: error.message }, 'Handled missing file');
  }
}

if (require.main === module) {
  testQOrchestrator()
    .then(() => testErrorHandling())
    .then(() => {
      logger.info('\n🎉 All tests complete!');
      process.exit(0);
    })
    .catch((error) => {
      logger.error({ error }, 'Test failed');
      process.exit(1);
    });
}
