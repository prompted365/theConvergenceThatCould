/**
 * Filesystem Deduplicator for operationTorque
 *
 * Main deduplication engine that orchestrates:
 * - Content hashing for duplicate detection
 * - Similarity analysis for near-duplicates
 * - Pattern extraction for reusable code
 * - Integration with ContextPersistence layer
 *
 * Philosophy: "Solve once, apply everywhere"
 * No dashboards - command-driven interface only
 */

import { promises as fs } from 'fs';
import path from 'path';
import { ContentHasher, HashResult, getContentHasher } from './ContentHasher.js';
import { SimilarityAnalyzer, SimilarityResult, DuplicateCluster, getSimilarityAnalyzer } from './SimilarityAnalyzer.js';
import { PatternExtractor, CodePattern, PatternAnalysis, ConvergenceOpportunity, getPatternExtractor } from './PatternExtractor.js';
import { ContextPersistence, ContextScope, Venture } from '../context/ContextPersistence.js';

export interface DeduplicationReport {
  timestamp: string;
  summary: {
    totalFiles: number;
    totalSize: number;
    duplicatesFound: number;
    similarFilesFound: number;
    patternsExtracted: number;
    estimatedSavings: {
      duplicateBytes: number;
      duplicateFiles: number;
      linesOfCode: number;
      developmentHours: number;
    };
  };
  exactDuplicates: Map<string, string[]>;      // hash -> [files]
  normalizedDuplicates: Map<string, string[]>; // hash -> [files]
  similarFiles: SimilarityResult[];
  duplicateClusters: DuplicateCluster[];
  patternAnalysis: PatternAnalysis;
  recommendations: RecommendationSet;
  performance: {
    totalTime: number;
    filesPerSecond: number;
    hashingTime: number;
    similarityTime: number;
    patternTime: number;
  };
}

export interface RecommendationSet {
  immediate: Recommendation[];     // Critical - do now
  shortTerm: Recommendation[];     // High priority - do this week
  mediumTerm: Recommendation[];    // Medium priority - do this month
  longTerm: Recommendation[];      // Low priority - future consideration
}

export interface Recommendation {
  id: string;
  priority: 'critical' | 'high' | 'medium' | 'low';
  type: 'duplicate' | 'similarity' | 'pattern' | 'convergence';
  title: string;
  description: string;
  affectedFiles: string[];
  affectedVentures: Venture[];
  estimatedSavings: {
    bytes?: number;
    linesOfCode?: number;
    hours?: number;
  };
  action: string;                   // What to do
  effort: 'low' | 'medium' | 'high';
  roi: number;                      // Return on investment score
}

export interface DeduplicationOptions {
  includePaths?: string[];          // Paths to include (default: all)
  excludePaths?: string[];          // Paths to exclude
  fileExtensions?: string[];        // File types to analyze (default: .ts, .js, .tsx, .jsx)
  minSimilarity?: number;           // Minimum similarity threshold (default: 80%)
  extractPatterns?: boolean;        // Extract code patterns (default: true)
  maxFiles?: number;                // Maximum files to process (for testing)
  ventures?: Venture[];             // Specific ventures to analyze
  useCache?: boolean;               // Use cached results (default: true)
}

export class FilesystemDeduplicator {
  private hasher: ContentHasher;
  private analyzer: SimilarityAnalyzer;
  private extractor: PatternExtractor;
  private contextPersistence?: ContextPersistence;
  private readonly cacheDir: string;

  constructor(
    hasher?: ContentHasher,
    analyzer?: SimilarityAnalyzer,
    extractor?: PatternExtractor,
    contextPersistence?: ContextPersistence
  ) {
    this.hasher = hasher || getContentHasher();
    this.analyzer = analyzer || getSimilarityAnalyzer(this.hasher);
    this.extractor = extractor || getPatternExtractor();
    this.contextPersistence = contextPersistence;
    this.cacheDir = path.join(process.cwd(), 'contexts', 'dedupe');
  }

