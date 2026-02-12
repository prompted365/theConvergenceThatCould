/**
 * operationTorque Command Palette
 *
 * Raycast-style interface with hotkeys and radial menus
 * NO DASHBOARDS. Just pure keyboard-driven speed.
 *
 * Hotkeys:
 * - Cmd+Space: Open palette
 * - Cmd+K: Quick search
 * - Cmd+/: Context switch
 * - Cmd+Shift+P: Pattern search
 * - Tab: Radial menu
 */

import { EventEmitter } from 'events';
import { ContextPersistence, ContextScope, Venture, ContextualSignal } from '../fusion-core/context/ContextPersistence';

export interface Command {
  id: string;
  title: string;
  description?: string;
  icon?: string;
  shortcut?: string;
  category: CommandCategory;
  action: () => Promise<void>;
  keywords?: string[];
  context?: ContextScope;  // Commands can be context-aware
}

export type CommandCategory =
  | 'search'
  | 'context'
  | 'capture'
  | 'analyze'
  | 'correlate'
  | 'execute'
  | 'navigate'
  | 'dedupe'
  | 'patterns'
  | 'podcast'
  | 'scheduler'
  | 'sentiment'
  | 'system';

export interface RadialMenuItem {
  label: string;
  icon?: string;
  angle: number;  // 0-360 degrees
  action: () => Promise<void>;
  subMenu?: RadialMenuItem[];
}

export class CommandPalette extends EventEmitter {
  private commands: Map<string, Command> = new Map();
  private contextPersistence: ContextPersistence;
  private currentContext: ContextScope = { venture: 'global' as any };
  private commandHistory: string[] = [];
  private radialMenus: Map<string, RadialMenuItem[]> = new Map();

  constructor(contextPersistence: ContextPersistence) {
    super();
    this.contextPersistence = contextPersistence;
    this.registerDefaultCommands();
    this.setupRadialMenus();
  }

