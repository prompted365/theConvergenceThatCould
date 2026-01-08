/**
 * Relationship Graph System
 *
 * Complete relationship tracking and analysis system for operationTorque.
 * Builds relationship graphs from meetings, tracks stakeholders, and provides
 * network insights.
 *
 * Usage:
 *
 * ```typescript
 * import { getRelationshipGraph, MeetingAnalyzer, NetworkAnalyzer, StakeholderTracker } from './relationships';
 *
 * // Initialize
 * const graph = await getRelationshipGraph();
 * const analyzer = new MeetingAnalyzer(graph);
 * const networkAnalyzer = new NetworkAnalyzer(graph);
 * const stakeholderTracker = new StakeholderTracker(graph);
 *
 * // Analyze a meeting
 * const analysis = await analyzer.analyzeMeeting(meeting, 'sunlink');
 *
 * // Get network insights
 * const insights = await networkAnalyzer.generateInsights('sunlink');
 *
 * // Get stakeholders
 * const stakeholders = await stakeholderTracker.getVentureStakeholders('sunlink');
 * ```
 */

// Core graph structures
export {
  RelationshipGraph,
  getRelationshipGraph,
  type PersonQuery,
  type NetworkQuery,
  type GraphMetrics
} from './RelationshipGraph.js';

// Person nodes
export {
  type PersonNode,
  type PersonMetadata,
  type PersonVentureContext,
  type PersonRelationshipType,
  createPersonNode,
  updateVentureContext,
  calculateInfluenceScore,
  inferRelationshipType,
  mergePersonNodes
} from './PersonNode.js';

// Interaction edges
export {
  type InteractionEdge,
  type InteractionContext,
  type InteractionType,
  type CommunicationPattern,
  type RelationshipStrength,
  createEdgeId,
  createInteractionEdge,
  addInteraction,
  calculateInteractionFrequency,
  getSharedTopics,
  detectRelationshipTrend,
  getInteractionTypeDistribution
} from './InteractionEdge.js';

// Meeting analysis
export {
  MeetingAnalyzer,
  type MeetingData,
  type MeetingAnalysis,
  analyzeSpeakerPatterns,
  extractSpeakerInteractions
} from './MeetingAnalyzer.js';

// Network analysis
export {
  NetworkAnalyzer,
  type CentralityScores,
  type Community,
  type InfluenceAnalysis,
  type CommunicationPattern,
  type RelationshipEvolution,
  type NetworkInsights
} from './NetworkAnalyzer.js';

// Stakeholder tracking
export {
  StakeholderTracker,
  type StakeholderProfile,
  type VentureStakeholders,
  type StakeholderAlert
} from './StakeholderTracker.js';
