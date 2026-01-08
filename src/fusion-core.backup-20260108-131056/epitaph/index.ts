/**
 * Epitaph System - Active ghosts in the prompt stream
 *
 * "The epitaphs are VOICES. When an agent/context traverses a path that others have walked before,
 * the epitaphs of those who came before literally inject themselves as a middle layer."
 */

export {
  // Core epitaph system
  EpitaphSystem,
  EpitaphCore,
  GhostEcho,
  EnrichedPrompt,
  DriftMetrics,
  WorkflowTracker,
  DriftAnchor,
  getEpitaphSystem
} from './EpitaphSystem';

export {
  // Database operations
  EpitaphDatabase,
  EpitaphQueryOptions,
  DriftEvent,
  DecisionPoint,
  getEpitaphDatabase
} from './EpitaphDatabase';

export {
  // Signal integration
  SignalEpitaphBridge,
  GhostInjectedSignal,
  SignalProcessor,
  createGhostMiddleware,
  createGhostAwareProcessor,
  getSignalEpitaphBridge
} from './SignalEpitaphIntegration';