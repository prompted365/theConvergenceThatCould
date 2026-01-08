/**
 * MeetGeek Stream Adapter
 *
 * Converts MeetGeek meetings into unified StreamSignals
 * Handles: meetings, transcripts, highlights, summaries
 */

import { StreamAdapter, StreamSignal, StreamHealth, ExtractedEntity } from '../types.js';
import { MeetgeekApiService } from '../../../services/meetgeek-api.js';
import { getConfig } from '../../../config/environments.js';
import crypto from 'crypto';

export class MeetGeekAdapter implements StreamAdapter {
  readonly source = 'meetgeek' as const;
  private api: MeetgeekApiService;
  private _isHealthy = false;
  private lastFetch?: Date;
  private errorCount = 0;

  constructor() {
    const config = getConfig();
    this.api = new MeetgeekApiService(config);
  }

  get isHealthy(): boolean {
    return this._isHealthy;
  }

  async initialize(): Promise<void> {
    try {
      // Test the connection
      await this.api.getMeetings({ limit: 1 });
      this._isHealthy = true;
      console.log('[MeetGeekAdapter] Initialized successfully');
    } catch (error) {
      this._isHealthy = false;
      this.errorCount++;
      console.error('[MeetGeekAdapter] Initialization failed:', error);
      throw error;
    }
  }

  async fetchSignals(since?: Date, limit = 50): Promise<StreamSignal[]> {
    try {
      const meetings = await this.api.getMeetings({ limit });
      const signals: StreamSignal[] = [];

      for (const meeting of meetings.data || []) {
        // Filter by date if specified
        if (since && new Date(meeting.created_at) < since) {
          continue;
        }

        // Get full meeting details including transcript and summary
        const details = await this.api.getMeetingDetails(meeting.id);

        let summary = '';
        let transcript = '';

        try {
          const summaryData = await this.api.getSummary(meeting.id);
          summary = summaryData.summary || '';
        } catch (e) {
          console.warn(`Failed to fetch summary for meeting ${meeting.id}`);
        }

        try {
          const transcriptData = await this.api.getTranscript(meeting.id);
          transcript = transcriptData.transcript || '';
        } catch (e) {
          console.warn(`Failed to fetch transcript for meeting ${meeting.id}`);
        }

        const signal = this.convertMeetingToSignal(details, summary, transcript);
        signals.push(signal);
      }

      this.lastFetch = new Date();
      this.errorCount = 0;
      this._isHealthy = true;

      return signals;
    } catch (error) {
      this.errorCount++;
      this._isHealthy = false;
      console.error('[MeetGeekAdapter] Failed to fetch signals:', error);
      throw error;
    }
  }

  async getHealth(): Promise<StreamHealth> {
    return {
      source: this.source,
      status: this._isHealthy ? 'healthy' : 'down',
      lastSuccessfulFetch: this.lastFetch,
      errorCount: this.errorCount,
      message: this._isHealthy ? 'Connected to MeetGeek API' : 'Failed to connect to MeetGeek API'
    };
  }

  async cleanup(): Promise<void> {
    // Nothing to cleanup for REST API
    console.log('[MeetGeekAdapter] Cleanup complete');
  }

  // === Private Helpers ===

  private convertMeetingToSignal(meeting: any, summary: string, transcript: string): StreamSignal {
    const timestamp = new Date(meeting.created_at || meeting.start_time);
    const endTime = new Date(meeting.end_time || timestamp);
    const duration = (endTime.getTime() - timestamp.getTime()) / 1000;

    // Extract entities from meeting content
    const content = `${meeting.title || ''}\n${summary}\n${transcript}`;
    const entities = this.extractEntities(content, meeting.participants || []);
    const keywords = this.extractKeywords(content);

    return {
      id: this.generateSignalId(meeting.id),
      timestamp,
      source: this.source,
      metadata: {
        source: this.source,
        sourceId: meeting.id,
        confidence: 0.9,  // MeetGeek data is high quality
        processing_version: '1.0.0',
        raw_payload: meeting
      },
      content: {
        text: content,
        entities,
        keywords,
        sentiment: this.detectSentiment(content)
      },
      context: {
        participants: this.extractParticipantNames(meeting.participants || []),
        location: meeting.meeting_url || meeting.platform,
        artifacts: this.extractArtifacts(content)
      },
      temporal: {
        duration_seconds: duration,
        start_time: timestamp,
        end_time: endTime,
        timezone: 'UTC'
      },
      correlation_hints: {
        project_markers: this.extractProjectMarkers(content),
        thread_markers: [meeting.id, meeting.title].filter(Boolean)
      }
    };
  }

