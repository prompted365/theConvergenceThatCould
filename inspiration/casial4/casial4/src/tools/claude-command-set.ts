/**
 * Claude's Command Set for Q Orchestration
 * Non-blocking MCP tasks with Redis mesh integration
 */

import { QdrantClient } from '@qdrant/js-client-rest';
import { createClient } from 'redis';
import { v4 as uuidv4 } from 'uuid';
import pino from 'pino';
import { config } from '../config';
import axios from 'axios';

const logger = pino({ name: 'claude-commands' });

export interface DelegationTask {
  id: string;
  command: string;
  params: any;
  status: 'pending' | 'processing' | 'complete' | 'failed';
  result?: any;
  error?: string;
  startTime: Date;
  endTime?: Date;
  contextKey?: string;
}

export interface BatchExecution {
  batchId: string;
  tasks: DelegationTask[];
  parallel: boolean;
  startTime: Date;
  endTime?: Date;
}

export class ClaudeCommandSet {
  private qdrantClient: QdrantClient;
  private redisClient: any;
  private delegationQueue: Map<string, DelegationTask> = new Map();
  private activeBatches: Map<string, BatchExecution> = new Map();
  
  constructor() {
    this.qdrantClient = new QdrantClient({
      url: config.qdrant.url,
      apiKey: config.qdrant.apiKey,
    });
    
    // Initialize Redis client
    this.initRedis();
  }
  
  private async initRedis() {
    this.redisClient = createClient({
      url: `redis://localhost:6379`,
    });
    
    this.redisClient.on('error', (err: any) => logger.error('Redis Client Error', err));
    await this.redisClient.connect();
    logger.info('Redis connected for context mesh');
  }
  
  /**
   * Core Commands - Each returns a task ID for async tracking
   */
  
  async searchKnowledge(query: string, options?: {
    limit?: number;
    filters?: any;
    thinking?: boolean;
  }): Promise<string> {
    const task: DelegationTask = {
      id: uuidv4(),
      command: 'search_knowledge',
      params: { query, ...options },
      status: 'pending',
      startTime: new Date(),
    };
    
    this.delegationQueue.set(task.id, task);
    
    // Execute async without blocking
    this.executeSearchTask(task);
    
    return task.id;
  }
  
  async askQ(question: string, context?: string): Promise<string> {
    const task: DelegationTask = {
      id: uuidv4(),
      command: 'ask_q',
      params: { question, context },
      status: 'pending',
      startTime: new Date(),
    };
    
    this.delegationQueue.set(task.id, task);
    
    // Delegate to Q with thinking mode
    this.executeQwenTask(task);
    
    return task.id;
  }
  
  async analyzeDocuments(filePaths: string[], analysisType: 'summary' | 'relationships' | 'concepts'): Promise<string> {
    const task: DelegationTask = {
      id: uuidv4(),
      command: 'analyze_documents',
      params: { filePaths, analysisType },
      status: 'pending',
      startTime: new Date(),
    };
    
    this.delegationQueue.set(task.id, task);
    this.executeAnalysisTask(task);
    
    return task.id;
  }
  
  async findRelated(documentPath: string, depth: number = 2): Promise<string> {
    const task: DelegationTask = {
      id: uuidv4(),
      command: 'find_related',
      params: { documentPath, depth },
      status: 'pending',
      startTime: new Date(),
    };
    
    this.delegationQueue.set(task.id, task);
    this.executeRelatedTask(task);
    
    return task.id;
  }
  