  /**
   * Register default commands
   */
  private registerDefaultCommands(): void {
    // Context switching commands
    this.registerCommand({
      id: 'switch-sunlink',
      title: 'Switch to Sunlink',
      description: 'Context: Solar sales automation',
      shortcut: 'cmd+1',
      category: 'context',
      action: async () => this.switchContext({ venture: 'sunlink' })
    });

    this.registerCommand({
      id: 'switch-voicelens',
      title: 'Switch to VoiceLens',
      description: 'Context: Voice analytics platform',
      shortcut: 'cmd+2',
      category: 'context',
      action: async () => this.switchContext({ venture: 'voicelens' })
    });

    this.registerCommand({
      id: 'switch-eesystem',
      title: 'Switch to EESystem',
      description: 'Context: Everything\'s Energy Show',
      shortcut: 'cmd+3',
      category: 'context',
      action: async () => this.switchContext({ venture: 'eesystem' })
    });

    this.registerCommand({
      id: 'switch-forge',
      title: 'Switch to Forge',
      description: 'Context: Prompted Forge platform',
      shortcut: 'cmd+4',
      category: 'context',
      action: async () => this.switchContext({ venture: 'forge' })
    });

    // Search commands
    this.registerCommand({
      id: 'search-all',
      title: 'Search Everything',
      description: 'Search across all contexts and signals',
      shortcut: 'cmd+k',
      category: 'search',
      action: async () => this.searchAll()
    });

    this.registerCommand({
      id: 'search-patterns',
      title: 'Search Patterns',
      description: 'Find patterns across ventures',
      shortcut: 'cmd+shift+p',
      category: 'search',
      action: async () => this.searchPatterns()
    });

    this.registerCommand({
      id: 'search-people',
      title: 'Search People',
      description: 'Find stakeholders and relationships',
      shortcut: 'cmd+shift+r',
      category: 'search',
      action: async () => this.searchPeople()
    });

    // Capture commands
    this.registerCommand({
      id: 'capture-thought',
      title: 'Capture Thought',
      description: 'Quick capture to current context',
      shortcut: 'cmd+t',
      category: 'capture',
      action: async () => this.captureThought()
    });

    this.registerCommand({
      id: 'capture-decision',
      title: 'Capture Decision',
      description: 'Record a decision made',
      shortcut: 'cmd+d',
      category: 'capture',
      action: async () => this.captureDecision()
    });

    this.registerCommand({
      id: 'capture-blocker',
      title: 'Capture Blocker',
      description: 'Record something blocking progress',
      shortcut: 'cmd+b',
      category: 'capture',
      action: async () => this.captureBlocker()
    });

    // Correlation commands
    this.registerCommand({
      id: 'correlate-current',
      title: 'Correlate in Current Context',
      description: 'Find correlations in current venture',
      shortcut: 'cmd+shift+c',
      category: 'correlate',
      action: async () => this.correlateInContext()
    });

    this.registerCommand({
      id: 'correlate-cross-venture',
      title: 'Cross-Venture Correlation',
      description: 'Find patterns across all ventures',
      shortcut: 'cmd+shift+x',
      category: 'correlate',
      action: async () => this.correlateCrossVenture()
    });

    this.registerCommand({
      id: 'correlate-timeline',
      title: 'Build Unified Timeline',
      description: 'Generate timeline from all signal streams',
      shortcut: 'cmd+shift+l',
      category: 'correlate',
      action: async () => this.buildTimeline()
    });

    // === Unified Timeline Navigation Commands ===

    this.registerCommand({
      id: 'timeline-navigate-date',
      title: 'Navigate to Date',
      description: 'Jump to specific date/time in timeline',
      shortcut: 'cmd+shift+g',
      category: 'navigate',
      keywords: ['timeline', 'date', 'jump', 'goto'],
      action: async () => this.navigateToDate()
    });

    this.registerCommand({
      id: 'timeline-next-decision',
      title: 'Next Decision',
      description: 'Jump to next decision point in timeline',
      shortcut: 'cmd+]',
      category: 'navigate',
      keywords: ['timeline', 'decision', 'next'],
      action: async () => this.timelineNextDecision()
    });

    this.registerCommand({
      id: 'timeline-prev-decision',
      title: 'Previous Decision',
      description: 'Jump to previous decision point in timeline',
      shortcut: 'cmd+[',
      category: 'navigate',
      keywords: ['timeline', 'decision', 'previous'],
      action: async () => this.timelinePreviousDecision()
    });

    this.registerCommand({
      id: 'timeline-next-blocker',
      title: 'Next Blocker',
      description: 'Jump to next blocker in timeline',
      shortcut: 'cmd+shift+]',
      category: 'navigate',
      keywords: ['timeline', 'blocker', 'next'],
      action: async () => this.timelineNextBlocker()
    });

    this.registerCommand({
      id: 'timeline-prev-blocker',
      title: 'Previous Blocker',
      description: 'Jump to previous blocker in timeline',
      shortcut: 'cmd+shift+[',
      category: 'navigate',
      keywords: ['timeline', 'blocker', 'previous'],
      action: async () => this.timelinePreviousBlocker()
    });

    this.registerCommand({
      id: 'timeline-next-context',
      title: 'Next Context Switch',
      description: 'Jump to next venture/project change',
      shortcut: 'cmd+alt+]',
      category: 'navigate',
      keywords: ['timeline', 'context', 'switch', 'next'],
      action: async () => this.timelineNextContextSwitch()
    });

    this.registerCommand({
      id: 'timeline-prev-context',
      title: 'Previous Context Switch',
      description: 'Jump to previous venture/project change',
      shortcut: 'cmd+alt+[',
      category: 'navigate',
      keywords: ['timeline', 'context', 'switch', 'previous'],
      action: async () => this.timelinePreviousContextSwitch()
    });

    this.registerCommand({
      id: 'timeline-show-correlated',
      title: 'Show Correlated Events',
      description: 'View events related to current selection',
      shortcut: 'cmd+shift+e',
      category: 'navigate',
      keywords: ['timeline', 'correlated', 'related'],
      action: async () => this.showCorrelatedEvents()
    });

    this.registerCommand({
      id: 'timeline-context-view',
      title: 'Context Timeline',
      description: 'View timeline filtered by current context',
      shortcut: 'cmd+shift+t',
      category: 'navigate',
      keywords: ['timeline', 'context', 'filter'],
      action: async () => this.showContextTimeline()
    });

    this.registerCommand({
      id: 'timeline-search',
      title: 'Search Timeline',
      description: 'Search across all timeline events',
      shortcut: 'cmd+shift+f',
      category: 'search',
      keywords: ['timeline', 'search', 'find'],
      action: async () => this.searchTimeline()
    });

    this.registerCommand({
      id: 'timeline-stats',
      title: 'Timeline Statistics',
      description: 'View timeline statistics and summary',
      shortcut: 'cmd+shift+i',
      category: 'system',
      keywords: ['timeline', 'stats', 'statistics'],
      action: async () => this.showTimelineStats()
    });

    this.registerCommand({
      id: 'timeline-view-ascii',
      title: 'ASCII Timeline View',
      description: 'Display timeline as ASCII visualization',
      category: 'navigate',
      keywords: ['timeline', 'ascii', 'view'],
      action: async () => this.showTimelineAscii()
    });

    this.registerCommand({
      id: 'timeline-view-hierarchical',
      title: 'Hierarchical Timeline View',
      description: 'Display timeline with correlation grouping',
      category: 'navigate',
      keywords: ['timeline', 'hierarchical', 'view'],
      action: async () => this.showTimelineHierarchical()
    });

    this.registerCommand({
      id: 'timeline-view-clustered',
      title: 'Clustered Timeline View',
      description: 'Display timeline grouped by context',
      category: 'navigate',
      keywords: ['timeline', 'clustered', 'context', 'view'],
      action: async () => this.showTimelineClustered()
    });

    this.registerCommand({
      id: 'timeline-pattern-detect',
      title: 'Detect Patterns',
      description: 'Find recurring patterns in timeline',
      shortcut: 'cmd+shift+p',
      category: 'analyze',
      keywords: ['timeline', 'pattern', 'detect'],
      action: async () => this.detectTimelinePatterns()
    });

    this.registerCommand({
      id: 'correlate-streams',
      title: 'Correlate All Streams',
      description: 'Run correlation across MeetGeek, Screenpipe, Filesystem, GitHub',
      shortcut: 'cmd+shift+s',
      category: 'correlate',
      action: async () => this.correlateAllStreams()
    });

    this.registerCommand({
      id: 'stream-health',
      title: 'Check Stream Health',
      description: 'View status of all signal stream adapters',
      shortcut: 'cmd+shift+h',
      category: 'system',
      action: async () => this.showStreamHealth()
    });

    // === Relationship Graph Commands ===

    this.registerCommand({
      id: 'relationships-network',
      title: 'Show Relationship Network',
      description: 'View relationship graph for current venture',
      shortcut: 'cmd+shift+n',
      category: 'analyze',
      keywords: ['relationships', 'network', 'people', 'graph'],
      action: async () => this.showRelationshipNetwork()
    });

    this.registerCommand({
      id: 'relationships-stakeholders',
      title: 'Find Key Stakeholders',
      description: 'Show key stakeholders for current venture',
      shortcut: 'cmd+alt+s',
      category: 'search',
      keywords: ['stakeholders', 'people', 'key', 'important'],
      action: async () => this.findKeyStakeholders()
    });

    this.registerCommand({
      id: 'relationships-decision-makers',
      title: 'Find Decision Makers',
      description: 'Show who makes decisions in current venture',
      category: 'search',
      keywords: ['decision', 'makers', 'authority', 'people'],
      action: async () => this.findDecisionMakers()
    });

    this.registerCommand({
      id: 'relationships-influencers',
      title: 'Find Influencers',
      description: 'Show most influential people in network',
      category: 'search',
      keywords: ['influencers', 'influence', 'people', 'important'],
      action: async () => this.findInfluencers()
    });

    this.registerCommand({
      id: 'relationships-patterns',
      title: 'Show Communication Patterns',
      description: 'View recurring communication patterns',
      category: 'analyze',
      keywords: ['communication', 'patterns', 'meetings', 'frequency'],
      action: async () => this.showCommunicationPatterns()
    });

    this.registerCommand({
      id: 'relationships-person',
      title: 'View Person Details',
      description: 'View detailed information about a person',
      shortcut: 'cmd+alt+p',
      category: 'search',
      keywords: ['person', 'details', 'profile', 'info'],
      action: async () => this.viewPersonDetails()
    });

    this.registerCommand({
      id: 'relationships-history',
      title: 'Track Relationship History',
      description: 'View interaction history with a person',
      category: 'navigate',
      keywords: ['relationship', 'history', 'interactions', 'timeline'],
      action: async () => this.trackRelationshipHistory()
    });

    this.registerCommand({
      id: 'relationships-at-risk',
      title: 'Show At-Risk Relationships',
      description: 'View relationships that need attention',
      category: 'search',
      keywords: ['at-risk', 'relationships', 'declining', 'attention'],
      action: async () => this.showAtRiskRelationships()
    });

    this.registerCommand({
      id: 'relationships-communities',
      title: 'Show Communities',
      description: 'View detected communities and teams',
      category: 'analyze',
      keywords: ['communities', 'teams', 'clusters', 'groups'],
      action: async () => this.showCommunities()
    });

    this.registerCommand({
      id: 'relationships-network-stats',
      title: 'Show Network Statistics',
      description: 'View overall network statistics and insights',
      category: 'system',
      keywords: ['network', 'statistics', 'stats', 'insights'],
      action: async () => this.showNetworkStats()
    });

    this.registerCommand({
      id: 'relationships-analyze-meeting',
      title: 'Analyze Meeting for Relationships',
      description: 'Extract relationships from a meeting',
      category: 'analyze',
      keywords: ['meeting', 'analyze', 'relationships', 'extract'],
      action: async () => this.analyzeMeetingRelationships()
    });

    // Validation Gates System Commands
    this.registerCommand({
      id: 'validation-health',
      title: 'Check Validation Health',
      description: 'View validation gates and circuit breaker status',
      shortcut: 'cmd+shift+v',
      category: 'system',
      action: async () => this.showValidationHealth()
    });

    this.registerCommand({
      id: 'validation-gates',
      title: 'Show Validation Gates Status',
      description: 'View all validation gate pass rates and health',
      category: 'system',
      action: async () => this.showValidationGates()
    });

    this.registerCommand({
      id: 'circuit-breakers',
      title: 'Show Circuit Breakers',
      description: 'View circuit breaker states and metrics',
      category: 'system',
      action: async () => this.showCircuitBreakers()
    });

    this.registerCommand({
      id: 'performance-metrics',
      title: 'Show Performance Metrics',
      description: 'View system performance and latency metrics',
      category: 'system',
      action: async () => this.showPerformanceMetrics()
    });

    this.registerCommand({
      id: 'quality-report',
      title: 'Show Quality Report',
      description: 'View overall system quality assessment',
      category: 'system',
      action: async () => this.showQualityReport()
    });

    // Screenpipe Timeline Commands
    this.registerCommand({
      id: 'screen-search-history',
      title: 'Search Screen History',
      description: 'Search OCR timeline by time range',
      shortcut: 'cmd+shift+o',
      category: 'search',
      keywords: ['screen', 'ocr', 'timeline', 'history'],
      action: async () => this.searchScreenHistory()
    });

    this.registerCommand({
      id: 'screen-find-content',
      title: 'Find When Content Appeared',
      description: 'Search for when specific text appeared on screen',
      shortcut: 'cmd+alt+f',
      category: 'search',
      keywords: ['screen', 'find', 'when', 'appeared'],
      action: async () => this.findScreenContent()
    });

    this.registerCommand({
      id: 'screen-context-timeline',
      title: 'Show Screen Timeline for Current Context',
      description: 'View screen activity for current venture/project',
      shortcut: 'cmd+alt+t',
      category: 'navigate',
      keywords: ['screen', 'timeline', 'context'],
      action: async () => this.showScreenContextTimeline()
    });

    this.registerCommand({
      id: 'screen-correlate-meeting',
      title: 'Correlate Screen Activity with Meeting',
      description: 'Find screen activity around meeting time',
      shortcut: 'cmd+alt+m',
      category: 'correlate',
      keywords: ['screen', 'meeting', 'correlate'],
      action: async () => this.correlateScreenWithMeeting()
    });

    this.registerCommand({
      id: 'screen-show-stats',
      title: 'Show Screen Timeline Stats',
      description: 'View statistics about captured screen data',
      category: 'system',
      keywords: ['screen', 'stats', 'timeline'],
      action: async () => this.showScreenStats()
    });

    this.registerCommand({
      id: 'screen-current-context',
      title: 'Show Detected Context',
      description: 'View currently detected venture/project from screen',
      category: 'system',
      keywords: ['screen', 'context', 'detected'],
      action: async () => this.showDetectedContext()
    });

    // Deduplication commands
    this.registerCommand({
      id: 'dedupe-find-duplicates',
      title: 'Find Duplicate Solutions',
      description: 'Detect duplicate code across ventures',
      shortcut: 'cmd+shift+d',
      category: 'dedupe',
      action: async () => this.findDuplicateSolutions()
    });

    this.registerCommand({
      id: 'dedupe-show-patterns',
      title: 'Show Pattern Reuse Opportunities',
      description: 'Find extractable patterns across codebase',
      shortcut: 'cmd+shift+r',
      category: 'dedupe',
      action: async () => this.showReuseOpportunities()
    });

    this.registerCommand({
      id: 'dedupe-convergence',
      title: 'Suggest Convergence Points',
      description: 'Find where to consolidate duplicate code',
      shortcut: 'cmd+shift+v',
      category: 'dedupe',
      action: async () => this.suggestConvergencePoints()
    });

    this.registerCommand({
      id: 'dedupe-analyze-venture',
      title: 'Analyze Venture for Duplicates',
      description: 'Deep analysis of current venture',
      shortcut: 'cmd+shift+a',
      category: 'dedupe',
      action: async () => this.analyzeVentureDuplicates()
    });

    this.registerCommand({
      id: 'dedupe-show-report',
      title: 'Show Latest Dedupe Report',
      description: 'View most recent deduplication analysis',
      category: 'dedupe',
      action: async () => this.showDedupeReport()
    });

    // Execution commands
    this.registerCommand({
      id: 'execute-boris',
      title: 'Execute with Boris',
      description: 'Run Boris orchestration on current context',
      shortcut: 'cmd+shift+b',
      category: 'execute',
      action: async () => this.executeBoris()
    });

    // Navigation commands
    this.registerCommand({
      id: 'nav-timeline',
      title: 'Navigate Timeline',
      description: 'Browse temporal context',
      shortcut: 'cmd+shift+t',
      category: 'navigate',
      action: async () => this.navigateTimeline()
    });

    // System commands
    this.registerCommand({
      id: 'show-context',
      title: 'Show Current Context',
      description: 'Display current context details',
      shortcut: 'cmd+i',
      category: 'system',
      action: async () => this.showCurrentContext()
    });

    this.registerCommand({
      id: 'clear-immediate',
      title: 'Clear Immediate Memory',
      description: 'Clear session memory in current context',
      shortcut: 'cmd+shift+delete',
      category: 'system',
      action: async () => this.clearImmediate()
    });

    // === Auto-Tagging Commands ===

    this.registerCommand({
      id: 'tags-show-auto',
      title: 'Show Auto-Tagged Items',
      description: 'View items that were automatically tagged',
      shortcut: 'cmd+shift+y',
      category: 'search',
      keywords: ['tags', 'auto', 'automatic', 'tagged'],
      action: async () => this.showAutoTaggedItems()
    });

    this.registerCommand({
      id: 'tags-review-suggestions',
      title: 'Review Tag Suggestions',
      description: 'Review and accept/reject tag suggestions',
      shortcut: 'cmd+alt+y',
      category: 'search',
      keywords: ['tags', 'suggestions', 'review', 'approve'],
      action: async () => this.reviewTagSuggestions()
    });

    this.registerCommand({
      id: 'tags-train-current',
      title: 'Train Tagger on Current Context',
      description: 'Teach the tagger using current context',
      category: 'system',
      keywords: ['tags', 'train', 'learn', 'teach'],
      action: async () => this.trainTaggerOnContext()
    });

    this.registerCommand({
      id: 'tags-show-stats',
      title: 'Show Tag Statistics',
      description: 'View tagging statistics and accuracy',
      category: 'system',
      keywords: ['tags', 'stats', 'statistics', 'accuracy'],
      action: async () => this.showTagStatistics()
    });

    this.registerCommand({
      id: 'tags-manage-hierarchy',
      title: 'Manage Tag Hierarchy',
      description: 'View and edit tag relationships',
      category: 'system',
      keywords: ['tags', 'hierarchy', 'structure', 'organize'],
      action: async () => this.manageTagHierarchy()
    });

    this.registerCommand({
      id: 'tags-search',
      title: 'Search Tags',
      description: 'Find tags by name or category',
      shortcut: 'cmd+alt+t',
      category: 'search',
      keywords: ['tags', 'search', 'find'],
      action: async () => this.searchTags()
    });

    this.registerCommand({
      id: 'tags-by-context',
      title: 'Show Tags for Current Context',
      description: 'View all tags used in current venture/project',
      category: 'search',
      keywords: ['tags', 'context', 'venture', 'project'],
      action: async () => this.showContextTags()
    });

    this.registerCommand({
      id: 'tags-by-entity',
      title: 'Show Entity Tags',
      description: 'View tags for people, decisions, blockers',
      category: 'search',
      keywords: ['tags', 'entities', 'people', 'decisions'],
      action: async () => this.showEntityTags()
    });

    this.registerCommand({
      id: 'tags-validate-all',
      title: 'Validate All Tags',
      description: 'Check tag consistency and quality',
      category: 'system',
      keywords: ['tags', 'validate', 'check', 'quality'],
      action: async () => this.validateAllTags()
    });

    this.registerCommand({
      id: 'tags-learning-report',
      title: 'Show Tag Learning Report',
      description: 'View learned patterns and accuracy',
      category: 'system',
      keywords: ['tags', 'learning', 'patterns', 'ml'],
      action: async () => this.showLearningReport()
    });

    this.registerCommand({
      id: 'tags-retag-signal',
      title: 'Retag Current Signal',
      description: 'Rerun auto-tagging on current signal',
      category: 'system',
      keywords: ['tags', 'retag', 'refresh'],
      action: async () => this.retagCurrentSignal()
    });

    this.registerCommand({
      id: 'tags-batch-retag',
      title: 'Batch Retag Signals',
      description: 'Retag multiple signals in current context',
      category: 'system',
      keywords: ['tags', 'batch', 'retag', 'multiple'],
      action: async () => this.batchRetagSignals()
    });

    this.registerCommand({
      id: 'tags-export',
      title: 'Export Tag System',
      description: 'Export all tags and patterns',
      category: 'system',
      keywords: ['tags', 'export', 'backup'],
      action: async () => this.exportTags()
    });

    this.registerCommand({
      id: 'tags-import',
      title: 'Import Tags',
      description: 'Import tags and patterns',
      category: 'system',
      keywords: ['tags', 'import', 'restore'],
      action: async () => this.importTags()
    });

    // === Pattern Detection Commands ===

    this.registerCommand({
      id: 'patterns-detect',
      title: 'Detect Patterns in Current Context',
      description: 'Find recurring patterns in current venture',
      shortcut: 'cmd+alt+p',
      category: 'patterns',
      keywords: ['patterns', 'detect', 'find', 'recurring'],
      action: async () => this.detectPatterns()
    });

    this.registerCommand({
      id: 'patterns-cross-venture',
      title: 'Show Cross-Venture Patterns',
      description: 'View patterns shared across ventures',
      shortcut: 'cmd+shift+alt+p',
      category: 'patterns',
      keywords: ['patterns', 'cross-venture', 'shared'],
      action: async () => this.showCrossVenturePatterns()
    });

    this.registerCommand({
      id: 'patterns-apply',
      title: 'Apply Pattern from Another Venture',
      description: 'Find and apply patterns from other ventures',
      category: 'patterns',
      keywords: ['patterns', 'apply', 'reuse', 'transfer'],
      action: async () => this.applyPatternFromVenture()
    });

    this.registerCommand({
      id: 'patterns-effectiveness',
      title: 'Show Pattern Effectiveness',
      description: 'View ROI and effectiveness of patterns',
      category: 'patterns',
      keywords: ['patterns', 'effectiveness', 'roi', 'metrics'],
      action: async () => this.showPatternEffectiveness()
    });

    this.registerCommand({
      id: 'patterns-predict',
      title: 'Predict Next Pattern Occurrence',
      description: 'Forecast when patterns will occur',
      category: 'patterns',
      keywords: ['patterns', 'predict', 'forecast', 'next'],
      action: async () => this.predictNextPattern()
    });

    this.registerCommand({
      id: 'patterns-library',
      title: 'Browse Pattern Library',
      description: 'View all stored patterns',
      shortcut: 'cmd+shift+l',
      category: 'patterns',
      keywords: ['patterns', 'library', 'browse', 'all'],
      action: async () => this.browsePatternLibrary()
    });

    this.registerCommand({
      id: 'patterns-analyze',
      title: 'Analyze Pattern Trends',
      description: 'View pattern evolution and trends',
      category: 'patterns',
      keywords: ['patterns', 'analyze', 'trends', 'evolution'],
      action: async () => this.analyzePatternTrends()
    });

    this.registerCommand({
      id: 'patterns-match',
      title: 'Find Similar Patterns',
      description: 'Fuzzy match patterns across contexts',
      category: 'patterns',
      keywords: ['patterns', 'match', 'similar', 'fuzzy'],
      action: async () => this.findSimilarPatterns()
    });

    this.registerCommand({
      id: 'patterns-opportunities',
      title: 'Show Pattern Opportunities',
      description: 'Find opportunities to apply existing patterns',
      category: 'patterns',
      keywords: ['patterns', 'opportunities', 'apply', 'reuse'],
      action: async () => this.showPatternOpportunities()
    });

    this.registerCommand({
      id: 'patterns-by-type',
      title: 'View Patterns by Type',
      description: 'Browse patterns by category',
      category: 'patterns',
      keywords: ['patterns', 'type', 'category', 'filter'],
      action: async () => this.viewPatternsByType()
    });

    this.registerCommand({
      id: 'patterns-decision',
      title: 'Show Decision Patterns',
      description: 'View recurring decision patterns',
      category: 'patterns',
      keywords: ['patterns', 'decision', 'choices'],
      action: async () => this.showDecisionPatterns()
    });

    this.registerCommand({
      id: 'patterns-blocker',
      title: 'Show Blocker Patterns',
      description: 'View recurring blockers and solutions',
      category: 'patterns',
      keywords: ['patterns', 'blocker', 'problems', 'solutions'],
      action: async () => this.showBlockerPatterns()
    });

    this.registerCommand({
      id: 'patterns-solution',
      title: 'Show Solution Patterns',
      description: 'View proven solution patterns',
      category: 'patterns',
      keywords: ['patterns', 'solution', 'fixes', 'resolves'],
      action: async () => this.showSolutionPatterns()
    });

    this.registerCommand({
      id: 'patterns-workflow',
      title: 'Show Workflow Patterns',
      description: 'View recurring workflow sequences',
      category: 'patterns',
      keywords: ['patterns', 'workflow', 'process', 'sequence'],
      action: async () => this.showWorkflowPatterns()
    });

    this.registerCommand({
      id: 'patterns-communication',
      title: 'Show Communication Patterns',
      description: 'View meeting and communication patterns',
      category: 'patterns',
      keywords: ['patterns', 'communication', 'meetings', 'discussions'],
      action: async () => this.showCommunicationPatterns()
    });

    this.registerCommand({
      id: 'patterns-stats',
      title: 'Show Pattern Statistics',
      description: 'View overall pattern detection stats',
      category: 'patterns',
      keywords: ['patterns', 'stats', 'statistics', 'metrics'],
      action: async () => this.showPatternStats()
    });

    this.registerCommand({
      id: 'patterns-export',
      title: 'Export Patterns',
      description: 'Export pattern library to JSON',
      category: 'patterns',
      keywords: ['patterns', 'export', 'backup'],
      action: async () => this.exportPatterns()
    });

    this.registerCommand({
      id: 'patterns-import',
      title: 'Import Patterns',
      description: 'Import patterns from JSON',
      category: 'patterns',
      keywords: ['patterns', 'import', 'restore'],
      action: async () => this.importPatterns()
    });

    this.registerCommand({
      id: 'patterns-upcoming',
      title: 'Show Upcoming Pattern Occurrences',
      description: 'View predicted pattern occurrences',
      category: 'patterns',
      keywords: ['patterns', 'upcoming', 'forecast', 'calendar'],
      action: async () => this.showUpcomingPatterns()
    });

    this.registerCommand({
      id: 'patterns-venture-profile',
      title: 'Show Venture Pattern Profile',
      description: 'View pattern profile for current venture',
      category: 'patterns',
      keywords: ['patterns', 'venture', 'profile', 'summary'],
      action: async () => this.showVenturePatternProfile()
    });

    // === EESystem Podcast Commands ===

    this.registerCommand({
      id: 'podcast-sync-rss',
      title: 'Sync EESystem Podcast RSS',
      description: 'Fetch latest episodes from RSS feed',
      shortcut: 'cmd+alt+r',
      category: 'podcast',
      keywords: ['podcast', 'rss', 'sync', 'eesystem'],
      action: async () => this.syncPodcastRSS()
    });

    this.registerCommand({
      id: 'podcast-process-episode',
      title: 'Process Podcast Episode',
      description: 'Run full pipeline on selected episode',
      shortcut: 'cmd+alt+e',
      category: 'podcast',
      keywords: ['podcast', 'process', 'episode', 'pipeline'],
      action: async () => this.processPodcastEpisode()
    });

    this.registerCommand({
      id: 'podcast-find-patterns',
      title: 'Find Podcast Patterns',
      description: 'Detect patterns across all episodes',
      category: 'podcast',
      keywords: ['podcast', 'patterns', 'episodes', 'detect'],
      action: async () => this.findPodcastPatterns()
    });

    this.registerCommand({
      id: 'podcast-guest-network',
      title: 'Show Guest Network',
      description: 'View podcast guest relationships',
      category: 'podcast',
      keywords: ['podcast', 'guest', 'network', 'relationships'],
      action: async () => this.showGuestNetwork()
    });

    this.registerCommand({
      id: 'podcast-search-episodes',
      title: 'Search Podcast Episodes',
      description: 'Search through all podcast episodes',
      shortcut: 'cmd+alt+p',
      category: 'podcast',
      keywords: ['podcast', 'search', 'episodes', 'find'],
      action: async () => this.searchPodcastEpisodes()
    });

    this.registerCommand({
      id: 'podcast-extract-clips',
      title: 'Extract Podcast Clips',
      description: 'Extract clips from current episode',
      category: 'podcast',
      keywords: ['podcast', 'clips', 'extract', 'video'],
      action: async () => this.extractPodcastClips()
    });

    this.registerCommand({
      id: 'podcast-correlate-ventures',
      title: 'Correlate Podcast with Ventures',
      description: 'Find correlations between episodes and ventures',
      category: 'podcast',
      keywords: ['podcast', 'correlate', 'ventures', 'connections'],
      action: async () => this.correlatePodcastVentures()
    });

    this.registerCommand({
      id: 'podcast-timeline',
      title: 'Show Podcast Timeline',
      description: 'View podcast episodes in timeline',
      category: 'podcast',
      keywords: ['podcast', 'timeline', 'episodes', 'history'],
      action: async () => this.showPodcastTimeline()
    });

    this.registerCommand({
      id: 'podcast-stats',
      title: 'Show Podcast Statistics',
      description: 'View podcast analytics and stats',
      category: 'podcast',
      keywords: ['podcast', 'stats', 'analytics', 'metrics'],
      action: async () => this.showPodcastStats()
    });

    this.registerCommand({
      id: 'podcast-auto-tag',
      title: 'Auto-tag Podcast Episodes',
      description: 'Run auto-tagging on new episodes',
      category: 'podcast',
      keywords: ['podcast', 'tags', 'auto', 'categorize'],
      action: async () => this.autoTagPodcast()
    });

    // === Scheduler & Stream Viewport Commands ===

    this.registerCommand({
      id: 'scheduler-viewport',
      title: 'Open Scheduler Viewport',
      description: 'View all scheduled jobs and stream flows',
      shortcut: 'cmd+shift+j',
      category: 'scheduler',
      keywords: ['scheduler', 'jobs', 'viewport', 'streams', 'flows'],
      action: async () => this.openSchedulerViewport()
    });

    this.registerCommand({
      id: 'scheduler-jobs',
      title: 'List Scheduled Jobs',
      description: 'View all scheduled jobs and their status',
      category: 'scheduler',
      keywords: ['scheduler', 'jobs', 'cron', 'scheduled'],
      action: async () => this.listScheduledJobs()
    });

    this.registerCommand({
      id: 'scheduler-stream-health',
      title: 'Show Stream Health',
      description: 'View health status of all signal streams',
      shortcut: 'cmd+shift+h',
      category: 'scheduler',
      keywords: ['streams', 'health', 'status', 'signals'],
      action: async () => this.showStreamHealthDashboard()
    });

    this.registerCommand({
      id: 'scheduler-flow-viz',
      title: 'Show Signal Flow Visualization',
      description: 'ASCII Sankey diagram of signal flows',
      category: 'scheduler',
      keywords: ['flow', 'sankey', 'signals', 'visualization'],
      action: async () => this.showSignalFlowViz()
    });

    this.registerCommand({
      id: 'scheduler-radial-view',
      title: 'Show Radial Jobs View',
      description: 'DaisyDisk-style radial view of jobs and streams',
      category: 'scheduler',
      keywords: ['radial', 'disk', 'jobs', 'circular'],
      action: async () => this.showRadialJobsView()
    });

    this.registerCommand({
      id: 'scheduler-timeline-ribbons',
      title: 'Show Timeline Ribbons',
      description: 'Parallel ribbons view with time awareness',
      category: 'scheduler',
      keywords: ['timeline', 'ribbons', 'schedule', 'week'],
      action: async () => this.showTimelineRibbons()
    });

    this.registerCommand({
      id: 'scheduler-run-job',
      title: 'Run Scheduled Job Manually',
      description: 'Manually trigger a scheduled job',
      shortcut: 'cmd+shift+r',
      category: 'scheduler',
      keywords: ['run', 'execute', 'job', 'manual'],
      action: async () => this.runScheduledJob()
    });

    this.registerCommand({
      id: 'scheduler-job-logs',
      title: 'View Job Logs',
      description: 'View logs for a specific job',
      category: 'scheduler',
      keywords: ['logs', 'job', 'output', 'results'],
      action: async () => this.viewJobLogs()
    });

    this.registerCommand({
      id: 'scheduler-latest-results',
      title: 'Show Latest Job Results',
      description: 'View the most recent results from all jobs',
      category: 'scheduler',
      keywords: ['results', 'latest', 'output', 'recent'],
      action: async () => this.showLatestJobResults()
    });

    this.registerCommand({
      id: 'scheduler-next-runs',
      title: 'Show Upcoming Job Runs',
      description: 'View when jobs will run next',
      category: 'scheduler',
      keywords: ['next', 'upcoming', 'schedule', 'future'],
      action: async () => this.showUpcomingRuns()
    });

    this.registerCommand({
      id: 'scheduler-stream-stats',
      title: 'Show Stream Statistics',
      description: 'Detailed statistics for all streams',
      category: 'scheduler',
      keywords: ['stats', 'streams', 'metrics', 'statistics'],
      action: async () => this.showStreamStatistics()
    });

    this.registerCommand({
      id: 'scheduler-correlation-matrix',
      title: 'Show Correlation Matrix',
      description: 'View cross-stream correlation patterns',
      category: 'scheduler',
      keywords: ['correlation', 'matrix', 'patterns', 'cross-stream'],
      action: async () => this.showCorrelationMatrix()
    });

    // ============= Sentiment Overlay Commands =============

    this.registerCommand({
      id: 'sentiment-toggle',
      title: 'Toggle Sentiment Overlay',
      description: 'Show/hide the real-time emotional sentiment overlay',
      shortcut: 'cmd+shift+e',
      category: 'sentiment',
      keywords: ['sentiment', 'emotion', 'overlay', 'toggle', 'feeling', 'mood'],
      action: async () => { this.emit('sentiment:toggle'); }
    });

    this.registerCommand({
      id: 'sentiment-mode-hud',
      title: 'Sentiment: HUD Mode',
      description: 'Switch overlay to professional HUD strip with metrics',
      category: 'sentiment',
      keywords: ['sentiment', 'hud', 'metrics', 'strip'],
      action: async () => { this.emit('sentiment:mode', 'hud'); }
    });

    this.registerCommand({
      id: 'sentiment-mode-radar',
      title: 'Sentiment: Radar Mode',
      description: 'Switch overlay to emotional radar with zone quadrants',
      category: 'sentiment',
      keywords: ['sentiment', 'radar', 'radial', 'quadrant'],
      action: async () => { this.emit('sentiment:mode', 'radar'); }
    });

    this.registerCommand({
      id: 'sentiment-mode-veil',
      title: 'Sentiment: Veil Mode',
      description: 'Switch overlay to semi-transparent color wash',
      category: 'sentiment',
      keywords: ['sentiment', 'veil', 'color', 'wash', 'transparent'],
      action: async () => { this.emit('sentiment:mode', 'veil'); }
    });

    this.registerCommand({
      id: 'sentiment-cycle-mode',
      title: 'Cycle Sentiment Mode',
      description: 'Cycle through HUD → Radar → Veil',
      shortcut: 'cmd+shift+m',
      category: 'sentiment',
      keywords: ['sentiment', 'cycle', 'mode', 'next'],
      action: async () => { this.emit('sentiment:cycle-mode'); }
    });

    this.registerCommand({
      id: 'sentiment-purpose-creator',
      title: 'Sentiment: Creator View',
      description: 'Full metrics for video editing decisions',
      category: 'sentiment',
      keywords: ['sentiment', 'creator', 'editing', 'full'],
      action: async () => { this.emit('sentiment:purpose', 'creator'); }
    });

    this.registerCommand({
      id: 'sentiment-purpose-broadcast',
      title: 'Sentiment: Broadcast View',
      description: 'Minimal overlay for live audience',
      category: 'sentiment',
      keywords: ['sentiment', 'broadcast', 'live', 'audience', 'minimal'],
      action: async () => { this.emit('sentiment:purpose', 'broadcast'); }
    });

    this.registerCommand({
      id: 'sentiment-purpose-governance',
      title: 'Sentiment: Governance View',
      description: 'Ethical constraint monitoring + full metrics',
      category: 'sentiment',
      keywords: ['sentiment', 'governance', 'ethical', 'constraint', 'monitor'],
      action: async () => { this.emit('sentiment:purpose', 'governance'); }
    });

    this.registerCommand({
      id: 'sentiment-audiox-passive',
      title: 'AudioX Bridge: Passive',
      description: 'Disable AudioX sonic response to sentiment',
      category: 'sentiment',
      keywords: ['audiox', 'passive', 'off', 'mute', 'silent'],
      action: async () => { this.emit('sentiment:audiox', 'passive'); }
    });

    this.registerCommand({
      id: 'sentiment-audiox-reactive',
      title: 'AudioX Bridge: Reactive',
      description: 'AudioX responds to zone transitions with crossfades',
      category: 'sentiment',
      keywords: ['audiox', 'reactive', 'crossfade', 'transition', 'sound'],
      action: async () => { this.emit('sentiment:audiox', 'reactive'); }
    });

    this.registerCommand({
      id: 'sentiment-audiox-modulate',
      title: 'AudioX Bridge: Modulate (Experimental)',
      description: 'Continuous emotional vector modulation of audio parameters',
      category: 'sentiment',
      keywords: ['audiox', 'modulate', 'continuous', 'experimental', 'vector'],
      action: async () => { this.emit('sentiment:audiox', 'modulate'); }
    });

    this.registerCommand({
      id: 'sentiment-show-arc',
      title: 'Show Sentiment Arc',
      description: 'Display temporal sentiment arc and trend data',
      category: 'sentiment',
      keywords: ['sentiment', 'arc', 'temporal', 'trend', 'history'],
      action: async () => { this.emit('sentiment:show-arc'); }
    });

    // ============= Debate Overlay Commands =============

    this.registerCommand({
      id: 'debate-toggle',
      title: 'Toggle Debate Overlay',
      description: 'Show/hide the real-time debate analysis overlay',
      shortcut: 'cmd+shift+d',
      category: 'sentiment',
      keywords: ['debate', 'overlay', 'toggle', 'presidential', 'analysis'],
      action: async () => { this.emit('debate:toggle'); }
    });

    this.registerCommand({
      id: 'debate-cycle-mode',
      title: 'Cycle Debate Mode',
      description: 'Cycle through debate-hud / debate-broadcast / debate-governance',
      category: 'sentiment',
      keywords: ['debate', 'mode', 'cycle', 'hud', 'broadcast', 'governance'],
      action: async () => { this.emit('debate:cycle-mode'); }
    });

    this.registerCommand({
      id: 'debate-speaker-focus',
      title: 'Focus Speaker',
      description: 'Highlight a specific speaker in the debate overlay',
      category: 'sentiment',
      keywords: ['debate', 'speaker', 'focus', 'highlight'],
      action: async () => { this.emit('debate:speaker-focus'); }
    });

    this.registerCommand({
      id: 'debate-topic-panel',
      title: 'Toggle Topic Panel',
      description: 'Show/hide the topic cross-reference panel',
      category: 'sentiment',
      keywords: ['debate', 'topic', 'panel', 'cross-reference', 'transcript'],
      action: async () => { this.emit('debate:topic-panel'); }
    });
  }

