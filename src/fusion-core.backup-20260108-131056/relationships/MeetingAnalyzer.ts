/**
 * MeetingAnalyzer - Extract relationships from MeetGeek meeting transcripts
 *
 * Analyzes meetings to identify:
 * - Who attended
 * - Who spoke to whom
 * - What topics were discussed
 * - Who made decisions
 * - Communication patterns
 *
 * Integrates with EntityExtractor for people detection and builds
 * the relationship graph incrementally.
 */

import { RelationshipGraph } from './RelationshipGraph.js';
import { EntityExtractor, Person } from '../screenpipe/EntityExtractor.js';
import { InteractionContext } from './InteractionEdge.js';
import { Venture } from '../context/ContextPersistence.js';
import { PersonNode, inferRelationshipType } from './PersonNode.js';

export interface MeetingData {
  id: string;
  title?: string;
  startTime?: string;
  endTime?: string;
  participants?: string[];
  transcript?: string;
  summary?: string;
  highlights?: string[];
}

export interface MeetingAnalysis {
  meeting_id: string;
  timestamp: string;
  venture?: Venture;

  // Detected people
  people_detected: Array<{
    person: PersonNode;
    mentioned_count: number;
    spoke: boolean;  // Inferred from "X said" patterns
  }>;

  // Interactions detected
  interactions: Array<{
    person1: PersonNode;
    person2: PersonNode;
    context: InteractionContext;
  }>;

  // Topics discussed
  topics: string[];

  // Decisions and action items
  decisions: Array<{
    decision: string;
    decision_makers: PersonNode[];
  }>;

  action_items: Array<{
    action: string;
    assignee?: PersonNode;
  }>;

  // Analysis metadata
  confidence: number;  // 0-1
  processing_time_ms: number;
}

export class MeetingAnalyzer {
  private entityExtractor: EntityExtractor;
  private graph: RelationshipGraph;

  constructor(graph: RelationshipGraph) {
    this.graph = graph;
    this.entityExtractor = new EntityExtractor();
  }

  /**
   * Analyze a meeting and update the relationship graph
   */
  async analyzeMeeting(
    meeting: MeetingData,
    venture?: Venture
  ): Promise<MeetingAnalysis> {
    const startTime = Date.now();

    // Extract text content
    const fullText = this.buildFullText(meeting);

    // Extract entities using EntityExtractor
    const entities = await this.entityExtractor.extractEntities(fullText, meeting.id);

    // Detect people
    const peopleDetected = await this.detectPeople(meeting, entities.people);

    // Extract topics
    const topics = this.extractTopics(meeting, entities);

    // Detect interactions between people
    const interactions = this.detectInteractions(
      peopleDetected,
      meeting,
      topics,
      venture
    );

    // Extract decisions and decision makers
    const decisions = this.extractDecisions(entities.decisions, peopleDetected);

    // Extract action items
    const actionItems = this.extractActionItems(entities.commitments, peopleDetected);

    // Update relationship graph with interactions
    for (const interaction of interactions) {
      this.graph.addInteraction(
        interaction.person1,
        interaction.person2,
        interaction.context
      );
    }

    // Mark decision makers
    for (const decision of decisions) {
      for (const decisionMaker of decision.decision_makers) {
        if (venture) {
          const person = this.graph.getPerson(decisionMaker.id);
          if (person) {
            const context = person.venture_contexts.get(venture);
            if (context) {
              context.decision_maker = true;
            }
          }
        }
        // Increment global decision count
        const person = this.graph.getPerson(decisionMaker.id);
        if (person) {
          person.global_metrics.total_decisions_influenced++;
        }
      }
    }

    const processingTime = Date.now() - startTime;

    const analysis: MeetingAnalysis = {
      meeting_id: meeting.id,
      timestamp: meeting.startTime || new Date().toISOString(),
      venture,
      people_detected: peopleDetected,
      interactions,
      topics,
      decisions,
      action_items: actionItems,
      confidence: this.calculateConfidence(peopleDetected, interactions),
      processing_time_ms: processingTime
    };

    return analysis;
  }

  /**
   * Batch analyze multiple meetings
   */
  async analyzeMeetings(
    meetings: MeetingData[],
    venture?: Venture
  ): Promise<MeetingAnalysis[]> {
    const startTime = Date.now();
    const analyses: MeetingAnalysis[] = [];

    for (const meeting of meetings) {
      try {
        const analysis = await this.analyzeMeeting(meeting, venture);
        analyses.push(analysis);
      } catch (error) {
        console.error(`Failed to analyze meeting ${meeting.id}:`, error);
      }
    }

    const elapsed = Date.now() - startTime;
    console.log(`Analyzed ${meetings.length} meetings in ${elapsed}ms (${(elapsed / meetings.length).toFixed(0)}ms avg)`);

    return analyses;
  }

