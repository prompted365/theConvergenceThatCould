/**
 * Q Orchestrator - MCP Tool for Claude to delegate to Q
 */

import { z } from 'zod';
import { createClient } from 'redis';
import { SemanticSearchTool } from './semantic-search';
import { QdrantClient } from '@qdrant/js-client-rest';
import axios from 'axios';
import pino from 'pino';
import { config } from '../config';

const logger = pino({ name: 'q-orchestrator' });

// Input schemas for different Q commands
const QCommandSchema = z.object({
  command: z.enum(['search', 'ask', 'analyze', 'converse']),
  params: z.any(),
  async: z.boolean().optional().default(true),
});

const SearchParamsSchema = z.object({
  query: z.string(),
  limit: z.number().optional().default(5),
  filters: z.any().optional(),
  useThinking: z.boolean().optional().default(false),
});

const AskParamsSchema = z.object({
  question: z.string(),
  context: z.string().optional(),
  retrievalFirst: z.boolean().optional().default(true),
});

const AnalyzeParamsSchema = z.object({
  documents: z.array(z.string()),
  analysis: z.enum(['summary', 'relationships', 'concepts', 'timeline']),
});

const ConverseParamsSchema = z.object({
  messages: z.array(z.object({
    role: z.enum(['user', 'assistant', 'system']),
    content: z.string(),
  })),
  retrievalEnabled: z.boolean().optional().default(true),
});

export class QOrchestrator {
  public static tool = {
    name: 'q_orchestrator',
    description: 'Delegate complex tasks to Q (Qwen3-30B) for intelligent processing. Q can search knowledge, answer questions with context, analyze documents, and have conversations with integrated retrieval.',
    inputSchema: {
      type: 'object',
      properties: {
        command: {
          type: 'string',
          enum: ['search', 'ask', 'analyze', 'converse'],
          description: 'The command to execute',
        },
        params: {
          type: 'object',
          description: 'Parameters for the command',
        },
        async: {
          type: 'boolean',
          description: 'Whether to execute asynchronously (return task ID) or wait for result',
          default: true,
        },
      },
      required: ['command', 'params'],
    },
  };

  private qdrantClient: QdrantClient;
  private redisClient: any;
  private searchTool: SemanticSearchTool;
  private activeTasks: Map<string, any> = new Map();

  constructor() {
    this.qdrantClient = new QdrantClient({
      url: config.qdrant.url,
      apiKey: config.qdrant.apiKey,
    });
    
    this.searchTool = new SemanticSearchTool(this.qdrantClient);
    this.initRedis();
  }

  private async initRedis() {
    this.redisClient = createClient({
      url: 'redis://localhost:6379',
    });
    
    this.redisClient.on('error', (err: any) => logger.error('Redis Error', err));
    await this.redisClient.connect();
  }

  async execute(input: z.infer<typeof QCommandSchema>) {
    const { command, params, async } = QCommandSchema.parse(input);
    
    if (async) {
      // Return task ID immediately
      const taskId = await this.delegateAsync(command, params);
      return {
        taskId,
        status: 'processing',
        message: `Task delegated to Q. Check status with taskId: ${taskId}`,
      };
    } else {
      // Wait for result
      return await this.delegateSync(command, params);
    }
  }