  /**
   * Run full deduplication analysis
   */
  async analyze(
    basePath: string,
    options: DeduplicationOptions = {}
  ): Promise<DeduplicationReport> {
    const startTime = Date.now();

    console.log('Starting deduplication analysis...');
    console.log(`Base path: ${basePath}`);

    // Ensure cache directory exists
    await fs.mkdir(this.cacheDir, { recursive: true });

    // Find all files to analyze
    const files = await this.findFiles(basePath, options);
    console.log(`Found ${files.length} files to analyze`);

    if (files.length === 0) {
      throw new Error('No files found to analyze');
    }

    // Phase 1: Hash all files
    const hashStart = Date.now();
    console.log('Phase 1: Hashing files...');
    const hashes = await this.hasher.hashFiles(files);
    const hashingTime = Date.now() - hashStart;
    console.log(`Hashed ${hashes.size} files in ${hashingTime}ms`);

    // Phase 2: Find exact and normalized duplicates
    console.log('Phase 2: Finding duplicates...');
    const { exactDuplicates, normalizedDuplicates, totalSize } = this.findDuplicates(hashes);
    console.log(`Found ${exactDuplicates.size} exact duplicate groups`);
    console.log(`Found ${normalizedDuplicates.size} normalized duplicate groups`);

    // Phase 3: Find similar files
    const similarityStart = Date.now();
    console.log('Phase 3: Analyzing similarity...');
    const similarFiles = await this.analyzer.findSimilarFiles(files, {
      minSimilarity: options.minSimilarity || 80
    });
    const similarityTime = Date.now() - similarityStart;
    console.log(`Found ${similarFiles.length} similar file pairs in ${similarityTime}ms`);

    // Phase 4: Cluster duplicates
    console.log('Phase 4: Clustering duplicates...');
    const duplicateClusters = await this.analyzer.clusterDuplicates(files, {
      minSimilarity: options.minSimilarity || 80
    });
    console.log(`Found ${duplicateClusters.length} duplicate clusters`);

    // Phase 5: Extract patterns (if enabled)
    let patternAnalysis: PatternAnalysis;
    let patternTime = 0;

    if (options.extractPatterns !== false) {
      const patternStart = Date.now();
      console.log('Phase 5: Extracting patterns...');
      patternAnalysis = await this.extractor.analyzePatterns(files);
      patternTime = Date.now() - patternStart;
      console.log(`Extracted ${patternAnalysis.totalPatterns} patterns in ${patternTime}ms`);
    } else {
      patternAnalysis = {
        totalPatterns: 0,
        byCategory: new Map(),
        byVenture: new Map(),
        extractablePatterns: [],
        convergenceOpportunities: [],
        estimatedTotalSavings: {
          linesOfCode: 0,
          files: 0,
          developmentHours: 0
        }
      };
    }

    // Calculate estimated savings
    const estimatedSavings = this.calculateSavings(
      exactDuplicates,
      normalizedDuplicates,
      hashes,
      patternAnalysis
    );

    // Generate recommendations
    console.log('Generating recommendations...');
    const recommendations = this.generateRecommendations(
      exactDuplicates,
      normalizedDuplicates,
      similarFiles,
      duplicateClusters,
      patternAnalysis
    );

    const totalTime = Date.now() - startTime;
    const filesPerSecond = Math.round((files.length / totalTime) * 1000);

    const report: DeduplicationReport = {
      timestamp: new Date().toISOString(),
      summary: {
        totalFiles: files.length,
        totalSize,
        duplicatesFound: exactDuplicates.size + normalizedDuplicates.size,
        similarFilesFound: similarFiles.length,
        patternsExtracted: patternAnalysis.totalPatterns,
        estimatedSavings
      },
      exactDuplicates,
      normalizedDuplicates,
      similarFiles,
      duplicateClusters,
      patternAnalysis,
      recommendations,
      performance: {
        totalTime,
        filesPerSecond,
        hashingTime,
        similarityTime,
        patternTime
      }
    };

    // Save report
    await this.saveReport(report);

    // Persist to context if available
    if (this.contextPersistence) {
      await this.persistToContext(report, options.ventures);
    }

    console.log(`\nAnalysis complete in ${totalTime}ms (${filesPerSecond} files/sec)`);
    console.log(`Estimated savings: ${estimatedSavings.duplicateFiles} files, ${estimatedSavings.linesOfCode} LOC, ${estimatedSavings.developmentHours}h`);

    return report;
  }

  /**
   * Find duplicate solutions across ventures
   */
  async findDuplicateSolutions(
    ventures: Venture[],
    basePath: string
  ): Promise<DuplicateCluster[]> {
    console.log(`Finding duplicate solutions across: ${ventures.join(', ')}`);

    const allFiles: string[] = [];

    for (const venture of ventures) {
      const venturePath = path.join(basePath, venture);
      try {
        const files = await this.findFiles(venturePath, {
          fileExtensions: ['.ts', '.tsx', '.js', '.jsx']
        });
        allFiles.push(...files);
      } catch (error) {
        console.error(`Error scanning ${venture}:`, error);
      }
    }

    const clusters = await this.analyzer.clusterDuplicates(allFiles, {
      minSimilarity: 80
    });

    // Filter for cross-venture duplicates only
    return clusters.filter(cluster => {
      const clusterVentures = new Set(
        cluster.files.map(f => this.detectVenture(f, ventures))
      );
      return clusterVentures.size > 1;
    });
  }

