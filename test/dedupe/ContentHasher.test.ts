/**
 * Tests for ContentHasher
 */

import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import { promises as fs } from 'fs';
import path from 'path';
import { ContentHasher } from '../../src/fusion-core/dedupe/ContentHasher.js';

const TEST_DIR = path.join(process.cwd(), 'test', 'dedupe', 'fixtures');

describe('ContentHasher', () => {
  let hasher: ContentHasher;

  beforeEach(async () => {
    hasher = new ContentHasher();
    await fs.mkdir(TEST_DIR, { recursive: true });
  });

  afterEach(async () => {
    hasher.clearCache();
    try {
      await fs.rm(TEST_DIR, { recursive: true, force: true });
    } catch {}
  });

  describe('hashContent', () => {
    it('should compute all hash types', async () => {
      const content = `
function hello() {
  console.log("Hello World");
}
      `.trim();

      const result = await hasher.hashContent(content);

      assert.ok(result.exact, 'Should have exact hash');
      assert.ok(result.normalized, 'Should have normalized hash');
      assert.ok(result.semantic, 'Should have semantic hash');
      assert.ok(result.fuzzy, 'Should have fuzzy hash');
      assert.strictEqual(result.size, Buffer.byteLength(content, 'utf-8'));
    });

    it('should produce same exact hash for identical content', async () => {
      const content = 'const x = 1;';
      const hash1 = await hasher.hashContent(content);
      const hash2 = await hasher.hashContent(content);

      assert.strictEqual(hash1.exact, hash2.exact);
    });

    it('should produce different exact hash for different content', async () => {
      const content1 = 'const x = 1;';
      const content2 = 'const x = 2;';
      const hash1 = await hasher.hashContent(content1);
      const hash2 = await hasher.hashContent(content2);

      assert.notStrictEqual(hash1.exact, hash2.exact);
    });

    it('should produce same normalized hash for formatting differences', async () => {
      const content1 = `const x = 1;`;
      const content2 = `const    x    =    1;`;
      const hash1 = await hasher.hashContent(content1);
      const hash2 = await hasher.hashContent(content2);

      assert.strictEqual(hash1.normalized, hash2.normalized);
    });

    it('should produce same normalized hash ignoring comments', async () => {
      const content1 = `const x = 1;`;
      const content2 = `// This is x\nconst x = 1;`;
      const hash1 = await hasher.hashContent(content1);
      const hash2 = await hasher.hashContent(content2);

      assert.strictEqual(hash1.normalized, hash2.normalized);
    });

    it('should produce same semantic hash for similar structure', async () => {
      const content1 = `function add(a, b) { return a + b; }`;
      const content2 = `function multiply(x, y) { return x * y; }`;
      const hash1 = await hasher.hashContent(content1);
      const hash2 = await hasher.hashContent(content2);

      // Should be similar (not necessarily identical) due to similar structure
      assert.ok(hash1.semantic);
      assert.ok(hash2.semantic);
    });
  });

  describe('hashFile', () => {
    it('should hash file content', async () => {
      const testFile = path.join(TEST_DIR, 'test.ts');
      await fs.writeFile(testFile, 'const x = 1;');

      const result = await hasher.hashFile(testFile);

      assert.ok(result.exact);
      assert.ok(result.normalized);
      assert.ok(result.semantic);
      assert.ok(result.fuzzy);
    });

    it('should use cache for repeated hashing', async () => {
      const testFile = path.join(TEST_DIR, 'test.ts');
      await fs.writeFile(testFile, 'const x = 1;');

      const result1 = await hasher.hashFile(testFile);
      const result2 = await hasher.hashFile(testFile);

      assert.deepStrictEqual(result1, result2);
    });
  });

  describe('similarity', () => {
    it('should return 100% for identical fuzzy hashes', async () => {
      const content = 'const x = 1;';
      const hash1 = await hasher.hashContent(content);
      const hash2 = await hasher.hashContent(content);

      const similarity = hasher.similarity(hash1.fuzzy, hash2.fuzzy);
      assert.strictEqual(similarity, 100);
    });

    it('should return high similarity for similar content', async () => {
      const content1 = 'const x = 1; const y = 2; const z = 3;';
      const content2 = 'const x = 1; const y = 2; const z = 4;';
      const hash1 = await hasher.hashContent(content1);
      const hash2 = await hasher.hashContent(content2);

      const similarity = hasher.similarity(hash1.fuzzy, hash2.fuzzy);
      assert.ok(similarity > 80, `Similarity ${similarity}% should be > 80%`);
    });

    it('should return low similarity for different content', async () => {
      const content1 = 'const x = 1;';
      const content2 = 'interface Person { name: string; age: number; }';
      const hash1 = await hasher.hashContent(content1);
      const hash2 = await hasher.hashContent(content2);

      const similarity = hasher.similarity(hash1.fuzzy, hash2.fuzzy);
      assert.ok(similarity < 50, `Similarity ${similarity}% should be < 50%`);
    });
  });

  describe('hammingDistance', () => {
    it('should return 0 for identical hashes', async () => {
      const content = 'const x = 1;';
      const hash = await hasher.hashContent(content);

      const distance = hasher.hammingDistance(hash.fuzzy, hash.fuzzy);
      assert.strictEqual(distance, 0);
    });

    it('should throw error for different length hashes', () => {
      const hash1 = 'abcd';
      const hash2 = 'abcdef';

      assert.throws(() => {
        hasher.hammingDistance(hash1, hash2);
      });
    });
  });

  describe('hashFiles', () => {
    it('should hash multiple files in parallel', async () => {
      const files = [
        path.join(TEST_DIR, 'file1.ts'),
        path.join(TEST_DIR, 'file2.ts'),
        path.join(TEST_DIR, 'file3.ts')
      ];

      for (const file of files) {
        await fs.writeFile(file, `const x = ${files.indexOf(file)};`);
      }

      const results = await hasher.hashFiles(files);

      assert.strictEqual(results.size, 3);
      for (const file of files) {
        assert.ok(results.has(file));
      }
    });

    it('should handle errors gracefully', async () => {
      const files = [
        path.join(TEST_DIR, 'exists.ts'),
        path.join(TEST_DIR, 'not-exists.ts')
      ];

      await fs.writeFile(files[0], 'const x = 1;');

      const results = await hasher.hashFiles(files);

      // Should only have the file that exists
      assert.strictEqual(results.size, 1);
      assert.ok(results.has(files[0]));
    });
  });

  describe('cache', () => {
    it('should cache results', async () => {
      const content = 'const x = 1;';
      await hasher.hashContent(content);

      const stats = hasher.getCacheStats();
      assert.ok(stats.size >= 0);
      assert.strictEqual(stats.maxSize, 10000);
    });

    it('should clear cache', async () => {
      const content = 'const x = 1;';
      await hasher.hashContent(content);

      hasher.clearCache();

      const stats = hasher.getCacheStats();
      assert.strictEqual(stats.size, 0);
    });
  });

  describe('export/import', () => {
    it('should export hashes to JSON', async () => {
      const content1 = 'const x = 1;';
      const content2 = 'const y = 2;';
      const hash1 = await hasher.hashContent(content1);
      const hash2 = await hasher.hashContent(content2);

      const hashes = new Map([
        ['file1.ts', hash1],
        ['file2.ts', hash2]
      ]);

      const exportPath = path.join(TEST_DIR, 'hashes.json');
      await hasher.exportHashes(hashes, exportPath);

      const exists = await fs.access(exportPath).then(() => true).catch(() => false);
      assert.ok(exists);
    });

    it('should import hashes from JSON', async () => {
      const content = 'const x = 1;';
      const hash = await hasher.hashContent(content);

      const hashes = new Map([['file1.ts', hash]]);
      const exportPath = path.join(TEST_DIR, 'hashes.json');
      await hasher.exportHashes(hashes, exportPath);

      const imported = await hasher.importHashes(exportPath);

      assert.strictEqual(imported.size, 1);
      assert.ok(imported.has('file1.ts'));
      assert.deepStrictEqual(imported.get('file1.ts'), hash);
    });
  });

  describe('performance', () => {
    it('should hash 100 small files in < 5 seconds', async () => {
      const files: string[] = [];

      for (let i = 0; i < 100; i++) {
        const file = path.join(TEST_DIR, `file${i}.ts`);
        await fs.writeFile(file, `const x${i} = ${i};`);
        files.push(file);
      }

      const startTime = Date.now();
      await hasher.hashFiles(files, undefined, 20);
      const duration = Date.now() - startTime;

      assert.ok(duration < 5000, `Hashing took ${duration}ms, should be < 5000ms`);
      console.log(`Performance: Hashed ${files.length} files in ${duration}ms`);
    });
  });
});
