#!/usr/bin/env tsx
/**
 * Simple vault indexer with better error handling
 */

import { QdrantClient } from '@qdrant/js-client-rest';
import { readdir, readFile } from 'fs/promises';
import { join } from 'path';
import pino from 'pino';
import axios from 'axios';
import { createHash } from 'crypto';
import { config } from '../config';

const logger = pino({ 
  level: 'info', 
  transport: { target: 'pino-pretty' } 
});

class SimpleVaultIndexer {
  private qdrantClient: QdrantClient;
  private collectionName = 'qwen3_embeddings';
  private ollamaHost = 'http://localhost:11434';

  constructor() {
    this.qdrantClient = new QdrantClient({
      url: config.qdrant.url,
      apiKey: config.qdrant.apiKey,
    });
  }

  private async generateEmbedding(text: string): Promise<number[] | null> {
    try {
      logger.info({ textLength: text.length }, 'Generating embedding...');
      
      const response = await axios.post(
        `${this.ollamaHost}/api/embeddings`,
        {
          model: 'qwen3-embedding:8b',
          prompt: text.slice(0, 8000), // Limit text length
        },
        {
          timeout: 60000, // 60 second timeout
        }
      );

      return response.data.embedding;
    } catch (error) {
      logger.error({ error }, 'Failed to generate embedding');
      return null;
    }
  }

  private generatePointId(filePath: string): string {
    // Generate a UUID v4 format from the hash
    const hash = createHash('md5').update(filePath).digest('hex');
    return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-${hash.slice(12, 16)}-${hash.slice(16, 20)}-${hash.slice(20, 32)}`;
  }

  async indexFile(filePath: string): Promise<boolean> {
    try {
      const content = await readFile(filePath, 'utf-8');
      
      if (content.length < 10) {
        logger.warn({ filePath }, 'Skipping empty file');
        return false;
      }

      const embedding = await this.generateEmbedding(content);
      
      if (!embedding) {
        logger.error({ filePath }, 'Could not generate embedding');
        return false;
      }

      const pointId = this.generatePointId(filePath);
      const fileName = filePath.split('/').pop() || '';

      await this.qdrantClient.upsert(this.collectionName, {
        wait: true,
        points: [
          {
            id: pointId,
            vector: embedding,
            payload: {
              filePath,
              fileName,
              content: content.slice(0, 1000), // Store preview
              contentLength: content.length,
              indexed_at: new Date().toISOString(),
            },
          },
        ],
      });

      logger.info({ filePath, pointId }, '✅ Indexed file');
      return true;
    } catch (error) {
      logger.error({ filePath, error }, '❌ Failed to index file');
      return false;
    }
  }

  async indexVault(vaultPath: string): Promise<void> {
    logger.info({ vaultPath }, 'Starting simple vault indexing...');
    
    // Ensure collection exists
    try {
      const collections = await this.qdrantClient.getCollections();
      const exists = collections.collections.some(c => c.name === this.collectionName);
      
      if (!exists) {
        logger.info('Creating Qdrant collection...');
        await this.qdrantClient.createCollection(this.collectionName, {
          vectors: {
            size: 4096,
            distance: 'Cosine',
          },
        });
      }
    } catch (error) {
      logger.error({ error }, 'Failed to ensure collection');
      throw error;
    }

    // Find markdown files
    const files: string[] = [];
    
    async function scanDir(dir: string) {
      const entries = await readdir(dir, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = join(dir, entry.name);
        
        if (entry.isDirectory() && !entry.name.startsWith('.')) {
          await scanDir(fullPath);
        } else if (entry.isFile() && entry.name.endsWith('.md')) {
          files.push(fullPath);
        }
      }
    }

    await scanDir(vaultPath);
    logger.info({ count: files.length }, 'Found markdown files');

    // Index files one by one
    let successful = 0;
    let failed = 0;

    for (const file of files) {
      const result = await this.indexFile(file);
      if (result) {
        successful++;
      } else {
        failed++;
      }
      
      // Add small delay to avoid overwhelming Ollama
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    logger.info({ successful, failed, total: files.length }, 'Indexing complete!');
  }
}

async function main() {
  const vaultPath = config.obsidian.vaultPath || process.env.OBSIDIAN_VAULT_PATH;
  
  if (!vaultPath) {
    logger.error('No vault path configured. Set OBSIDIAN_VAULT_PATH in .env');
    process.exit(1);
  }

  const indexer = new SimpleVaultIndexer();
  
  try {
    await indexer.indexVault(vaultPath);
    logger.info('✨ Simple indexing completed!');
  } catch (error) {
    logger.error({ error }, 'Indexing failed');
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

export { SimpleVaultIndexer };
