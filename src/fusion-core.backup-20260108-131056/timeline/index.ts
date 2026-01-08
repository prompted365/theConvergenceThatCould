/**
 * Unified Timeline System - Main Export
 *
 * Merges events from ALL streams into a single temporal view
 * with instant navigation, correlation, and text-based visualization
 */

export { UnifiedTimeline, getUnifiedTimeline } from './UnifiedTimeline.js';
export type {
  TimelineConfig,
  TimelineStats,
  TimelineQuery,
  TimelineViewOptions
} from './UnifiedTimeline.js';

export { EventMerger } from './EventMerger.js';
export type { MergedEvent, MergeStrategy } from './EventMerger.js';

export { TemporalIndex } from './TemporalIndex.js';

export { ContextualView } from './ContextualView.js';
export type { ContextSwitch } from './ContextualView.js';

export { EventCorrelator } from './EventCorrelator.js';
export type {
  CorrelationGroup,
  CorrelationType,
  CorrelationConfig
} from './EventCorrelator.js';

export { TimelineNavigator } from './TimelineNavigator.js';
export type {
  NavigationResult,
  NavigationContext,
  NavigationSuggestion
} from './TimelineNavigator.js';

export { TimelineVisualization } from './TimelineVisualization.js';
export type { VisualizationOptions } from './TimelineVisualization.js';