  /**
   * Setup radial menus for different contexts
   */
  private setupRadialMenus(): void {
    // Main radial menu (Tab key)
    this.radialMenus.set('main', [
      {
        label: 'Search',
        angle: 0,
        action: async () => this.searchAll(),
        subMenu: [
          { label: 'Patterns', angle: 0, action: async () => this.searchPatterns() },
          { label: 'People', angle: 72, action: async () => this.searchPeople() },
          { label: 'Decisions', angle: 144, action: async () => this.searchDecisions() },
          { label: 'Blockers', angle: 216, action: async () => this.searchBlockers() },
          { label: 'Timeline', angle: 288, action: async () => this.navigateTimeline() }
        ]
      },
      {
        label: 'Capture',
        angle: 60,
        action: async () => this.captureThought(),
        subMenu: [
          { label: 'Thought', angle: 0, action: async () => this.captureThought() },
          { label: 'Decision', angle: 90, action: async () => this.captureDecision() },
          { label: 'Blocker', angle: 180, action: async () => this.captureBlocker() },
          { label: 'Meeting', angle: 270, action: async () => this.captureMeeting() }
        ]
      },
      {
        label: 'Context',
        angle: 120,
        action: async () => this.showContextMenu(),
        subMenu: [
          { label: 'Sunlink', angle: 0, action: async () => this.switchContext({ venture: 'sunlink' }) },
          { label: 'VoiceLens', angle: 60, action: async () => this.switchContext({ venture: 'voicelens' }) },
          { label: 'EESystem', angle: 120, action: async () => this.switchContext({ venture: 'eesystem' }) },
          { label: 'Forge', angle: 180, action: async () => this.switchContext({ venture: 'forge' }) },
          { label: 'Ubiquity', angle: 240, action: async () => this.switchContext({ venture: 'ubiquity' }) },
          { label: 'Global', angle: 300, action: async () => this.switchContext({ venture: 'global' }) }
        ]
      },
      {
        label: 'Analyze',
        angle: 180,
        action: async () => this.analyzeContext(),
        subMenu: [
          { label: 'Correlate', angle: 0, action: async () => this.correlateInContext() },
          { label: 'Cross-Venture', angle: 90, action: async () => this.correlateCrossVenture() },
          { label: 'Patterns', angle: 180, action: async () => this.analyzePatterns() },
          { label: 'Relationships', angle: 270, action: async () => this.analyzeRelationships() }
        ]
      },
      {
        label: 'Execute',
        angle: 240,
        action: async () => this.executeBoris(),
        subMenu: [
          { label: 'Boris', angle: 0, action: async () => this.executeBoris() },
          { label: 'Pipeline', angle: 120, action: async () => this.executePipeline() },
          { label: 'Deploy', angle: 240, action: async () => this.executeDeploy() }
        ]
      },
      {
        label: 'System',
        angle: 300,
        action: async () => this.showCurrentContext(),
        subMenu: [
          { label: 'Status', angle: 0, action: async () => this.showCurrentContext() },
          { label: 'Clear', angle: 90, action: async () => this.clearImmediate() },
          { label: 'Export', angle: 180, action: async () => this.exportContext() },
          { label: 'Import', angle: 270, action: async () => this.importContext() }
        ]
      }
    ]);
  }

