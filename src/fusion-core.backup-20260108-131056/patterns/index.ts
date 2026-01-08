/**
 * Pattern Detection System for operationTorque
 *
 * Comprehensive pattern detection across all ventures.
 * Embodies "solve once, apply everywhere" philosophy.
 *
 * Main exports:
 * - PatternDetector: Main detection engine
 * - PatternMatcher: Fuzzy matching across ventures
 * - PatternLibrary: Persistent storage
 * - PatternAnalyzer: Effectiveness and ROI analysis
 * - PatternPredictor: Future occurrence prediction
 * - CrossVenturePatterns: Cross-venture analysis
 */

// Core detection
export { PatternDetector, getPatternDetector } from './PatternDetector.js';
export type {
  Pattern,
  PatternType,
  PatternOccurrence,
  PatternCharacteristics,
  PatternMetrics,
  PatternInsights,
  PatternOpportunity,
  PatternEvolution,
  PatternDetectionConfig
} from './PatternDetector.js';

// Fuzzy matching
export { PatternMatcher, getPatternMatcher } from './PatternMatcher.js';
export type {
  PatternMatch,
  MatchType,
  MatchDetails,
  MatchingConfig
} from './PatternMatcher.js';

// Storage
export { PatternLibrary, getPatternLibrary } from './PatternLibrary.js';
export type {
  PatternQuery,
  PatternIndex,
  LibraryStats,
  PatternVersion
} from './PatternLibrary.js';

// Analysis
export { PatternAnalyzer, getPatternAnalyzer } from './PatternAnalyzer.js';
export type {
  PatternEffectiveness,
  PatternROI,
  PatternTrend
} from './PatternAnalyzer.js';

// Prediction
export { PatternPredictor, getPatternPredictor } from './PatternPredictor.js';
export type {
  PatternPrediction,
  PredictedOccurrence
} from './PatternPredictor.js';

// Cross-venture analysis
export { CrossVenturePatterns, getCrossVenturePatterns } from './CrossVenturePatterns.js';
export type {
  CrossVentureInsight,
  CrossVentureOpportunity,
  VenturePatternProfile
} from './CrossVenturePatterns.js';
