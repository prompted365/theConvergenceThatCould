#!/usr/bin/env tsx
/**
 * Vault Indexer Script
 * Indexes Obsidian vault content into Qdrant for semantic search
 */

import { QdrantClient } from '@qdrant/js-client-rest';
import { readFile, readdir, stat } from 'fs/promises';
import { join, relative, extname } from 'path';
import axios from 'axios';
import pino from 'pino';
import { config } from '../config';
import { createHash } from 'crypto';

const logger = pino({ level: 'info', transport: { target: 'pino-pretty' } });

interface VaultFile {
  path: string;
  content: string;
  metadata: {
    title: string;
    tags?: string[];
    created?: Date;
    modified?: Date;
  };
}

class VaultIndexer {
  private qdrantClient: QdrantClient;
  private processedCount = 0;
  private errorCount = 0;
  private embeddingCache = new Map<string, number[]>();

  constructor() {
    this.qdrantClient = new QdrantClient({
      url: config.qdrant.url,
      apiKey: config.qdrant.apiKey,
    });
  }

  async init() {
    try {
      // Check if collection exists
      const collections = await this.qdrantClient.getCollections();
      const exists = collections.collections.some(c => c.name === config.qdrant.collectionName);

      if (!exists) {
        logger.info('Creating Qdrant collection...');
        await this.qdrantClient.createCollection(config.qdrant.collectionName, {
          vectors: {
            size: 4096, // Qwen3-embedding default dimension
            distance: 'Cosine',
          },
        });
      } else {
        logger.info(`Collection ${config.qdrant.collectionName} already exists`);
      }
    } catch (error) {
      logger.error({ error }, 'Failed to initialize Qdrant');
      throw error;
    }
  }

  async indexVault(vaultPath: string) {
    logger.info({ vaultPath }, 'Starting vault indexing...');
    
    const files = await this.scanVaultFiles(vaultPath);
    logger.info(`Found ${files.length} markdown files to index`);

    const batchSize = 10;
    for (let i = 0; i < files.length; i += batchSize) {
      const batch = files.slice(i, i + batchSize);
      await Promise.all(batch.map(file => this.indexFile(file, vaultPath)));
      
      logger.info(`Progress: ${Math.min(i + batchSize, files.length)}/${files.length} files indexed`);
    }

    logger.info({
      total: files.length,
      processed: this.processedCount,
      errors: this.errorCount,
    }, 'Vault indexing complete');
  }

  private async scanVaultFiles(vaultPath: string): Promise<VaultFile[]> {
    const files: VaultFile[] = [];
    
    async function scan(dir: string) {
      const entries = await readdir(dir, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = join(dir, entry.name);
        
        // Skip hidden directories and files
        if (entry.name.startsWith('.')) continue;
        
        if (entry.isDirectory()) {
          await scan(fullPath);
        } else if (entry.isFile() && extname(entry.name) === '.md') {
          try {
            const content = await readFile(fullPath, 'utf-8');
            const stats = await stat(fullPath);
            
            // Extract metadata from frontmatter
            const metadata = extractMetadata(content, entry.name);
            metadata.created = stats.birthtime;
            metadata.modified = stats.mtime;
            
            files.push({
              path: fullPath,
              content,
              metadata,
            });
          } catch (error) {
            logger.error({ error, file: fullPath }, 'Failed to read file');
          }
        }
      }
    }
    
    await scan(vaultPath);
    return files;
  }

  private async indexFile(file: VaultFile, vaultPath: string) {
    try {
      const relativePath = relative(vaultPath, file.path);
      
      // Split content into chunks for better search granularity
      const chunks = this.splitIntoChunks(file.content, file.metadata.title);
      
      for (const chunk of chunks) {
        const pointId = this.generateId(relativePath, chunk.index);
        
        // Generate embedding for chunk
        const embedding = await this.generateEmbedding(chunk.text);
        
        // Prepare point for Qdrant
        const point = {
          id: pointId,
          vector: embedding,
          payload: {
            filePath: relativePath,
            content: chunk.text,
            title: file.metadata.title,
            tags: file.metadata.tags || [],
            heading: chunk.heading,
            blockId: chunk.blockId,
            created: file.metadata.created?.toISOString(),
            modified: file.metadata.modified?.toISOString(),
          },
        };
        
        // Upsert to Qdrant
        await this.qdrantClient.upsert(config.qdrant.collectionName, {
          points: [point],
          wait: true,
        });
      }
      
      this.processedCount++;
      logger.debug({ file: relativePath, chunks: chunks.length }, 'Indexed file');
      
    } catch (error) {
      this.errorCount++;
      logger.error({ error, file: file.path }, 'Failed to index file');
    }
  }