  private async delegateAsync(command: string, params: any): Promise<string> {
    const taskId = `q_task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const task = {
      id: taskId,
      command,
      params,
      status: 'processing',
      createdAt: new Date().toISOString(),
    };
    
    // Store task in Redis
    await this.redisClient.setEx(
      taskId,
      3600, // 1 hour TTL
      JSON.stringify(task)
    );
    
    // Execute in background
    this.executeTask(taskId, command, params).catch(error => {
      logger.error({ taskId, error }, 'Task execution failed');
    });
    
    return taskId;
  }

  private async delegateSync(command: string, params: any): Promise<any> {
    switch (command) {
      case 'search':
        return await this.executeSearch(params);
      case 'ask':
        return await this.executeAsk(params);
      case 'analyze':
        return await this.executeAnalyze(params);
      case 'converse':
        return await this.executeConverse(params);
      default:
        throw new Error(`Unknown command: ${command}`);
    }
  }

  private async executeTask(taskId: string, command: string, params: any) {
    try {
      let result;
      
      switch (command) {
        case 'search':
          result = await this.executeSearch(params);
          break;
        case 'ask':
          result = await this.executeAsk(params);
          break;
        case 'analyze':
          result = await this.executeAnalyze(params);
          break;
        case 'converse':
          result = await this.executeConverse(params);
          break;
      }
      
      // Update task status
      const task = {
        id: taskId,
        command,
        params,
        status: 'complete',
        result,
        completedAt: new Date().toISOString(),
      };
      
      await this.redisClient.setEx(taskId, 3600, JSON.stringify(task));
      
    } catch (error) {
      const task = {
        id: taskId,
        command,
        params,
        status: 'failed',
        error: error.message,
        completedAt: new Date().toISOString(),
      };
      
      await this.redisClient.setEx(taskId, 3600, JSON.stringify(task));
    }
  }

  private async executeSearch(params: any) {
    const { query, limit, filters, useThinking } = SearchParamsSchema.parse(params);
    
    if (useThinking) {
      // Use Q's thinking mode to refine the query
      const refinedQuery = await this.qwenThink(
        `Refine this search query for better semantic matching: "${query}"\nReturn only the refined query, no explanation.`
      );
      
      const results = await this.searchTool.execute({
        query: refinedQuery || query,
        limit,
        dimensions: '4096',
      });
      
      return {
        originalQuery: query,
        refinedQuery,
        results: results.results,
        metadata: results.metadata,
      };
    } else {
      return await this.searchTool.execute({
        query,
        limit,
        dimensions: '4096',
      });
    }
  }

  private async executeAsk(params: any) {
    const { question, context, retrievalFirst } = AskParamsSchema.parse(params);
    
    let fullContext = context || '';
    
    if (retrievalFirst) {
      // Search for relevant documents first
      const searchResults = await this.searchTool.execute({
        query: question,
        limit: 3,
        dimensions: '4096',
      });
      
      if (searchResults.results.length > 0) {
        fullContext = `Retrieved Documents:\n${searchResults.results
          .map(r => `[${r.filePath}]: ${r.content}`)
          .join('\n\n')}\n\nAdditional Context: ${context || 'None'}`;
      }
    }
    
    const response = await this.qwenGenerate(
      `Question: ${question}\n\nContext:\n${fullContext}\n\nProvide a comprehensive answer based on the context.`
    );
    
    return {
      question,
      answer: response,
      contextUsed: fullContext,
      timestamp: new Date().toISOString(),
    };
  }

  private async executeAnalyze(params: any) {
    const { documents, analysis } = AnalyzeParamsSchema.parse(params);
    
    // Fetch document contents
    const contents = await Promise.all(
      documents.map(async (docPath) => {
        const results = await this.qdrantClient.scroll('qwen3_embeddings', {
          filter: {
            must: [{
              key: 'filePath',
              match: { value: docPath },
            }],
          },
          limit: 1,
        });
        
        return {
          path: docPath,
          content: results.points[0]?.payload?.content || 'Not found',
        };
      })
    );
    
    const prompts = {
      summary: 'Provide a concise summary of these documents, highlighting key points and themes.',
      relationships: 'Analyze how these documents relate to each other. What connections, dependencies, or references exist between them?',
      concepts: 'Extract and explain the main concepts, technologies, and ideas present across these documents.',
      timeline: 'Create a timeline of events, developments, or progression described in these documents.',
    };
    
    const analysisPrompt = `${prompts[analysis]}\n\nDocuments:\n${contents
      .map(d => `\n=== ${d.path} ===\n${d.content}\n`)
      .join('\n')}`;
    
    const result = await this.qwenGenerate(analysisPrompt);
    
    return {
      analysis,
      documents,
      result,
      timestamp: new Date().toISOString(),
    };
  }

  private async executeConverse(params: any) {
    const { messages, retrievalEnabled } = ConverseParamsSchema.parse(params);
    
    let context = '';
    
    if (retrievalEnabled) {
      // Extract key topics from the conversation
      const lastUserMessage = messages
        .filter(m => m.role === 'user')
        .pop();
      
      if (lastUserMessage) {
        const searchResults = await this.searchTool.execute({
          query: lastUserMessage.content,
          limit: 2,
          dimensions: '4096',
        });
        
        if (searchResults.results.length > 0) {
          context = `\n\nRelevant Information:\n${searchResults.results
            .map(r => `[${r.filePath}]: ${r.content.substring(0, 200)}...`)
            .join('\n')}`;
        }
      }
    }
    
    const conversation = messages
      .map(m => `${m.role}: ${m.content}`)
      .join('\n');
    
    const response = await this.qwenGenerate(
      `Continue this conversation as Q, the helpful AI assistant with access to knowledge.${context}\n\nConversation:\n${conversation}\n\nassistant:`
    );
    
    return {
      response,
      conversationId: `conv_${Date.now()}`,
      contextUsed: !!context,
      timestamp: new Date().toISOString(),
    };
  }

  private async qwenGenerate(prompt: string): Promise<string> {
    try {
      const response = await axios.post('http://localhost:11434/api/generate', {
        model: 'qwen3:30b-a3b',
        prompt,
        stream: false,
        options: {
          temperature: 0.7,
          top_p: 0.9,
          num_predict: 1024,
        },
      });
      
      return response.data.response;
    } catch (error) {
      logger.error({ error }, 'Qwen generation failed');
      throw new Error('Q is currently unavailable');
    }
  }

  private async qwenThink(prompt: string): Promise<string> {
    try {
      const response = await axios.post('http://localhost:11434/api/generate', {
        model: 'qwen3:30b-a3b',
        prompt: prompt + ' /think', // Enable thinking mode
        stream: false,
        options: {
          temperature: 0.6,
          top_p: 0.95,
          num_predict: 512,
        },
      });
      
      return response.data.response.trim();
    } catch (error) {
      logger.error({ error }, 'Qwen thinking failed');
      return null;
    }
  }

  async getTaskStatus(taskId: string) {
    const data = await this.redisClient.get(taskId);
    return data ? JSON.parse(data) : null;
  }

  async cleanup() {
    if (this.redisClient) {
      await this.redisClient.quit();
    }
  }
}

// Create singleton instance
export const qOrchestrator = new QOrchestrator();
