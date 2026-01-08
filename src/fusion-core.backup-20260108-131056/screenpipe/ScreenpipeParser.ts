/**
 * Screenpipe OCR Parser
 *
 * Parses OCR text from Screenpipe captures into structured data
 * Extracts entities, keywords, and contextual information
 * Optimized for real-time processing (< 100ms per frame)
 */

import { ExtractedEntity } from '../correlate/types.js';

export interface ParsedOCRContent {
  raw_text: string;
  cleaned_text: string;
  entities: ExtractedEntity[];
  keywords: string[];
  metadata: {
    word_count: number;
    language?: string;
    confidence_score: number;
    contains_code: boolean;
    contains_urls: boolean;
  };
}

export interface OCRFrame {
  timestamp: Date;
  application?: string;
  window_title?: string;
  ocr_text: string;
  screenshot_path?: string;
  ocr_confidence?: number;
}

export class ScreenpipeParser {
  private stopWords = new Set([
    'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
    'of', 'with', 'by', 'from', 'is', 'was', 'are', 'were', 'be', 'been',
    'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'should',
    'could', 'may', 'might', 'must', 'can', 'this', 'that', 'these', 'those'
  ]);

  private venturePatterns = new Map<string, RegExp[]>([
    ['sunlink', [
      /\bsunlink\b/i,
      /\bsolar\s+sales\b/i,
      /\bgohighlevel\b/i,
      /\bghl\b/i,
      /\bsolar\s+CRM\b/i
    ]],
    ['voicelens', [
      /\bvoicelens\b/i,
      /\bvoice\s+analytics\b/i,
      /\btranscription\b/i,
      /\bmeeting\s+insights\b/i
    ]],
    ['eesystem', [
      /\beesystem\b/i,
      /\beverything'?s\s+energy\b/i,
      /\benergy\s+show\b/i,
      /\bpodcast\b/i
    ]],
    ['forge', [
      /\bforge\b/i,
      /\bprompted\b/i,
      /\bai\s+platform\b/i,
      /\bprompt\s+engineering\b/i
    ]],
    ['ubiquity', [
      /\bubiquity\b/i,
      /\bconcurrent\s+dev\b/i,
      /\bmulti-?agent\b/i
    ]]
  ]);

  /**
   * Parse OCR frame into structured content
   */
  async parseFrame(frame: OCRFrame): Promise<ParsedOCRContent> {
    const startTime = Date.now();

    // Clean and normalize text
    const cleaned_text = this.cleanText(frame.ocr_text);

    // Extract entities in parallel
    const [entities, keywords] = await Promise.all([
      this.extractEntities(cleaned_text, frame),
      Promise.resolve(this.extractKeywords(cleaned_text))
    ]);

    // Calculate metadata
    const metadata = {
      word_count: cleaned_text.split(/\s+/).filter(w => w.length > 0).length,
      language: this.detectLanguage(cleaned_text),
      confidence_score: frame.ocr_confidence || 0.7,
      contains_code: this.containsCode(cleaned_text),
      contains_urls: /https?:\/\//.test(cleaned_text)
    };

    const processingTime = Date.now() - startTime;
    if (processingTime > 100) {
      console.warn(`[ScreenpipeParser] Slow parsing: ${processingTime}ms`);
    }

    return {
      raw_text: frame.ocr_text,
      cleaned_text,
      entities,
      keywords,
      metadata
    };
  }

  /**
   * Clean and normalize OCR text
   */
  private cleanText(text: string): string {
    if (!text) return '';

    return text
      // Remove multiple spaces
      .replace(/\s+/g, ' ')
      // Remove common OCR artifacts
      .replace(/[|\\]{2,}/g, '')
      // Normalize quotes
      .replace(/['']/g, "'")
      .replace(/[""]/g, '"')
      // Trim
      .trim();
  }

  /**
   * Extract all entities from text
   */
  private async extractEntities(text: string, frame: OCRFrame): Promise<ExtractedEntity[]> {
    const entities: ExtractedEntity[] = [];

    // Extract URLs
    entities.push(...this.extractUrls(text));

    // Extract file paths
    entities.push(...this.extractFilePaths(text));

    // Extract project/venture names
    entities.push(...this.extractProjects(text));

    // Extract people (email addresses, @mentions)
    entities.push(...this.extractPeople(text));

    // Extract decisions (phrases like "decided to", "we'll", "going to")
    entities.push(...this.extractDecisions(text, frame));

    // Extract blockers (phrases like "blocked by", "can't", "issue with")
    entities.push(...this.extractBlockers(text, frame));

    // Extract commitments (phrases like "will do", "committed to", "deadline")
    entities.push(...this.extractCommitments(text, frame));

    // Add context from window title if available
    if (frame.window_title) {
      entities.push(...this.extractFromWindowTitle(frame.window_title));
    }

    return entities;
  }

