#!/usr/bin/env node

/**
 * Boris Performance Benchmark Suite
 * Comprehensive performance testing for HomeSkilletBoris orchestration
 */

import { performance } from 'perf_hooks';
import * as fs from 'fs/promises';
import * as path from 'path';
import { BorisPipelineExecutor } from '../src/registry/BorisPipelineExecutor';
import * as BorisModule from '../crates/homeskillet_boris/pkg/homeskillet_boris';

const { BorisWASM, ConfigFactory, MissionFactory, Utils } = BorisModule;

interface BenchmarkResult {
  name: string;
  mode: string;
  iterations: number;
  avgDuration: number;
  minDuration: number;
  maxDuration: number;
  stdDev: number;
  successRate: number;
  throughput: number;
  metadata?: any;
}

class BorisBenchmark {
  private results: BenchmarkResult[] = [];
  private outputPath: string;

  constructor(outputPath = './benchmark/results') {
    this.outputPath = outputPath;
  }

  /**
   * Benchmark Boris mission execution
   */
  async benchmarkMissionExecution(
    mode: 'governor' | 'constructor' | 'infrastructure' | 'hybrid',
    missionComplexity: 'simple' | 'complex',
    iterations = 100
  ): Promise<BenchmarkResult> {
    console.log(`\n📊 Benchmarking ${mode} mode with ${missionComplexity} missions (${iterations} iterations)...`);

    // Initialize Boris
    BorisModule.init();
    const config = this.getConfigForMode(mode);
    const boris = new BorisWASM(config);

    const durations: number[] = [];
    let successCount = 0;

    for (let i = 0; i < iterations; i++) {
      const mission = this.createMission(missionComplexity, i);

      const start = performance.now();
      try {
        await boris.execute_mission(mission);
        successCount++;
      } catch (error) {
        // Count failures
      }
      const duration = performance.now() - start;
      durations.push(duration);

      // Progress indicator
      if ((i + 1) % 10 === 0) {
        process.stdout.write(`\r  Progress: ${i + 1}/${iterations} iterations`);
      }
    }
    process.stdout.write('\r  ✓ Completed all iterations                    \n');

    const result: BenchmarkResult = {
      name: `${mode}_${missionComplexity}_missions`,
      mode,
      iterations,
      avgDuration: this.average(durations),
      minDuration: Math.min(...durations),
      maxDuration: Math.max(...durations),
      stdDev: this.standardDeviation(durations),
      successRate: (successCount / iterations) * 100,
      throughput: 1000 / this.average(durations), // missions per second
      metadata: {
        complexity: missionComplexity,
        borisId: boris.get_id(),
        finalSuccessRate: boris.get_success_rate()
      }
    };

    this.results.push(result);
    return result;
  }

  /**
   * Benchmark parallel stage execution
   */
  async benchmarkParallelExecution(
    parallelStages: number[],
    iterations = 10
  ): Promise<BenchmarkResult[]> {
    console.log(`\n🚀 Benchmarking parallel execution scalability...`);

    const stageResults: BenchmarkResult[] = [];

    for (const numStages of parallelStages) {
      console.log(`\n  Testing with ${numStages} parallel stages...`);

      const durations: number[] = [];
      let successCount = 0;

      for (let i = 0; i < iterations; i++) {
        const boris = new BorisWASM(ConfigFactory.hybrid(true, 120));
        const missions = Array(numStages).fill(0).map((_, idx) =>
          MissionFactory.complex(
            `stage_${idx}`,
            `Parallel stage ${idx}`,
            true,
            true,
            false
          )
        );

        const start = performance.now();
        try {
          await Promise.all(missions.map(m => boris.execute_mission(m)));
          successCount++;
        } catch (error) {
          // Count failures
        }
        const duration = performance.now() - start;
        durations.push(duration);
      }

      const result: BenchmarkResult = {
        name: `parallel_${numStages}_stages`,
        mode: 'hybrid',
        iterations,
        avgDuration: this.average(durations),
        minDuration: Math.min(...durations),
        maxDuration: Math.max(...durations),
        stdDev: this.standardDeviation(durations),
        successRate: (successCount / iterations) * 100,
        throughput: (numStages * 1000) / this.average(durations), // stages per second
        metadata: {
          parallelStages: numStages,
          perStageAvg: this.average(durations) / numStages
        }
      };

      stageResults.push(result);
      this.results.push(result);
    }

    return stageResults;
  }

