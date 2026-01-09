/**
 * Autonomous Document Processor
 * Qwen3-30B-A3B handles all document processing intelligently
 * No Claude initialization required - fully autonomous
 */

import { FSWatcher } from 'chokidar';
import { QdrantClient } from '@qdrant/js-client-rest';
import { createHash } from 'crypto';
import { EventEmitter } from 'events';
import pino from 'pino';
import { config } from '../config';

export interface SmartChunk {
  id: string;
  fileId: string;
  filePath: string;
  content: string;
  type: 'heading' | 'paragraph' | 'code' | 'list' | 'mixed';
  depth: number;
  parentContext: string;
  semanticWeight: number;
  metadata: {
    headings: string[];
    codeLanguage?: string;
    listType?: string;
    concepts: string[];
    entities: string[];
  };
  embeddings?: number[];
  backlinks: string[];
}

export interface IntelligentSplitDecision {
  strategy: 'semantic' | 'structural' | 'hybrid' | 'recursive-hybrid';
  reasoning: string;
  parameters: {
    maxChunkSize: number;
    overlapSize: number;
    semanticBoundaries: boolean;
    preserveContext: boolean;
    recursionDepth?: number;
  };
}

export class AutonomousDocumentProcessor extends EventEmitter {
  private watcher?: FSWatcher;
  private qdrantClient: QdrantClient;
  private processingQueue: Map<string, Promise<void>> = new Map();
  private logger = pino({ name: 'autonomous-processor' });
  private bayPath: string; // The 'sort pile' or 'junk drawer'

  constructor(
    private vaultPath: string,
    bayPath?: string
  ) {
    super();
    this.bayPath = bayPath || `${vaultPath}/_bay`;
    this.qdrantClient = new QdrantClient({
      url: config.qdrant.url,
      apiKey: config.qdrant.apiKey,
    });
  }

  async startAutonomousProcessing() {
    this.logger.info('🤖 Starting autonomous document processing with Qwen3-30B');
    
    // Set up file watcher for real-time ingestion
    const { default: chokidar } = await import('chokidar');
    
    this.watcher = chokidar.watch(['**/*.md', '**/*.txt'], {
      cwd: this.vaultPath,
      ignored: /(^|[\/\\])\../, // ignore dotfiles
      persistent: true,
      awaitWriteFinish: {
        stabilityThreshold: 2000,
        pollInterval: 100
      }
    });

    // Process existing files
    this.watcher
      .on('add', path => this.processDocument(path, 'add'))
      .on('change', path => this.processDocument(path, 'update'))
      .on('unlink', path => this.removeDocument(path))
      .on('ready', () => {
        this.logger.info('📚 Initial scan complete. Watching for changes...');
        this.emit('ready');
      });

    // Special watcher for the bay (junk drawer)
    if (this.bayPath !== `${this.vaultPath}/_bay`) {
      const bayWatcher = chokidar.watch(['**/*'], {
        cwd: this.bayPath,
        persistent: true
      });
      
      bayWatcher.on('add', path => this.processBayDocument(path));
    }
  }

  private async processDocument(relativePath: string, action: 'add' | 'update') {
    const fullPath = `${this.vaultPath}/${relativePath}`;
    
    // Prevent concurrent processing of same file
    if (this.processingQueue.has(fullPath)) {
      await this.processingQueue.get(fullPath);
    }

    const processingPromise = this.intelligentProcess(fullPath, relativePath, action);
    this.processingQueue.set(fullPath, processingPromise);

    try {
      await processingPromise;
    } finally {
      this.processingQueue.delete(fullPath);
    }
  }

  private async intelligentProcess(fullPath: string, relativePath: string, action: string) {
    this.logger.info({ path: relativePath, action }, '🧠 Qwen3-30B processing document');

    const { readFile } = await import('fs/promises');
    const content = await readFile(fullPath, 'utf-8');
    
    // Step 1: Qwen3-30B analyzes the document and decides splitting strategy
    const splitDecision = await this.qwen3DecideSplitStrategy(content, relativePath);
    
    this.logger.info({ 
      strategy: splitDecision.strategy, 
      reasoning: splitDecision.reasoning 
    }, '📊 Split strategy determined');

    // Step 2: Execute intelligent splitting
    const chunks = await this.executeIntelligentSplit(content, splitDecision, relativePath);
    
    // Step 3: Generate embeddings for each chunk with context
    const enrichedChunks = await this.generateContextualEmbeddings(chunks, fullPath);
    
    // Step 4: Analyze relationships and create backlinks
    const withBacklinks = await this.qwen3AnalyzeRelationships(enrichedChunks);
    
    // Step 5: Store in Qdrant with file references
    await this.storeChunksWithReferences(withBacklinks, relativePath);
    
    // Step 6: Update backlinks in related documents
    await this.updateBacklinksInVault(withBacklinks);
    
    this.emit('document:processed', {
      path: relativePath,
      chunks: withBacklinks.length,
      strategy: splitDecision.strategy
    });
  }

