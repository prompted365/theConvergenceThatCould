import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ErrorCode,
  ListToolsRequestSchema,
  McpError,
} from '@modelcontextprotocol/sdk/types.js';
import { QdrantClient } from '@qdrant/js-client-rest';
import { createClient as createRedisClient, RedisClientType } from 'redis';
import pino from 'pino';
import { config } from './config';
import { SemanticSearchTool } from './tools/semantic-search';
import { CreateNoteTool } from './tools/create-note';
import { QOrchestrator } from './tools/q-orchestrator';

interface ServerCapabilities {
  tools: boolean;
  resources: boolean;
  prompts: boolean;
  sampling: boolean;
  structuredOutput: boolean;
  authorization: boolean;
}

interface YarnConfig {
  enabled: boolean;
  factor: number;
  original_max_position_embeddings: number;
}

interface RequestMetrics {
  totalRequests: number;
  averageLatency: number;
  latencies: number[];
}

export class Qwen3MCPServer {
  public readonly specVersion = '2025-06-18';
  private server?: Server;
  private transport?: StdioServerTransport;
  private qdrantClient?: QdrantClient;
  private redisClient?: RedisClientType;
  private semanticSearchTool?: SemanticSearchTool;
  private createNoteTool?: CreateNoteTool;
  private qOrchestrator?: QOrchestrator;
  private logger: pino.Logger;
  private running = false;
  private activeRequests = 0;
  private metrics: RequestMetrics = {
    totalRequests: 0,
    averageLatency: 0,
    latencies: [],
  };

  private capabilities = {
    tools: {},
    resources: {},
    prompts: {},
    sampling: false, // Server can't receive sampling
  };

  private yarnConfig: YarnConfig = {
    enabled: config.yarn.enabled,
    factor: config.yarn.factor,
    original_max_position_embeddings: config.yarn.maxPositionEmbeddings,
  };