  /**
   * Extract URLs from text
   */
  private extractUrls(text: string): ExtractedEntity[] {
    const entities: ExtractedEntity[] = [];
    const urlPattern = /https?:\/\/[^\s<>"{}|\\^`[\]]+/g;

    let match;
    while ((match = urlPattern.exec(text)) !== null) {
      entities.push({
        type: 'url',
        value: match[0],
        confidence: 0.95,
        context: this.getContext(text, match.index, 30)
      });
    }

    return entities;
  }

  /**
   * Extract file paths from text
   */
  private extractFilePaths(text: string): ExtractedEntity[] {
    const entities: ExtractedEntity[] = [];

    // Unix-style paths
    const unixPattern = /(?:\/[\w\-\.]+)+(?:\/[\w\-\.]+\.\w+)?/g;
    // Windows-style paths
    const windowsPattern = /[A-Z]:\\(?:[\w\-\.]+\\)*[\w\-\.]+(?:\.\w+)?/g;

    const patterns = [unixPattern, windowsPattern];

    for (const pattern of patterns) {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        const path = match[0];
        // Filter out false positives (too short, common words)
        if (path.length > 5 && !path.match(/^\/[a-z]{1,3}$/)) {
          entities.push({
            type: 'file',
            value: path,
            confidence: 0.8,
            context: this.getContext(text, match.index, 30)
          });
        }
      }
    }

    return entities;
  }

  /**
   * Extract project/venture names
   */
  private extractProjects(text: string): ExtractedEntity[] {
    const entities: ExtractedEntity[] = [];

    for (const [venture, patterns] of this.venturePatterns) {
      for (const pattern of patterns) {
        const matches = text.matchAll(new RegExp(pattern.source, pattern.flags + 'g'));
        for (const match of matches) {
          entities.push({
            type: 'project',
            value: venture,
            confidence: 0.85,
            context: this.getContext(text, match.index!, 40)
          });
        }
      }
    }

    // Also extract repo-style names (org/repo)
    const repoPattern = /\b([\w-]+)\/([\w-]+)\b/g;
    let match;
    while ((match = repoPattern.exec(text)) !== null) {
      if (!match[0].includes('http') && match[1].length > 2) {
        entities.push({
          type: 'project',
          value: match[0],
          confidence: 0.7,
          context: this.getContext(text, match.index, 30)
        });
      }
    }

    return entities;
  }

  /**
   * Extract people (emails, @mentions)
   */
  private extractPeople(text: string): ExtractedEntity[] {
    const entities: ExtractedEntity[] = [];

    // Email addresses
    const emailPattern = /\b[\w.+-]+@[\w.-]+\.\w+\b/g;
    let match;
    while ((match = emailPattern.exec(text)) !== null) {
      entities.push({
        type: 'person',
        value: match[0],
        confidence: 0.9,
        context: this.getContext(text, match.index, 30)
      });
    }

    // @mentions (Slack, GitHub, etc.)
    const mentionPattern = /@([\w-]+)/g;
    while ((match = mentionPattern.exec(text)) !== null) {
      if (match[1].length > 2) {  // Avoid single letters
        entities.push({
          type: 'person',
          value: match[1],
          confidence: 0.75,
          context: this.getContext(text, match.index, 30)
        });
      }
    }

    return entities;
  }

  /**
   * Extract decisions from text
   */
  private extractDecisions(text: string, frame: OCRFrame): ExtractedEntity[] {
    const entities: ExtractedEntity[] = [];

    const decisionPatterns = [
      /decided to ([^.!?]+)/gi,
      /we(?:'ll| will) ([^.!?]+)/gi,
      /going to ([^.!?]+)/gi,
      /agreed (?:to|that) ([^.!?]+)/gi,
      /conclusion[:\s]+([^.!?]+)/gi,
      /resolution[:\s]+([^.!?]+)/gi
    ];

    for (const pattern of decisionPatterns) {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        entities.push({
          type: 'decision',
          value: match[1].trim(),
          confidence: 0.7,
          context: this.getContext(text, match.index, 50)
        });
      }
    }

    return entities;
  }