  /**
   * Register a command
   */
  registerCommand(command: Command): void {
    this.commands.set(command.id, command);
    this.emit('command-registered', command);
  }

  /**
   * Execute command by ID
   */
  async executeCommand(commandId: string): Promise<void> {
    const command = this.commands.get(commandId);
    if (!command) {
      throw new Error(`Command not found: ${commandId}`);
    }

    // Add to history
    this.commandHistory.unshift(commandId);
    if (this.commandHistory.length > 100) {
      this.commandHistory.pop();
    }

    // Execute with context
    command.context = this.currentContext;
    await command.action();

    this.emit('command-executed', command);
  }

  /**
   * Fuzzy search commands
   */
  searchCommands(query: string): Command[] {
    const results: Array<{ command: Command; score: number }> = [];

    for (const command of this.commands.values()) {
      let score = 0;

      // Check title
      if (command.title.toLowerCase().includes(query.toLowerCase())) {
        score += 10;
      }

      // Check description
      if (command.description?.toLowerCase().includes(query.toLowerCase())) {
        score += 5;
      }

      // Check keywords
      if (command.keywords?.some(k => k.toLowerCase().includes(query.toLowerCase()))) {
        score += 3;
      }

      // Check category
      if (command.category.toLowerCase().includes(query.toLowerCase())) {
        score += 2;
      }

      if (score > 0) {
        results.push({ command, score });
      }
    }

    // Sort by score and return
    return results
      .sort((a, b) => b.score - a.score)
      .map(r => r.command)
      .slice(0, 10);
  }

