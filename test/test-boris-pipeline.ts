#!/usr/bin/env node

/**
 * Test script for Boris-enhanced pipeline execution
 * Demonstrates parallel orchestration with HomeSkilletBoris
 */

import { BorisPipelineExecutor } from '../src/registry/BorisPipelineExecutor';
import { PipelineExecutor } from '../src/registry/PipelineExecutor';
import * as path from 'path';
import * as fs from 'fs/promises';

// Color codes for terminal output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
};

async function compareExecutions() {
  console.log(`${colors.bright}${colors.cyan}🎵 Boris Pipeline Execution Comparison Test 🎵${colors.reset}\n`);

  const pipelinesPath = path.join(process.cwd(), 'pipelines');

  // Test parameters
  const testParams = {
    input_file: './test/data/sample.json',
    output_dir: './test/output',
    boris_mode: 'hybrid',
    parallel_workers: 4
  };

  try {
    // Test 1: Sequential execution (baseline)
    console.log(`${colors.yellow}▶ Test 1: Sequential Execution (Baseline)${colors.reset}`);
    console.log('─'.repeat(50));

    const sequentialExecutor = new PipelineExecutor(pipelinesPath);
    const startSeq = Date.now();

    const seqContext = await sequentialExecutor.run('boris-data-pipeline', testParams);
    const seqDuration = Date.now() - startSeq;

    const seqSummary = sequentialExecutor.getExecutionSummary(seqContext);
    console.log(`${colors.green}✓ Sequential execution completed in ${seqDuration}ms${colors.reset}`);
    console.log(`  Stages: ${seqSummary.stages.succeeded}/${seqSummary.stages.total} succeeded`);
    console.log();

    // Test 2: Boris-orchestrated parallel execution
    console.log(`${colors.magenta}▶ Test 2: Boris Parallel Execution (Constructor Mode)${colors.reset}`);
    console.log('─'.repeat(50));

    const borisExecutor = new BorisPipelineExecutor(pipelinesPath, 'constructor');
    const startBoris = Date.now();

    const borisContext = await borisExecutor.run('boris-data-pipeline', testParams);
    const borisDuration = Date.now() - startBoris;

    const borisSummary = borisExecutor.getExecutionSummary(borisContext);
    console.log(`${colors.green}✓ Boris execution completed in ${borisDuration}ms${colors.reset}`);
    console.log(`  Stages: ${borisSummary.stages.succeeded}/${borisSummary.stages.total} succeeded`);
    console.log(`  Boris Success Rate: ${borisSummary.boris.successRate}%`);
    console.log(`  Boris Mode: ${borisSummary.boris.mode}`);
    console.log();

    // Test 3: Different Boris modes
    console.log(`${colors.blue}▶ Test 3: Boris Mode Comparison${colors.reset}`);
    console.log('─'.repeat(50));

    const modes: Array<'governor' | 'constructor' | 'infrastructure' | 'hybrid'> = [
      'governor',
      'constructor',
      'infrastructure',
      'hybrid'
    ];

    const modeResults = [];

    for (const mode of modes) {
      const executor = new BorisPipelineExecutor(pipelinesPath, mode);
      const start = Date.now();

      try {
        const context = await executor.run('boris-build-pipeline', {
          project_dir: './test/project',
          build_mode: 'development',
          boris_mode: mode
        });

        const duration = Date.now() - start;
        const summary = executor.getExecutionSummary(context);

        modeResults.push({
          mode,
          duration,
          successRate: summary.boris.successRate,
          status: summary.status
        });

        console.log(`  ${colors.green}✓${colors.reset} ${mode.padEnd(15)} - ${duration}ms (${summary.boris.successRate}% success)`);
      } catch (error) {
        console.log(`  ${colors.red}✗${colors.reset} ${mode.padEnd(15)} - Failed: ${error.message}`);
      }
    }
    console.log();

    // Performance comparison
    console.log(`${colors.bright}${colors.cyan}📊 Performance Analysis${colors.reset}`);
    console.log('─'.repeat(50));

    const speedup = (seqDuration / borisDuration).toFixed(2);
    const efficiency = ((borisDuration / seqDuration) * 100).toFixed(1);

    console.log(`  Sequential Duration:  ${seqDuration}ms`);
    console.log(`  Boris Duration:       ${borisDuration}ms`);
    console.log(`  ${colors.green}Speedup:             ${speedup}x${colors.reset}`);
    console.log(`  Parallel Efficiency:  ${efficiency}%`);
    console.log();

    // Boris state analysis
    console.log(`${colors.bright}${colors.magenta}🎭 Boris State Analysis${colors.reset}`);
    console.log('─'.repeat(50));

    const borisState = borisSummary.boris.state;
    console.log(`  Total Executions:     ${borisState.total_executions || 0}`);
    console.log(`  Successful:           ${borisState.successful_executions || 0}`);
    console.log(`  Failed:               ${borisState.failed_executions || 0}`);
    console.log(`  Active Missions:      ${borisState.active_missions?.length || 0}`);

    if (borisSummary.boris.metrics) {
      console.log(`\n  ${colors.cyan}Metrics:${colors.reset}`);
      Object.entries(borisSummary.boris.metrics).forEach(([key, value]) => {
        console.log(`    ${key}: ${JSON.stringify(value)}`);
      });
    }
    console.log();

    // Save results
    const resultsPath = './test/results/boris-comparison.json';
    await fs.mkdir(path.dirname(resultsPath), { recursive: true });

    const results = {
      timestamp: new Date().toISOString(),
      sequential: {
        duration: seqDuration,
        summary: seqSummary
      },
      boris: {
        duration: borisDuration,
        summary: borisSummary
      },
      performance: {
        speedup,
        efficiency: parseFloat(efficiency),
        modes: modeResults
      }
    };

    await fs.writeFile(resultsPath, JSON.stringify(results, null, 2));
    console.log(`${colors.green}✓ Results saved to ${resultsPath}${colors.reset}\n`);

    // Final summary
    console.log(`${colors.bright}${colors.green}🎉 All tests completed successfully!${colors.reset}`);
    console.log(`${colors.cyan}Boris orchestration achieved ${speedup}x speedup with ${borisSummary.boris.successRate}% success rate${colors.reset}`);

  } catch (error) {
    console.error(`${colors.red}✗ Test failed:${colors.reset}`, error);
    process.exit(1);
  }
}

// Run comparison tests
if (require.main === module) {
  compareExecutions().catch(console.error);
}

export { compareExecutions };