  // === Private Helper Methods ===

  /**
   * Build full text from meeting data
   */
  private buildFullText(meeting: MeetingData): string {
    const parts: string[] = [];

    if (meeting.title) {
      parts.push(`Title: ${meeting.title}`);
    }

    if (meeting.summary) {
      parts.push(`Summary: ${meeting.summary}`);
    }

    if (meeting.highlights && meeting.highlights.length > 0) {
      parts.push(`Highlights: ${meeting.highlights.join(' ')}`);
    }

    if (meeting.transcript) {
      parts.push(`Transcript: ${meeting.transcript}`);
    }

    return parts.join('\n\n');
  }

  /**
   * Detect people from meeting data
   */
  private async detectPeople(
    meeting: MeetingData,
    extractedPeople: Person[]
  ): Promise<Array<{ person: PersonNode; mentioned_count: number; spoke: boolean }>> {
    const peopleMap = new Map<string, { person: PersonNode; mentioned_count: number; spoke: boolean }>();

    // Add explicitly listed participants
    if (meeting.participants) {
      for (const participantName of meeting.participants) {
        const person = this.graph.findOrCreatePerson(participantName);
        peopleMap.set(person.id, {
          person,
          mentioned_count: 1,
          spoke: true  // Assume participants spoke
        });
      }
    }

    // Add extracted people
    for (const extracted of extractedPeople) {
      const person = this.graph.findOrCreatePerson(extracted.name, extracted.email);

      // Update person metadata
      if (extracted.role) {
        person.metadata.role = extracted.role;
      }

      const existing = peopleMap.get(person.id);
      if (existing) {
        existing.mentioned_count++;
      } else {
        // Check if they spoke (look for "X said" patterns in context)
        const spoke = this.didPersonSpeak(extracted.context);

        peopleMap.set(person.id, {
          person,
          mentioned_count: 1,
          spoke
        });
      }
    }

    return Array.from(peopleMap.values());
  }

  /**
   * Check if person spoke based on context
   */
  private didPersonSpeak(context: string): boolean {
    const speakingPatterns = [
      /\bsaid\b/i,
      /\bmentioned\b/i,
      /\bstated\b/i,
      /\bexplained\b/i,
      /\basked\b/i,
      /\bdiscussed\b/i
    ];

    return speakingPatterns.some(pattern => pattern.test(context));
  }

  /**
   * Extract topics from meeting
   */
  private extractTopics(meeting: MeetingData, entities: any): string[] {
    const topics = new Set<string>();

    // Add projects as topics
    if (entities.projects) {
      for (const project of entities.projects) {
        topics.add(project.name);
      }
    }

    // Extract from highlights
    if (meeting.highlights) {
      for (const highlight of meeting.highlights) {
        // Simple topic extraction: look for capitalized phrases
        const matches = highlight.match(/\b[A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)*\b/g);
        if (matches) {
          for (const match of matches) {
            if (match.length > 3 && match.length < 30) {
              topics.add(match);
            }
          }
        }
      }
    }

    // Extract from title
    if (meeting.title) {
      topics.add(meeting.title);
    }

    return Array.from(topics).slice(0, 10);  // Limit to 10 topics
  }

  /**
   * Detect interactions between people
   */
  private detectInteractions(
    peopleDetected: Array<{ person: PersonNode; mentioned_count: number; spoke: boolean }>,
    meeting: MeetingData,
    topics: string[],
    venture?: Venture
  ): Array<{ person1: PersonNode; person2: PersonNode; context: InteractionContext }> {
    const interactions: Array<{ person1: PersonNode; person2: PersonNode; context: InteractionContext }> = [];

    // Create interactions between all people who attended the meeting
    // This is a simplification - in reality, we'd analyze transcript to see who spoke to whom
    const attendees = peopleDetected.filter(p => p.spoke);

    for (let i = 0; i < attendees.length; i++) {
      for (let j = i + 1; j < attendees.length; j++) {
        const person1 = attendees[i].person;
        const person2 = attendees[j].person;

        const interactionContext: InteractionContext = {
          meeting_id: meeting.id,
          timestamp: meeting.startTime || new Date().toISOString(),
          venture,
          topics,
          interaction_type: 'meeting',
          sentiment: this.inferSentiment(meeting)
        };

        interactions.push({
          person1,
          person2,
          context: interactionContext
        });
      }
    }

    return interactions;
  }

