#!/usr/bin/env tsx
/**
 * Minimal vault indexing script for Qwen3 embeddings
 * Indexes documents into Qdrant for semantic search
 */

import { QdrantClient } from '@qdrant/js-client-rest';
import axios from 'axios';
import fs from 'fs/promises';
import path from 'path';
import { config } from '../src/config';
import pino from 'pino';

const logger = pino({ 
  level: 'info',
  transport: {
    target: 'pino-pretty',
    options: {
      colorize: true
    }
  }
});

interface VaultDocument {
  id: string;
  content: string;
  metadata: {
    filename: string;
    path: string;
    created: Date;
    modified: Date;
    size: number;
  };
}

class VaultIndexer {
  private qdrantClient: QdrantClient;
  private processedCount = 0;
  private errorCount = 0;

  constructor() {
    this.qdrantClient = new QdrantClient({
      url: config.qdrant.url,
      apiKey: config.qdrant.apiKey
    });
  }

  async initialize(): Promise<void> {
    logger.info('Initializing vault indexer...');
    
    // Ensure collection exists
    try {
      await this.qdrantClient.getCollection(config.qdrant.collectionName);
      logger.info(`Collection ${config.qdrant.collectionName} already exists`);
    } catch (error) {
      logger.info(`Creating collection ${config.qdrant.collectionName}...`);
      await this.qdrantClient.createCollection(config.qdrant.collectionName, {
        vectors: {
          size: config.performance.embeddingDimensions,
          distance: 'Cosine'
        }
      });
    }
  }

  async indexVault(vaultPath: string): Promise<void> {
    logger.info(`Starting vault indexing from: ${vaultPath}`);
    
    try {
      const documents = await this.scanVault(vaultPath);
      logger.info(`Found ${documents.length} documents to index`);
      
      // Process in batches
      const batchSize = config.performance.embeddingBatchSize;
      for (let i = 0; i < documents.length; i += batchSize) {
        const batch = documents.slice(i, i + batchSize);
        await this.processBatch(batch);
        
        logger.info(`Progress: ${Math.min(i + batchSize, documents.length)}/${documents.length} documents`);
      }
      
      logger.info({
        processed: this.processedCount,
        errors: this.errorCount,
        total: documents.length
      }, 'Indexing complete');
      
    } catch (error) {
      logger.error({ error }, 'Vault indexing failed');
      throw error;
    }
  }

  private async scanVault(vaultPath: string): Promise<VaultDocument[]> {
    const documents: VaultDocument[] = [];
    
    async function scan(dir: string): Promise<void> {
      const entries = await fs.readdir(dir, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        
        if (entry.isDirectory()) {
          // Skip hidden directories and node_modules
          if (!entry.name.startsWith('.') && entry.name !== 'node_modules') {
            await scan(fullPath);
          }
        } else if (entry.isFile()) {
          // Process text files
          const ext = path.extname(entry.name).toLowerCase();
          const textExtensions = ['.txt', '.md', '.json', '.ts', '.js', '.py', '.yaml', '.yml'];
          
          if (textExtensions.includes(ext)) {
            try {
              const content = await fs.readFile(fullPath, 'utf-8');
              const stats = await fs.stat(fullPath);
              
              documents.push({
                id: Buffer.from(fullPath).toString('base64'),
                content,
                metadata: {
                  filename: entry.name,
                  path: fullPath,
                  created: stats.birthtime,
                  modified: stats.mtime,
                  size: stats.size
                }
              });
            } catch (error) {
              logger.warn({ file: fullPath, error }, 'Failed to read file');
            }
          }
        }
      }
    }
    
    await scan(vaultPath);
    return documents;
  }

  private async processBatch(documents: VaultDocument[]): Promise<void> {
    const points = [];
    
    for (const doc of documents) {
      try {
        // Generate embedding
        const embedding = await this.generateEmbedding(doc.content);
        
        points.push({
          id: doc.id,
          vector: embedding,
          payload: {
            content: doc.content.substring(0, 1000), // Store first 1000 chars
            metadata: doc.metadata
          }
        });
        
        this.processedCount++;
      } catch (error) {
        logger.error({ 
          document: doc.metadata.filename, 
          error 
        }, 'Failed to generate embedding');
        this.errorCount++;
      }
    }
    
    // Upsert to Qdrant
    if (points.length > 0) {
      await this.qdrantClient.upsert(config.qdrant.collectionName, {
        wait: true,
        points
      });
    }
  }

  private async generateEmbedding(text: string): Promise<number[]> {
    const response = await axios.post(
      `${config.ollama.host}/api/embeddings`,
      {
        model: config.ollama.qwen3EmbeddingModel,
        prompt: text.substring(0, 8192), // Limit input length
        options: {
          embedding_dimension: config.performance.embeddingDimensions
        }
      },
      {
        timeout: config.performance.requestTimeoutMs
      }
    );
    
    return response.data.embedding;
  }
}

// Main execution
async function main() {
  const args = process.argv.slice(2);
  
  if (args.length === 0) {
    console.error('Usage: tsx scripts/index_vault.ts <vault-path>');
    console.error('Example: tsx scripts/index_vault.ts ~/Documents/vault');
    process.exit(1);
  }
  
  const vaultPath = path.resolve(args[0]);
  
  // Verify path exists
  try {
    const stats = await fs.stat(vaultPath);
    if (!stats.isDirectory()) {
      console.error(`Error: ${vaultPath} is not a directory`);
      process.exit(1);
    }
  } catch (error) {
    console.error(`Error: Cannot access ${vaultPath}`);
    process.exit(1);
  }
  
  const indexer = new VaultIndexer();
  
  try {
    await indexer.initialize();
    await indexer.indexVault(vaultPath);
    
    logger.info('Vault indexing completed successfully');
    process.exit(0);
  } catch (error) {
    logger.error({ error }, 'Vault indexing failed');
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main();
}