  /**
   * Show pattern reuse opportunities
   */
  async findReuseOpportunities(
    basePath: string,
    options: DeduplicationOptions = {}
  ): Promise<ConvergenceOpportunity[]> {
    const files = await this.findFiles(basePath, options);
    const analysis = await this.extractor.analyzePatterns(files);

    return analysis.convergenceOpportunities.filter(opp => opp.roi > 50);
  }

  /**
   * Suggest convergence points (where to consolidate duplicates)
   */
  async suggestConvergencePoints(
    clusters: DuplicateCluster[]
  ): Promise<Array<{ cluster: DuplicateCluster; targetPath: string; reason: string }>> {
    const suggestions: Array<{ cluster: DuplicateCluster; targetPath: string; reason: string }> = [];

    for (const cluster of clusters) {
      // Analyze files in cluster
      const ventures = new Set(cluster.files.map(f => {
        const match = f.match(/(sunlink|voicelens|eesystem|forge|ubiquity)/i);
        return match ? match[1].toLowerCase() : null;
      }).filter(v => v));

      let targetPath: string;
      let reason: string;

      if (ventures.size > 2) {
        // Multiple ventures - belongs in fusion-core
        targetPath = 'src/fusion-core/shared';
        reason = `Shared across ${ventures.size} ventures - belongs in fusion-core`;
      } else if (ventures.size === 2) {
        // Two ventures - create shared module
        const ventureNames = Array.from(ventures);
        targetPath = `src/shared/${ventureNames.join('-')}`;
        reason = `Shared between ${ventureNames.join(' and ')} - create shared module`;
      } else {
        // Single venture - consolidate within venture
        const venture = Array.from(ventures)[0] || 'unknown';
        targetPath = `src/${venture}/shared`;
        reason = `Duplicated within ${venture} - consolidate to shared utilities`;
      }

      suggestions.push({ cluster, targetPath, reason });
    }

    return suggestions;
  }

  /**
   * Find all files matching criteria
   */
  private async findFiles(
    basePath: string,
    options: DeduplicationOptions
  ): Promise<string[]> {
    const {
      includePaths = [],
      excludePaths = ['node_modules', 'dist', '.git', 'build', 'coverage'],
      fileExtensions = ['.ts', '.tsx', '.js', '.jsx'],
      maxFiles
    } = options;

    const files: string[] = [];

    const walk = async (dir: string): Promise<void> => {
      try {
        const entries = await fs.readdir(dir, { withFileTypes: true });

        for (const entry of entries) {
          const fullPath = path.join(dir, entry.name);
          const relativePath = path.relative(basePath, fullPath);

          // Check exclusions
          if (excludePaths.some(ex => relativePath.includes(ex))) {
            continue;
          }

          // Check inclusions (if specified)
          if (includePaths.length > 0 && !includePaths.some(inc => relativePath.startsWith(inc))) {
            continue;
          }

          if (entry.isDirectory()) {
            await walk(fullPath);
          } else if (entry.isFile()) {
            const ext = path.extname(entry.name);
            if (fileExtensions.includes(ext)) {
              files.push(fullPath);

              if (maxFiles && files.length >= maxFiles) {
                return;
              }
            }
          }
        }
      } catch (error) {
        console.error(`Error walking directory ${dir}:`, error);
      }
    };

    await walk(basePath);
    return files;
  }

  /**
   * Find exact and normalized duplicates from hashes
   */
  private findDuplicates(
    hashes: Map<string, HashResult>
  ): {
    exactDuplicates: Map<string, string[]>;
    normalizedDuplicates: Map<string, string[]>;
    totalSize: number;
  } {
    const exactMap = new Map<string, string[]>();
    const normalizedMap = new Map<string, string[]>();
    let totalSize = 0;

    for (const [file, hash] of hashes) {
      totalSize += hash.size;

      // Exact duplicates
      const exactFiles = exactMap.get(hash.exact) || [];
      exactFiles.push(file);
      exactMap.set(hash.exact, exactFiles);

      // Normalized duplicates
      const normalizedFiles = normalizedMap.get(hash.normalized) || [];
      normalizedFiles.push(file);
      normalizedMap.set(hash.normalized, normalizedFiles);
    }

    // Filter to only groups with 2+ files
    const exactDuplicates = new Map(
      Array.from(exactMap.entries()).filter(([_, files]) => files.length > 1)
    );

    const normalizedDuplicates = new Map(
      Array.from(normalizedMap.entries()).filter(([_, files]) => files.length > 1)
    );

    return { exactDuplicates, normalizedDuplicates, totalSize };
  }

