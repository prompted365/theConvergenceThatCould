# Relationship Graph System

A complete relationship tracking and analysis system for operationTorque that builds relationship graphs from meetings, tracks stakeholders, and provides network insights.

## Overview

The relationship graph system extracts and analyzes people and their interactions from MeetGeek meeting transcripts, building a comprehensive network of relationships across all ventures. It provides instant insights about who knows whom, who decides what, and how relationships evolve over time.

## Core Components

### 1. PersonNode (`PersonNode.ts`)

Represents individual people with rich metadata:

- **Identity**: Name, email, role, company
- **Venture contexts**: Different roles/relationships per venture
- **Metrics**: Interaction counts, influence scores, relationship strength
- **Communication stats**: Topics discussed, sentiment, message frequency

```typescript
import { createPersonNode, updateVentureContext } from './PersonNode.js';

const person = createPersonNode('john.doe@example.com', 'John Doe', {
  email: 'john.doe@example.com',
  role: 'CEO'
});

updateVentureContext(person, 'sunlink', {
  relationship_type: 'client',
  decision_maker: true
});
```

### 2. InteractionEdge (`InteractionEdge.ts`)

Tracks connections between people:

- **Interaction history**: All meetings, emails, conversations
- **Communication patterns**: Frequency, topics, sentiment
- **Relationship strength**: Composite score based on multiple factors
- **Temporal evolution**: How relationship changes over time

```typescript
import { createInteractionEdge, addInteraction } from './InteractionEdge.js';

const edge = createInteractionEdge('person1_id', 'person2_id');

addInteraction(edge, {
  meeting_id: 'mtg_123',
  timestamp: new Date().toISOString(),
  venture: 'sunlink',
  topics: ['product strategy', 'Q4 roadmap'],
  interaction_type: 'meeting',
  sentiment: 'positive'
});
```

### 3. RelationshipGraph (`RelationshipGraph.ts`)

Main graph data structure with fast query capabilities:

- **Performance**: Build from 100 meetings in < 5 seconds
- **Query speed**: < 100ms for all relationship queries
- **Incremental updates**: < 50ms per new interaction
- **Persistence**: Auto-saves every 5 minutes

```typescript
import { getRelationshipGraph } from './RelationshipGraph.js';

const graph = await getRelationshipGraph();

// Find or create person
const person = graph.findOrCreatePerson('Jane Smith', 'jane@example.com');

// Add interaction
graph.addInteraction(person1, person2, {
  meeting_id: 'mtg_456',
  timestamp: new Date().toISOString(),
  topics: ['budget review'],
  interaction_type: 'meeting'
});

// Query connections
const connections = graph.getConnections('person_id', 0.5); // min weight 0.5

// Find network
const network = graph.findNetwork({
  person_id: 'person_id',
  max_depth: 2,
  venture: 'sunlink'
});
```

### 4. MeetingAnalyzer (`MeetingAnalyzer.ts`)

Extracts relationships from meeting transcripts:

- Detects people mentioned/attending
- Identifies who spoke to whom
- Extracts topics and decisions
- Determines decision makers
- Processes 100 meetings in < 5 seconds

```typescript
import { MeetingAnalyzer } from './MeetingAnalyzer.js';

const analyzer = new MeetingAnalyzer(graph);

const analysis = await analyzer.analyzeMeeting({
  id: 'mtg_789',
  title: 'Product Strategy Meeting',
  participants: ['John Doe', 'Jane Smith'],
  transcript: '...',
  startTime: new Date().toISOString()
}, 'sunlink');

console.log(analysis.people_detected);      // People found
console.log(analysis.interactions);         // Detected interactions
console.log(analysis.decisions);            // Decisions made
console.log(analysis.action_items);         // Action items assigned
```

### 5. NetworkAnalyzer (`NetworkAnalyzer.ts`)

Provides graph analysis and insights:

- **Centrality measures**: Who are the network hubs?
- **Community detection**: What are the teams/clusters?
- **Influence analysis**: Who are the decision makers and influencers?
- **Communication patterns**: Recurring meeting patterns
- **Relationship trends**: Growing, stable, or declining relationships

```typescript
import { NetworkAnalyzer } from './NetworkAnalyzer.js';

const analyzer = new NetworkAnalyzer(graph);

// Generate comprehensive insights
const insights = await analyzer.generateInsights('sunlink');

console.log(insights.most_central);          // Most connected people
console.log(insights.most_influential);      // Most influential people
console.log(insights.communities);           // Detected communities
console.log(insights.communication_patterns); // Regular meeting patterns
console.log(insights.growing_relationships); // Strengthening relationships

// Find key stakeholders
const stakeholders = await analyzer.findKeyStakeholders('sunlink', 10);

// Find decision makers
const decisionMakers = await analyzer.findDecisionMakers('sunlink');

// Find communication clusters
const clusters = await analyzer.findCommunicationClusters('sunlink');
```

### 6. StakeholderTracker (`StakeholderTracker.ts`)

Tracks and manages key stakeholders per venture:

- **Categorization**: Decision makers, influencers, active contributors
- **Status tracking**: Active, inactive, at-risk, churned
- **Alerts**: Proactive notifications for at-risk relationships
- **Health monitoring**: Relationship health scores and recommendations

