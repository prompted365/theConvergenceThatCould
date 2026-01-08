/**
 * Filesystem Deduplication System
 *
 * Detects and analyzes duplicate code across ventures
 * Follows "solve once, apply everywhere" philosophy
 */

export { ContentHasher, getContentHasher, HashResult, HashOptions } from './ContentHasher.js';
export {
  SimilarityAnalyzer,
  getSimilarityAnalyzer,
  SimilarityResult,
  DuplicateCluster,
  SimilarityOptions
} from './SimilarityAnalyzer.js';
export {
  PatternExtractor,
  getPatternExtractor,
  CodePattern,
  PatternAnalysis,
  ConvergenceOpportunity,
  PatternCategory,
  PatternOccurrence
} from './PatternExtractor.js';
export {
  FilesystemDeduplicator,
  getFilesystemDeduplicator,
  DeduplicationReport,
  DeduplicationOptions,
  Recommendation,
  RecommendationSet
} from './FilesystemDeduplicator.js';
