#!/usr/bin/env node
/**
 * Example usage of Filesystem Deduplication System
 *
 * Demonstrates how to use the deduplication system to:
 * - Analyze codebase for duplicates
 * - Find cross-venture duplicates
 * - Extract reusable patterns
 * - Get convergence recommendations
 */

import { getFilesystemDeduplicator } from './FilesystemDeduplicator.js';
import { getContextPersistence } from '../context/ContextPersistence.js';

async function runExample() {
  console.log('Filesystem Deduplication System - Example Usage\n');

  // Initialize with context persistence
  const contextPersistence = getContextPersistence();
  const deduplicator = getFilesystemDeduplicator(
    undefined,
    undefined,
    undefined,
    contextPersistence
  );

  const basePath = process.cwd();

  try {
    // Example 1: Full analysis of src directory
    console.log('Example 1: Full Deduplication Analysis\n');
    console.log('Analyzing src directory...\n');

    const report = await deduplicator.analyze(basePath, {
      includePaths: ['src'],
      excludePaths: ['node_modules', 'dist', '.git', 'build'],
      fileExtensions: ['.ts', '.tsx', '.js', '.jsx'],
      minSimilarity: 80,
      extractPatterns: true,
      maxFiles: 500 // Limit for demo
    });

    console.log('Analysis Results:');
    console.log('═'.repeat(60));
    console.log(`Files analyzed: ${report.summary.totalFiles}`);
    console.log(`Total size: ${Math.round(report.summary.totalSize / 1024)}KB`);
    console.log(`Duplicates found: ${report.summary.duplicatesFound}`);
    console.log(`Similar files: ${report.summary.similarFilesFound}`);
    console.log(`Patterns extracted: ${report.summary.patternsExtracted}`);
    console.log();

    console.log('Estimated Savings:');
    console.log(`  Duplicate files: ${report.summary.estimatedSavings.duplicateFiles}`);
    console.log(`  Duplicate bytes: ${Math.round(report.summary.estimatedSavings.duplicateBytes / 1024)}KB`);
    console.log(`  Lines of code: ${report.summary.estimatedSavings.linesOfCode}`);
    console.log(`  Dev hours: ${report.summary.estimatedSavings.developmentHours}h`);
    console.log();

    console.log('Performance:');
    console.log(`  Total time: ${report.performance.totalTime}ms`);
    console.log(`  Throughput: ${report.performance.filesPerSecond} files/sec`);
    console.log(`  Hashing time: ${report.performance.hashingTime}ms`);
    console.log(`  Similarity time: ${report.performance.similarityTime}ms`);
    console.log(`  Pattern time: ${report.performance.patternTime}ms`);
    console.log();

    // Show top exact duplicates
    if (report.exactDuplicates.size > 0) {
      console.log('Top Exact Duplicates:');
      console.log('─'.repeat(60));
      let count = 0;
      for (const [hash, files] of report.exactDuplicates) {
        if (count++ >= 5) break;
        console.log(`Hash: ${hash.substring(0, 16)}...`);
        console.log(`Files (${files.length}):`);
        files.forEach(f => console.log(`  - ${f}`));
        console.log();
      }
    }

    // Show top recommendations
    if (report.recommendations.immediate.length > 0) {
      console.log('Immediate Actions Required:');
      console.log('─'.repeat(60));
      report.recommendations.immediate.slice(0, 5).forEach(rec => {
        console.log(`[${rec.priority.toUpperCase()}] ${rec.title}`);
        console.log(`  ${rec.description}`);
        console.log(`  Action: ${rec.action}`);
        console.log(`  ROI: ${rec.roi}`);
        console.log();
      });
    }

    // Example 2: Find cross-venture duplicates
    console.log('\nExample 2: Cross-Venture Duplicates\n');

    const ventures = ['sunlink', 'voicelens', 'eesystem', 'forge', 'ubiquity'];
    console.log(`Searching for duplicates across: ${ventures.join(', ')}\n`);

    const clusters = await deduplicator.findDuplicateSolutions(ventures, basePath);

    console.log(`Found ${clusters.length} cross-venture duplicate clusters\n`);

    if (clusters.length > 0) {
      console.log('Top Cross-Venture Clusters:');
      console.log('─'.repeat(60));
      clusters.slice(0, 3).forEach(cluster => {
        console.log(`Cluster: ${cluster.id}`);
        console.log(`Similarity: ${cluster.similarity.toFixed(1)}%`);
        console.log(`Files: ${cluster.files.length}`);
        console.log(`Size: ${Math.round(cluster.size / 1024)}KB`);
        console.log(`Pattern: ${cluster.pattern}`);
        console.log('Recommendations:');
        cluster.recommendations.forEach(rec => console.log(`  - ${rec}`));
        console.log();
      });
    }

    // Example 3: Find reuse opportunities
    console.log('\nExample 3: Reuse Opportunities\n');

    const opportunities = await deduplicator.findReuseOpportunities(basePath, {
      includePaths: ['src/fusion-core'],
      fileExtensions: ['.ts'],
      maxFiles: 200
    });

    console.log(`Found ${opportunities.length} high-ROI reuse opportunities\n`);

    if (opportunities.length > 0) {
      console.log('Top Reuse Opportunities:');
      console.log('─'.repeat(60));
      opportunities.slice(0, 5).forEach(opp => {
        console.log(`${opp.name} (ROI: ${opp.roi})`);
        console.log(`  Description: ${opp.description}`);
        console.log(`  Implementation: ${opp.implementation}`);
        console.log(`  Effort: ${opp.effort}, Impact: ${opp.impact}`);
        console.log(`  Ventures: ${opp.affectedVentures.join(', ')}`);
        console.log(`  Files: ${opp.affectedFiles.length}`);
        console.log();
      });
    }

    // Example 4: Convergence suggestions
    console.log('\nExample 4: Convergence Points\n');

    if (clusters.length > 0) {
      const suggestions = await deduplicator.suggestConvergencePoints(clusters);

      console.log(`Generated ${suggestions.length} convergence suggestions\n`);

      if (suggestions.length > 0) {
        console.log('Convergence Suggestions:');
        console.log('─'.repeat(60));
        suggestions.slice(0, 5).forEach(suggestion => {
          console.log(`Target: ${suggestion.targetPath}`);
          console.log(`Reason: ${suggestion.reason}`);
          console.log(`Cluster: ${suggestion.cluster.id} (${suggestion.cluster.files.length} files)`);
          console.log(`Similarity: ${suggestion.cluster.similarity.toFixed(1)}%`);
          console.log();
        });
      }
    }

    // Example 5: Load latest report
    console.log('\nExample 5: Load Latest Report\n');

    const latestReport = await deduplicator.loadLatestReport();

    if (latestReport) {
      console.log('Latest Report:');
      console.log('─'.repeat(60));
      console.log(`Generated: ${latestReport.timestamp}`);
      console.log(`Files: ${latestReport.summary.totalFiles}`);
      console.log(`Duplicates: ${latestReport.summary.duplicatesFound}`);
      console.log();
    } else {
      console.log('No previous report found.');
      console.log();
    }

    console.log('Examples completed successfully!');
    console.log();
    console.log('Next steps:');
    console.log('  1. Review immediate recommendations');
    console.log('  2. Consolidate exact duplicates');
    console.log('  3. Extract high-ROI patterns to shared modules');
    console.log('  4. Create convergence points for cross-venture code');
    console.log();

  } catch (error) {
    console.error('Error running examples:', error);
    throw error;
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  runExample().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

export { runExample };
