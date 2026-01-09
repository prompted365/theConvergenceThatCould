#!/usr/bin/env tsx
/**
 * Test searching for our dogfooding content
 * The ultimate meta test - searching for content about the search system
 */

import { QdrantClient } from '@qdrant/js-client-rest';
import { SemanticSearchTool } from '../tools/semantic-search';
import pino from 'pino';
import { config } from '../config';

const logger = pino({ level: 'info', transport: { target: 'pino-pretty' } });

async function testDogfoodSearch() {
  const qdrantClient = new QdrantClient({
    url: config.qdrant.url,
    apiKey: config.qdrant.apiKey,
  });
  
  const searchTool = new SemanticSearchTool(qdrantClient);
  
  logger.info('🐕 Testing dogfood search...');
  
  // Test 1: Search for dogfooding concept
  const dogfoodSearch = await searchTool.execute({
    query: "dogfooding our own system reality driven development",
    limit: 5,
    dimensions: "4096"
  });
  
  logger.info({ 
    query: "dogfooding",
    results: dogfoodSearch.results.length 
  }, 'Dogfood search results');
  
  if (dogfoodSearch.results.length > 0) {
    dogfoodSearch.results.forEach((result, i) => {
      logger.info({
        rank: i + 1,
        score: result.score,
        file: result.filePath,
        preview: result.content.substring(0, 100) + '...',
        uri: result.obsidianUri
      }, 'Result');
    });
  }
  
  // Test 2: Search for technical details
  const techSearch = await searchTool.execute({
    query: "Qwen3 embedding dimensions cost optimization",
    limit: 3,
    dimensions: "4096"
  });
  
  logger.info({ 
    query: "technical",
    results: techSearch.results.length 
  }, 'Technical search results');
  
  // Test 3: Meta search - searching about search
  const metaSearch = await searchTool.execute({
    query: "semantic search obsidian URI integration",
    limit: 3,
    dimensions: "4096"
  });
  
  logger.info({ 
    query: "meta",
    results: metaSearch.results.length 
  }, 'Meta search results');
  
  // Summary
  logger.info({
    totalSearches: 3,
    totalResults: dogfoodSearch.results.length + techSearch.results.length + metaSearch.results.length,
    avgLatency: (
      (dogfoodSearch.metadata?.latency || 0) + 
      (techSearch.metadata?.latency || 0) + 
      (metaSearch.metadata?.latency || 0)
    ) / 3
  }, '📊 Search summary');
  
  // The ultimate test - can we find ourselves?
  const selfSearch = await searchTool.execute({
    query: "Created: 2025-09-25T21:30:00Z System: MCP RAG Orchestrator",
    limit: 1,
    dimensions: "4096"
  });
  
  if (selfSearch.results.length > 0 && selfSearch.results[0].score > 0.9) {
    logger.info('🎯 PERFECT MATCH! Found our own document with high confidence');
    logger.info({
      uri: selfSearch.results[0].obsidianUri,
      score: selfSearch.results[0].score
    }, 'Self-reference achieved');
  }
}

if (require.main === module) {
  testDogfoodSearch()
    .then(() => {
      logger.info('✅ Dogfood test complete');
      process.exit(0);
    })
    .catch((error) => {
      logger.error({ error }, '❌ Dogfood test failed');
      process.exit(1);
    });
}

export { testDogfoodSearch };