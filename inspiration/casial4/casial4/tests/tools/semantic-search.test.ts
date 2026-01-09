import { SemanticSearchTool } from '../../src/tools/semantic-search';
import { QdrantClient } from '@qdrant/js-client-rest';
import { 
  testEmbeddings, 
  testDocuments, 
  mockQdrantResponses, 
  mockOllamaResponses,
  costFixtures
} from '../fixtures/semantic-search.fixtures';

// Mock Qdrant client
jest.mock('@qdrant/js-client-rest');

// Mock Ollama
jest.mock('axios');

// Mock metrics to avoid side effects in tests
jest.mock('../../src/utils/metrics', () => ({
  metrics: {
    track: jest.fn(),
    increment: jest.fn(),
    timer: jest.fn(() => ({ end: jest.fn(() => 100) }))
  }
}));

// Mock config to provide Obsidian settings
jest.mock('../../src/config', () => ({
  config: {
    logLevel: 'info',
    qdrant: { collectionName: 'test_qwen3_embeddings' },
    ollama: {
      host: 'http://localhost:11434',
      qwen3EmbeddingModel: 'qwen3-embedding:8b'
    },
    performance: { requestTimeoutMs: 5000 },
    costTracking: {
      enableOptimization: false,
      targetCostPerRetrieval: 0.001
    },
    obsidian: {
      vaultName: 'TestVault',
      vaultPath: '/Users/test/Obsidian'
    }
  }
}));