  /**
   * Get radial menu for current context
   */
  getRadialMenu(menuId = 'main'): RadialMenuItem[] {
    return this.radialMenus.get(menuId) || [];
  }

  // === Context Management ===

  async switchContext(scope: ContextScope): Promise<void> {
    this.currentContext = scope;
    const summary = await this.contextPersistence.getContextSummary(scope);
    this.emit('context-switched', { scope, summary });
    console.log(`Context: ${summary}`);
  }

  getCurrentContext(): ContextScope {
    return this.currentContext;
  }

  // === Command Implementations ===

  private async searchAll(): Promise<void> {
    this.emit('search-mode', { type: 'all' });
  }

  private async searchPatterns(): Promise<void> {
    this.emit('search-mode', { type: 'patterns' });
  }

  private async searchPeople(): Promise<void> {
    this.emit('search-mode', { type: 'people' });
  }

  private async searchDecisions(): Promise<void> {
    this.emit('search-mode', { type: 'decisions' });
  }

  private async searchBlockers(): Promise<void> {
    this.emit('search-mode', { type: 'blockers' });
  }

  private async captureThought(): Promise<void> {
    this.emit('capture-mode', { type: 'thought' });
  }

  private async captureDecision(): Promise<void> {
    this.emit('capture-mode', { type: 'decision' });
  }

