/**
 * Example usage of the Relationship Graph System
 *
 * This demonstrates how to use all the major components together.
 */

import {
  getRelationshipGraph,
  MeetingAnalyzer,
  NetworkAnalyzer,
  StakeholderTracker,
  type MeetingData
} from './index.js';
import { Venture } from '../context/ContextPersistence.js';

/**
 * Example: Analyze meetings and build relationship graph
 */
async function analyzeMeetingsExample() {
  console.log('=== Analyzing Meetings Example ===\n');

  // Initialize graph
  const graph = await getRelationshipGraph();
  const analyzer = new MeetingAnalyzer(graph);

  // Example meeting data (normally from MeetGeek API)
  const meetings: MeetingData[] = [
    {
      id: 'mtg_001',
      title: 'Sunlink Product Strategy',
      startTime: '2026-01-08T10:00:00Z',
      participants: ['John Smith', 'Jane Doe', 'Bob Johnson'],
      transcript: `
        John Smith: Let's discuss the Q1 roadmap for Sunlink.
        Jane Doe: I think we should focus on the solar panel integration.
        Bob Johnson: Agreed. We also need to address the pricing model.
        John Smith: Good points. Let's make a decision on the pricing today.
        Decision: We will implement tiered pricing starting February 1st.
        Action Item: Jane will create the pricing proposal by next week.
      `,
      summary: 'Discussed Q1 roadmap and decided on tiered pricing model'
    },
    {
      id: 'mtg_002',
      title: 'Sunlink Customer Meeting - SolarCorp',
      startTime: '2026-01-08T14:00:00Z',
      participants: ['Jane Doe', 'Mike Wilson'],
      transcript: `
        Jane Doe: Thanks for meeting with us, Mike.
        Mike Wilson: Happy to discuss how Sunlink can help SolarCorp.
        Jane Doe: We have a new tiered pricing model that might work well for you.
        Mike Wilson: That sounds interesting. Can you send me the details?
        Jane Doe: Absolutely. I'll send that over this afternoon.
      `,
      summary: 'Introduced SolarCorp to new pricing model'
    }
  ];

  // Analyze all meetings
  const analyses = await analyzer.analyzeMeetings(meetings, 'sunlink');

  console.log(`Analyzed ${analyses.length} meetings\n`);

  for (const analysis of analyses) {
    console.log(`Meeting: ${analysis.meeting_id}`);
    console.log(`  People detected: ${analysis.people_detected.length}`);
    console.log(`  Interactions: ${analysis.interactions.length}`);
    console.log(`  Decisions: ${analysis.decisions.length}`);
    console.log(`  Processing time: ${analysis.processing_time_ms}ms`);
    console.log('');
  }

  // Query the graph
  const metrics = graph.getMetrics();
  console.log('Graph Metrics:');
  console.log(`  Total people: ${metrics.total_people}`);
  console.log(`  Total edges: ${metrics.total_edges}`);
  console.log(`  Total interactions: ${metrics.total_interactions}`);
  console.log('');

  return graph;
}

/**
 * Example: Network analysis and insights
 */
async function networkAnalysisExample(graph: any) {
  console.log('=== Network Analysis Example ===\n');

  const analyzer = new NetworkAnalyzer(graph);

  // Generate comprehensive insights
  const insights = await analyzer.generateInsights('sunlink' as Venture);

  console.log('Network Statistics:');
  console.log(`  Total people: ${insights.total_people}`);
  console.log(`  Total connections: ${insights.total_connections}`);
  console.log(`  Network density: ${(insights.network_density * 100).toFixed(1)}%`);
  console.log(`  Avg path length: ${insights.avg_path_length.toFixed(2)}`);
  console.log('');

  if (insights.most_central.length > 0) {
    console.log('Most Central People:');
    insights.most_central.slice(0, 5).forEach((person, i) => {
      console.log(`  ${i + 1}. ${person.person_name}`);
      console.log(`     Connections: ${person.degree_centrality}`);
      console.log(`     Weighted degree: ${person.weighted_degree.toFixed(2)}`);
    });
    console.log('');
  }

  if (insights.most_influential.length > 0) {
    console.log('Most Influential People:');
    insights.most_influential.slice(0, 5).forEach((analysis, i) => {
      console.log(`  ${i + 1}. ${analysis.person.name}`);
      console.log(`     Influence score: ${(analysis.influence_score * 100).toFixed(0)}%`);
      console.log(`     Decision making: ${(analysis.influence_factors.decision_making_power * 100).toFixed(0)}%`);
      console.log(`     Network centrality: ${(analysis.influence_factors.network_centrality * 100).toFixed(0)}%`);
    });
    console.log('');
  }

  if (insights.communities.length > 0) {
    console.log('Detected Communities:');
    insights.communities.slice(0, 3).forEach((community, i) => {
      console.log(`  ${i + 1}. Community ${community.id.substring(0, 8)}`);
      console.log(`     Members: ${community.members.length}`);
      console.log(`     Cohesion: ${(community.cohesion_score * 100).toFixed(0)}%`);
      console.log(`     Internal connections: ${community.internal_connections}`);
    });
    console.log('');
  }

  if (insights.communication_patterns.length > 0) {
    console.log('Communication Patterns:');
    insights.communication_patterns.slice(0, 3).forEach((pattern, i) => {
      console.log(`  ${i + 1}. ${pattern.pattern_type}`);
      console.log(`     Participants: ${pattern.participants.length}`);
      console.log(`     Frequency: Every ${pattern.avg_frequency_days.toFixed(1)} days`);
    });
    console.log('');
  }

  return insights;
}