  /**
   * Calculate estimated savings
   */
  private calculateSavings(
    exactDuplicates: Map<string, string[]>,
    normalizedDuplicates: Map<string, string[]>,
    hashes: Map<string, HashResult>,
    patternAnalysis: PatternAnalysis
  ): DeduplicationReport['summary']['estimatedSavings'] {
    let duplicateBytes = 0;
    let duplicateFiles = 0;

    // Count exact duplicates
    for (const files of exactDuplicates.values()) {
      // Keep one, remove others
      const filesToRemove = files.slice(1);
      duplicateFiles += filesToRemove.length;

      for (const file of filesToRemove) {
        const hash = hashes.get(file);
        if (hash) {
          duplicateBytes += hash.size;
        }
      }
    }

    // Add pattern savings
    const linesOfCode = patternAnalysis.estimatedTotalSavings.linesOfCode;
    const developmentHours = patternAnalysis.estimatedTotalSavings.developmentHours;

    return {
      duplicateBytes,
      duplicateFiles,
      linesOfCode,
      developmentHours
    };
  }

  /**
   * Generate prioritized recommendations
   */
  private generateRecommendations(
    exactDuplicates: Map<string, string[]>,
    normalizedDuplicates: Map<string, string[]>,
    similarFiles: SimilarityResult[],
    clusters: DuplicateCluster[],
    patternAnalysis: PatternAnalysis
  ): RecommendationSet {
    const recommendations: Recommendation[] = [];

    // Exact duplicate recommendations
    for (const [hash, files] of exactDuplicates) {
      const ventures = new Set(files.map(f => this.detectVentureFromPath(f)).filter(v => v));

      recommendations.push({
        id: `duplicate-exact-${hash.substring(0, 8)}`,
        priority: 'critical',
        type: 'duplicate',
        title: `Exact Duplicate: ${files.length} identical files`,
        description: `Remove ${files.length - 1} duplicate file(s)`,
        affectedFiles: files,
        affectedVentures: Array.from(ventures) as Venture[],
        estimatedSavings: {
          bytes: (files.length - 1) * 1000, // Estimate
          linesOfCode: (files.length - 1) * 50 // Estimate
        },
        action: `Keep one file (preferably in fusion-core if cross-venture), delete others`,
        effort: 'low',
        roi: 95
      });
    }

    // Cluster recommendations
    for (const cluster of clusters) {
      if (cluster.similarity > 90) {
        recommendations.push({
          id: `cluster-${cluster.id}`,
          priority: 'high',
          type: 'similarity',
          title: `Near-Duplicate Cluster: ${cluster.files.length} files (${cluster.similarity.toFixed(1)}% similar)`,
          description: cluster.recommendations.join('. '),
          affectedFiles: cluster.files,
          affectedVentures: Array.from(new Set(
            cluster.files.map(f => this.detectVentureFromPath(f)).filter(v => v)
          )) as Venture[],
          estimatedSavings: {
            bytes: Math.round(cluster.size * 0.8),
            linesOfCode: Math.round(cluster.size / 50)
          },
          action: 'Consolidate into shared module',
          effort: 'medium',
          roi: 80
        });
      }
    }

    // Pattern convergence recommendations
    for (const opportunity of patternAnalysis.convergenceOpportunities.slice(0, 10)) {
      recommendations.push({
        id: `convergence-${opportunity.id}`,
        priority: opportunity.impact === 'high' ? 'high' : 'medium',
        type: 'convergence',
        title: opportunity.name,
        description: opportunity.description,
        affectedFiles: opportunity.affectedFiles,
        affectedVentures: opportunity.affectedVentures,
        estimatedSavings: {
          linesOfCode: opportunity.pattern.estimatedSavings.linesOfCode,
          hours: Math.round(opportunity.pattern.estimatedSavings.linesOfCode / 50)
        },
        action: `Extract to ${opportunity.implementation}`,
        effort: opportunity.effort,
        roi: opportunity.roi
      });
    }

    // Sort and categorize
    recommendations.sort((a, b) => b.roi - a.roi);

    return {
      immediate: recommendations.filter(r => r.priority === 'critical'),
      shortTerm: recommendations.filter(r => r.priority === 'high'),
      mediumTerm: recommendations.filter(r => r.priority === 'medium'),
      longTerm: recommendations.filter(r => r.priority === 'low')
    };
  }

