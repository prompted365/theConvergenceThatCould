#!/usr/bin/env tsx
/**
 * Test specific searches in the indexed vault
 */

import { QdrantClient } from '@qdrant/js-client-rest';
import { SemanticSearchTool } from '../tools/semantic-search';
import pino from 'pino';
import { config } from '../config';

const logger = pino({ level: 'info', transport: { target: 'pino-pretty' } });

async function testSearches() {
  const qdrantClient = new QdrantClient({
    url: config.qdrant.url,
    apiKey: config.qdrant.apiKey,
  });
  
  const searchTool = new SemanticSearchTool(qdrantClient);
  
  // Test different search queries
  const queries = [
    "Building of Casial 4.0",
    "MCP implementation",
    "autonomous document processing",
    "Qwen3 RAG Orchestrator",
    "development logs",
  ];
  
  for (const query of queries) {
    logger.info(`\n🔍 Searching for: "${query}"\n`);
    
    const result = await searchTool.execute({
      query,
      limit: 3,
      dimensions: "4096"
    });
    
    if (result.results.length > 0) {
      result.results.forEach((doc, i) => {
        logger.info({
          rank: i + 1,
          score: doc.score.toFixed(4),
          file: doc.filePath?.split('/').slice(-2).join('/'),
          preview: doc.content.substring(0, 100) + '...'
        }, `Result ${i + 1}`);
      });
    } else {
      logger.info('No results found');
    }
  }
  
  // Also check what's actually in the collection
  logger.info('\n📊 Collection Statistics:\n');
  
  try {
    const collectionInfo = await qdrantClient.getCollection('qwen3_embeddings');
    logger.info({
      totalPoints: collectionInfo.points_count,
      vectorsCount: collectionInfo.vectors_count,
      indexedPayloadsCount: collectionInfo.indexed_vectors_count
    }, 'Collection info');
    
    // Retrieve all points to see what's indexed
    const allPoints = await qdrantClient.scroll('qwen3_embeddings', {
      limit: 100,
    });
    
    logger.info('\n📄 Indexed Documents:\n');
    allPoints.points.forEach((point) => {
      logger.info({
        id: point.id,
        fileName: point.payload?.fileName,
        contentLength: point.payload?.contentLength,
        indexed_at: point.payload?.indexed_at
      }, 'Document');
    });
    
  } catch (error) {
    logger.error({ error }, 'Failed to get collection info');
  }
}

if (require.main === module) {
  testSearches()
    .then(() => {
      logger.info('\n✅ Search tests complete!');
      process.exit(0);
    })
    .catch((error) => {
      logger.error({ error }, 'Search test failed');
      process.exit(1);
    });
}
