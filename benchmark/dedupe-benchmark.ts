#!/usr/bin/env node
/**
 * Performance Benchmarks for Filesystem Deduplication System
 *
 * Validates performance requirements:
 * - Process 1000 files in < 5 seconds
 * - Memory efficiency (< 500MB for 1000 files)
 * - Hash computation speed
 * - Similarity analysis throughput
 */

import { promises as fs } from 'fs';
import path from 'path';
import { FilesystemDeduplicator } from '../src/fusion-core/dedupe/FilesystemDeduplicator.js';
import { ContentHasher } from '../src/fusion-core/dedupe/ContentHasher.js';
import { SimilarityAnalyzer } from '../src/fusion-core/dedupe/SimilarityAnalyzer.js';
import { PatternExtractor } from '../src/fusion-core/dedupe/PatternExtractor.js';

const BENCHMARK_DIR = path.join(process.cwd(), 'benchmark', 'dedupe-fixtures');

// ANSI color codes
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  red: '\x1b[31m',
  cyan: '\x1b[36m'
};

interface BenchmarkResult {
  name: string;
  duration: number;
  throughput: number;
  memoryUsed: number;
  passed: boolean;
  target: number;
}

async function setupBenchmarkData(fileCount: number): Promise<string[]> {
  console.log(`${colors.cyan}Setting up ${fileCount} test files...${colors.reset}`);

  await fs.mkdir(BENCHMARK_DIR, { recursive: true });

  const files: string[] = [];
  const templates = [
    (i: number) => `const value${i} = ${i};\nexport default value${i};`,
    (i: number) => `function func${i}() {\n  return ${i};\n}`,
    (i: number) => `interface Type${i} {\n  id: number;\n  name: string;\n}`,
    (i: number) => `class Class${i} {\n  private value = ${i};\n  getValue() { return this.value; }\n}`,
    (i: number) => `export const config${i} = {\n  apiUrl: 'https://api.example.com',\n  timeout: ${i * 1000}\n};`
  ];

  const createPromises = [];
  for (let i = 0; i < fileCount; i++) {
    const dir = path.join(BENCHMARK_DIR, `dir${Math.floor(i / 100)}`);
    await fs.mkdir(dir, { recursive: true });

    const template = templates[i % templates.length];
    const content = template(i);
    const file = path.join(dir, `file${i}.ts`);

    createPromises.push(fs.writeFile(file, content));
    files.push(file);
  }

  await Promise.all(createPromises);
  console.log(`${colors.green}Created ${fileCount} test files${colors.reset}\n`);

  return files;
}

async function cleanupBenchmarkData(): Promise<void> {
  try {
    await fs.rm(BENCHMARK_DIR, { recursive: true, force: true });
  } catch (error) {
    console.error('Error cleaning up:', error);
  }
}

async function benchmarkHashing(hasher: ContentHasher, files: string[]): Promise<BenchmarkResult> {
  console.log(`${colors.yellow}Benchmark: Hashing ${files.length} files${colors.reset}`);

  const startMemory = process.memoryUsage().heapUsed;
  const startTime = Date.now();

  const hashes = await hasher.hashFiles(files, undefined, 20);

  const duration = Date.now() - startTime;
  const endMemory = process.memoryUsage().heapUsed;
  const memoryUsed = (endMemory - startMemory) / 1024 / 1024; // MB
  const throughput = Math.round((files.length / duration) * 1000);

  const target = files.length >= 1000 ? 5000 : 2000;
  const passed = duration < target;

  console.log(`  Duration: ${duration}ms`);
  console.log(`  Throughput: ${throughput} files/sec`);
  console.log(`  Memory: ${memoryUsed.toFixed(2)} MB`);
  console.log(`  Status: ${passed ? colors.green + 'PASSED' : colors.red + 'FAILED'}${colors.reset}`);
  console.log();

  return {
    name: 'Hashing',
    duration,
    throughput,
    memoryUsed,
    passed,
    target
  };
}