  private async captureBlocker(): Promise<void> {
    this.emit('capture-mode', { type: 'blocker' });
  }

  private async captureMeeting(): Promise<void> {
    this.emit('capture-mode', { type: 'meeting' });
  }

  private async correlateInContext(): Promise<void> {
    const insights = await this.contextPersistence.correlate([this.currentContext]);
    this.emit('correlation-results', insights);
  }

  private async correlateCrossVenture(): Promise<void> {
    const allVentures: Venture[] = ['sunlink', 'voicelens', 'integraite', 'eesystem', 'forge'];
    const scopes = allVentures.map(v => ({ venture: v }));
    const insights = await this.contextPersistence.correlate(scopes);
    this.emit('correlation-results', insights);
  }

  private async executeBoris(): Promise<void> {
    this.emit('execute-boris', { context: this.currentContext });
  }

  private async executePipeline(): Promise<void> {
    this.emit('execute-pipeline', { context: this.currentContext });
  }

  private async executeDeploy(): Promise<void> {
    this.emit('execute-deploy', { context: this.currentContext });
  }

  private async navigateTimeline(): Promise<void> {
    this.emit('navigate-timeline', { context: this.currentContext });
  }

  private async showCurrentContext(): Promise<void> {
    const summary = await this.contextPersistence.getContextSummary(this.currentContext);
    this.emit('show-context', { context: this.currentContext, summary });
    console.log(summary);
  }