  private async qwen3DecideSplitStrategy(
    content: string, 
    filePath: string
  ): Promise<IntelligentSplitDecision> {
    // Use Qwen3-30B thinking mode to analyze document structure
    const analysis = await this.callQwen3({
      model: 'qwen3:30b-a3b',
      prompt: `Analyze this document and decide the best chunking strategy.
      
File: ${filePath}
Content length: ${content.length} characters
First 1000 chars: ${content.substring(0, 1000)}...

Decide between:
1. semantic - Split by meaning and concepts
2. structural - Split by markdown structure (headings, lists)
3. hybrid - Combine semantic and structural
4. recursive-hybrid - Multi-pass splitting with context preservation

Consider:
- Document type and structure
- Presence of code blocks
- Heading hierarchy
- List structures
- Conceptual boundaries
- Optimal chunk size for retrieval

Respond with JSON: { strategy, reasoning, parameters }`,
      temperature: 0.3, // Lower temp for consistent decisions
      format: 'json'
    });

    return JSON.parse(analysis);
  }

  private async executeIntelligentSplit(
    content: string,
    decision: IntelligentSplitDecision,
    filePath: string
  ): Promise<SmartChunk[]> {
    const fileId = createHash('md5').update(filePath).digest('hex');
    
    switch (decision.strategy) {
      case 'recursive-hybrid':
        return this.recursiveHybridSplit(content, decision.parameters, fileId, filePath);
      
      case 'hybrid':
        return this.hybridSplit(content, decision.parameters, fileId, filePath);
      
      case 'semantic':
        return this.semanticSplit(content, decision.parameters, fileId, filePath);
      
      case 'structural':
        return this.structuralSplit(content, decision.parameters, fileId, filePath);
      
      default:
        return this.hybridSplit(content, decision.parameters, fileId, filePath);
    }
  }

  private async recursiveHybridSplit(
    content: string,
    params: any,
    fileId: string,
    filePath: string,
    depth: number = 0
  ): Promise<SmartChunk[]> {
    // First pass: structural split
    const structuralChunks = this.structuralSplit(content, params, fileId, filePath);
    
    // Recursive pass: further split large chunks semantically
    const finalChunks: SmartChunk[] = [];
    
    for (const chunk of structuralChunks) {
      if (chunk.content.length > params.maxChunkSize && depth < (params.recursionDepth || 3)) {
        // Use Qwen3 to identify semantic boundaries within this chunk
        const subChunks = await this.semanticSplit(
          chunk.content, 
          { ...params, maxChunkSize: params.maxChunkSize / 2 },
          fileId,
          filePath,
          chunk.parentContext
        );
        finalChunks.push(...subChunks);
      } else {
        finalChunks.push(chunk);
      }
    }
    
    return finalChunks;
  }

  private async qwen3AnalyzeRelationships(
    chunks: SmartChunk[]
  ): Promise<SmartChunk[]> {
    // Use Qwen3-30B with ANN to find related documents
    const enhancedChunks = [];
    
    for (const chunk of chunks) {
      // Get approximate nearest neighbors
      const nearestNeighbors = await this.findNearestNeighbors(chunk.embeddings!, 20);
      
      // Use Qwen3 thinking to determine true relationships
      const relationships = await this.callQwen3({
        model: 'qwen3:30b-a3b',
        prompt: `Analyze relationships between this content and potential matches.
        
Current chunk:
${chunk.content}

Concepts: ${chunk.metadata.concepts.join(', ')}
Entities: ${chunk.metadata.entities.join(', ')}

Potential related documents (from ANN search):
${nearestNeighbors.map(nn => `- ${nn.filePath}: ${nn.preview}`).join('\n')}

Determine which documents should have backlinks based on:
1. Conceptual relationship strength
2. Shared entities or topics
3. Logical dependencies
4. Complementary information

Return JSON: { backlinks: [{ path, reason, strength }] }`,
        temperature: 0.4,
        format: 'json'
      });
      
      const backlinkData = JSON.parse(relationships);
      chunk.backlinks = backlinkData.backlinks
        .filter((bl: any) => bl.strength > 0.7)
        .map((bl: any) => bl.path);
      
      enhancedChunks.push(chunk);
    }
    
    return enhancedChunks;
  }

