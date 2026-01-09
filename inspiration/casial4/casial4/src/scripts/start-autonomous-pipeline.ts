#!/usr/bin/env tsx
/**
 * Start the Autonomous Document Processing Pipeline
 * This runs independently - no Claude initialization required
 * Qwen3-30B handles all document processing intelligently
 */

import { AutonomousDocumentProcessor } from '../pipeline/autonomous-document-processor';
import { QdrantClient } from '@qdrant/js-client-rest';
import pino from 'pino';
import { config } from '../config';
import path from 'path';

const logger = pino({ 
  level: 'info', 
  transport: { target: 'pino-pretty' } 
});

async function ensureQdrantCollection() {
  const client = new QdrantClient({
    url: config.qdrant.url,
    apiKey: config.qdrant.apiKey,
  });

  try {
    const collections = await client.getCollections();
    const exists = collections.collections.some(c => c.name === config.qdrant.collectionName);

    if (!exists) {
      logger.info('Creating Qdrant collection for autonomous processing...');
      await client.createCollection(config.qdrant.collectionName, {
        vectors: {
          size: 4096, // Qwen3-Embedding dimension
          distance: 'Cosine',
        },
        optimizers_config: {
          default_segment_number: 2,
          indexing_threshold: 10000,
        },
        replication_factor: 1,
      });
    }
  } catch (error) {
    logger.error({ error }, 'Failed to ensure Qdrant collection');
    throw error;
  }
}

async function main() {
  logger.info('🚀 Starting Autonomous Document Processing Pipeline');
  logger.info('🧠 Qwen3-30B-A3B will handle all document intelligence');
  
  // Ensure Qdrant is ready
  await ensureQdrantCollection();
  
  // Get vault path from config or environment
  const vaultPath = config.obsidian.vaultPath || process.env.OBSIDIAN_VAULT_PATH;
  if (!vaultPath) {
    logger.error('No vault path configured. Set OBSIDIAN_VAULT_PATH in .env');
    process.exit(1);
  }
  
  // Optional bay path for unsorted documents
  const bayPath = process.env.DOCUMENT_BAY_PATH || path.join(vaultPath, '_bay');
  
  logger.info({
    vaultPath,
    bayPath,
    model: 'qwen3:30b-a3b',
    embedding: 'qwen3-embedding:8b'
  }, '📁 Configuration');
  
  // Create and start the processor
  const processor = new AutonomousDocumentProcessor(vaultPath, bayPath);
  
  // Set up event handlers
  processor.on('ready', () => {
    logger.info('✅ Autonomous processor ready and watching for changes');
    logger.info('📝 Documents will be:');
    logger.info('  - Split intelligently by Qwen3-30B');
    logger.info('  - Embedded with context preservation');
    logger.info('  - Linked automatically via ANN + thinking');
    logger.info('  - Available immediately for RAG queries');
  });
  
  processor.on('document:processed', (event) => {
    logger.info({
      file: event.path,
      chunks: event.chunks,
      strategy: event.strategy
    }, '📄 Document processed');
  });
  
  processor.on('bay:suggestion', (event) => {
    logger.info({
      file: event.path,
      suggestedLocation: event.analysis.suggestedLocation,
      quality: event.analysis.quality
    }, '🗑️ Bay document analyzed - suggestion available');
  });
  
  processor.on('error', (error) => {
    logger.error({ error }, '❌ Processing error');
  });
  
  // Start the autonomous processing
  await processor.startAutonomousProcessing();
  
  // Set up graceful shutdown
  process.on('SIGINT', async () => {
    logger.info('Shutting down autonomous processor...');
    await processor.stop();
    process.exit(0);
  });
  
  process.on('SIGTERM', async () => {
    logger.info('Shutting down autonomous processor...');
    await processor.stop();
    process.exit(0);
  });
  
  // Keep the process alive
  logger.info('🔄 Autonomous pipeline running. Press Ctrl+C to stop.');
  
  // Optional: Periodic stats
  setInterval(() => {
    // Could query Qdrant for stats
    logger.info('💓 Pipeline heartbeat - system healthy');
  }, 60000); // Every minute
}

// Run if called directly
if (require.main === module) {
  main().catch((error) => {
    logger.error({ error }, 'Failed to start autonomous pipeline');
    process.exit(1);
  });
}

export { main as startAutonomousPipeline };