  constructor() {
    this.logger = pino({
      level: config.logLevel,
      transport: config.nodeEnv === 'development' ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
        },
      } : undefined,
    });
  }

  getCapabilities(): ServerCapabilities {
    return { 
      tools: true,
      resources: true,
      prompts: true,
      sampling: false,
      structuredOutput: true,
      authorization: true
    };
  }

  getYarnConfig(): YarnConfig {
    return { ...this.yarnConfig };
  }

  getRegisteredTools() {
    if (!this.semanticSearchTool || !this.createNoteTool || !this.qOrchestrator) {
      throw new Error('Server not started');
    }
    
    return {
      semantic_search: this.semanticSearchTool.getToolDefinition(),
      create_note: this.createNoteTool.getToolDefinition(),
      q_orchestrator: QOrchestrator.tool,
    };
  }

  async start() {
    try {
      this.logger.info('Starting Qwen3 MCP Server...');

      // Initialize Qdrant client
      await this.initializeQdrant();

      // Initialize Redis client
      await this.initializeRedis();

      // Initialize tools
      this.semanticSearchTool = new SemanticSearchTool(this.qdrantClient!);
      this.createNoteTool = new CreateNoteTool();
      this.qOrchestrator = new QOrchestrator();

      // Create MCP server
      this.transport = new StdioServerTransport();
      this.server = new Server(
        {
          name: 'qwen3-rag-orchestrator',
          version: '0.1.0',
        },
        {
          capabilities: this.capabilities,
        }
      );

      // Setup request handlers
      this.setupHandlers();

      // Connect transport
      await this.server.connect(this.transport);
      this.running = true;

      this.logger.info('Server started successfully');
    } catch (error) {
      this.logger.error({ error }, 'Failed to start server');
      throw new Error(`Failed to initialize server: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async stop() {
    this.logger.info('Stopping server...');
    
    if (this.server) {
      await this.server.close();
    }

    if (this.redisClient) {
      await this.redisClient.disconnect();
    }

    this.running = false;
    this.logger.info('Server stopped');
  }

  isRunning(): boolean {
    return this.running;
  }

  setLogger(logger: pino.Logger) {
    this.logger = logger;
  }

  async handleError(error: Error) {
    this.logger.error({
      msg: 'Server error',
      error: error.message,
      stack: error.stack,
    });
  }

  getMetrics(): RequestMetrics {
    return { ...this.metrics };
  }

  async handleRequest(request: any): Promise<any> {
    const startTime = Date.now();

    // Check concurrent request limit
    if (this.activeRequests >= config.performance.maxConcurrentRequests) {
      throw new Error(`Server concurrent request limit exceeded (${config.performance.maxConcurrentRequests})`);
    }

    this.activeRequests++;
    this.metrics.totalRequests++;

    try {
      // Add timeout wrapper
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Request timeout')), config.performance.requestTimeoutMs);
      });

      const result = await Promise.race([
        this.processRequest(request),
        timeoutPromise,
      ]);

      // Track latency
      const latency = Date.now() - startTime;
      this.metrics.latencies.push(latency);
      this.metrics.averageLatency = this.metrics.latencies.reduce((a, b) => a + b) / this.metrics.latencies.length;

      return result;
    } finally {
      this.activeRequests--;
    }
  }

  private async processRequest(request: any): Promise<any> {
    switch (request.method) {
      case 'tools/list':
        return this.handleListTools();
        
      case 'tools/call':
        return this.handleToolCall(request.params);
        
      default:
        throw new Error(`Unsupported method: ${request.method}`);
    }
  }

  private handleListTools() {
    const tools = this.getRegisteredTools();
    
    return {
      tools: Object.entries(tools).map(([name, definition]) => ({
        name,
        description: definition.description,
        inputSchema: definition.inputSchema,
      })),
    };
  }

  private async handleToolCall(params: any) {
    if (!params.name) {
      throw new Error('Tool name is required');
    }

    const validTools = ['semantic_search', 'create_note', 'q_orchestrator'];
    if (!validTools.includes(params.name)) {
      throw new Error(`Tool not found: ${params.name}`);
    }

    // Validate arguments
    try {
      const result = await this.executeToolCall(params.name, params.arguments);
      
      return {
        content: [{
          type: 'text',
          text: JSON.stringify(result, null, 2),
        }],
      };
    } catch (error) {
      if (error instanceof Error && error.message.includes('Validation error')) {
        throw new Error(`Tool validation failed: ${error.message}`);
      }
      throw error;
    }
  }

  private async executeToolCall(toolName: string, args: any): Promise<any> {
    switch (toolName) {
      case 'semantic_search':
        return this.semanticSearchTool!.execute(args);
      case 'create_note':
        return this.createNoteTool!.execute(args);
      case 'q_orchestrator':
        return this.qOrchestrator!.execute(args);
      default:
        throw new Error(`Tool not implemented: ${toolName}`);
    }
  }

  private async initializeQdrant() {
    this.logger.info('Initializing Qdrant connection...');
    
    this.qdrantClient = new QdrantClient({
      url: config.qdrant.url,
      apiKey: config.qdrant.apiKey,
    });

    // Check if collection exists
    const collections = await this.qdrantClient.getCollections();
    const collectionExists = collections.collections.some(
      c => c.name === config.qdrant.collectionName
    );

    if (!collectionExists) {
      this.logger.info(`Creating collection: ${config.qdrant.collectionName}`);
      await this.qdrantClient.createCollection(config.qdrant.collectionName, {
        vectors: {
          size: config.performance.embeddingDimensions,
          distance: 'Cosine',
        },
      });
    }

    this.logger.info('Qdrant initialized successfully');
  }

  private async initializeRedis() {
    this.logger.info('Initializing Redis connection...');
    
    this.redisClient = createRedisClient({
      socket: {
        host: config.redis.host,
        port: config.redis.port,
      },
      password: config.redis.password,
    });

    this.redisClient.on('error', (err) => {
      this.logger.error({ error: err }, 'Redis error');
    });

    await this.redisClient.connect();
    await this.redisClient.ping();

    this.logger.info('Redis initialized successfully');
  }

  private setupHandlers() {
    if (!this.server) return;

    // Handle list tools
    this.server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: Object.entries(this.getRegisteredTools()).map(([name, def]) => ({
        name,
        description: def.description,
        inputSchema: def.inputSchema,
      })),
    }));

    // Handle call tool
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        const result = await this.executeToolCall(name, args);
        return {
          content: [{
            type: 'text',
            text: JSON.stringify(result, null, 2),
          }],
        };
      } catch (error) {
        if (error instanceof Error) {
          throw new McpError(
            ErrorCode.InternalError,
            `Tool execution failed: ${error.message}`
          );
        }
        throw error;
      }
    });
  }
}

// Main entry point
if (require.main === module) {
  const server = new Qwen3MCPServer();
  
  server.start().catch((error) => {
    console.error('Failed to start server:', error);
    process.exit(1);
  });

  // Handle graceful shutdown
  process.on('SIGINT', async () => {
    console.log('\nShutting down server...');
    await server.stop();
    process.exit(0);
  });

  process.on('SIGTERM', async () => {
    await server.stop();
    process.exit(0);
  });
}