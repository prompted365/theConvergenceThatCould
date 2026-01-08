/**
 * Entity Extractor for Screenpipe
 *
 * Specialized extraction of high-value entities from OCR content:
 * - People (names, emails, @mentions)
 * - Decisions (what was decided)
 * - Blockers (what's preventing progress)
 * - Commitments (what was promised)
 * - Projects (what's being worked on)
 *
 * Optimized for real-time extraction with high accuracy
 */

import { ExtractedEntity } from '../correlate/types.js';

export interface EntityExtractionResult {
  people: Person[];
  decisions: Decision[];
  blockers: Blocker[];
  commitments: Commitment[];
  projects: Project[];
}

export interface Person {
  name: string;
  email?: string;
  role?: string;
  confidence: number;
  context: string;
}

export interface Decision {
  text: string;
  type: 'approved' | 'rejected' | 'postponed' | 'agreed' | 'general';
  confidence: number;
  context: string;
  timestamp?: Date;
}

export interface Blocker {
  description: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  type: 'technical' | 'resource' | 'dependency' | 'other';
  confidence: number;
  context: string;
}

export interface Commitment {
  description: string;
  deadline?: string;
  owner?: string;
  confidence: number;
  context: string;
}

export interface Project {
  name: string;
  type: 'venture' | 'repository' | 'feature' | 'general';
  confidence: number;
  context: string;
}

export class EntityExtractor {
  private nameCache = new Set<string>();  // Cache of previously seen names
  private commonWords = new Set(['admin', 'user', 'system', 'support', 'help']);

  /**
   * Extract all high-value entities from text
   */
  async extractEntities(text: string, context?: string): Promise<EntityExtractionResult> {
    const [people, decisions, blockers, commitments, projects] = await Promise.all([
      this.extractPeople(text, context),
      this.extractDecisions(text, context),
      this.extractBlockers(text, context),
      this.extractCommitments(text, context),
      this.extractProjects(text, context)
    ]);

    return {
      people,
      decisions,
      blockers,
      commitments,
      projects
    };
  }

  /**
   * Extract people from text
   */
  private async extractPeople(text: string, context?: string): Promise<Person[]> {
    const people: Person[] = [];

    // Extract email addresses
    const emailPattern = /\b([\w.+-]+)@([\w.-]+\.\w+)\b/g;
    let match;
    while ((match = emailPattern.exec(text)) !== null) {
      const email = match[0];
      const name = this.extractNameFromEmail(match[1]);

      people.push({
        name,
        email,
        confidence: 0.95,
        context: this.getContext(text, match.index, 40)
      });

      this.nameCache.add(name.toLowerCase());
    }

    // Extract @mentions
    const mentionPattern = /@([\w-]+)/g;
    while ((match = mentionPattern.exec(text)) !== null) {
      const username = match[1];

      // Skip if it's too short or a common word
      if (username.length < 3 || this.commonWords.has(username.toLowerCase())) {
        continue;
      }

      people.push({
        name: username,
        confidence: 0.8,
        context: this.getContext(text, match.index, 40)
      });

      this.nameCache.add(username.toLowerCase());
    }

    // Extract proper names (capitalized words)
    const properNamePattern = /\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)\b/g;
    while ((match = properNamePattern.exec(text)) !== null) {
      const name = match[1];

      // Validate it looks like a person's name
      if (this.isLikelyPersonName(name)) {
        people.push({
          name,
          confidence: 0.6,
          context: this.getContext(text, match.index, 40)
        });

        this.nameCache.add(name.toLowerCase());
      }
    }