async function benchmarkSimilarity(analyzer: SimilarityAnalyzer, files: string[]): Promise<BenchmarkResult> {
  console.log(`${colors.yellow}Benchmark: Similarity Analysis (${files.slice(0, 50).length} files)${colors.reset}`);

  // Only analyze subset for similarity (it's O(n²))
  const subset = files.slice(0, 50);

  const startMemory = process.memoryUsage().heapUsed;
  const startTime = Date.now();

  const similar = await analyzer.findSimilarFiles(subset, { minSimilarity: 80 });

  const duration = Date.now() - startTime;
  const endMemory = process.memoryUsage().heapUsed;
  const memoryUsed = (endMemory - startMemory) / 1024 / 1024; // MB
  const throughput = Math.round((subset.length / duration) * 1000);

  const target = 5000;
  const passed = duration < target;

  console.log(`  Duration: ${duration}ms`);
  console.log(`  Throughput: ${throughput} files/sec`);
  console.log(`  Similar pairs found: ${similar.length}`);
  console.log(`  Memory: ${memoryUsed.toFixed(2)} MB`);
  console.log(`  Status: ${passed ? colors.green + 'PASSED' : colors.red + 'FAILED'}${colors.reset}`);
  console.log();

  return {
    name: 'Similarity Analysis',
    duration,
    throughput,
    memoryUsed,
    passed,
    target
  };
}

async function benchmarkPatternExtraction(extractor: PatternExtractor, files: string[]): Promise<BenchmarkResult> {
  console.log(`${colors.yellow}Benchmark: Pattern Extraction (${files.length} files)${colors.reset}`);

  const startMemory = process.memoryUsage().heapUsed;
  const startTime = Date.now();

  const analysis = await extractor.analyzePatterns(files);

  const duration = Date.now() - startTime;
  const endMemory = process.memoryUsage().heapUsed;
  const memoryUsed = (endMemory - startMemory) / 1024 / 1024; // MB
  const throughput = Math.round((files.length / duration) * 1000);

  const target = files.length >= 1000 ? 10000 : 5000;
  const passed = duration < target;

  console.log(`  Duration: ${duration}ms`);
  console.log(`  Throughput: ${throughput} files/sec`);
  console.log(`  Patterns found: ${analysis.totalPatterns}`);
  console.log(`  Memory: ${memoryUsed.toFixed(2)} MB`);
  console.log(`  Status: ${passed ? colors.green + 'PASSED' : colors.red + 'FAILED'}${colors.reset}`);
  console.log();

  return {
    name: 'Pattern Extraction',
    duration,
    throughput,
    memoryUsed,
    passed,
    target
  };
}

async function benchmarkFullAnalysis(deduplicator: FilesystemDeduplicator): Promise<BenchmarkResult> {
  console.log(`${colors.yellow}Benchmark: Full Deduplication Analysis${colors.reset}`);

  const startMemory = process.memoryUsage().heapUsed;
  const startTime = Date.now();

  const report = await deduplicator.analyze(BENCHMARK_DIR, {
    extractPatterns: true,
    minSimilarity: 80
  });

  const duration = Date.now() - startTime;
  const endMemory = process.memoryUsage().heapUsed;
  const memoryUsed = (endMemory - startMemory) / 1024 / 1024; // MB
  const throughput = report.performance.filesPerSecond;

  const target = report.summary.totalFiles >= 1000 ? 5000 : 3000;
  const passed = duration < target;

  console.log(`  Duration: ${duration}ms`);
  console.log(`  Files analyzed: ${report.summary.totalFiles}`);
  console.log(`  Throughput: ${throughput} files/sec`);
  console.log(`  Duplicates found: ${report.summary.duplicatesFound}`);
  console.log(`  Patterns extracted: ${report.summary.patternsExtracted}`);
  console.log(`  Memory: ${memoryUsed.toFixed(2)} MB`);
  console.log(`  Status: ${passed ? colors.green + 'PASSED' : colors.red + 'FAILED'}${colors.reset}`);
  console.log();

  return {
    name: 'Full Analysis',
    duration,
    throughput,
    memoryUsed,
    passed,
    target
  };
}

