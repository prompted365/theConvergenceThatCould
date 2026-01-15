# Deduplication System - Quick Start Guide

## Installation

The deduplication system is already integrated into operationTorque. No additional installation needed.

## Quick Usage

### Via Command Palette (Recommended)

1. **Open Command Palette**: `Cmd+Space`
2. **Type**: "dedupe" or "duplicate"
3. **Select command**:
   - `Cmd+Shift+D` - Find Duplicate Solutions
   - `Cmd+Shift+R` - Show Pattern Reuse Opportunities
   - `Cmd+Shift+V` - Suggest Convergence Points
   - `Cmd+Shift+A` - Analyze Venture for Duplicates

### Via Code (5-Minute Integration)

```typescript
import { getFilesystemDeduplicator } from './src/fusion-core/dedupe';

// Basic usage
const deduplicator = getFilesystemDeduplicator();
const report = await deduplicator.analyze('/path/to/codebase');

console.log(`Found ${report.summary.duplicatesFound} duplicates`);
console.log(`Savings: ${report.summary.estimatedSavings.linesOfCode} LOC`);
```

### Run Example Script

```bash
cd /Users/breydentaylor/operationTorque
node --loader ts-node/esm src/fusion-core/dedupe/example-usage.ts
```

## Common Use Cases

### 1. Find Cross-Venture Duplicates

```typescript
const clusters = await deduplicator.findDuplicateSolutions(
  ['sunlink', 'voicelens', 'eesystem'],
  '/path/to/operationTorque'
);

// Show high-similarity duplicates
clusters
  .filter(c => c.similarity > 90)
  .forEach(c => console.log(`${c.id}: ${c.files.length} files, ${c.similarity}% similar`));
```

### 2. Extract Reusable Patterns

```typescript
const opportunities = await deduplicator.findReuseOpportunities('/path/to/src');

// Show high-ROI opportunities
opportunities
  .filter(o => o.roi > 70)
  .forEach(o => console.log(`${o.name} (ROI: ${o.roi}, Effort: ${o.effort})`));
```

### 3. Get Convergence Suggestions

```typescript
const suggestions = await deduplicator.suggestConvergencePoints(clusters);

suggestions.forEach(s => {
  console.log(`Move to: ${s.targetPath}`);
  console.log(`Reason: ${s.reason}`);
});
```

## Performance

- **1000 files**: < 5 seconds
- **Memory**: < 500MB for 1000 files
- **Throughput**: > 200 files/second

## Test & Benchmark

### Run Tests

```bash
npm test -- test/dedupe/ContentHasher.test.ts
npm test -- test/dedupe/FilesystemDeduplicator.test.ts
```

### Run Benchmarks

```bash
node --loader ts-node/esm benchmark/dedupe-benchmark.ts
```

Expected output:
```
=============================================================
  FILESYSTEM DEDUPLICATION BENCHMARKS
=============================================================

Benchmark: Hashing 1000 files
  Duration: 2500ms
  Throughput: 400 files/sec
  Memory: 150.23 MB
  Status: PASSED

✓ ALL BENCHMARKS PASSED
```

## Configuration Options

```typescript
interface DeduplicationOptions {
  includePaths?: string[];          // Specific paths to analyze
  excludePaths?: string[];          // Paths to exclude (default: node_modules, dist, .git)
  fileExtensions?: string[];        // File types (default: .ts, .tsx, .js, .jsx)
  minSimilarity?: number;           // Threshold for similarity (default: 80%)
  extractPatterns?: boolean;        // Extract code patterns (default: true)
  maxFiles?: number;                // Limit for testing
  ventures?: Venture[];             // Specific ventures to analyze
}
```

## Understanding Results

### Duplicate Types

1. **Exact Duplicates** (100% match)
   - Remove immediately
   - Keep one, delete others

2. **Normalized Duplicates** (95%+ match)
   - Only formatting differs
   - Standardize and consolidate

3. **Structural Duplicates** (90%+ match)
   - Same structure, different names
   - Extract to shared module

4. **Fuzzy Duplicates** (80%+ match)
   - Near-duplicates
   - Review for consolidation

### Recommendation Priorities

- **Immediate**: Do now (exact duplicates, critical issues)
- **Short-term**: Do this week (high ROI patterns)
- **Medium-term**: Do this month (convergence opportunities)
- **Long-term**: Future consideration (low priority)

### ROI Scores

- **90-100**: Critical - immediate action
- **70-89**: High - prioritize this week
- **50-69**: Medium - schedule for month
- **< 50**: Low - consider later

## Troubleshooting

### Issue: Analysis too slow

**Solution**: Reduce scope
```typescript
await deduplicator.analyze(path, {
  maxFiles: 500,  // Limit files
  extractPatterns: false  // Skip pattern extraction
});
```

### Issue: Too much memory usage

**Solution**: Process in batches
```typescript
// Analyze venture by venture
for (const venture of ventures) {
  await deduplicator.analyze(`/path/${venture}`, { ventures: [venture] });
}
```

### Issue: Too many false positives

**Solution**: Increase similarity threshold
```typescript
await deduplicator.analyze(path, {
  minSimilarity: 90  // More strict
});
```

## Integration with Context

Results are automatically saved to ContextPersistence:

```typescript
import { getContextPersistence } from './src/fusion-core/context/ContextPersistence';

const contextPersistence = getContextPersistence();
const deduplicator = getFilesystemDeduplicator(
  undefined, undefined, undefined, contextPersistence
);

// Results are persisted automatically
await deduplicator.analyze(path);

// Retrieve later via context
const context = await contextPersistence.getContext({
  venture: 'sunlink',
  project: 'deduplication-analysis'
});
```

## Best Practices

1. **Start Small**: Analyze one venture first
2. **Review Recommendations**: Don't auto-apply all changes
3. **Prioritize by ROI**: Focus on high-impact, low-effort items
4. **Test After Changes**: Run tests after consolidating duplicates
5. **Document Convergence**: Update docs when creating shared modules

## Next Steps

1. Run initial analysis: `deduplicator.analyze('/path')`
2. Review immediate recommendations
3. Remove exact duplicates first
4. Extract high-ROI patterns
5. Create convergence points for cross-venture code
6. Monitor for new duplicates regularly

## Support

- Documentation: `/src/fusion-core/dedupe/README.md`
- Examples: `/src/fusion-core/dedupe/example-usage.ts`
- Tests: `/test/dedupe/`
- Benchmarks: `/benchmark/dedupe-benchmark.ts`

## Architecture Overview

```
FilesystemDeduplicator
  ├─ ContentHasher (exact, normalized, semantic, fuzzy)
  ├─ SimilarityAnalyzer (compare, cluster, recommend)
  └─ PatternExtractor (identify, analyze, suggest)
```

All integrated with CommandPalette for keyboard-driven workflow.

---

**Ready to use!** Start with Command Palette (`Cmd+Shift+D`) or run the example script.