  /**
   * Benchmark memory usage
   */
  async benchmarkMemoryUsage(
    workloads: Array<{ name: string; missions: number }>,
    mode: 'governor' | 'constructor' | 'infrastructure' | 'hybrid' = 'hybrid'
  ): Promise<BenchmarkResult[]> {
    console.log(`\n💾 Benchmarking memory usage...`);

    const memoryResults: BenchmarkResult[] = [];

    for (const workload of workloads) {
      console.log(`\n  Testing ${workload.name} (${workload.missions} missions)...`);

      // Force garbage collection if available
      if (global.gc) {
        global.gc();
      }

      const memBefore = process.memoryUsage();
      const boris = new BorisWASM(this.getConfigForMode(mode));

      const missions = Array(workload.missions).fill(0).map((_, idx) =>
        MissionFactory.complex(
          `mission_${idx}`,
          `Memory test mission ${idx}`,
          true,
          true,
          true
        )
      );

      const start = performance.now();
      let successCount = 0;

      for (const mission of missions) {
        try {
          await boris.execute_mission(mission);
          successCount++;
        } catch (error) {
          // Count failures
        }
      }

      const duration = performance.now() - start;
      const memAfter = process.memoryUsage();

      const result: BenchmarkResult = {
        name: `memory_${workload.name}`,
        mode,
        iterations: workload.missions,
        avgDuration: duration / workload.missions,
        minDuration: 0,
        maxDuration: 0,
        stdDev: 0,
        successRate: (successCount / workload.missions) * 100,
        throughput: (workload.missions * 1000) / duration,
        metadata: {
          memoryDelta: {
            heapUsed: (memAfter.heapUsed - memBefore.heapUsed) / 1024 / 1024, // MB
            heapTotal: (memAfter.heapTotal - memBefore.heapTotal) / 1024 / 1024, // MB
            external: (memAfter.external - memBefore.external) / 1024 / 1024, // MB
            arrayBuffers: (memAfter.arrayBuffers - memBefore.arrayBuffers) / 1024 / 1024 // MB
          },
          borisState: boris.get_state(),
          borisMetrics: boris.get_metrics()
        }
      };

      memoryResults.push(result);
      this.results.push(result);
    }

    return memoryResults;
  }

  /**
   * Benchmark different cadence tempos
   */
  async benchmarkCadenceTempo(
    tempos: number[],
    iterations = 50
  ): Promise<BenchmarkResult[]> {
    console.log(`\n🎵 Benchmarking cadence tempo effects...`);

    const tempoResults: BenchmarkResult[] = [];

    for (const tempo of tempos) {
      console.log(`\n  Testing ${tempo} BPM...`);

      const boris = new BorisWASM(ConfigFactory.hybrid(true, tempo));
      const durations: number[] = [];
      let successCount = 0;

      for (let i = 0; i < iterations; i++) {
        const mission = MissionFactory.complex(
          `tempo_test_${i}`,
          `Testing tempo ${tempo}`,
          true,
          true,
          false
        );

        const start = performance.now();
        try {
          await boris.execute_mission(mission);
          successCount++;
        } catch (error) {
          // Count failures
        }
        const duration = performance.now() - start;
        durations.push(duration);
      }

      const result: BenchmarkResult = {
        name: `cadence_tempo_${tempo}`,
        mode: 'hybrid',
        iterations,
        avgDuration: this.average(durations),
        minDuration: Math.min(...durations),
        maxDuration: Math.max(...durations),
        stdDev: this.standardDeviation(durations),
        successRate: (successCount / iterations) * 100,
        throughput: 1000 / this.average(durations),
        metadata: {
          tempo,
          beatInterval: 60000 / tempo, // ms per beat
          finalState: boris.get_state()
        }
      };

      tempoResults.push(result);
      this.results.push(result);
    }

    return tempoResults;
  }

  /**
   * Run comprehensive benchmark suite
   */
  async runFullSuite(): Promise<void> {
    console.log('🎯 Boris Performance Benchmark Suite');
    console.log('=' . repeat(50));

    const startTime = Date.now();

    // Test 1: Mission execution across modes
    const modes: Array<'governor' | 'constructor' | 'infrastructure' | 'hybrid'> =
      ['governor', 'constructor', 'infrastructure', 'hybrid'];

    for (const mode of modes) {
      await this.benchmarkMissionExecution(mode, 'simple', 100);
      await this.benchmarkMissionExecution(mode, 'complex', 50);
    }

    // Test 2: Parallel execution scalability
    await this.benchmarkParallelExecution([1, 2, 4, 8, 16, 32], 10);

    // Test 3: Memory usage
    await this.benchmarkMemoryUsage([
      { name: 'small', missions: 10 },
      { name: 'medium', missions: 100 },
      { name: 'large', missions: 1000 }
    ]);

    // Test 4: Cadence tempo effects
    await this.benchmarkCadenceTempo([60, 90, 120, 140, 180], 50);

    const totalTime = Date.now() - startTime;

    // Generate report
    await this.generateReport(totalTime);
  }