/**
 * Example: Stakeholder tracking and alerts
 */
async function stakeholderTrackingExample(graph: any) {
  console.log('=== Stakeholder Tracking Example ===\n');

  const tracker = new StakeholderTracker(graph);

  // Get stakeholders for venture
  const stakeholders = await tracker.getVentureStakeholders('sunlink' as Venture);

  console.log('Stakeholder Summary:');
  console.log(`  Total stakeholders: ${stakeholders.total_stakeholders}`);
  console.log(`  Active: ${stakeholders.active_count}`);
  console.log(`  At-risk: ${stakeholders.at_risk_count}`);
  console.log(`  Decision makers: ${stakeholders.decision_makers.length}`);
  console.log(`  Influencers: ${stakeholders.influencers.length}`);
  console.log(`  Avg relationship strength: ${(stakeholders.avg_relationship_strength * 100).toFixed(0)}%`);
  console.log('');

  if (stakeholders.decision_makers.length > 0) {
    console.log('Decision Makers:');
    stakeholders.decision_makers.forEach((profile, i) => {
      console.log(`  ${i + 1}. ${profile.person.name}`);
      console.log(`     Role: ${profile.venture_context.role || 'N/A'}`);
      console.log(`     Importance: ${(profile.importance_score * 100).toFixed(0)}%`);
      console.log(`     Status: ${profile.status}`);
      console.log(`     Last interaction: ${profile.last_interaction_days_ago.toFixed(0)} days ago`);
    });
    console.log('');
  }

  // Get alerts
  const alerts = await tracker.getStakeholderAlerts('sunlink' as Venture);

  if (alerts.length > 0) {
    console.log('Stakeholder Alerts:');
    alerts.slice(0, 5).forEach((alert, i) => {
      console.log(`  ${i + 1}. [${alert.urgency.toUpperCase()}] ${alert.type}`);
      console.log(`     ${alert.message}`);
      if (alert.suggested_action) {
        console.log(`     Action: ${alert.suggested_action}`);
      }
    });
    console.log('');
  }

  // Find specific stakeholder
  const productLead = await tracker.findStakeholderFor('sunlink' as Venture, {
    role: 'product'
  });

  if (productLead) {
    console.log('Product Lead:');
    console.log(`  Name: ${productLead.person.name}`);
    console.log(`  Role: ${productLead.venture_context.role || 'N/A'}`);
    console.log(`  Importance: ${(productLead.importance_score * 100).toFixed(0)}%`);
    console.log('');
  }
}

/**
 * Example: Query relationships
 */
async function queryRelationshipsExample(graph: any) {
  console.log('=== Query Relationships Example ===\n');

  // Get all people
  const people = Array.from(graph['people'].values());

  if (people.length === 0) {
    console.log('No people in graph yet.');
    return;
  }

  const person = people[0];

  console.log(`Analyzing relationships for: ${person.name}\n`);

  // Get direct connections
  const connections = graph.getConnections(person.id);
  console.log(`Direct connections: ${connections.length}`);
  connections.slice(0, 3).forEach((conn: any, i: number) => {
    console.log(`  ${i + 1}. ${conn.name}`);
  });
  console.log('');

  // Get network (2 degrees of separation)
  const network = graph.findNetwork({
    person_id: person.id,
    max_depth: 2
  });

  console.log(`Extended network (2 degrees): ${network.size} people`);
  console.log('');

  // Get edges for person
  const edges = graph.getPersonEdges(person.id);
  console.log(`Total interactions: ${edges.length}`);

  if (edges.length > 0) {
    const edge = edges[0];
    console.log(`\nSample interaction edge:`);
    console.log(`  Weight: ${edge.weight.toFixed(2)}`);
    console.log(`  Total interactions: ${edge.communication_pattern.total_interactions}`);
    console.log(`  Frequency: ${edge.communication_pattern.interaction_frequency}`);
    console.log(`  Strength: ${(edge.relationship_strength.overall_strength * 100).toFixed(0)}%`);
  }
  console.log('');
}

/**
 * Main example runner
 */
async function main() {
  try {
    // Run all examples
    const graph = await analyzeMeetingsExample();
    await networkAnalysisExample(graph);
    await stakeholderTrackingExample(graph);
    await queryRelationshipsExample(graph);

    // Shutdown (save to disk)
    await graph.shutdown();

    console.log('Examples completed successfully!');
  } catch (error) {
    console.error('Error running examples:', error);
    process.exit(1);
  }
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export { main };