describe('SemanticSearchTool', () => {
  let semanticSearchTool: SemanticSearchTool;
  let mockQdrantClient: jest.Mocked<QdrantClient>;

  beforeEach(() => {
    mockQdrantClient = new QdrantClient({ url: 'http://localhost:6333' }) as jest.Mocked<QdrantClient>;
    semanticSearchTool = new SemanticSearchTool(mockQdrantClient);
  });

  describe('Tool Definition', () => {
    it('should have correct tool metadata', () => {
      const toolDef = semanticSearchTool.getToolDefinition();
      
      expect(toolDef.name).toBe('semantic_search');
      expect(toolDef.description).toBe('Semantic search with Qwen3-Embedding');
      expect(toolDef.inputSchema).toBeDefined();
      expect(toolDef.outputSchema).toBeDefined();
    });

    it('should have correct input schema', () => {
      const toolDef = semanticSearchTool.getToolDefinition();
      // Validate schema structure
      expect(toolDef.inputSchema.type).toBe('object');
      expect(toolDef.inputSchema.properties.query).toBeDefined();
      expect(toolDef.inputSchema.required).toContain('query');
    });

    it('should have correct output schema', () => {
      const toolDef = semanticSearchTool.getToolDefinition();
      
      expect(toolDef.outputSchema.type).toBe('object');
      expect(toolDef.outputSchema.properties.results).toBeDefined();
      expect(toolDef.outputSchema.properties.results.type).toBe('array');
    });
  });

  describe('Execute Search', () => {
    it('should perform semantic search with valid query', async () => {
      // Mock embedding generation
      const mockEmbedding = testEmbeddings.dimensions2048;
      jest.spyOn(semanticSearchTool as any, 'generateEmbedding')
        .mockResolvedValue(mockEmbedding);

      // Mock Qdrant search with fixtures
      mockQdrantClient.search = jest.fn().mockResolvedValue(
        mockQdrantResponses.success(testDocuments.slice(0, 2))
      );

      const result = await semanticSearchTool.execute({
        query: 'test query',
        limit: 10,
        dimensions: '2048'
      });

      expect(result.results).toHaveLength(2);
      expect(result.results[0].score).toBe(0.95);
      expect(result.results[0].content).toContain('Introduction to Machine Learning');
      expect(result.results[0].filePath).toBe('/Users/test/Obsidian/AI/machine-learning-intro.md');
      expect(result.results[0].obsidianUri).toBe('obsidian://open?vault=TestVault&file=AI%2Fmachine-learning-intro#Introduction');
      expect(result.results[0].heading).toBe('Introduction');
      expect(mockQdrantClient.search).toHaveBeenCalledWith('test_qwen3_embeddings', {
        vector: mockEmbedding,
        limit: 10,
        with_payload: true,
        score_threshold: 0.7
      });
    });

    it('should handle empty results', async () => {
      jest.spyOn(semanticSearchTool as any, 'generateEmbedding')
        .mockResolvedValue(testEmbeddings.dimensions2048);

      mockQdrantClient.search = jest.fn().mockResolvedValue(
        mockQdrantResponses.empty()
      );

      const result = await semanticSearchTool.execute({
        query: 'no results query'
      });

      expect(result.results).toHaveLength(0);
    });

    it('should apply filters when provided', async () => {
      jest.spyOn(semanticSearchTool as any, 'generateEmbedding')
        .mockResolvedValue(testEmbeddings.dimensions2048);

      mockQdrantClient.search = jest.fn().mockImplementation((_collection, params) => {
        return mockQdrantResponses.filtered(params.filter);
      });

      const filters = { category: 'technical', date: '2024-01-01' };
      await semanticSearchTool.execute({
        query: 'test query',
        filters
      });

      expect(mockQdrantClient.search).toHaveBeenCalledWith(
        'test_qwen3_embeddings',
        expect.objectContaining({
          filter: {
            must: [
              { key: 'category', match: { value: 'technical' } },
              { key: 'date', match: { value: '2024-01-01' } }
            ]
          }
        })
      );
    });

    it('should handle different embedding dimensions', async () => {
      const mockEmbedding = testEmbeddings.dimensions1024;
      
      jest.spyOn(semanticSearchTool as any, 'generateEmbedding')
        .mockResolvedValue(mockEmbedding);

      mockQdrantClient.search = jest.fn().mockResolvedValue(
        mockQdrantResponses.empty()
      );

      await semanticSearchTool.execute({
        query: 'test query',
        dimensions: '1024'
      });

      expect(semanticSearchTool['generateEmbedding']).toHaveBeenCalledWith('test query', 1024);
    });

    it('should handle errors gracefully', async () => {
      jest.spyOn(semanticSearchTool as any, 'generateEmbedding')
        .mockRejectedValue(new Error('Embedding generation failed'));

      await expect(semanticSearchTool.execute({
        query: 'test query'
      })).rejects.toThrow('Failed to perform semantic search');
    });

    it('should validate input parameters', async () => {
      await expect(semanticSearchTool.execute({
        query: '', // Empty query
        limit: 10
      })).rejects.toThrow();

      await expect(semanticSearchTool.execute({
        query: 'test',
        limit: -1 // Invalid limit
      })).rejects.toThrow();

      await expect(semanticSearchTool.execute({
        query: 'test',
        dimensions: '3000' as any // Invalid dimensions
      })).rejects.toThrow();
    });
  });

  describe('Embedding Generation', () => {
    it('should generate embeddings via Ollama', async () => {
      const axios = require('axios');
      axios.post = jest.fn().mockResolvedValue(
        mockOllamaResponses.embedding(2048)
      );

      const embedding = await semanticSearchTool['generateEmbedding']('test text', 2048);

      expect(axios.post).toHaveBeenCalledWith(
        'http://localhost:11434/api/embeddings',
        {
          model: 'qwen3-embedding:8b',
          prompt: 'test text',
          options: {
            embedding_dimension: 2048
          }
        },
        {
          timeout: 5000
        }
      );
      expect(embedding).toHaveLength(2048);
    });

    it('should handle Ollama connection errors', async () => {
      const axios = require('axios');
      axios.post = jest.fn().mockRejectedValue(new Error('Connection refused'));

      await expect(
        semanticSearchTool['generateEmbedding']('test text', 2048)
      ).rejects.toThrow('Failed to generate embedding');
    });

    it('should validate embedding dimensions', async () => {
      const axios = require('axios');
      axios.post = jest.fn().mockResolvedValue(
        mockOllamaResponses.wrongDimensions(2048, 1024)
      );

      await expect(
        semanticSearchTool['generateEmbedding']('test text', 2048)
      ).rejects.toThrow('Embedding dimension mismatch');
    });
  });

  describe('Cost Tracking', () => {
    it('should track embedding generation costs', async () => {
      const axios = require('axios');
      axios.post = jest.fn().mockResolvedValue(
        mockOllamaResponses.embedding(2048)
      );

      mockQdrantClient.search = jest.fn().mockResolvedValue(
        mockQdrantResponses.empty()
      );

      const result = await semanticSearchTool.execute({
        query: 'test query'
      });

      expect(result.metadata).toBeDefined();
      expect(result.metadata!.cost).toBeDefined();
      expect(result.metadata!.cost).toBeCloseTo(costFixtures.totalCostPerRequest, 10);
      expect(result.metadata!.cost).toBeLessThan(costFixtures.targetCost);
    });
  });

  describe('Obsidian URI Generation', () => {
    it('should generate Obsidian URIs with heading references', async () => {
      jest.spyOn(semanticSearchTool as any, 'generateEmbedding')
        .mockResolvedValue(testEmbeddings.dimensions2048);

      mockQdrantClient.search = jest.fn().mockResolvedValue(
        [testDocuments[0]] // Document with heading
      );

      const result = await semanticSearchTool.execute({
        query: 'machine learning intro'
      });

      expect(result.results[0].obsidianUri).toBe(
        'obsidian://open?vault=TestVault&file=AI%2Fmachine-learning-intro#Introduction'
      );
      expect(result.results[0].heading).toBe('Introduction');
    });

    it('should generate Obsidian URIs with block references', async () => {
      jest.spyOn(semanticSearchTool as any, 'generateEmbedding')
        .mockResolvedValue(testEmbeddings.dimensions2048);

      mockQdrantClient.search = jest.fn().mockResolvedValue(
        [testDocuments[1]] // Document with block ID
      );

      const result = await semanticSearchTool.execute({
        query: 'deep learning'
      });

      expect(result.results[0].obsidianUri).toBe(
        'obsidian://open?vault=TestVault&file=AI%2Fdeep-learning#^dl-basics'
      );
      expect(result.results[0].blockId).toBe('dl-basics');
    });

    it('should handle documents without file paths', async () => {
      jest.spyOn(semanticSearchTool as any, 'generateEmbedding')
        .mockResolvedValue(testEmbeddings.dimensions2048);

      const docWithoutPath = {
        id: 'doc-no-path',
        score: 0.9,
        payload: {
          content: 'Test content without file path'
        }
      };

      mockQdrantClient.search = jest.fn().mockResolvedValue([docWithoutPath]);

      const result = await semanticSearchTool.execute({
        query: 'test query'
      });

      expect(result.results[0].filePath).toBeUndefined();
      expect(result.results[0].obsidianUri).toBeUndefined();
    });

    it('should extract relative paths from vault path', async () => {
      jest.spyOn(semanticSearchTool as any, 'generateEmbedding')
        .mockResolvedValue(testEmbeddings.dimensions2048);

      mockQdrantClient.search = jest.fn().mockResolvedValue(
        [testDocuments[3]] // Document in Research folder
      );

      const result = await semanticSearchTool.execute({
        query: 'computer vision'
      });

      expect(result.results[0].obsidianUri).toBe(
        'obsidian://open?vault=TestVault&file=Research%2Fcomputer-vision'
      );
    });
  });
});