  /**
   * Batch Execution - Run multiple tasks efficiently
   */
  async executeBatch(commands: Array<{
    type: 'search' | 'ask' | 'analyze' | 'related';
    params: any;
  }>, parallel: boolean = true): Promise<string> {
    const batchId = uuidv4();
    const tasks: DelegationTask[] = [];
    
    // Create tasks for each command
    for (const cmd of commands) {
      const task: DelegationTask = {
        id: uuidv4(),
        command: cmd.type,
        params: cmd.params,
        status: 'pending',
        startTime: new Date(),
      };
      tasks.push(task);
      this.delegationQueue.set(task.id, task);
    }
    
    const batch: BatchExecution = {
      batchId,
      tasks,
      parallel,
      startTime: new Date(),
    };
    
    this.activeBatches.set(batchId, batch);
    
    // Execute based on mode
    if (parallel) {
      // Execute all tasks concurrently
      await Promise.all(tasks.map(task => this.routeTask(task)));
    } else {
      // Execute tasks sequentially
      for (const task of tasks) {
        await this.routeTask(task);
      }
    }
    
    batch.endTime = new Date();
    return batchId;
  }
  
  /**
   * Context Mesh Integration - Store/Retrieve from Redis
   */
  async storeContext(key: string, data: any, ttl: number = 3600): Promise<void> {
    const contextData = {
      data,
      timestamp: new Date().toISOString(),
      source: 'claude-command-set',
    };
    
    await this.redisClient.setEx(
      `context:${key}`,
      ttl,
      JSON.stringify(contextData)
    );
    
    logger.info({ key }, 'Stored context in mesh');
  }
  
  async retrieveContext(key: string): Promise<any> {
    const data = await this.redisClient.get(`context:${key}`);
    if (data) {
      return JSON.parse(data);
    }
    return null;
  }
  
  /**
   * Task Status & Results
   */
  async getTaskStatus(taskId: string): Promise<DelegationTask | null> {
    // Check memory first
    const task = this.delegationQueue.get(taskId);
    if (task) return task;
    
    // Check Redis for completed tasks
    const stored = await this.retrieveContext(`task:${taskId}`);
    return stored?.data || null;
  }
  