  private async showContextMenu(): Promise<void> {
    this.emit('show-radial-menu', { menuId: 'context' });
  }

  private async clearImmediate(): Promise<void> {
    const context = await this.contextPersistence.getContext(this.currentContext);
    context.immediate.clear();
    this.emit('memory-cleared', { type: 'immediate' });
  }

  private async analyzeContext(): Promise<void> {
    this.emit('analyze-context', { context: this.currentContext });
  }

  private async analyzePatterns(): Promise<void> {
    this.emit('analyze-patterns', { context: this.currentContext });
  }

  private async analyzeRelationships(): Promise<void> {
    this.emit('analyze-relationships', { context: this.currentContext });
  }

  private async exportContext(): Promise<void> {
    this.emit('export-context', { context: this.currentContext });
  }

  private async importContext(): Promise<void> {
    this.emit('import-context', { context: this.currentContext });
  }

  private async buildTimeline(): Promise<void> {
    this.emit('build-timeline', { context: this.currentContext });
  }

  private async correlateAllStreams(): Promise<void> {
    this.emit('correlate-all-streams', { context: this.currentContext });
  }

  private async showStreamHealth(): Promise<void> {
    this.emit('show-stream-health');
  }

  // === Deduplication Command Implementations ===

  private async findDuplicateSolutions(): Promise<void> {
    this.emit('dedupe-find-duplicates', { context: this.currentContext });
  }

  private async showReuseOpportunities(): Promise<void> {
    this.emit('dedupe-show-patterns', { context: this.currentContext });
  }

  private async suggestConvergencePoints(): Promise<void> {
    this.emit('dedupe-convergence', { context: this.currentContext });
  }

  private async analyzeVentureDuplicates(): Promise<void> {
    this.emit('dedupe-analyze-venture', { context: this.currentContext });
  }

  private async showDedupeReport(): Promise<void> {
    this.emit('dedupe-show-report');
  }

  // === Screenpipe Timeline Command Implementations ===

  private async searchScreenHistory(): Promise<void> {
    this.emit('screen-search-history', { context: this.currentContext });
  }

  private async findScreenContent(): Promise<void> {
    this.emit('screen-find-content', { context: this.currentContext });
  }

  private async showScreenContextTimeline(): Promise<void> {
    this.emit('screen-context-timeline', { context: this.currentContext });
  }

  private async correlateScreenWithMeeting(): Promise<void> {
    this.emit('screen-correlate-meeting', { context: this.currentContext });
  }

  private async showScreenStats(): Promise<void> {
    this.emit('screen-show-stats');
  }

  private async showDetectedContext(): Promise<void> {
    this.emit('screen-detected-context');
  }

  // === Validation Gates Command Implementations ===

  private async showValidationHealth(): Promise<void> {
    this.emit('validation-health');
  }

  private async showValidationGates(): Promise<void> {
    this.emit('validation-gates');
  }

  private async showCircuitBreakers(): Promise<void> {
    this.emit('circuit-breakers');
  }

  private async showPerformanceMetrics(): Promise<void> {
    this.emit('performance-metrics');
  }

  private async showQualityReport(): Promise<void> {
    this.emit('quality-report');
  }

  // === Relationship Graph Command Implementations ===

  private async showRelationshipNetwork(): Promise<void> {
    this.emit('relationships-network', { context: this.currentContext });
  }

  private async findKeyStakeholders(): Promise<void> {
    this.emit('relationships-stakeholders', { context: this.currentContext });
  }

  private async findDecisionMakers(): Promise<void> {
    this.emit('relationships-decision-makers', { context: this.currentContext });
  }

  private async findInfluencers(): Promise<void> {
    this.emit('relationships-influencers', { context: this.currentContext });
  }

  private async showCommunicationPatterns(): Promise<void> {
    this.emit('relationships-patterns', { context: this.currentContext });
  }

  private async viewPersonDetails(): Promise<void> {
    this.emit('relationships-person', { context: this.currentContext });
  }

  private async trackRelationshipHistory(): Promise<void> {
    this.emit('relationships-history', { context: this.currentContext });
  }

  private async showAtRiskRelationships(): Promise<void> {
    this.emit('relationships-at-risk', { context: this.currentContext });
  }

  private async showCommunities(): Promise<void> {
    this.emit('relationships-communities', { context: this.currentContext });
  }

  private async showNetworkStats(): Promise<void> {
    this.emit('relationships-network-stats', { context: this.currentContext });
  }

  private async analyzeMeetingRelationships(): Promise<void> {
    this.emit('relationships-analyze-meeting', { context: this.currentContext });
  }

  // === Unified Timeline Command Implementations ===

  private async navigateToDate(): Promise<void> {
    this.emit('timeline-navigate-date', { context: this.currentContext });
  }

  private async timelineNextDecision(): Promise<void> {
    this.emit('timeline-next-decision', { context: this.currentContext });
  }

  private async timelinePreviousDecision(): Promise<void> {
    this.emit('timeline-prev-decision', { context: this.currentContext });
  }

  private async timelineNextBlocker(): Promise<void> {
    this.emit('timeline-next-blocker', { context: this.currentContext });
  }

  private async timelinePreviousBlocker(): Promise<void> {
    this.emit('timeline-prev-blocker', { context: this.currentContext });
  }

  private async timelineNextContextSwitch(): Promise<void> {
    this.emit('timeline-next-context', { context: this.currentContext });
  }

  private async timelinePreviousContextSwitch(): Promise<void> {
    this.emit('timeline-prev-context', { context: this.currentContext });
  }

  private async showCorrelatedEvents(): Promise<void> {
    this.emit('timeline-show-correlated', { context: this.currentContext });
  }

  private async showContextTimeline(): Promise<void> {
    this.emit('timeline-context-view', { context: this.currentContext });
  }