  private splitIntoChunks(content: string, title: string) {
    const chunks: Array<{
      text: string;
      index: number;
      heading?: string;
      blockId?: string;
    }> = [];
    
    // Remove frontmatter
    const contentWithoutFrontmatter = content.replace(/^---\n[\s\S]*?\n---\n/, '');
    
    // Split by headings
    const sections = contentWithoutFrontmatter.split(/^(#{1,6}\s+.+)$/m);
    
    let currentHeading = title;
    let chunkIndex = 0;
    
    for (let i = 0; i < sections.length; i++) {
      const section = sections[i].trim();
      
      if (!section) continue;
      
      // Check if this is a heading
      if (/^#{1,6}\s+/.test(section)) {
        currentHeading = section.replace(/^#{1,6}\s+/, '').trim();
        continue;
      }
      
      // Check for block IDs (^block-id)
      const blockIdMatch = section.match(/\^([a-zA-Z0-9-]+)\s*$/);
      const blockId = blockIdMatch ? blockIdMatch[1] : undefined;
      
      // Remove block ID from content
      const cleanContent = blockId 
        ? section.replace(/\^[a-zA-Z0-9-]+\s*$/, '').trim()
        : section;
      
      if (cleanContent.length > 50) { // Minimum chunk size
        chunks.push({
          text: cleanContent,
          index: chunkIndex++,
          heading: currentHeading !== title ? currentHeading : undefined,
          blockId,
        });
      }
    }
    
    // If no chunks were created, index the whole content
    if (chunks.length === 0 && contentWithoutFrontmatter.trim().length > 0) {
      chunks.push({
        text: contentWithoutFrontmatter.trim(),
        index: 0,
      });
    }
    
    return chunks;
  }

  private async generateEmbedding(text: string): Promise<number[]> {
    // Check cache first
    const cacheKey = createHash('md5').update(text).digest('hex');
    if (this.embeddingCache.has(cacheKey)) {
      return this.embeddingCache.get(cacheKey)!;
    }
    
    try {
      const response = await axios.post(
        `${config.ollama.host}/api/embeddings`,
        {
          model: config.ollama.qwen3EmbeddingModel,
          prompt: text,
        },
        {
          timeout: 30000,
        }
      );
      
      const embedding = response.data.embedding;
      
      // Cache the embedding
      this.embeddingCache.set(cacheKey, embedding);
      
      return embedding;
    } catch (error) {
      logger.error({ error, text: text.substring(0, 50) }, 'Failed to generate embedding');
      throw error;
    }
  }

  private generateId(filePath: string, index: number): string | number {
    // Generate a numeric ID from the file path and index
    const hash = createHash('md5').update(`${filePath}:${index}`).digest();
    // Use first 8 bytes as unsigned integer (ensure it fits in 32-bit range for Qdrant)
    const id = hash.readUInt32BE() * 1000 + index; // Ensure unique per chunk
    return id;
  }
}

function extractMetadata(content: string, filename: string) {
  const metadata: any = {
    title: filename.replace('.md', ''),
  };
  
  // Extract frontmatter
  const frontmatterMatch = content.match(/^---\n([\s\S]*?)\n---/);
  if (frontmatterMatch) {
    const frontmatter = frontmatterMatch[1];
    
    // Extract tags
    const tagsMatch = frontmatter.match(/tags:\s*\[(.*?)\]/);
    if (tagsMatch) {
      metadata.tags = tagsMatch[1].split(',').map(t => t.trim());
    }
    
    // Extract title if present
    const titleMatch = frontmatter.match(/title:\s*(.+)/);
    if (titleMatch) {
      metadata.title = titleMatch[1].trim();
    }
  }
  
  return metadata;
}

// Main execution
async function main() {
  const vaultPath = config.obsidian.vaultPath;
  
  if (!vaultPath) {
    logger.error('Obsidian vault path not configured. Set OBSIDIAN_VAULT_PATH in .env');
    process.exit(1);
  }
  
  const indexer = new VaultIndexer();
  
  try {
    await indexer.init();
    await indexer.indexVault(vaultPath);
    
    logger.info('Indexing completed successfully!');
  } catch (error) {
    logger.error({ error }, 'Indexing failed');
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

export { VaultIndexer };