  private async processBayDocument(relativePath: string) {
    // Special handling for documents in the 'bay' (unsorted pile)
    const fullPath = `${this.bayPath}/${relativePath}`;
    
    this.logger.info({ path: relativePath }, '🗑️ Processing bay document with extra intelligence');
    
    const { readFile } = await import('fs/promises');
    const content = await readFile(fullPath, 'utf-8');
    
    // Use Qwen3 to understand and categorize the document
    const categorization = await this.callQwen3({
      model: 'qwen3:30b-a3b',
      prompt: `This document is in the 'bay' (unsorted pile). Analyze it deeply.
      
Content: ${content}
      
Determine:
1. What type of document this is
2. Main topics and concepts
3. Suggested location in the vault (folder structure)
4. Related existing documents
5. Quality and completeness assessment
6. Whether it should be split or kept whole

Think carefully about where this belongs in the knowledge system.

Return JSON with your analysis and recommendations.`,
      temperature: 0.5,
      format: 'json'
    });
    
    const analysis = JSON.parse(categorization);
    
    // Process with enhanced metadata
    await this.intelligentProcess(fullPath, relativePath, 'bay-import');
    
    // Emit suggestion for organization
    this.emit('bay:suggestion', {
      path: relativePath,
      analysis,
      suggestedPath: analysis.suggestedLocation
    });
  }

  private async updateBacklinksInVault(chunks: SmartChunk[]) {
    // Group backlinks by target file
    const backlinksByFile = new Map<string, string[]>();
    
    for (const chunk of chunks) {
      for (const backlink of chunk.backlinks) {
        if (!backlinksByFile.has(backlink)) {
          backlinksByFile.set(backlink, []);
        }
        backlinksByFile.get(backlink)!.push(chunk.filePath);
      }
    }
    
    // Update each file with its backlinks
    for (const [targetFile, sources] of backlinksByFile) {
      await this.addBacklinksToFile(targetFile, sources);
    }
  }

  private async addBacklinksToFile(filePath: string, sources: string[]) {
    const { readFile, writeFile } = await import('fs/promises');
    const fullPath = `${this.vaultPath}/${filePath}`;
    
    try {
      let content = await readFile(fullPath, 'utf-8');
      
      // Check if backlinks section exists
      if (!content.includes('## Backlinks')) {
        content += '\n\n## Backlinks\n\n';
      }
      
      // Add new backlinks
      const backlinksSection = sources
        .map(source => `- [[${source.replace('.md', '')}]]`)
        .join('\n');
      
      content = content.replace(
        /## Backlinks\n+(?:- \[\[.*?\]\]\n)*/,
        `## Backlinks\n\n${backlinksSection}\n`
      );
      
      await writeFile(fullPath, content);
      
    } catch (error) {
      this.logger.error({ error, filePath }, 'Failed to update backlinks');
    }
  }

  private async storeChunksWithReferences(
    chunks: SmartChunk[],
    relativePath: string
  ) {
    const points = chunks.map(chunk => ({
      id: parseInt(createHash('md5').update(chunk.id).digest('hex').slice(0, 8), 16),
      vector: chunk.embeddings!,
      payload: {
        fileId: chunk.fileId,
        filePath: chunk.filePath,
        chunkId: chunk.id,
        content: chunk.content,
        type: chunk.type,
        depth: chunk.depth,
        parentContext: chunk.parentContext,
        semanticWeight: chunk.semanticWeight,
        metadata: chunk.metadata,
        backlinks: chunk.backlinks,
        indexed_at: new Date().toISOString()
      }
    }));
    
    await this.qdrantClient.upsert(config.qdrant.collectionName, {
      points,
      wait: true
    });
    
    this.logger.info({ 
      file: relativePath, 
      chunks: chunks.length 
    }, '✅ Stored chunks with file references');
  }

  // Helper methods for splitting strategies...
  private structuralSplit(content: string, params: any, fileId: string, filePath: string): SmartChunk[] {
    // Implementation of structural splitting by markdown elements
    // ... detailed implementation
    return [];
  }

  private async semanticSplit(
    content: string, 
    params: any, 
    fileId: string, 
    filePath: string,
    parentContext?: string
  ): Promise<SmartChunk[]> {
    // Use Qwen3 to identify semantic boundaries
    // ... detailed implementation
    return [];
  }

  private hybridSplit(content: string, params: any, fileId: string, filePath: string): SmartChunk[] {
    // Combine structural and semantic splitting
    // ... detailed implementation
    return [];
  }

  private async generateContextualEmbeddings(chunks: SmartChunk[], fullPath: string): Promise<SmartChunk[]> {
    // Generate embeddings with Qwen3-Embedding
    // ... detailed implementation
    return chunks;
  }

  private async findNearestNeighbors(embedding: number[], limit: number): Promise<any[]> {
    // ANN search in Qdrant
    // ... detailed implementation
    return [];
  }

  private async callQwen3(params: any): Promise<string> {
    // Call Qwen3 model via Ollama
    // ... detailed implementation
    return '';
  }

  private async removeDocument(relativePath: string) {
    // Remove document chunks from Qdrant
    // ... detailed implementation
  }

  async stop() {
    if (this.watcher) {
      await this.watcher.close();
    }
  }
}

// Export for use
export default AutonomousDocumentProcessor;