  private async searchTimeline(): Promise<void> {
    this.emit('timeline-search', { context: this.currentContext });
  }

  private async showTimelineStats(): Promise<void> {
    this.emit('timeline-stats', { context: this.currentContext });
  }

  private async showTimelineAscii(): Promise<void> {
    this.emit('timeline-view-ascii', { context: this.currentContext });
  }

  private async showTimelineHierarchical(): Promise<void> {
    this.emit('timeline-view-hierarchical', { context: this.currentContext });
  }

  private async showTimelineClustered(): Promise<void> {
    this.emit('timeline-view-clustered', { context: this.currentContext });
  }

  private async detectTimelinePatterns(): Promise<void> {
    this.emit('timeline-pattern-detect', { context: this.currentContext });
  }

  // === Auto-Tagging Command Implementations ===

  private async showAutoTaggedItems(): Promise<void> {
    this.emit('tags-show-auto', { context: this.currentContext });
  }

  private async reviewTagSuggestions(): Promise<void> {
    this.emit('tags-review-suggestions', { context: this.currentContext });
  }

  private async trainTaggerOnContext(): Promise<void> {
    this.emit('tags-train-current', { context: this.currentContext });
  }

  private async showTagStatistics(): Promise<void> {
    this.emit('tags-show-stats');
  }

  private async manageTagHierarchy(): Promise<void> {
    this.emit('tags-manage-hierarchy');
  }

  private async searchTags(): Promise<void> {
    this.emit('tags-search');
  }

  private async showContextTags(): Promise<void> {
    this.emit('tags-by-context', { context: this.currentContext });
  }

  private async showEntityTags(): Promise<void> {
    this.emit('tags-by-entity', { context: this.currentContext });
  }

  private async validateAllTags(): Promise<void> {
    this.emit('tags-validate-all');
  }

  private async showLearningReport(): Promise<void> {
    this.emit('tags-learning-report');
  }

  private async retagCurrentSignal(): Promise<void> {
    this.emit('tags-retag-signal', { context: this.currentContext });
  }

  private async batchRetagSignals(): Promise<void> {
    this.emit('tags-batch-retag', { context: this.currentContext });
  }

  private async exportTags(): Promise<void> {
    this.emit('tags-export');
  }

  private async importTags(): Promise<void> {
    this.emit('tags-import');
  }

  // === Pattern Detection Command Implementations ===

  private async detectPatterns(): Promise<void> {
    this.emit('patterns-detect', { context: this.currentContext });
  }

  private async showCrossVenturePatterns(): Promise<void> {
    this.emit('patterns-cross-venture', { context: this.currentContext });
  }

  private async applyPatternFromVenture(): Promise<void> {
    this.emit('patterns-apply', { context: this.currentContext });
  }

  private async showPatternEffectiveness(): Promise<void> {
    this.emit('patterns-effectiveness', { context: this.currentContext });
  }

  private async predictNextPattern(): Promise<void> {
    this.emit('patterns-predict', { context: this.currentContext });
  }

  private async browsePatternLibrary(): Promise<void> {
    this.emit('patterns-library', { context: this.currentContext });
  }

  private async analyzePatternTrends(): Promise<void> {
    this.emit('patterns-analyze', { context: this.currentContext });
  }

  private async findSimilarPatterns(): Promise<void> {
    this.emit('patterns-match', { context: this.currentContext });
  }

  private async showPatternOpportunities(): Promise<void> {
    this.emit('patterns-opportunities', { context: this.currentContext });
  }

  private async viewPatternsByType(): Promise<void> {
    this.emit('patterns-by-type', { context: this.currentContext });
  }

  private async showDecisionPatterns(): Promise<void> {
    this.emit('patterns-decision', { context: this.currentContext });
  }

  private async showBlockerPatterns(): Promise<void> {
    this.emit('patterns-blocker', { context: this.currentContext });
  }

  private async showSolutionPatterns(): Promise<void> {
    this.emit('patterns-solution', { context: this.currentContext });
  }

  private async showWorkflowPatterns(): Promise<void> {
    this.emit('patterns-workflow', { context: this.currentContext });
  }

  private async showPatternStats(): Promise<void> {
    this.emit('patterns-stats');
  }

  private async exportPatterns(): Promise<void> {
    this.emit('patterns-export', { context: this.currentContext });
  }

  private async importPatterns(): Promise<void> {
    this.emit('patterns-import');
  }

  private async showUpcomingPatterns(): Promise<void> {
    this.emit('patterns-upcoming', { context: this.currentContext });
  }

  private async showVenturePatternProfile(): Promise<void> {
    this.emit('patterns-venture-profile', { context: this.currentContext });
  }

  // === EESystem Podcast Command Implementations ===

  private async syncPodcastRSS(): Promise<void> {
    this.emit('podcast-sync-rss', {
      context: { venture: 'eesystem', project: 'podcast' }
    });
  }

  private async processPodcastEpisode(): Promise<void> {
    this.emit('podcast-process-episode', {
      context: { venture: 'eesystem', project: 'podcast' }
    });
  }

  private async findPodcastPatterns(): Promise<void> {
    this.emit('podcast-find-patterns', {
      context: { venture: 'eesystem', project: 'podcast' }
    });
  }

  private async showGuestNetwork(): Promise<void> {
    this.emit('podcast-guest-network', {
      context: { venture: 'eesystem', project: 'podcast' }
    });
  }

  private async searchPodcastEpisodes(): Promise<void> {
    this.emit('podcast-search-episodes', {
      context: { venture: 'eesystem', project: 'podcast' }
    });
  }

  private async extractPodcastClips(): Promise<void> {
    this.emit('podcast-extract-clips', {
      context: { venture: 'eesystem', project: 'podcast' }
    });
  }

  private async correlatePodcastVentures(): Promise<void> {
    this.emit('podcast-correlate-ventures', {
      context: this.currentContext
    });
  }

  private async showPodcastTimeline(): Promise<void> {
    this.emit('podcast-timeline', {
      context: { venture: 'eesystem', project: 'podcast' }
    });
  }

  private async showPodcastStats(): Promise<void> {
    this.emit('podcast-stats', {
      context: { venture: 'eesystem', project: 'podcast' }
    });
  }

  private async autoTagPodcast(): Promise<void> {
    this.emit('podcast-auto-tag', {
      context: { venture: 'eesystem', project: 'podcast' }
    });
  }

  // === Scheduler & Stream Viewport Command Implementations ===

  private async openSchedulerViewport(): Promise<void> {
    this.emit('scheduler-viewport-open');
  }

  private async listScheduledJobs(): Promise<void> {
    this.emit('scheduler-list-jobs');
  }

  private async showStreamHealthDashboard(): Promise<void> {
    this.emit('scheduler-stream-health');
  }

  private async showSignalFlowViz(): Promise<void> {
    this.emit('scheduler-flow-viz');
  }

  private async showRadialJobsView(): Promise<void> {
    this.emit('scheduler-radial-view');
  }

  private async showTimelineRibbons(): Promise<void> {
    this.emit('scheduler-timeline-ribbons');
  }

  private async runScheduledJob(): Promise<void> {
    this.emit('scheduler-run-job');
  }

  private async viewJobLogs(): Promise<void> {
    this.emit('scheduler-job-logs');
  }

  private async showLatestJobResults(): Promise<void> {
    this.emit('scheduler-latest-results');
  }

  private async showUpcomingRuns(): Promise<void> {
    this.emit('scheduler-next-runs');
  }

  private async showStreamStatistics(): Promise<void> {
    this.emit('scheduler-stream-stats');
  }

  private async showCorrelationMatrix(): Promise<void> {
    this.emit('scheduler-correlation-matrix');
  }
}

// Singleton
let commandPaletteInstance: CommandPalette | null = null;

export function getCommandPalette(contextPersistence: ContextPersistence): CommandPalette {
  if (!commandPaletteInstance) {
    commandPaletteInstance = new CommandPalette(contextPersistence);
  }
  return commandPaletteInstance;
}