  /**
   * Extract blockers from text
   */
  private extractBlockers(text: string, frame: OCRFrame): ExtractedEntity[] {
    const entities: ExtractedEntity[] = [];

    const blockerPatterns = [
      /blocked by ([^.!?]+)/gi,
      /can't ([^.!?]+)/gi,
      /(?:issue|problem) with ([^.!?]+)/gi,
      /waiting (?:on|for) ([^.!?]+)/gi,
      /needs? ([^.!?]+) before/gi,
      /stuck on ([^.!?]+)/gi,
      /error[:\s]+([^.!?]+)/gi
    ];

    for (const pattern of blockerPatterns) {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        entities.push({
          type: 'blocker',
          value: match[1].trim(),
          confidence: 0.75,
          context: this.getContext(text, match.index, 50)
        });
      }
    }

    return entities;
  }

  /**
   * Extract commitments from text
   */
  private extractCommitments(text: string, frame: OCRFrame): ExtractedEntity[] {
    const entities: ExtractedEntity[] = [];

    const commitmentPatterns = [
      /(?:will|i'll) ([^.!?]+) by ([^.!?]+)/gi,
      /committed to ([^.!?]+)/gi,
      /deadline[:\s]+([^.!?]+)/gi,
      /(?:due|deliver) by ([^.!?]+)/gi,
      /promise to ([^.!?]+)/gi
    ];

    for (const pattern of commitmentPatterns) {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        entities.push({
          type: 'commitment',
          value: match[1].trim(),
          confidence: 0.7,
          context: this.getContext(text, match.index, 50)
        });
      }
    }

    return entities;
  }

  /**
   * Extract entities from window title
   */
  private extractFromWindowTitle(title: string): ExtractedEntity[] {
    const entities: ExtractedEntity[] = [];

    // Check for venture names in window title
    for (const [venture, patterns] of this.venturePatterns) {
      for (const pattern of patterns) {
        if (pattern.test(title)) {
          entities.push({
            type: 'project',
            value: venture,
            confidence: 0.9,
            context: `window: ${title}`
          });
        }
      }
    }

    // Extract file name from title (common in editors)
    const fileMatch = title.match(/([^\\/]+\.\w+)/);
    if (fileMatch) {
      entities.push({
        type: 'file',
        value: fileMatch[1],
        confidence: 0.85,
        context: `window: ${title}`
      });
    }

    return entities;
  }

  /**
   * Extract keywords from text
   */
  private extractKeywords(text: string): string[] {
    if (!text || text.length < 10) return [];

    const words = text.toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length > 3 && !this.stopWords.has(w));

    // Count frequency
    const freq = new Map<string, number>();
    words.forEach(w => {
      freq.set(w, (freq.get(w) || 0) + 1);
    });

    // Return top keywords
    return Array.from(freq.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([word]) => word);
  }

  /**
   * Detect if text contains code
   */
  private containsCode(text: string): boolean {
    const codeIndicators = [
      /function\s+\w+\s*\(/,
      /const\s+\w+\s*=/,
      /let\s+\w+\s*=/,
      /var\s+\w+\s*=/,
      /class\s+\w+/,
      /import\s+.*from/,
      /export\s+(?:default|const|class|function)/,
      /\{\s*[\w\s:,]+\}/,  // Object literals
      /<\w+[^>]*>/,  // HTML/JSX tags
      /\w+\.\w+\(.*\)/  // Method calls
    ];

    return codeIndicators.some(pattern => pattern.test(text));
  }

  /**
   * Detect language (simplified)
   */
  private detectLanguage(text: string): string {
    // Very basic language detection
    // Could be enhanced with a proper library
    if (text.length < 20) return 'unknown';

    // Count ASCII vs non-ASCII
    const asciiRatio = (text.match(/[\x00-\x7F]/g) || []).length / text.length;

    if (asciiRatio > 0.95) return 'en';
    return 'unknown';
  }

  /**
   * Get surrounding context for an entity
   */
  private getContext(text: string, position: number, radius: number): string {
    const start = Math.max(0, position - radius);
    const end = Math.min(text.length, position + radius);
    return text.slice(start, end).trim();
  }

  /**
   * Batch parse multiple frames
   */
  async parseFrames(frames: OCRFrame[]): Promise<ParsedOCRContent[]> {
    return Promise.all(frames.map(frame => this.parseFrame(frame)));
  }
}
