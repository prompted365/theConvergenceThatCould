#!/usr/bin/env tsx
/**
 * Query Q (RAG Orchestrator) about Casial 4.0 Development
 */

import { QdrantClient } from '@qdrant/js-client-rest';
import { SemanticSearchTool } from '../tools/semantic-search';
import pino from 'pino';
import { config } from '../config';

const logger = pino({ level: 'info', transport: { target: 'pino-pretty' } });

async function askQAboutCasial() {
  const qdrantClient = new QdrantClient({
    url: config.qdrant.url,
    apiKey: config.qdrant.apiKey,
  });
  
  const Q = new SemanticSearchTool(qdrantClient);
  
  logger.info('🤖 Hey Q! Tell me about the Building of Casial 4.0...');
  
  // Primary search - broad context
  const mainSearch = await Q.execute({
    query: "Building of Casial 4.0 development history architecture decisions implementation timeline",
    limit: 10,
    dimensions: "4096"
  });
  
  logger.info({ 
    resultCount: mainSearch.results.length,
    topScore: mainSearch.results[0]?.score 
  }, '📚 Q found these documents');
  
  if (mainSearch.results.length > 0) {
    logger.info('\n🎯 Top Results from Q:\n');
    
    mainSearch.results.forEach((result, i) => {
      logger.info({
        rank: i + 1,
        score: result.score,
        file: result.filePath,
        uri: result.obsidianUri,
        preview: result.content.substring(0, 150) + '...'
      }, `Result ${i + 1}`);
      
      // Show heading/block context if available
      if (result.heading) {
        logger.info(`  📍 Section: ${result.heading}`);
      }
      if (result.blockId) {
        logger.info(`  🔗 Block: ^${result.blockId}`);
      }
    });
  }
  
  // Follow-up searches for related context
  logger.info('\n🔍 Q is diving deeper...\n');
  
  // Architecture search
  const archSearch = await Q.execute({
    query: "Casial architectural decisions design patterns autonomous processing",
    limit: 5,
    dimensions: "4096"
  });
  
  logger.info({ 
    architectureResults: archSearch.results.length 
  }, '🏗️ Architecture context');
  
  // Development timeline search
  const timelineSearch = await Q.execute({
    query: "development logs progress milestones MCP implementation Qwen3",
    limit: 5,
    dimensions: "4096"
  });
  
  logger.info({ 
    timelineResults: timelineSearch.results.length 
  }, '📅 Timeline context');
  
  // Compile Q's full response
  logger.info('\n📊 Q\'s Comprehensive Analysis:\n');
  
  const analysis = {
    primaryDocument: mainSearch.results.find(r => 
      r.filePath?.includes('Building') || 
      r.filePath?.includes('Casial')
    ),
    relatedArchitecture: archSearch.results.filter(r => r.score > 0.7),
    developmentTimeline: timelineSearch.results.filter(r => r.score > 0.7),
    totalContext: {
      documentsFound: mainSearch.results.length + archSearch.results.length + timelineSearch.results.length,
      highConfidence: [...mainSearch.results, ...archSearch.results, ...timelineSearch.results]
        .filter(r => r.score > 0.8).length,
      avgLatency: (
        (mainSearch.metadata?.latency || 0) + 
        (archSearch.metadata?.latency || 0) + 
        (timelineSearch.metadata?.latency || 0)
      ) / 3
    }
  };
  
  logger.info(analysis.totalContext, '💡 Q\'s Summary');
  
  // If we found the specific document
  if (analysis.primaryDocument) {
    logger.info('\n🎉 Q found "The Building of Casial 4.0"!');
    logger.info({
      path: analysis.primaryDocument.filePath,
      uri: analysis.primaryDocument.obsidianUri,
      confidence: (analysis.primaryDocument.score * 100).toFixed(1) + '%'
    }, '📄 Primary Document');
  } else {
    logger.info('\n🤔 Q couldn\'t find that exact document, but here\'s related context...');
  }
  
  // Q's recommendations
  logger.info('\n💭 Q suggests exploring these connections:');
  const allResults = [...mainSearch.results, ...archSearch.results, ...timelineSearch.results];
  const uniquePaths = [...new Set(allResults.map(r => r.filePath))].slice(0, 5);
  
  uniquePaths.forEach((path, i) => {
    const bestResult = allResults.find(r => r.filePath === path);
    if (bestResult) {
      logger.info(`${i + 1}. [[${path}]] - ${bestResult.obsidianUri}`);
    }
  });
}

// Execute the query
if (require.main === module) {
  askQAboutCasial()
    .then(() => {
      logger.info('\n✅ Q has completed the search!');
      process.exit(0);
    })
    .catch((error) => {
      logger.error({ error }, '❌ Q encountered an error');
      process.exit(1);
    });
}

export { askQAboutCasial };