async function runBenchmarks() {
  console.log(`${colors.bright}${colors.blue}`);
  console.log('='.repeat(60));
  console.log('  FILESYSTEM DEDUPLICATION BENCHMARKS');
  console.log('='.repeat(60));
  console.log(colors.reset);
  console.log();

  const results: BenchmarkResult[] = [];

  try {
    // Setup
    const fileCount = 1000;
    const files = await setupBenchmarkData(fileCount);

    // Initialize components
    const hasher = new ContentHasher();
    const analyzer = new SimilarityAnalyzer(hasher);
    const extractor = new PatternExtractor();
    const deduplicator = new FilesystemDeduplicator(hasher, analyzer, extractor);

    // Run individual benchmarks
    results.push(await benchmarkHashing(hasher, files));
    results.push(await benchmarkSimilarity(analyzer, files));
    results.push(await benchmarkPatternExtraction(extractor, files));
    results.push(await benchmarkFullAnalysis(deduplicator));

    // Summary
    console.log(`${colors.bright}${colors.blue}`);
    console.log('='.repeat(60));
    console.log('  BENCHMARK SUMMARY');
    console.log('='.repeat(60));
    console.log(colors.reset);
    console.log();

    const allPassed = results.every(r => r.passed);
    const totalDuration = results.reduce((sum, r) => sum + r.duration, 0);
    const avgMemory = results.reduce((sum, r) => sum + r.memoryUsed, 0) / results.length;

    console.log(`${colors.bright}Results:${colors.reset}`);
    for (const result of results) {
      const status = result.passed ? `${colors.green}✓ PASS${colors.reset}` : `${colors.red}✗ FAIL${colors.reset}`;
      console.log(`  ${status} ${result.name.padEnd(25)} ${result.duration}ms (target: ${result.target}ms)`);
    }
    console.log();

    console.log(`${colors.bright}Totals:${colors.reset}`);
    console.log(`  Total time: ${totalDuration}ms`);
    console.log(`  Average memory: ${avgMemory.toFixed(2)} MB`);
    console.log();

    // Validation gates
    console.log(`${colors.bright}Quality Gates:${colors.reset}`);

    const gate1 = results.find(r => r.name === 'Full Analysis');
    if (gate1) {
      const gate1Pass = gate1.duration < 5000 && gate1.memoryUsed < 500;
      console.log(`  ${gate1Pass ? colors.green + '✓' : colors.red + '✗'}${colors.reset} Process 1000 files in < 5s: ${gate1.duration}ms`);
      console.log(`  ${gate1.memoryUsed < 500 ? colors.green + '✓' : colors.red + '✗'}${colors.reset} Memory < 500MB: ${gate1.memoryUsed.toFixed(2)}MB`);
    }

    const gate2 = results.find(r => r.name === 'Hashing');
    if (gate2) {
      const gate2Pass = gate2.throughput > 200;
      console.log(`  ${gate2Pass ? colors.green + '✓' : colors.red + '✗'}${colors.reset} Hash throughput > 200 files/sec: ${gate2.throughput}`);
    }

    console.log();

    if (allPassed) {
      console.log(`${colors.bright}${colors.green}✓ ALL BENCHMARKS PASSED${colors.reset}`);
      console.log();
      process.exit(0);
    } else {
      console.log(`${colors.bright}${colors.red}✗ SOME BENCHMARKS FAILED${colors.reset}`);
      console.log();
      process.exit(1);
    }

  } catch (error) {
    console.error(`${colors.red}Benchmark error:${colors.reset}`, error);
    process.exit(1);
  } finally {
    // Cleanup
    await cleanupBenchmarkData();
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  runBenchmarks().catch(console.error);
}

export { runBenchmarks };