    // Deduplicate
    return this.dedupePeople(people);
  }

  /**
   * Extract decisions from text
   */
  private async extractDecisions(text: string, context?: string): Promise<Decision[]> {
    const decisions: Decision[] = [];

    const patterns: Array<{
      pattern: RegExp;
      type: Decision['type'];
      confidence: number;
    }> = [
      {
        pattern: /decided (?:to|that) ([^.!?\n]+)/gi,
        type: 'general',
        confidence: 0.85
      },
      {
        pattern: /(?:we'll|we will) ([^.!?\n]+)/gi,
        type: 'agreed',
        confidence: 0.75
      },
      {
        pattern: /approved[:\s]+([^.!?\n]+)/gi,
        type: 'approved',
        confidence: 0.9
      },
      {
        pattern: /rejected[:\s]+([^.!?\n]+)/gi,
        type: 'rejected',
        confidence: 0.9
      },
      {
        pattern: /postponed?[:\s]+([^.!?\n]+)/gi,
        type: 'postponed',
        confidence: 0.85
      },
      {
        pattern: /agreed (?:to|that|on) ([^.!?\n]+)/gi,
        type: 'agreed',
        confidence: 0.8
      },
      {
        pattern: /going to ([^.!?\n]+)/gi,
        type: 'general',
        confidence: 0.7
      },
      {
        pattern: /(?:conclusion|resolution)[:\s]+([^.!?\n]+)/gi,
        type: 'general',
        confidence: 0.8
      },
      {
        pattern: /action item[:\s]+([^.!?\n]+)/gi,
        type: 'agreed',
        confidence: 0.85
      }
    ];

    for (const { pattern, type, confidence } of patterns) {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        const decisionText = match[1].trim();

        // Skip if too short or looks incomplete
        if (decisionText.length < 10 || decisionText.split(' ').length < 3) {
          continue;
        }

        decisions.push({
          text: decisionText,
          type,
          confidence,
          context: this.getContext(text, match.index, 60)
        });
      }
    }

    return this.dedupeDecisions(decisions);
  }

  /**
   * Extract blockers from text
   */
  private async extractBlockers(text: string, context?: string): Promise<Blocker[]> {
    const blockers: Blocker[] = [];

    const patterns: Array<{
      pattern: RegExp;
      severity: Blocker['severity'];
      type: Blocker['type'];
      confidence: number;
    }> = [
      {
        pattern: /blocked by ([^.!?\n]+)/gi,
        severity: 'high',
        type: 'dependency',
        confidence: 0.9
      },
      {
        pattern: /(?:can't|cannot) ([^.!?\n]+)/gi,
        severity: 'medium',
        type: 'technical',
        confidence: 0.75
      },
      {
        pattern: /(?:issue|problem) with ([^.!?\n]+)/gi,
        severity: 'medium',
        type: 'technical',
        confidence: 0.8
      },
      {
        pattern: /waiting (?:on|for) ([^.!?\n]+)/gi,
        severity: 'medium',
        type: 'dependency',
        confidence: 0.85
      },
      {
        pattern: /needs? ([^.!?\n]+) (?:before|to)/gi,
        severity: 'medium',
        type: 'dependency',
        confidence: 0.75
      },
      {
        pattern: /stuck on ([^.!?\n]+)/gi,
        severity: 'high',
        type: 'technical',
        confidence: 0.85
      },
      {
        pattern: /error[:\s]+([^.!?\n]+)/gi,
        severity: 'high',
        type: 'technical',
        confidence: 0.8
      },
      {
        pattern: /missing ([^.!?\n]+)/gi,
        severity: 'medium',
        type: 'resource',
        confidence: 0.7
      },
      {
        pattern: /(?:critical|urgent)[:\s]+([^.!?\n]+)/gi,
        severity: 'critical',
        type: 'other',
        confidence: 0.85
      },
      {
        pattern: /failed to ([^.!?\n]+)/gi,
        severity: 'high',
        type: 'technical',
        confidence: 0.8
      }
    ];

    for (const { pattern, severity, type, confidence } of patterns) {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        const description = match[1].trim();

        // Skip if too short
        if (description.length < 5) {
          continue;
        }

        blockers.push({
          description,
          severity,
          type,
          confidence,
          context: this.getContext(text, match.index, 60)
        });
      }
    }

    return this.dedupeBlockers(blockers);
  }

  /**
   * Extract commitments from text
   */
  private async extractCommitments(text: string, context?: string): Promise<Commitment[]> {
    const commitments: Commitment[] = [];

    const patterns: Array<{
      pattern: RegExp;
      hasDeadline: boolean;
      confidence: number;
    }> = [
      {
        pattern: /(?:will|i'll|we'll) ([^.!?\n]+) by ([^.!?\n]+)/gi,
        hasDeadline: true,
        confidence: 0.85
      },
      {
        pattern: /committed to ([^.!?\n]+)/gi,
        hasDeadline: false,
        confidence: 0.8
      },
      {
        pattern: /deadline[:\s]+([^.!?\n]+)/gi,
        hasDeadline: true,
        confidence: 0.85
      },
      {
        pattern: /(?:due|deliver) by ([^.!?\n]+)/gi,
        hasDeadline: true,
        confidence: 0.85
      },
      {
        pattern: /promise to ([^.!?\n]+)/gi,
        hasDeadline: false,
        confidence: 0.75
      },
      {
        pattern: /(?:must|need to|have to) ([^.!?\n]+) by ([^.!?\n]+)/gi,
        hasDeadline: true,
        confidence: 0.8
      },
      {
        pattern: /(?:responsible for|assigned to|tasked with) ([^.!?\n]+)/gi,
        hasDeadline: false,
        confidence: 0.7
      }
    ];

    for (const { pattern, hasDeadline, confidence } of patterns) {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        const description = match[1].trim();
        const deadline = hasDeadline && match[2] ? match[2].trim() : undefined;

        // Skip if too short
        if (description.length < 10) {
          continue;
        }

        // Try to extract owner from context
        const owner = this.extractOwnerFromContext(
          this.getContext(text, match.index, 80)
        );

        commitments.push({
          description,
          deadline,
          owner,
          confidence,
          context: this.getContext(text, match.index, 60)
        });
      }
    }

    return this.dedupeCommitments(commitments);
  }

  /**
   * Extract projects from text
   */
  private async extractProjects(text: string, context?: string): Promise<Project[]> {
    const projects: Project[] = [];

    // Venture names
    const ventures = ['sunlink', 'voicelens', 'eesystem', 'forge', 'ubiquity', 'integraite', 'prompted'];
    const venturePattern = new RegExp(`\\b(${ventures.join('|')})\\b`, 'gi');
    let match;
    while ((match = venturePattern.exec(text)) !== null) {
      projects.push({
        name: match[1].toLowerCase(),
        type: 'venture',
        confidence: 0.9,
        context: this.getContext(text, match.index, 40)
      });
    }

    // Repository names (org/repo format)
    const repoPattern = /\b([\w-]+)\/([\w-]+)\b/g;
    while ((match = repoPattern.exec(text)) !== null) {
      if (!match[0].includes('http') && match[1].length > 2) {
        projects.push({
          name: match[0],
          type: 'repository',
          confidence: 0.75,
          context: this.getContext(text, match.index, 40)
        });
      }
    }

    // Project-like words (capitalized multi-word)
    const projectPattern = /\b([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)+)\b/g;
    while ((match = projectPattern.exec(text)) !== null) {
      const name = match[1];

      // Check if it looks like a project (not a person's name)
      if (!this.isLikelyPersonName(name) && this.isLikelyProjectName(name)) {
        projects.push({
          name,
          type: 'feature',
          confidence: 0.6,
          context: this.getContext(text, match.index, 40)
        });
      }
    }

    return this.dedupeProjects(projects);
  }

  // === Helper Methods ===

  private extractNameFromEmail(emailPrefix: string): string {
    // Convert email prefix to name (john.doe -> John Doe)
    return emailPrefix
      .split(/[._-]/)
      .map(part => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
      .join(' ');
  }

  private isLikelyPersonName(text: string): boolean {
    const words = text.split(/\s+/);

    // Must be 2-3 words
    if (words.length < 2 || words.length > 3) return false;

    // Each word should be capitalized and reasonable length
    return words.every(word => {
      return word.length >= 2 && word.length <= 15 && /^[A-Z][a-z]+$/.test(word);
    });
  }

  private isLikelyProjectName(text: string): boolean {
    const words = text.split(/\s+/);

    // 2-4 words
    if (words.length < 2 || words.length > 4) return false;

    // Contains tech/project keywords
    const projectKeywords = ['platform', 'system', 'engine', 'service', 'api', 'dashboard', 'portal'];
    return projectKeywords.some(kw => text.toLowerCase().includes(kw));
  }

  private extractOwnerFromContext(contextText: string): string | undefined {
    // Look for patterns like "John will", "assigned to Jane", etc.
    const ownerPatterns = [
      /([\w\s]+) will/,
      /assigned to ([\w\s]+)/,
      /([\w\s]+)(?:'s|'s) responsibility/
    ];

    for (const pattern of ownerPatterns) {
      const match = contextText.match(pattern);
      if (match && match[1]) {
        const owner = match[1].trim();
        if (owner.length > 2 && owner.length < 30) {
          return owner;
        }
      }
    }

    return undefined;
  }

  private getContext(text: string, position: number, radius: number): string {
    const start = Math.max(0, position - radius);
    const end = Math.min(text.length, position + radius);
    return text.slice(start, end).trim();
  }

  // === Deduplication Methods ===

  private dedupePeople(people: Person[]): Person[] {
    const seen = new Map<string, Person>();

    for (const person of people) {
      const key = person.email || person.name.toLowerCase();

      const existing = seen.get(key);
      if (!existing || person.confidence > existing.confidence) {
        seen.set(key, person);
      }
    }

    return Array.from(seen.values());
  }

  private dedupeDecisions(decisions: Decision[]): Decision[] {
    const seen = new Map<string, Decision>();

    for (const decision of decisions) {
      const key = decision.text.toLowerCase().trim();

      const existing = seen.get(key);
      if (!existing || decision.confidence > existing.confidence) {
        seen.set(key, decision);
      }
    }

    return Array.from(seen.values());
  }

  private dedupeBlockers(blockers: Blocker[]): Blocker[] {
    const seen = new Map<string, Blocker>();

    for (const blocker of blockers) {
      const key = blocker.description.toLowerCase().trim();

      const existing = seen.get(key);
      if (!existing || blocker.confidence > existing.confidence) {
        seen.set(key, blocker);
      }
    }

    return Array.from(seen.values());
  }

  private dedupeCommitments(commitments: Commitment[]): Commitment[] {
    const seen = new Map<string, Commitment>();

    for (const commitment of commitments) {
      const key = commitment.description.toLowerCase().trim();

      const existing = seen.get(key);
      if (!existing || commitment.confidence > existing.confidence) {
        seen.set(key, commitment);
      }
    }

    return Array.from(seen.values());
  }

  private dedupeProjects(projects: Project[]): Project[] {
    const seen = new Map<string, Project>();

    for (const project of projects) {
      const key = project.name.toLowerCase().trim();

      const existing = seen.get(key);
      if (!existing || project.confidence > existing.confidence) {
        seen.set(key, project);
      }
    }

    return Array.from(seen.values());
  }
}
