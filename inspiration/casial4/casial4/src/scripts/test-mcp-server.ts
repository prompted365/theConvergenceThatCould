#!/usr/bin/env tsx
/**
 * Test script for MCP server functionality
 * Tests both semantic search and create_note tools
 */

import axios from 'axios';
import pino from 'pino';
import { spawn } from 'child_process';
import { QdrantClient } from '@qdrant/js-client-rest';
import { config } from '../config';

const logger = pino({ level: 'info', transport: { target: 'pino-pretty' } });

class MCPServerTester {
  private serverProcess?: any;
  private qdrantClient: QdrantClient;
  
  constructor() {
    this.qdrantClient = new QdrantClient({
      url: config.qdrant.url,
      apiKey: config.qdrant.apiKey,
    });
  }
  
  async startServer() {
    logger.info('Starting MCP server...');
    
    this.serverProcess = spawn('npm', ['run', 'dev'], {
      stdio: 'pipe',
      shell: true,
    });
    
    // Wait for server to be ready
    await new Promise<void>((resolve) => {
      this.serverProcess.stdout.on('data', (data: Buffer) => {
        const output = data.toString();
        logger.debug({ output }, 'Server output');
        if (output.includes('MCP server running')) {
          resolve();
        }
      });
    });
    
    logger.info('Server started successfully');
  }
  
  async testSemanticSearch() {
    logger.info('Testing semantic search...');
    
    try {
      // Test 1: Basic search
      const basicSearch = {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: 'semantic_search',
          arguments: {
            query: 'Welcome to Obsidian',
            limit: 5,
            dimensions: '4096'
          }
        }
      };
      
      logger.info('Running basic search test...');
      const response1 = await this.sendRequest(basicSearch);
      logger.info({ results: response1.result?.results?.length }, 'Basic search completed');
      
      if (response1.result?.results?.length > 0) {
        const firstResult = response1.result.results[0];
        logger.info({
          score: firstResult.score,
          filePath: firstResult.filePath,
          obsidianUri: firstResult.obsidianUri,
          contentPreview: firstResult.content.substring(0, 100) + '...'
        }, 'First result details');
      }
      
      // Test 2: Check collection stats
      const collections = await this.qdrantClient.getCollections();
      const collection = collections.collections.find(c => c.name === config.qdrant.collectionName);
      if (collection) {
        logger.info({
          collection: collection.name,
          vectorsCount: collection.vectors_count,
          pointsCount: collection.points_count
        }, 'Collection stats');
      }
      
      return response1.result?.results?.length > 0;
      
    } catch (error) {
      logger.error({ error }, 'Semantic search test failed');
      return false;
    }
  }
  
  async testCreateNote() {
    logger.info('Testing create_note tool...');
    
    try {
      const createNoteRequest = {
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: {
          name: 'create_note',
          arguments: {
            title: 'MCP Test Note',
            content: `This is a test note created by the MCP server.
            
## Test Content

This note was created using the create_note tool with the following features:
- Automatic frontmatter generation
- Tag support
- Source references
- Obsidian URI generation

The semantic search found content from the vault and can now create related notes.`,
            tags: ['mcp-test', 'automated'],
            folder: 'MCP-Tests',
            append_to_daily: true,
            open_in_obsidian: false,
            sources: ['MCP Server Test Script', 'semantic_search results']
          }
        }
      };
      
      logger.info('Creating test note...');
      const response = await this.sendRequest(createNoteRequest);
      
      if (response.result?.metadata?.obsidianUri) {
        logger.info({
          filePath: response.result.metadata.filePath,
          obsidianUri: response.result.metadata.obsidianUri,
          dailyNoteUri: response.result.metadata.dailyNoteUri
        }, 'Note created successfully');
        return true;
      }
      
      return false;
      
    } catch (error) {
      logger.error({ error }, 'Create note test failed');
      return false;
    }
  }
  
  private async sendRequest(request: any): Promise<any> {
    // Since we're running the server as a subprocess, we need to communicate via stdin/stdout
    // For testing purposes, we'll simulate the request/response
    
    // In a real implementation, you would send via stdin and read from stdout
    // For now, let's directly test the tools
    
    if (request.params.name === 'semantic_search') {
      const { SemanticSearchTool } = await import('../tools/semantic-search');
      const tool = new SemanticSearchTool(this.qdrantClient);
      const result = await tool.execute(request.params.arguments);
      return { result };
    } else if (request.params.name === 'create_note') {
      const { CreateNoteTool } = await import('../tools/create-note');
      const tool = new CreateNoteTool();
      const result = await tool.execute(request.params.arguments);
      return { result };
    }
    
    throw new Error(`Unknown tool: ${request.params.name}`);
  }
  
  async runTests() {
    logger.info('Starting MCP server tests...');
    
    const results = {
      semanticSearch: false,
      createNote: false,
    };
    
    try {
      // Test semantic search
      results.semanticSearch = await this.testSemanticSearch();
      
      // Test create note
      results.createNote = await this.testCreateNote();
      
      // Summary
      logger.info({
        passed: Object.values(results).filter(r => r).length,
        failed: Object.values(results).filter(r => !r).length,
        results
      }, 'Test summary');
      
    } catch (error) {
      logger.error({ error }, 'Test suite failed');
    }
    
    return results;
  }
  
  cleanup() {
    if (this.serverProcess) {
      logger.info('Stopping server...');
      this.serverProcess.kill();
    }
  }
}

async function main() {
  const tester = new MCPServerTester();
  
  try {
    const results = await tester.runTests();
    
    if (Object.values(results).every(r => r)) {
      logger.info('All tests passed! ✅');
      process.exit(0);
    } else {
      logger.error('Some tests failed ❌');
      process.exit(1);
    }
  } catch (error) {
    logger.error({ error }, 'Test execution failed');
    process.exit(1);
  } finally {
    tester.cleanup();
  }
}

if (require.main === module) {
  main();
}

export { MCPServerTester };