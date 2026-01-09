import { QdrantClient } from '@qdrant/js-client-rest';
import axios from 'axios';
import { z } from 'zod';
import { config } from '../config';
import pino from 'pino';
import { metrics } from '../utils/metrics';
import { ObsidianUriBuilder, extractVaultPath } from '../utils/obsidian-uri';

// Input validation schema
const inputSchema = z.object({
  query: z.string().min(1, 'Query cannot be empty'),
  limit: z.number().int().positive().default(10),
  dimensions: z.enum(['512', '1024', '2048', '4096']).default('2048'),
  filters: z.record(z.any()).optional(),
});

// Output schema for MCP
const outputSchemaDefinition = {
  type: 'object',
  properties: {
    results: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          score: { type: 'number' },
          content: { type: 'string' },
          filePath: { type: 'string' },
          obsidianUri: { type: 'string' },
          heading: { type: 'string', nullable: true },
          blockId: { type: 'string', nullable: true },
        },
      },
    },
    metadata: {
      type: 'object',
      properties: {
        cost: { type: 'number' },
        latency: { type: 'number' },
        embeddingTime: { type: 'number' },
        searchTime: { type: 'number' },
      },
    },
  },
} as const;

export interface SearchResult {
  id: string;
  score: number;
  content: string;
  filePath?: string;
  obsidianUri?: string;
  heading?: string;
  blockId?: string;
}

export interface SearchResponse {
  results: SearchResult[];
  metadata?: {
    cost: number;
    latency: number;
    embeddingTime: number;
    searchTime: number;
  };
}

export class SemanticSearchTool {
  private logger = pino({ level: config.logLevel });
  private embeddingCostPerCall = 0.00001;
  private searchCostPerCall = 0.000005;
  private obsidianUriBuilder: ObsidianUriBuilder;

  constructor(private qdrantClient: QdrantClient) {
    this.obsidianUriBuilder = new ObsidianUriBuilder(config.obsidian.vaultName);
  }

  getToolDefinition() {
    return {
      name: 'semantic_search',
      description: 'Semantic search with Qwen3-Embedding',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string' },
          limit: { type: 'integer', default: 10 },
          dimensions: { 
            type: 'integer', 
            enum: [512, 1024, 2048, 4096] 
          },
          filters: { type: 'object' },
        },
        required: ['query'],
      },
      outputSchema: outputSchemaDefinition,
    };
  }

  async execute(params: unknown): Promise<SearchResponse> {
    const timer = metrics.timer();
    const startTime = Date.now();
    
    try {
      metrics.increment('request.count');
      
      // Validate input
      const validatedParams = inputSchema.parse(params);
      const { query, limit, dimensions, filters } = validatedParams;
      const dimensionNum = parseInt(dimensions, 10);

      this.logger.debug({ query, limit, dimensions }, 'Executing semantic search');

      // Generate embedding
      const embeddingStart = Date.now();
      const embedding = await this.generateEmbedding(query, dimensionNum);
      const embeddingTime = Date.now() - embeddingStart;
      metrics.track('embedding.generation_time', embeddingTime);

      // Build search parameters
      const searchParams: any = {
        vector: embedding,
        limit,
        with_payload: true,
        score_threshold: 0.7,
      };

      // Add filters if provided
      if (filters) {
        searchParams.filter = {
          must: Object.entries(filters).map(([key, value]) => ({
            key,
            match: { value },
          })),
        };
      }

      // Perform search
      const searchStart = Date.now();
      const searchResponse = await this.qdrantClient.search(
        config.qdrant.collectionName,
        searchParams
      );
      const searchTime = Date.now() - searchStart;
      metrics.track('search.query_time', searchTime);

      // Process results
      const results: SearchResult[] = (searchResponse as any[]).map((hit: any) => {
        const result: SearchResult = {
          id: hit.id,
          score: hit.score,
          content: hit.payload?.content || '',
        };

        // Add file path if available
        if (hit.payload?.filePath) {
          result.filePath = hit.payload.filePath;
          
          // Generate Obsidian URI
          try {
            let relativePath = hit.payload.filePath;
            
            // If vault path is configured, extract relative path
            if (config.obsidian.vaultPath && hit.payload.filePath.startsWith(config.obsidian.vaultPath)) {
              relativePath = extractVaultPath(hit.payload.filePath, config.obsidian.vaultPath);
            }
            
            // Create Obsidian URI
            // Note: blockId takes precedence over heading if both are present
            result.obsidianUri = this.obsidianUriBuilder.open(
              relativePath,
              hit.payload?.blockId ? undefined : hit.payload?.heading,
              hit.payload?.blockId
            );
            
            // Include heading and block references if available
            if (hit.payload?.heading) {
              result.heading = hit.payload.heading;
            }
            if (hit.payload?.blockId) {
              result.blockId = hit.payload.blockId;
            }
          } catch (error) {
            this.logger.warn({ error, filePath: hit.payload.filePath }, 'Failed to generate Obsidian URI');
          }
        }

        return result;
      });

      // Calculate costs
      const totalCost = this.embeddingCostPerCall + this.searchCostPerCall;
      const latency = timer.end();
      
      metrics.track('request.cost', totalCost);
      metrics.track('request.latency', latency);

      // Check if cost optimization is needed
      if (config.costTracking.enableOptimization && totalCost > config.costTracking.targetCostPerRetrieval) {
        this.logger.warn({ totalCost, target: config.costTracking.targetCostPerRetrieval }, 
          'Cost exceeds target, optimization may be needed');
      }

      return {
        results,
        metadata: {
          cost: totalCost,
          latency,
          embeddingTime,
          searchTime,
        },
      };
    } catch (error) {
      metrics.increment('request.error');
      this.logger.error({ error }, 'Semantic search failed');
      if (error instanceof z.ZodError) {
        throw new Error(`Validation error: ${error.errors.map(e => e.message).join(', ')}`);
      }
      throw new Error(`Failed to perform semantic search: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async generateEmbedding(text: string, dimensions: number): Promise<number[]> {
    try {
      const response = await axios.post(
        `${config.ollama.host}/api/embeddings`,
        {
          model: config.ollama.qwen3EmbeddingModel,
          prompt: text,
        },
        {
          timeout: config.performance.requestTimeoutMs,
        }
      );

      const embedding = response.data.embedding;
      
      // For now, Qwen3 embedding always returns 4096 dimensions
      // If different dimension requested, we'll need to handle it differently
      if (!Array.isArray(embedding)) {
        throw new Error(`Invalid embedding response`);
      }
      
      // Log warning if dimension mismatch
      if (embedding.length !== dimensions && dimensions !== 4096) {
        this.logger.warn(`Dimension mismatch: requested ${dimensions}, got ${embedding.length}. Using full embedding.`);
      }

      return embedding;
    } catch (error) {
      this.logger.error({ error, text: text.substring(0, 50) }, 'Failed to generate embedding');
      throw new Error(`Failed to generate embedding: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
}