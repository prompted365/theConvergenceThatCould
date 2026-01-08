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

export * from "./types/fusion-core.js";
