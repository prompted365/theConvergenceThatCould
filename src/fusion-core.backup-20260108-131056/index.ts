/**
 * operationTorque Fusion Core
 * Main exports
 */

export { FusionCore, getFusionCore } from "./fusion-core.js";
export { getDigestGenerator, DigestGenerator } from "./automate/digest-generator.js";
export { getActionRouter, ActionRouter } from "./automate/action-router.js";
export { getActorGraph, ActorAuthorityGraph } from "./anchors/actor-graph.js";
export { getPatternAnchors, PatternAnchorsSystem } from "./anchors/pattern-anchors.js";
export { getRawLogger, RawLogger } from "./ingest/raw-logger.js";
export { getDedupeGuardian, DedupeGuardian } from "./ingest/dedupe-guardian.js";
export { SignalEvaluator } from "./classify/signal-evaluator.js";
export { ContentVectorClassifier } from "./classify/content-vectors.js";

// Deduplication System
export { ContentHasher, getContentHasher } from "./dedupe/ContentHasher.js";
export { SimilarityAnalyzer, getSimilarityAnalyzer } from "./dedupe/SimilarityAnalyzer.js";
export { PatternExtractor, getPatternExtractor } from "./dedupe/PatternExtractor.js";
export { FilesystemDeduplicator, getFilesystemDeduplicator } from "./dedupe/FilesystemDeduplicator.js";

// Validation Gates System
export {
  ValidationGate,
  getValidationGate,
  SignalValidator,
  getSignalValidator,
  ContextValidator,
  getContextValidator,
  PerformanceMonitor,
  getPerformanceMonitor,
  CircuitBreaker,
  getCircuitBreaker,
  QualityScorer,
  getQualityScorer
} from "./validation/index.js";

// Auto-Tagging System
export {
  AutoTagger,
  ContextualTagger,
  EntityTagger,
  TagHierarchy,
  TagSuggester,
  TagValidator
} from "./tagging/index.js";

export * from "./types/fusion-core.js";