  /**
   * Infer sentiment from meeting
   */
  private inferSentiment(meeting: MeetingData): 'positive' | 'neutral' | 'negative' {
    // Simple sentiment analysis based on keywords
    const text = this.buildFullText(meeting).toLowerCase();

    const positiveWords = ['success', 'great', 'excellent', 'good', 'progress', 'achievement'];
    const negativeWords = ['issue', 'problem', 'concern', 'blocker', 'delay', 'risk'];

    let positiveCount = 0;
    let negativeCount = 0;

    for (const word of positiveWords) {
      if (text.includes(word)) positiveCount++;
    }

    for (const word of negativeWords) {
      if (text.includes(word)) negativeCount++;
    }

    if (positiveCount > negativeCount) return 'positive';
    if (negativeCount > positiveCount) return 'negative';
    return 'neutral';
  }

  /**
   * Extract decisions and decision makers
   */
  private extractDecisions(
    decisions: any[],
    peopleDetected: Array<{ person: PersonNode; mentioned_count: number; spoke: boolean }>
  ): Array<{ decision: string; decision_makers: PersonNode[] }> {
    const result: Array<{ decision: string; decision_makers: PersonNode[] }> = [];

    for (const decision of decisions) {
      // Find people mentioned near this decision
      const decisionMakers: PersonNode[] = [];

      // For now, assume all attendees are decision makers
      // In a more sophisticated version, we'd analyze the context
      for (const { person, spoke } of peopleDetected) {
        if (spoke) {
          decisionMakers.push(person);
        }
      }

      result.push({
        decision: decision.text,
        decision_makers: decisionMakers
      });
    }

    return result;
  }

  /**
   * Extract action items
   */
  private extractActionItems(
    commitments: any[],
    peopleDetected: Array<{ person: PersonNode; mentioned_count: number; spoke: boolean }>
  ): Array<{ action: string; assignee?: PersonNode }> {
    const result: Array<{ action: string; assignee?: PersonNode }> = [];

    for (const commitment of commitments) {
      let assignee: PersonNode | undefined;

      // Try to find assignee from owner field
      if (commitment.owner) {
        const found = peopleDetected.find(p =>
          p.person.name.toLowerCase().includes(commitment.owner.toLowerCase())
        );
        if (found) {
          assignee = found.person;
        }
      }

      result.push({
        action: commitment.description,
        assignee
      });
    }

    return result;
  }

  /**
   * Calculate confidence in the analysis
   */
  private calculateConfidence(
    peopleDetected: Array<{ person: PersonNode; mentioned_count: number; spoke: boolean }>,
    interactions: Array<any>
  ): number {
    let score = 0.5;  // Base confidence

    // Higher confidence if we detected multiple people
    if (peopleDetected.length >= 2) {
      score += 0.2;
    }

    // Higher confidence if we detected interactions
    if (interactions.length > 0) {
      score += 0.2;
    }

    // Higher confidence if people have emails (verified identity)
    const peopleWithEmails = peopleDetected.filter(p => p.person.metadata.email).length;
    score += (peopleWithEmails / Math.max(1, peopleDetected.length)) * 0.1;

    return Math.min(1, score);
  }
}

/**
 * Analyze speaker patterns from transcript
 * (More sophisticated version for future implementation)
 */
export function analyzeSpeakerPatterns(transcript: string): Map<string, number> {
  const speakerPattern = /^(\w+(?:\s+\w+)*?):\s*(.+)$/gm;
  const speakerCounts = new Map<string, number>();

  let match;
  while ((match = speakerPattern.exec(transcript)) !== null) {
    const speaker = match[1].trim();
    const count = speakerCounts.get(speaker) || 0;
    speakerCounts.set(speaker, count + 1);
  }

  return speakerCounts;
}

/**
 * Extract speaker interactions from transcript
 * (More sophisticated version for future implementation)
 */
export function extractSpeakerInteractions(transcript: string): Array<{ from: string; to: string; context: string }> {
  const interactions: Array<{ from: string; to: string; context: string }> = [];

  // Look for patterns like "X to Y: ..." or "X asked Y: ..."
  const patterns = [
    /(\w+(?:\s+\w+)*?)\s+to\s+(\w+(?:\s+\w+)*?):\s*(.+)/gi,
    /(\w+(?:\s+\w+)*?)\s+asked\s+(\w+(?:\s+\w+)*?):\s*(.+)/gi,
    /(\w+(?:\s+\w+)*?)\s+told\s+(\w+(?:\s+\w+)*?):\s*(.+)/gi
  ];

  for (const pattern of patterns) {
    let match;
    while ((match = pattern.exec(transcript)) !== null) {
      interactions.push({
        from: match[1].trim(),
        to: match[2].trim(),
        context: match[3].trim()
      });
    }
  }

  return interactions;
}
