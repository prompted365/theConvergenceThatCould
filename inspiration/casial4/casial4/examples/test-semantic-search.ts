#!/usr/bin/env tsx

/**
 * Example script showing how to use the Qwen3 RAG Orchestrator MCP Server
 * This demonstrates the semantic search capability
 */

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { spawn } from 'child_process';

async function testSemanticSearch() {
  console.log('Starting Qwen3 RAG Orchestrator test...\n');

  // Start the server as a subprocess
  const serverProcess = spawn('node', ['dist/server.js'], {
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  // Create MCP client
  const transport = new StdioClientTransport({
    command: 'node',
    args: ['dist/server.js'],
  });

  const client = new Client({
    name: 'test-client',
    version: '1.0.0',
  }, {
    capabilities: {}
  });

  try {
    // Connect to the server
    await client.connect(transport);
    console.log('✅ Connected to server\n');

    // List available tools
    const tools = await client.request({
      method: 'tools/list',
    });
    console.log('Available tools:', JSON.stringify(tools, null, 2), '\n');

    // Test semantic search
    console.log('Testing semantic search...\n');
    
    const searchQueries = [
      'machine learning algorithms',
      'natural language processing',
      'computer vision applications',
      'deep neural networks',
    ];

    for (const query of searchQueries) {
      console.log(`📍 Searching for: "${query}"`);
      
      try {
        const result = await client.request({
          method: 'tools/call',
          params: {
            name: 'semantic_search',
            arguments: {
              query,
              limit: 3,
              dimensions: '2048',
            },
          },
        });

        console.log(`Results: ${JSON.stringify(result, null, 2)}\n`);
        
        // Show Obsidian URIs if available
        const resultsWithUris = result?.results?.filter((r: any) => r.obsidianUri);
        if (resultsWithUris?.length > 0) {
          console.log('📎 Obsidian Links:');
          resultsWithUris.forEach((r: any) => {
            console.log(`  - ${r.obsidianUri}`);
          });
          console.log('');
        }
      } catch (error) {
        console.error(`Error searching for "${query}":`, error, '\n');
      }
    }

    // Test with filters
    console.log('Testing with filters...\n');
    const filteredResult = await client.request({
      method: 'tools/call',
      params: {
        name: 'semantic_search',
        arguments: {
          query: 'AI research papers',
          limit: 5,
          dimensions: '2048',
          filters: {
            category: 'research',
            year: '2024',
          },
        },
      },
    });

    console.log('Filtered results:', JSON.stringify(filteredResult, null, 2), '\n');

  } catch (error) {
    console.error('Error:', error);
  } finally {
    // Clean up
    await client.close();
    serverProcess.kill();
    console.log('\n✅ Test complete!');
  }
}

// Run the test
testSemanticSearch().catch(console.error);