  /**
   * Detect venture from file path
   */
  private detectVenture(filePath: string, ventures: Venture[]): Venture | null {
    for (const venture of ventures) {
      if (filePath.toLowerCase().includes(venture)) {
        return venture;
      }
    }
    return null;
  }

  /**
   * Detect venture from path (any venture)
   */
  private detectVentureFromPath(filePath: string): Venture | undefined {
    const lower = filePath.toLowerCase();
    if (lower.includes('sunlink')) return 'sunlink';
    if (lower.includes('voicelens')) return 'voicelens';
    if (lower.includes('eesystem')) return 'eesystem';
    if (lower.includes('forge')) return 'forge';
    if (lower.includes('ubiquity')) return 'ubiquity';
    return undefined;
  }

  /**
   * Save report to disk
   */
  private async saveReport(report: DeduplicationReport): Promise<void> {
    const reportPath = path.join(this.cacheDir, `dedupe-report-${Date.now()}.json`);

    // Convert Maps to objects for JSON serialization
    const serializable = {
      ...report,
      exactDuplicates: Object.fromEntries(report.exactDuplicates),
      normalizedDuplicates: Object.fromEntries(report.normalizedDuplicates),
      patternAnalysis: {
        ...report.patternAnalysis,
        byCategory: Object.fromEntries(report.patternAnalysis.byCategory),
        byVenture: Object.fromEntries(report.patternAnalysis.byVenture)
      }
    };

    await fs.writeFile(reportPath, JSON.stringify(serializable, null, 2));
    console.log(`Report saved to: ${reportPath}`);

    // Also save latest
    const latestPath = path.join(this.cacheDir, 'dedupe-report-latest.json');
    await fs.writeFile(latestPath, JSON.stringify(serializable, null, 2));
  }

  /**
   * Persist results to ContextPersistence
   */
  private async persistToContext(
    report: DeduplicationReport,
    ventures?: Venture[]
  ): Promise<void> {
    if (!this.contextPersistence) return;

    const scope: ContextScope = {
      venture: ventures?.[0],
      project: 'deduplication-analysis'
    };

    await this.contextPersistence.persistSignal(
      {
        id: `dedupe-${Date.now()}`,
        scope,
        timestamp: report.timestamp,
        source: 'filesystem',
        content: {
          type: 'deduplication-report',
          summary: report.summary,
          recommendations: report.recommendations
        }
      },
      scope
    );
  }

  /**
   * Load latest report
   */
  async loadLatestReport(): Promise<DeduplicationReport | null> {
    const latestPath = path.join(this.cacheDir, 'dedupe-report-latest.json');

    try {
      const data = await fs.readFile(latestPath, 'utf-8');
      const parsed = JSON.parse(data);

      // Convert objects back to Maps
      return {
        ...parsed,
        exactDuplicates: new Map(Object.entries(parsed.exactDuplicates)),
        normalizedDuplicates: new Map(Object.entries(parsed.normalizedDuplicates)),
        patternAnalysis: {
          ...parsed.patternAnalysis,
          byCategory: new Map(Object.entries(parsed.patternAnalysis.byCategory)),
          byVenture: new Map(Object.entries(parsed.patternAnalysis.byVenture))
        }
      };
    } catch {
      return null;
    }
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.hasher.clearCache();
    this.analyzer.clearCache();
    this.extractor.clearPatterns();
  }
}

// Singleton instance
let filesystemDeduplicatorInstance: FilesystemDeduplicator | null = null;

export function getFilesystemDeduplicator(
  hasher?: ContentHasher,
  analyzer?: SimilarityAnalyzer,
  extractor?: PatternExtractor,
  contextPersistence?: ContextPersistence
): FilesystemDeduplicator {
  if (!filesystemDeduplicatorInstance) {
    filesystemDeduplicatorInstance = new FilesystemDeduplicator(
      hasher,
      analyzer,
      extractor,
      contextPersistence
    );
  }
  return filesystemDeduplicatorInstance;
}
