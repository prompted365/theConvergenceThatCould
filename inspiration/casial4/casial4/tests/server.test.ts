import { Qwen3MCPServer } from '../src/server';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';

jest.mock('@modelcontextprotocol/sdk/server/index.js');
jest.mock('@modelcontextprotocol/sdk/server/stdio.js');
jest.mock('@qdrant/js-client-rest');
jest.mock('redis');

// Mock metrics to avoid side effects
jest.mock('../src/utils/metrics', () => ({
  metrics: {
    track: jest.fn(),
    increment: jest.fn(),
    timer: jest.fn(() => ({ end: jest.fn(() => 100) }))
  }
}));

describe('Qwen3MCPServer', () => {
  let server: Qwen3MCPServer;
  let mockMCPServer: jest.Mocked<Server>;
  let mockTransport: jest.Mocked<StdioServerTransport>;
  let mockQdrantClient: any;
  let mockRedisClient: any;

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();
    
    // Mock QdrantClient
    mockQdrantClient = {
      getCollections: jest.fn().mockResolvedValue({ collections: [] }),
      getCollection: jest.fn().mockResolvedValue({ status: 'ok' }),
      createCollection: jest.fn().mockResolvedValue({ status: 'ok' }),
      search: jest.fn().mockResolvedValue([])
    };
    
    // Mock Redis client
    mockRedisClient = {
      connect: jest.fn().mockResolvedValue(undefined),
      ping: jest.fn().mockResolvedValue('PONG'),
      on: jest.fn(),
      quit: jest.fn().mockResolvedValue(undefined),
      disconnect: jest.fn().mockResolvedValue(undefined)
    };
    
    const { QdrantClient } = require('@qdrant/js-client-rest');
    const redis = require('redis');
    
    QdrantClient.mockImplementation(() => mockQdrantClient);
    redis.createClient.mockImplementation(() => mockRedisClient);
    
    // Create mock instances
    mockMCPServer = {
      connect: jest.fn(),
      close: jest.fn(),
      setRequestHandler: jest.fn(),
    } as any;

    mockTransport = {} as any;

    // Mock the Server constructor
    (Server as jest.MockedClass<typeof Server>).mockImplementation(() => mockMCPServer);
    (StdioServerTransport as jest.MockedClass<typeof StdioServerTransport>).mockImplementation(() => mockTransport);

    server = new Qwen3MCPServer();
  });

  describe('Server Initialization', () => {
    it('should initialize with correct MCP specification', () => {
      expect(server.specVersion).toBe('2025-06-18');
    });

    it('should have correct capabilities', () => {
      const capabilities = server.getCapabilities();
      
      expect(capabilities.tools).toBe(true);
      expect(capabilities.resources).toBe(true);
      expect(capabilities.prompts).toBe(true);
      expect(capabilities.sampling).toBe(false); // Server can't receive sampling
      expect(capabilities.structuredOutput).toBe(true);
      expect(capabilities.authorization).toBe(true);
    });

    it('should initialize YaRN configuration', () => {
      const yarnConfig = server.getYarnConfig();
      
      expect(yarnConfig.enabled).toBe(true);
      expect(yarnConfig.factor).toBe(8.0);
      expect(yarnConfig.original_max_position_embeddings).toBe(32768);
    });
  });

  describe('Tool Registration', () => {
    it('should register semantic_search tool', async () => {
      await server.start();
      
      const tools = server.getRegisteredTools();
      expect(tools).toHaveProperty('semantic_search');
      
      const semanticSearchTool = tools.semantic_search;
      expect(semanticSearchTool.description).toBe('Semantic search with Qwen3-Embedding');
      expect(semanticSearchTool.inputSchema).toBeDefined();
      expect(semanticSearchTool.outputSchema).toBeDefined();
    });

    it('should have correct semantic_search input schema', async () => {
      await server.start();
      
      const tools = server.getRegisteredTools();
      const inputSchema = tools.semantic_search.inputSchema;
      
      expect(inputSchema.type).toBe('object');
      expect(inputSchema.properties.query).toEqual({ type: 'string' });
      expect(inputSchema.properties.limit).toEqual({ 
        type: 'integer', 
        default: 10 
      });
      expect(inputSchema.properties.dimensions).toEqual({ 
        type: 'integer',
        enum: [512, 1024, 2048, 4096]
      });
      expect(inputSchema.required).toEqual(['query']);
    });
  });

  describe('Request Handling', () => {
    beforeEach(async () => {
      await server.start();
    });

    it('should handle tool execution requests', async () => {
      const mockRequest = {
        method: 'tools/call',
        params: {
          name: 'semantic_search',
          arguments: {
            query: 'test query',
            limit: 5
          }
        }
      };

      const mockResults = {
        results: [
          { id: '1', score: 0.9, content: 'Test result' }
        ]
      };

      // Mock the tool execution
      jest.spyOn(server as any, 'executeToolCall').mockResolvedValue(mockResults);

      const response = await server.handleRequest(mockRequest);
      
      expect(response).toEqual({
        content: [{
          type: 'text',
          text: JSON.stringify(mockResults, null, 2)
        }]
      });
    });

    it('should handle list tools request', async () => {
      const mockRequest = {
        method: 'tools/list',
        params: {}
      };

      const response = await server.handleRequest(mockRequest);
      
      expect(response.tools).toBeInstanceOf(Array);
      expect(response.tools.length).toBeGreaterThan(0);
      expect(response.tools[0]).toHaveProperty('name');
      expect(response.tools[0]).toHaveProperty('description');
      expect(response.tools[0]).toHaveProperty('inputSchema');
    });

    it('should handle invalid tool name', async () => {
      const mockRequest = {
        method: 'tools/call',
        params: {
          name: 'invalid_tool',
          arguments: {}
        }
      };

      await expect(server.handleRequest(mockRequest))
        .rejects.toThrow('Tool not found: invalid_tool');
    });

    it('should validate tool arguments', async () => {
      const mockRequest = {
        method: 'tools/call',
        params: {
          name: 'semantic_search',
          arguments: {
            // Missing required 'query' field
            limit: 5
          }
        }
      };

      await expect(server.handleRequest(mockRequest))
        .rejects.toThrow(/validation/i);
    });
  });

  describe('Connection Management', () => {
    it('should connect to Qdrant on start', async () => {
      const QdrantClient = require('@qdrant/js-client-rest').QdrantClient;
      const mockQdrantInstance = {
        getCollections: jest.fn().mockResolvedValue({ collections: [] }),
        createCollection: jest.fn().mockResolvedValue(true)
      };
      QdrantClient.mockImplementation(() => mockQdrantInstance);

      await server.start();

      expect(mockQdrantInstance.getCollections).toHaveBeenCalled();
    });

    it('should connect to Redis on start', async () => {
      const redis = require('redis');
      const mockRedisClient = {
        connect: jest.fn().mockResolvedValue(undefined),
        on: jest.fn(),
        ping: jest.fn().mockResolvedValue('PONG')
      };
      redis.createClient = jest.fn().mockReturnValue(mockRedisClient);

      await server.start();

      expect(mockRedisClient.connect).toHaveBeenCalled();
    });

    it('should create Qdrant collection if not exists', async () => {
      const QdrantClient = require('@qdrant/js-client-rest').QdrantClient;
      const mockQdrantInstance = {
        getCollections: jest.fn().mockResolvedValue({ collections: [] }),
        createCollection: jest.fn().mockResolvedValue(true)
      };
      QdrantClient.mockImplementation(() => mockQdrantInstance);

      await server.start();

      expect(mockQdrantInstance.createCollection).toHaveBeenCalledWith(
        'test_qwen3_embeddings',
        expect.objectContaining({
          vectors: expect.objectContaining({
            size: 2048,
            distance: 'Cosine'
          })
        })
      );
    });

    it('should handle connection errors gracefully', async () => {
      const QdrantClient = require('@qdrant/js-client-rest').QdrantClient;
      QdrantClient.mockImplementation(() => {
        throw new Error('Connection failed');
      });

      await expect(server.start()).rejects.toThrow('Failed to initialize server');
    });
  });

  describe('Server Lifecycle', () => {
    it('should start server successfully', async () => {
      await server.start();
      
      expect(mockMCPServer.connect).toHaveBeenCalledWith(mockTransport);
      expect(server.isRunning()).toBe(true);
    });

    it('should stop server gracefully', async () => {
      await server.start();
      await server.stop();

      expect(mockMCPServer.close).toHaveBeenCalled();
      expect(server.isRunning()).toBe(false);
    });

    it('should clean up resources on stop', async () => {
      const redis = require('redis');
      const mockRedisClient = {
        connect: jest.fn().mockResolvedValue(undefined),
        disconnect: jest.fn().mockResolvedValue(undefined),
        on: jest.fn(),
        ping: jest.fn().mockResolvedValue('PONG')
      };
      redis.createClient = jest.fn().mockReturnValue(mockRedisClient);

      await server.start();
      await server.stop();

      expect(mockRedisClient.disconnect).toHaveBeenCalled();
    });
  });

  describe('Error Handling', () => {
    it('should handle request timeout', async () => {
      jest.useFakeTimers();
      
      await server.start();

      const mockRequest = {
        method: 'tools/call',
        params: {
          name: 'semantic_search',
          arguments: { query: 'test' }
        }
      };

      // Mock slow execution
      jest.spyOn(server as any, 'executeToolCall').mockImplementation(() => {
        return new Promise((resolve) => {
          setTimeout(() => resolve({ results: [] }), 60000);
        });
      });

      const responsePromise = server.handleRequest(mockRequest);
      jest.advanceTimersByTime(30000); // Default timeout

      await expect(responsePromise).rejects.toThrow('Request timeout');

      jest.useRealTimers();
    });

    it('should log errors appropriately', async () => {
      const mockLogger = {
        error: jest.fn(),
        warn: jest.fn(),
        info: jest.fn(),
        debug: jest.fn(),
        fatal: jest.fn(),
        trace: jest.fn(),
        silent: jest.fn(),
        level: 'info' as const
      } as any;
      server.setLogger(mockLogger);

      const error = new Error('Test error');
      await server.handleError(error);

      expect(mockLogger.error).toHaveBeenCalledWith(
        expect.objectContaining({
          msg: 'Server error',
          error: error.message
        })
      );
    });
  });

  describe('Performance Monitoring', () => {
    it('should track request metrics', async () => {
      await server.start();

      const mockRequest = {
        method: 'tools/list',
        params: {}
      };

      await server.handleRequest(mockRequest);
      
      // Wait a tick for metrics to update
      await new Promise(resolve => setImmediate(resolve));
      
      const metrics = server.getMetrics();
      expect(metrics.totalRequests).toBe(1);
      expect(metrics.latencies.length).toBeGreaterThan(0);
      
      // Check that average latency is calculated
      if (metrics.latencies.length > 0) {
        expect(metrics.averageLatency).toBeGreaterThanOrEqual(0);
      }
    });

    it('should respect concurrent request limits', async () => {
      await server.start();

      const requests = Array(100).fill(null).map(() => ({
        method: 'tools/list',
        params: {}
      }));

      const responses = await Promise.allSettled(
        requests.map(req => server.handleRequest(req))
      );

      const rejected = responses.filter(r => r.status === 'rejected');
      expect(rejected.length).toBeGreaterThan(0);
      expect(rejected[0].reason.message).toContain('concurrent request limit');
    });
  });
});