  /**
   * Generate benchmark report
   */
  private async generateReport(totalTime: number): Promise<void> {
    console.log('\n\n📈 Benchmark Results Summary');
    console.log('=' . repeat(50));

    // Group results by category
    const missionResults = this.results.filter(r => r.name.includes('missions'));
    const parallelResults = this.results.filter(r => r.name.includes('parallel'));
    const memoryResults = this.results.filter(r => r.name.includes('memory'));
    const cadenceResults = this.results.filter(r => r.name.includes('cadence'));

    // Print summary tables
    console.log('\n🎯 Mission Execution Performance:');
    this.printTable(missionResults, ['mode', 'avgDuration', 'throughput', 'successRate']);

    console.log('\n🚀 Parallel Scalability:');
    this.printTable(parallelResults, ['name', 'avgDuration', 'throughput', 'metadata.parallelStages']);

    console.log('\n💾 Memory Usage:');
    this.printTable(memoryResults, ['name', 'iterations', 'metadata.memoryDelta.heapUsed']);

    console.log('\n🎵 Cadence Tempo Effects:');
    this.printTable(cadenceResults, ['metadata.tempo', 'avgDuration', 'throughput']);

    // Save detailed results
    await this.saveResults(totalTime);

    console.log(`\n✅ Benchmark completed in ${(totalTime / 1000).toFixed(2)}s`);
    console.log(`📊 Results saved to ${this.outputPath}/boris-benchmark-results.json`);
  }

  /**
   * Save benchmark results to file
   */
  private async saveResults(totalTime: number): Promise<void> {
    await fs.mkdir(this.outputPath, { recursive: true });

    const report = {
      timestamp: new Date().toISOString(),
      totalDuration: totalTime,
      environment: {
        node: process.version,
        platform: process.platform,
        arch: process.arch,
        memory: process.memoryUsage()
      },
      results: this.results,
      summary: {
        totalTests: this.results.length,
        avgSuccessRate: this.average(this.results.map(r => r.successRate)),
        bestThroughput: Math.max(...this.results.map(r => r.throughput)),
        worstThroughput: Math.min(...this.results.map(r => r.throughput))
      }
    };

    await fs.writeFile(
      path.join(this.outputPath, 'boris-benchmark-results.json'),
      JSON.stringify(report, null, 2)
    );

    // Generate CSV for analysis
    const csv = this.resultsToCSV();
    await fs.writeFile(
      path.join(this.outputPath, 'boris-benchmark-results.csv'),
      csv
    );
  }

  // Helper methods
  private getConfigForMode(mode: string): any {
    const cadenceEnabled = true;
    const tempoBpm = 120;

    switch (mode) {
      case 'governor':
        return ConfigFactory.governor(cadenceEnabled, tempoBpm);
      case 'constructor':
        return ConfigFactory.constructor(cadenceEnabled, tempoBpm);
      case 'infrastructure':
        return ConfigFactory.infrastructure(cadenceEnabled, tempoBpm);
      case 'hybrid':
      default:
        return ConfigFactory.hybrid(cadenceEnabled, tempoBpm);
    }
  }

  private createMission(complexity: string, index: number): any {
    if (complexity === 'simple') {
      return MissionFactory.simple(
        `mission_${index}`,
        `Simple mission ${index}`,
        false,
        true,
        false
      );
    } else {
      return MissionFactory.complex(
        `mission_${index}`,
        `Complex mission ${index}`,
        true,
        true,
        true
      );
    }
  }

  private average(values: number[]): number {
    return values.reduce((a, b) => a + b, 0) / values.length;
  }

  private standardDeviation(values: number[]): number {
    const avg = this.average(values);
    const squareDiffs = values.map(value => Math.pow(value - avg, 2));
    return Math.sqrt(this.average(squareDiffs));
  }

  private printTable(results: BenchmarkResult[], columns: string[]): void {
    if (results.length === 0) return;

    // Print header
    const headers = columns.map(c => c.split('.').pop()!.padEnd(15));
    console.log('  ' + headers.join(' | '));
    console.log('  ' + '-'.repeat(headers.join(' | ').length));

    // Print rows
    for (const result of results) {
      const values = columns.map(col => {
        const value = col.split('.').reduce((obj, key) => obj?.[key], result as any);
        if (typeof value === 'number') {
          return value.toFixed(2).padEnd(15);
        }
        return String(value || '').padEnd(15);
      });
      console.log('  ' + values.join(' | '));
    }
  }

  private resultsToCSV(): string {
    const headers = ['name', 'mode', 'iterations', 'avgDuration', 'minDuration',
                     'maxDuration', 'stdDev', 'successRate', 'throughput'];
    const rows = this.results.map(r =>
      headers.map(h => r[h as keyof BenchmarkResult] || '').join(',')
    );
    return [headers.join(','), ...rows].join('\n');
  }
}

// Run benchmark if called directly
if (require.main === module) {
  const benchmark = new BorisBenchmark();
  benchmark.runFullSuite().catch(console.error);
}

export { BorisBenchmark, BenchmarkResult };