  private extractEntities(text: string, participants: any[]): ExtractedEntity[] {
    const entities: ExtractedEntity[] = [];

    // Extract people from participants
    participants.forEach(p => {
      entities.push({
        type: 'person',
        value: p.name || p.email,
        confidence: 1.0,
        context: 'meeting_participant'
      });
    });

    // Extract decisions (simple pattern matching)
    const decisionPatterns = [
      /decided to ([^.]+)/gi,
      /decision: ([^.]+)/gi,
      /we will ([^.]+)/gi,
      /agreed to ([^.]+)/gi
    ];

    decisionPatterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        entities.push({
          type: 'decision',
          value: match[1].trim(),
          confidence: 0.7,
          context: match[0]
        });
      }
    });

    // Extract blockers
    const blockerPatterns = [
      /blocked by ([^.]+)/gi,
      /blocker: ([^.]+)/gi,
      /issue with ([^.]+)/gi,
      /problem: ([^.]+)/gi
    ];

    blockerPatterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        entities.push({
          type: 'blocker',
          value: match[1].trim(),
          confidence: 0.7,
          context: match[0]
        });
      }
    });

    // Extract commitments
    const commitmentPatterns = [
      /will ([^.]+) by ([^.]+)/gi,
      /commit to ([^.]+)/gi,
      /promise to ([^.]+)/gi
    ];

    commitmentPatterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        entities.push({
          type: 'commitment',
          value: match[1].trim(),
          confidence: 0.6,
          context: match[0]
        });
      }
    });

    // Extract file references
    const filePattern = /(?:file|document|repo|repository):\s*([^\s,]+)/gi;
    let match;
    while ((match = filePattern.exec(text)) !== null) {
      entities.push({
        type: 'file',
        value: match[1].trim(),
        confidence: 0.8,
        context: match[0]
      });
    }

    return entities;
  }

  private extractKeywords(text: string): string[] {
    // Simple keyword extraction - remove common words
    const stopWords = new Set(['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from', 'as', 'is', 'was', 'are', 'were', 'been', 'be', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should']);

    const words = text.toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length > 3 && !stopWords.has(w));

    // Count word frequency
    const freq = new Map<string, number>();
    words.forEach(w => {
      freq.set(w, (freq.get(w) || 0) + 1);
    });

    // Return top 10 keywords
    return Array.from(freq.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([word]) => word);
  }

  private detectSentiment(text: string): 'positive' | 'negative' | 'neutral' {
    // Simple sentiment analysis based on keywords
    const positive = ['great', 'good', 'excellent', 'amazing', 'perfect', 'love', 'awesome', 'fantastic', 'wonderful'];
    const negative = ['bad', 'terrible', 'awful', 'horrible', 'issue', 'problem', 'concern', 'worried', 'disappointed'];

    const lowerText = text.toLowerCase();
    let score = 0;

    positive.forEach(word => {
      if (lowerText.includes(word)) score++;
    });

    negative.forEach(word => {
      if (lowerText.includes(word)) score--;
    });

    if (score > 2) return 'positive';
    if (score < -2) return 'negative';
    return 'neutral';
  }

  private extractParticipantNames(participants: any[]): string[] {
    return participants.map(p => p.name || p.email).filter(Boolean);
  }

  private extractArtifacts(text: string): string[] {
    const artifacts: string[] = [];

    // Extract URLs
    const urlPattern = /https?:\/\/[^\s]+/g;
    const urls = text.match(urlPattern) || [];
    artifacts.push(...urls);

    // Extract file paths
    const filePathPattern = /(?:\/[\w\-\.]+)+/g;
    const filePaths = text.match(filePathPattern) || [];
    artifacts.push(...filePaths);

    return [...new Set(artifacts)];  // Deduplicate
  }

  private extractProjectMarkers(text: string): string[] {
    const markers: string[] = [];

    // Common project name patterns
    const projectPatterns = [
      /project:\s*(\w+)/gi,
      /repo:\s*(\w+)/gi,
      /repository:\s*(\w+)/gi,
      /\b(sunlink|voicelens|eesystem|forge|ubiquity)\b/gi
    ];

    projectPatterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        markers.push(match[1].toLowerCase());
      }
    });

    return [...new Set(markers)];  // Deduplicate
  }

  private generateSignalId(meetingId: string): string {
    return crypto.createHash('sha256')
      .update(`meetgeek-${meetingId}`)
      .digest('hex')
      .substring(0, 16);
  }
}