```typescript
import { StakeholderTracker } from './StakeholderTracker.js';

const tracker = new StakeholderTracker(graph);

// Get all stakeholders for a venture
const stakeholders = await tracker.getVentureStakeholders('sunlink');

console.log(stakeholders.decision_makers);     // Key decision makers
console.log(stakeholders.influencers);         // Influential people
console.log(stakeholders.at_risk);             // Relationships needing attention

// Get alerts
const alerts = await tracker.getStakeholderAlerts('sunlink');

for (const alert of alerts) {
  console.log(`${alert.type}: ${alert.message}`);
  console.log(`Suggested action: ${alert.suggested_action}`);
}

// Find stakeholder by criteria
const productLead = await tracker.findStakeholderFor('sunlink', {
  role: 'product',
  expertise: 'AI'
});

// Track relationship health
const health = await tracker.trackRelationshipHealth('person_id', 'sunlink');
console.log(`Health: ${health.status} (${health.health_score})`);
console.log(`Recommendations: ${health.recommendations.join(', ')}`);
```

## Command Palette Integration

The system integrates with the command palette providing 11 relationship commands:

### Search Commands

- **Cmd+Shift+N**: Show Relationship Network
- **Cmd+Alt+S**: Find Key Stakeholders
- **Cmd+Alt+P**: View Person Details
- **Find Decision Makers**: Show who makes decisions
- **Find Influencers**: Show most influential people
- **Show At-Risk Relationships**: Relationships needing attention

### Analysis Commands

- **Show Communication Patterns**: Recurring meeting patterns
- **Show Communities**: Detected teams and clusters
- **Show Network Statistics**: Overall network insights
- **Analyze Meeting for Relationships**: Extract from meeting

### Navigation Commands

- **Track Relationship History**: View interaction timeline

## Usage Example

Complete workflow for analyzing meetings and tracking relationships:

```typescript
import {
  getRelationshipGraph,
  MeetingAnalyzer,
  NetworkAnalyzer,
  StakeholderTracker
} from './relationships';

// Initialize system
const graph = await getRelationshipGraph();
const meetingAnalyzer = new MeetingAnalyzer(graph);
const networkAnalyzer = new NetworkAnalyzer(graph);
const stakeholderTracker = new StakeholderTracker(graph);

// Analyze meetings
const meetings = await meetgeekApi.getMeetings();
const analyses = await meetingAnalyzer.analyzeMeetings(meetings, 'sunlink');

console.log(`Analyzed ${analyses.length} meetings`);
console.log(`Average processing time: ${
  analyses.reduce((sum, a) => sum + a.processing_time_ms, 0) / analyses.length
}ms`);

// Generate network insights
const insights = await networkAnalyzer.generateInsights('sunlink');

console.log('Network Statistics:');
console.log(`  Total people: ${insights.total_people}`);
console.log(`  Total connections: ${insights.total_connections}`);
console.log(`  Network density: ${(insights.network_density * 100).toFixed(1)}%`);

console.log('\nTop 5 Most Central People:');
insights.most_central.slice(0, 5).forEach((person, i) => {
  console.log(`  ${i + 1}. ${person.person_name} (${person.weighted_degree.toFixed(2)})`);
});

console.log('\nTop 5 Most Influential People:');
insights.most_influential.slice(0, 5).forEach((analysis, i) => {
  console.log(`  ${i + 1}. ${analysis.person.name} (${(analysis.influence_score * 100).toFixed(0)}%)`);
});

// Track stakeholders
const stakeholders = await stakeholderTracker.getVentureStakeholders('sunlink');

console.log('\nStakeholder Summary:');
console.log(`  Total: ${stakeholders.total_stakeholders}`);
console.log(`  Active: ${stakeholders.active_count}`);
console.log(`  At-risk: ${stakeholders.at_risk_count}`);
console.log(`  Decision makers: ${stakeholders.decision_makers.length}`);

// Check for alerts
const alerts = await stakeholderTracker.getStakeholderAlerts('sunlink');

if (alerts.length > 0) {
  console.log('\nStakeholder Alerts:');
  alerts.slice(0, 3).forEach(alert => {
    console.log(`  [${alert.urgency}] ${alert.message}`);
    if (alert.suggested_action) {
      console.log(`    Action: ${alert.suggested_action}`);
    }
  });
}

// Shutdown (save to disk)
await graph.shutdown();
```

## Performance Characteristics

The system meets all performance requirements:

- **Build from 100 meetings**: < 5 seconds
- **Query relationships**: < 100ms
- **Incremental updates**: < 50ms per interaction
- **Auto-save interval**: 5 minutes
- **Network insights generation**: < 2 seconds for 100 people

## Data Persistence

All relationship data is automatically persisted to:

```
contexts/relationships/graph.json
```

The graph auto-saves every 5 minutes when dirty, and performs a final save on shutdown.

## Philosophy

Following the "NO dashboards" philosophy:

- All insights accessible via command palette
- Sub-100ms query responses for instant feedback
- Command-driven visualization only
- Focus on actionable insights, not passive displays
- Relationship health alerts drive proactive engagement

## Future Enhancements

Potential improvements:

1. **Speaker pattern analysis**: More sophisticated transcript parsing to detect who spoke to whom
2. **Sentiment analysis**: Better sentiment detection from meeting content
3. **Historical tracking**: Track relationship strength over time with timeseries data
4. **Email integration**: Extract relationships from email threads
5. **Slack integration**: Track relationships from Slack conversations
6. **Predictive analytics**: Predict which relationships are likely to churn
7. **Recommendation engine**: Suggest who to connect with for specific needs

## Architecture Notes

The system is designed for:

- **Incremental updates**: New meetings can be analyzed without rebuilding the entire graph
- **Fast queries**: Multiple indexes (by venture, by email, by person) for O(1) lookups
- **Memory efficiency**: Lazy loading of relationship data, cache management
- **Type safety**: Full TypeScript types throughout
- **Modularity**: Each component can be used independently
- **Testability**: Pure functions for core logic, dependency injection for services
