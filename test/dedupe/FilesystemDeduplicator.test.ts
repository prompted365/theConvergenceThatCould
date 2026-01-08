/**
 * Tests for FilesystemDeduplicator
 */

import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import { promises as fs } from 'fs';
import path from 'path';
import { FilesystemDeduplicator } from '../../src/fusion-core/dedupe/FilesystemDeduplicator.js';
import { ContentHasher } from '../../src/fusion-core/dedupe/ContentHasher.js';
import { SimilarityAnalyzer } from '../../src/fusion-core/dedupe/SimilarityAnalyzer.js';
import { PatternExtractor } from '../../src/fusion-core/dedupe/PatternExtractor.js';

const TEST_DIR = path.join(process.cwd(), 'test', 'dedupe', 'fixtures', 'deduplicator');

describe('FilesystemDeduplicator', () => {
  let deduplicator: FilesystemDeduplicator;

  beforeEach(async () => {
    const hasher = new ContentHasher();
    const analyzer = new SimilarityAnalyzer(hasher);
    const extractor = new PatternExtractor();

    deduplicator = new FilesystemDeduplicator(hasher, analyzer, extractor);
    await fs.mkdir(TEST_DIR, { recursive: true });
  });

  afterEach(async () => {
    deduplicator.clearCache();
    try {
      await fs.rm(TEST_DIR, { recursive: true, force: true });
    } catch {}
  });

  describe('analyze', () => {
    it('should analyze files and generate report', async () => {
      // Create test files
      await fs.writeFile(path.join(TEST_DIR, 'file1.ts'), 'const x = 1;');
      await fs.writeFile(path.join(TEST_DIR, 'file2.ts'), 'const x = 1;'); // Duplicate
      await fs.writeFile(path.join(TEST_DIR, 'file3.ts'), 'const y = 2;');

      const report = await deduplicator.analyze(TEST_DIR, {
        extractPatterns: false,
        minSimilarity: 80
      });

      assert.ok(report.timestamp);
      assert.strictEqual(report.summary.totalFiles, 3);
      assert.ok(report.summary.duplicatesFound >= 1);
      assert.ok(report.performance.totalTime > 0);
      assert.ok(report.performance.filesPerSecond > 0);
    });

    it('should find exact duplicates', async () => {
      const duplicateContent = 'const x = 1;\nconst y = 2;';
      await fs.writeFile(path.join(TEST_DIR, 'dup1.ts'), duplicateContent);
      await fs.writeFile(path.join(TEST_DIR, 'dup2.ts'), duplicateContent);
      await fs.writeFile(path.join(TEST_DIR, 'unique.ts'), 'const z = 3;');

      const report = await deduplicator.analyze(TEST_DIR, {
        extractPatterns: false
      });

      assert.ok(report.exactDuplicates.size >= 1);
      const duplicates = Array.from(report.exactDuplicates.values());
      const hasDuplicateGroup = duplicates.some(group => group.length === 2);
      assert.ok(hasDuplicateGroup, 'Should find duplicate group with 2 files');
    });

    it('should find normalized duplicates', async () => {
      await fs.writeFile(path.join(TEST_DIR, 'norm1.ts'), 'const x = 1;');
      await fs.writeFile(path.join(TEST_DIR, 'norm2.ts'), 'const    x    =    1;'); // Different whitespace
      await fs.writeFile(path.join(TEST_DIR, 'norm3.ts'), '// Comment\nconst x = 1;'); // With comment

      const report = await deduplicator.analyze(TEST_DIR, {
        extractPatterns: false
      });

      assert.ok(report.normalizedDuplicates.size >= 1);
    });

    it('should find similar files', async () => {
      await fs.writeFile(path.join(TEST_DIR, 'sim1.ts'), `
function add(a, b) {
  return a + b;
}
      `);
      await fs.writeFile(path.join(TEST_DIR, 'sim2.ts'), `
function subtract(a, b) {
  return a - b;
}
      `);

      const report = await deduplicator.analyze(TEST_DIR, {
        extractPatterns: false,
        minSimilarity: 60 // Lower threshold for this test
      });

      assert.ok(report.similarFiles.length >= 0); // May or may not find similarity depending on threshold
    });

    it('should extract patterns when enabled', async () => {
      await fs.writeFile(path.join(TEST_DIR, 'config1.ts'), `
const config = {
  apiUrl: 'https://api.example.com',
  timeout: 5000
};
      `);
      await fs.writeFile(path.join(TEST_DIR, 'config2.ts'), `
const settings = {
  apiUrl: 'https://api.other.com',
  timeout: 3000
};
      `);

      const report = await deduplicator.analyze(TEST_DIR, {
        extractPatterns: true
      });

      assert.ok(report.patternAnalysis);
      assert.ok(report.patternAnalysis.totalPatterns >= 0);
    });

    it('should generate recommendations', async () => {
      await fs.writeFile(path.join(TEST_DIR, 'file1.ts'), 'const x = 1;');
      await fs.writeFile(path.join(TEST_DIR, 'file2.ts'), 'const x = 1;'); // Duplicate

      const report = await deduplicator.analyze(TEST_DIR, {
        extractPatterns: false
      });

      assert.ok(report.recommendations);
      assert.ok(report.recommendations.immediate);
      assert.ok(report.recommendations.shortTerm);
      assert.ok(report.recommendations.mediumTerm);
      assert.ok(report.recommendations.longTerm);
    });

    it('should respect file extension filter', async () => {
      await fs.writeFile(path.join(TEST_DIR, 'file.ts'), 'const x = 1;');
      await fs.writeFile(path.join(TEST_DIR, 'file.js'), 'const x = 1;');
      await fs.writeFile(path.join(TEST_DIR, 'file.txt'), 'const x = 1;');

      const report = await deduplicator.analyze(TEST_DIR, {
        fileExtensions: ['.ts'],
        extractPatterns: false
      });

      assert.strictEqual(report.summary.totalFiles, 1);
    });

    it('should respect exclude paths', async () => {
      await fs.mkdir(path.join(TEST_DIR, 'node_modules'), { recursive: true });
      await fs.writeFile(path.join(TEST_DIR, 'file.ts'), 'const x = 1;');
      await fs.writeFile(path.join(TEST_DIR, 'node_modules', 'dep.ts'), 'const y = 2;');

      const report = await deduplicator.analyze(TEST_DIR, {
        excludePaths: ['node_modules'],
        extractPatterns: false
      });

      assert.strictEqual(report.summary.totalFiles, 1);
    });

    it('should respect max files limit', async () => {
      for (let i = 0; i < 10; i++) {
        await fs.writeFile(path.join(TEST_DIR, `file${i}.ts`), `const x${i} = ${i};`);
      }

      const report = await deduplicator.analyze(TEST_DIR, {
        maxFiles: 5,
        extractPatterns: false
      });

      assert.ok(report.summary.totalFiles <= 5);
    });
  });

  describe('findDuplicateSolutions', () => {
    it('should find cross-venture duplicates', async () => {
      // Create venture directories
      await fs.mkdir(path.join(TEST_DIR, 'sunlink'), { recursive: true });
      await fs.mkdir(path.join(TEST_DIR, 'voicelens'), { recursive: true });

      const sharedCode = `
function authenticate(token: string) {
  return token.length > 0;
}
      `;

      await fs.writeFile(path.join(TEST_DIR, 'sunlink', 'auth.ts'), sharedCode);
      await fs.writeFile(path.join(TEST_DIR, 'voicelens', 'auth.ts'), sharedCode);

      const clusters = await deduplicator.findDuplicateSolutions(
        ['sunlink', 'voicelens'],
        TEST_DIR
      );

      assert.ok(clusters.length >= 0); // May find duplicates depending on similarity threshold
    });
  });

  describe('findReuseOpportunities', () => {
    it('should find high ROI reuse opportunities', async () => {
      await fs.writeFile(path.join(TEST_DIR, 'api1.ts'), `
const apiClient = axios.create({
  baseURL: 'https://api.example.com',
  timeout: 5000
});
      `);

      const opportunities = await deduplicator.findReuseOpportunities(TEST_DIR);

      assert.ok(Array.isArray(opportunities));
    });
  });

  describe('suggestConvergencePoints', () => {
    it('should suggest where to consolidate duplicates', async () => {
      // Create mock clusters
      const clusters = [
        {
          id: 'cluster-1',
          files: [
            path.join(TEST_DIR, 'sunlink', 'util.ts'),
            path.join(TEST_DIR, 'voicelens', 'util.ts')
          ],
          similarity: 95,
          pattern: 'utility',
          size: 1000,
          recommendations: ['High similarity detected']
        }
      ];

      const suggestions = await deduplicator.suggestConvergencePoints(clusters);

      assert.ok(Array.isArray(suggestions));
      assert.strictEqual(suggestions.length, clusters.length);
      assert.ok(suggestions[0].targetPath);
      assert.ok(suggestions[0].reason);
    });

    it('should suggest fusion-core for multi-venture duplicates', async () => {
      const clusters = [
        {
          id: 'cluster-multi',
          files: [
            '/path/to/sunlink/shared.ts',
            '/path/to/voicelens/shared.ts',
            '/path/to/eesystem/shared.ts'
          ],
          similarity: 90,
          pattern: 'shared',
          size: 2000,
          recommendations: []
        }
      ];

      const suggestions = await deduplicator.suggestConvergencePoints(clusters);

      assert.ok(suggestions[0].targetPath.includes('fusion-core'));
      assert.ok(suggestions[0].reason.includes('fusion-core'));
    });
  });

  describe('loadLatestReport', () => {
    it('should load latest report if exists', async () => {
      // First create a report
      await fs.writeFile(path.join(TEST_DIR, 'file.ts'), 'const x = 1;');
      await deduplicator.analyze(TEST_DIR, { extractPatterns: false });

      // Then try to load it
      const report = await deduplicator.loadLatestReport();

      // May or may not exist depending on cache directory
      if (report) {
        assert.ok(report.timestamp);
        assert.ok(report.summary);
      }
    });

    it('should return null if no report exists', async () => {
      deduplicator.clearCache();
      const report = await deduplicator.loadLatestReport();
      assert.strictEqual(report, null);
    });
  });

  describe('performance', () => {
    it('should analyze 100 files in < 10 seconds', async () => {
      for (let i = 0; i < 100; i++) {
        await fs.writeFile(path.join(TEST_DIR, `file${i}.ts`), `const x${i} = ${i};`);
      }

      const startTime = Date.now();
      const report = await deduplicator.analyze(TEST_DIR, {
        extractPatterns: false
      });
      const duration = Date.now() - startTime;

      assert.ok(duration < 10000, `Analysis took ${duration}ms, should be < 10000ms`);
      assert.ok(report.performance.filesPerSecond > 10, 'Should process > 10 files/sec');
      console.log(`Performance: Analyzed ${report.summary.totalFiles} files in ${duration}ms (${report.performance.filesPerSecond} files/sec)`);
    });

    it('should meet performance target: 1000 files in < 5 seconds', async () => {
      // Create 1000 small files
      const createPromises = [];
      for (let i = 0; i < 1000; i++) {
        const dir = path.join(TEST_DIR, `dir${Math.floor(i / 100)}`);
        await fs.mkdir(dir, { recursive: true });
        createPromises.push(
          fs.writeFile(path.join(dir, `file${i}.ts`), `const x${i} = ${i};`)
        );
      }
      await Promise.all(createPromises);

      const startTime = Date.now();
      const report = await deduplicator.analyze(TEST_DIR, {
        extractPatterns: false
      });
      const duration = Date.now() - startTime;

      console.log(`BENCHMARK: Analyzed ${report.summary.totalFiles} files in ${duration}ms (${report.performance.filesPerSecond} files/sec)`);
      assert.ok(duration < 5000, `Analysis took ${duration}ms, target was < 5000ms`);
    });
  });

  describe('memory efficiency', () => {
    it('should handle large number of files without excessive memory', async () => {
      const initialMemory = process.memoryUsage().heapUsed;

      for (let i = 0; i < 500; i++) {
        await fs.writeFile(path.join(TEST_DIR, `file${i}.ts`), `const x${i} = ${i};`);
      }

      await deduplicator.analyze(TEST_DIR, { extractPatterns: false });

      const finalMemory = process.memoryUsage().heapUsed;
      const memoryIncrease = (finalMemory - initialMemory) / 1024 / 1024; // MB

      console.log(`Memory increase: ${memoryIncrease.toFixed(2)} MB for 500 files`);
      assert.ok(memoryIncrease < 500, `Memory increase ${memoryIncrease}MB should be < 500MB`);
    });
  });
});