  async getTaskResult(taskId: string, timeout: number = 30000): Promise<any> {
    const startTime = Date.now();
    
    while (Date.now() - startTime < timeout) {
      const task = await this.getTaskStatus(taskId);
      
      if (task?.status === 'complete') {
        return task.result;
      } else if (task?.status === 'failed') {
        throw new Error(task.error || 'Task failed');
      }
      
      // Wait before checking again
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    
    throw new Error('Task timeout');
  }
  
  async getBatchResults(batchId: string): Promise<Map<string, any>> {
    const batch = this.activeBatches.get(batchId);
    if (!batch) {
      throw new Error('Batch not found');
    }
    
    const results = new Map<string, any>();
    
    for (const task of batch.tasks) {
      try {
        const result = await this.getTaskResult(task.id, 5000);
        results.set(task.id, result);
      } catch (error) {
        results.set(task.id, { error: error.message });
      }
    }
    
    return results;
  }
  
  /**
   * Private execution methods
   */
  private async routeTask(task: DelegationTask) {
    switch (task.command) {
      case 'search':
      case 'search_knowledge':
        return this.executeSearchTask(task);
      case 'ask':
      case 'ask_q':
        return this.executeQwenTask(task);
      case 'analyze':
      case 'analyze_documents':
        return this.executeAnalysisTask(task);
      case 'related':
      case 'find_related':
        return this.executeRelatedTask(task);
      default:
        task.status = 'failed';
        task.error = 'Unknown command';
    }
  }
  
  private async executeSearchTask(task: DelegationTask) {
    try {
      task.status = 'processing';
      
      // Search in Qdrant
      const searchResponse = await this.qdrantClient.search('qwen3_embeddings', {
        vector: await this.getEmbedding(task.params.query),
        limit: task.params.limit || 5,
        with_payload: true,
      });
      
      // Store results in context mesh
      task.contextKey = `search:${task.id}`;
      await this.storeContext(task.contextKey, searchResponse);
      
      task.result = {
        hits: searchResponse.length,
        documents: searchResponse.map(hit => ({
          id: hit.id,
          score: hit.score,
          content: hit.payload?.content,
          path: hit.payload?.filePath,
        })),
      };
      
      task.status = 'complete';
      task.endTime = new Date();
      
      // Store completed task
      await this.storeContext(`task:${task.id}`, task);
      
    } catch (error) {
      task.status = 'failed';
      task.error = error.message;
      task.endTime = new Date();
    }
  }
  
  private async executeQwenTask(task: DelegationTask) {
    try {
      task.status = 'processing';
      
      // Call Qwen3 with thinking mode
      const response = await axios.post('http://localhost:11434/api/generate', {
        model: 'qwen3:30b-a3b',
        prompt: `${task.params.question}\n\nContext: ${task.params.context || 'No specific context'}\n\nPlease think through this carefully and provide a comprehensive answer.`,
        stream: false,
        options: {
          temperature: 0.7,
          top_p: 0.95,
          num_predict: 2048,
        },
      });
      
      task.result = {
        answer: response.data.response,
        model: 'qwen3:30b-a3b',
        thinking: true,
      };
      
      task.contextKey = `qwen:${task.id}`;
      await this.storeContext(task.contextKey, task.result);
      
      task.status = 'complete';
      task.endTime = new Date();
      
    } catch (error) {
      task.status = 'failed';
      task.error = error.message;
      task.endTime = new Date();
    }
  }
  
  private async executeAnalysisTask(task: DelegationTask) {
    try {
      task.status = 'processing';
      
      // Fetch documents from Qdrant
      const documents = await Promise.all(
        task.params.filePaths.map(async (path: string) => {
          // Search for document by path
          const results = await this.qdrantClient.scroll('qwen3_embeddings', {
            filter: {
              must: [{
                key: 'filePath',
                match: { value: path },
              }],
            },
            limit: 1,
          });
          
          return results.points[0]?.payload;
        })
      );
      
      // Analyze with Qwen3
      const analysisPrompt = this.buildAnalysisPrompt(
        documents,
        task.params.analysisType
      );
      
      const response = await axios.post('http://localhost:11434/api/generate', {
        model: 'qwen3:30b-a3b',
        prompt: analysisPrompt,
        stream: false,
        format: 'json',
      });
      
      task.result = JSON.parse(response.data.response);
      task.status = 'complete';
      task.endTime = new Date();
      
    } catch (error) {
      task.status = 'failed';
      task.error = error.message;
      task.endTime = new Date();
    }
  }
  
  private async executeRelatedTask(task: DelegationTask) {
    try {
      task.status = 'processing';
      
      // Find document in Qdrant
      const docResults = await this.qdrantClient.scroll('qwen3_embeddings', {
        filter: {
          must: [{
            key: 'filePath',
            match: { value: task.params.documentPath },
          }],
        },
        limit: 1,
      });
      
      if (docResults.points.length === 0) {
        throw new Error('Document not found');
      }
      
      const doc = docResults.points[0];
      
      // Find similar documents
      const related = await this.qdrantClient.search('qwen3_embeddings', {
        vector: doc.vector as number[],
        limit: task.params.depth * 5,
        with_payload: true,
      });
      
      // Build relationship graph
      const graph = this.buildRelationshipGraph(doc, related, task.params.depth);
      
      task.result = graph;
      task.status = 'complete';
      task.endTime = new Date();
      
      // Store in context mesh for visualization
      task.contextKey = `graph:${task.id}`;
      await this.storeContext(task.contextKey, graph);
      
    } catch (error) {
      task.status = 'failed';
      task.error = error.message;
      task.endTime = new Date();
    }
  }
  
  private async getEmbedding(text: string): Promise<number[]> {
    const response = await axios.post('http://localhost:11434/api/embeddings', {
      model: 'qwen3-embedding:8b',
      prompt: text,
    });
    return response.data.embedding;
  }
  
  private buildAnalysisPrompt(documents: any[], type: string): string {
    const docsContent = documents.map(d => 
      `File: ${d?.fileName}\nContent: ${d?.content}\n---`
    ).join('\n');
    
    const prompts = {
      summary: `Summarize these documents concisely:\n\n${docsContent}\n\nProvide a JSON response with {\"summary\": \"...\", \"key_points\": [...]}`,
      relationships: `Analyze relationships between these documents:\n\n${docsContent}\n\nProvide a JSON response with {\"relationships\": [{\"from\": \"...\", \"to\": \"...\", \"type\": \"...\"}]}`,
      concepts: `Extract key concepts from these documents:\n\n${docsContent}\n\nProvide a JSON response with {\"concepts\": [{\"name\": \"...\", \"frequency\": N, \"documents\": [...]}]}`,
    };
    
    return prompts[type] || prompts.summary;
  }
  
  private buildRelationshipGraph(source: any, related: any[], depth: number): any {
    const nodes = [
      {
        id: source.id,
        label: source.payload?.fileName,
        level: 0,
        score: 1.0,
      },
    ];
    
    const edges = [];
    const visited = new Set([source.id]);
    
    let currentLevel = 0;
    let currentLevelNodes = [source];
    
    while (currentLevel < depth && currentLevelNodes.length > 0) {
      const nextLevelNodes = [];
      
      for (const node of currentLevelNodes) {
        for (const relatedDoc of related) {
          if (!visited.has(relatedDoc.id)) {
            visited.add(relatedDoc.id);
            
            nodes.push({
              id: relatedDoc.id,
              label: relatedDoc.payload?.fileName,
              level: currentLevel + 1,
              score: relatedDoc.score,
            });
            
            edges.push({
              from: node.id,
              to: relatedDoc.id,
              weight: relatedDoc.score,
            });
            
            nextLevelNodes.push(relatedDoc);
          }
        }
      }
      
      currentLevel++;
      currentLevelNodes = nextLevelNodes;
    }
    
    return { nodes, edges };
  }
  
  /**
   * Conversational Interface to Q
   */
  async converseWithQ(messages: Array<{ role: 'user' | 'assistant', content: string }>): Promise<string> {
    const task: DelegationTask = {
      id: uuidv4(),
      command: 'converse',
      params: { messages },
      status: 'pending',
      startTime: new Date(),
    };
    
    this.delegationQueue.set(task.id, task);
    
    // Build conversation context
    const conversation = messages.map(m => 
      `${m.role === 'user' ? 'Human' : 'Q'}: ${m.content}`
    ).join('\n');
    
    try {
      task.status = 'processing';
      
      const response = await axios.post('http://localhost:11434/api/generate', {
        model: 'qwen3:30b-a3b',
        prompt: `Continue this conversation as Q, the helpful RAG orchestrator:\n\n${conversation}\n\nQ:`,
        stream: false,
        options: {
          temperature: 0.8,
          top_p: 0.9,
        },
      });
      
      task.result = {
        response: response.data.response,
        conversationId: task.id,
      };
      
      task.status = 'complete';
      task.endTime = new Date();
      
      // Store conversation in mesh
      await this.storeContext(`conversation:${task.id}`, {
        messages: [...messages, { role: 'assistant', content: response.data.response }],
      });
      
    } catch (error) {
      task.status = 'failed';
      task.error = error.message;
    }
    
    return task.id;
  }
  
  /**
   * Cleanup & Monitoring
   */
  async getActiveTaskCount(): Promise<number> {
    let count = 0;
    for (const task of this.delegationQueue.values()) {
      if (task.status === 'pending' || task.status === 'processing') {
        count++;
      }
    }
    return count;
  }
  
  async cleanup(olderThanMinutes: number = 60) {
    const cutoff = new Date(Date.now() - olderThanMinutes * 60 * 1000);
    
    for (const [id, task] of this.delegationQueue.entries()) {
      if (task.endTime && task.endTime < cutoff) {
        this.delegationQueue.delete(id);
      }
    }
    
    logger.info({ removed: this.delegationQueue.size }, 'Cleaned up old tasks');
  }
}

// Export singleton instance
export const claudeCommands = new ClaudeCommandSet();
