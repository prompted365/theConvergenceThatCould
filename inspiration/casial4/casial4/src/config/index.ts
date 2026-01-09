import dotenv from 'dotenv';
import { z } from 'zod';
import path from 'path';

// Load environment variables
dotenv.config({ path: path.join(process.cwd(), '.env') });

// Configuration schema
const configSchema = z.object({
  // Server Configuration
  nodeEnv: z.enum(['development', 'test', 'production']).default('development'),
  port: z.number().int().positive().default(3000),
  logLevel: z.enum(['debug', 'info', 'warn', 'error', 'silent']).default('info'),
  
  // Redis Configuration (for context mesh)
  redis: z.object({
    host: z.string().default('localhost'),
    port: z.number().int().positive().default(6379),
    password: z.string().optional(),
    encryptionKey: z.string().min(32).optional(),
  }),
  
  // Qdrant Configuration (for vector storage)
  qdrant: z.object({
    url: z.string().url().default('http://localhost:6333'),
    apiKey: z.string().optional(),
    collectionName: z.string().default('qwen3_embeddings'),
  }),
  
  // Ollama Configuration (for Qwen3)
  ollama: z.object({
    host: z.string().url().default('http://localhost:11434'),
    qwen3Model: z.string().default('qwen3:30b-a3b'),
    qwen3EmbeddingModel: z.string().default('qwen3-embedding:8b'),
  }),
  
  // YaRN Configuration
  yarn: z.object({
    enabled: z.boolean().default(true),
    factor: z.number().default(8.0),
    maxPositionEmbeddings: z.number().int().default(32768),
  }),
  
  // Claude API (for sampling fallback)
  anthropic: z.object({
    apiKey: z.string().optional(),
  }),
  
  // Performance Settings
  performance: z.object({
    maxConcurrentRequests: z.number().int().positive().default(50),
    requestTimeoutMs: z.number().int().positive().default(30000),
    embeddingBatchSize: z.number().int().positive().default(32),
    embeddingDimensions: z.number().int().default(2048),
  }),
  
  // Cost Tracking
  costTracking: z.object({
    targetCostPerRetrieval: z.number().positive().default(0.001),
    enableOptimization: z.boolean().default(true),
  }),
  
  // Obsidian Configuration
  obsidian: z.object({
    vaultName: z.string().default('Obsidian'),
    vaultPath: z.string().optional(),
  }),
});

// Parse and validate configuration
function loadConfig() {
  const rawConfig = {
    nodeEnv: process.env.NODE_ENV,
    port: parseInt(process.env.PORT || '3000', 10),
    logLevel: process.env.LOG_LEVEL,
    
    redis: {
      host: process.env.REDIS_HOST,
      port: parseInt(process.env.REDIS_PORT || '6379', 10),
      password: process.env.REDIS_PASSWORD,
      encryptionKey: process.env.CONTEXT_ENCRYPTION_KEY,
    },
    
    qdrant: {
      url: process.env.QDRANT_URL,
      apiKey: process.env.QDRANT_API_KEY,
      collectionName: process.env.QDRANT_COLLECTION_NAME,
    },
    
    ollama: {
      host: process.env.OLLAMA_HOST,
      qwen3Model: process.env.QWEN3_MODEL,
      qwen3EmbeddingModel: process.env.QWEN3_EMBEDDING_MODEL,
    },
    
    yarn: {
      enabled: process.env.YARN_ENABLED === 'true',
      factor: parseFloat(process.env.YARN_FACTOR || '8.0'),
      maxPositionEmbeddings: parseInt(process.env.YARN_MAX_POSITION_EMBEDDINGS || '32768', 10),
    },
    
    anthropic: {
      apiKey: process.env.ANTHROPIC_API_KEY,
    },
    
    performance: {
      maxConcurrentRequests: parseInt(process.env.MAX_CONCURRENT_REQUESTS || '50', 10),
      requestTimeoutMs: parseInt(process.env.REQUEST_TIMEOUT_MS || '30000', 10),
      embeddingBatchSize: parseInt(process.env.EMBEDDING_BATCH_SIZE || '32', 10),
      embeddingDimensions: parseInt(process.env.EMBEDDING_DIMENSIONS || '2048', 10),
    },
    
    costTracking: {
      targetCostPerRetrieval: parseFloat(process.env.TARGET_COST_PER_RETRIEVAL || '0.001'),
      enableOptimization: process.env.ENABLE_COST_OPTIMIZATION === 'true',
    },
    
    obsidian: {
      vaultName: process.env.OBSIDIAN_VAULT_NAME,
      vaultPath: process.env.OBSIDIAN_VAULT_PATH,
    },
  };

  try {
    return configSchema.parse(rawConfig);
  } catch (error) {
    if (error instanceof z.ZodError) {
      console.error('Configuration validation failed:', error.errors);
      throw new Error(`Invalid configuration: ${error.errors.map(e => e.message).join(', ')}`);
    }
    throw error;
  }
}

// Export configuration
export const config = loadConfig();

// Type export for TypeScript
export type Config = z.infer<typeof configSchema>;