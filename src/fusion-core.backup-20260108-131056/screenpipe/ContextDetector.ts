/**
 * Context Detector for Screenpipe
 *
 * Detects which venture/project user is working on based on screen content
 * Uses heuristics, patterns, and historical data for accurate detection
 * Critical for automatic context switching in CommandPalette
 */

import { ContextScope, Venture } from '../context/ContextPersistence.js';
import { ParsedOCRContent } from './ScreenpipeParser.js';
import { ExtractedEntity } from '../correlate/types.js';

export interface ContextDetectionResult {
  context: ContextScope;
  confidence: number;
  signals: DetectionSignal[];
  reasoning: string;
}

export interface DetectionSignal {
  type: 'venture_keyword' | 'file_path' | 'url' | 'window_title' | 'historical';
  value: string;
  confidence: number;
  weight: number;
}

export class ContextDetector {
  private contextHistory: Map<string, ContextHistoryEntry> = new Map();
  private applicationContextMap: Map<string, ContextScope> = new Map();

  // Venture-specific patterns with weights
  private ventureSignals = new Map<Venture, VentureSignals>([
    ['sunlink', {
      keywords: ['sunlink', 'solar', 'gohighlevel', 'ghl', 'solar crm', 'solar sales'],
      domains: ['sunlink.io', 'gohighlevel.com'],
      file_patterns: [/sunlink/i, /solar/i],
      repo_patterns: ['sunlink', 'solar-crm'],
      weight: 1.0
    }],
    ['voicelens', {
      keywords: ['voicelens', 'voice analytics', 'transcription', 'meeting insights', 'meetgeek'],
      domains: ['voicelens.ai'],
      file_patterns: [/voicelens/i, /transcript/i],
      repo_patterns: ['voicelens'],
      weight: 1.0
    }],
    ['eesystem', {
      keywords: ['eesystem', "everything's energy", 'energy show', 'podcast', 'ee system'],
      domains: ['everythingsenergy.com'],
      file_patterns: [/eesystem/i, /energy.*show/i],
      repo_patterns: ['eesystem'],
      weight: 1.0
    }],
    ['forge', {
      keywords: ['forge', 'prompted', 'ai platform', 'prompt engineering', 'prompted forge'],
      domains: ['prompted.com', 'forge.ai'],
      file_patterns: [/forge/i, /prompted/i],
      repo_patterns: ['forge', 'prompted'],
      weight: 1.0
    }],
    ['ubiquity', {
      keywords: ['ubiquity', 'concurrent dev', 'multi-agent', 'operationtorque', 'boris'],
      domains: [],
      file_patterns: [/ubiquity/i, /operationtorque/i, /boris/i],
      repo_patterns: ['ubiquity', 'operationtorque'],
      weight: 1.0
    }],
    ['integraite', {
      keywords: ['integraite', 'integration platform', 'ai integrations'],
      domains: ['integraite.ai'],
      file_patterns: [/integraite/i],
      repo_patterns: ['integraite'],
      weight: 1.0
    }],
    ['prompted', {
      keywords: ['prompted', 'prompting', 'llm prompts'],
      domains: ['prompted.com'],
      file_patterns: [/prompted/i],
      repo_patterns: ['prompted'],
      weight: 1.0
    }]
  ]);

  /**
   * Detect context from OCR content
   */
  async detectContext(
    content: ParsedOCRContent,
    application?: string,
    windowTitle?: string
  ): Promise<ContextDetectionResult> {
    const signals: DetectionSignal[] = [];

    // 1. Check for venture keywords in text
    signals.push(...this.detectFromKeywords(content.cleaned_text));

    // 2. Check entities (projects, files, URLs)
    signals.push(...this.detectFromEntities(content.entities));

    // 3. Check window title
    if (windowTitle) {
      signals.push(...this.detectFromWindowTitle(windowTitle));
    }

    // 4. Check application-specific context
    if (application) {
      const appSignal = this.detectFromApplication(application, windowTitle);
      if (appSignal) signals.push(appSignal);
    }

    // 5. Use historical data
    const historySignal = this.detectFromHistory(application, windowTitle);
    if (historySignal) signals.push(historySignal);

    // Calculate weighted confidence for each venture
    const ventureScores = new Map<Venture, number>();

    for (const signal of signals) {
      // Extract venture from signal
      const venture = this.extractVentureFromSignal(signal);
      if (venture) {
        const currentScore = ventureScores.get(venture) || 0;
        ventureScores.set(venture, currentScore + signal.confidence * signal.weight);
      }
    }

    // Find highest scoring venture
    let bestVenture: Venture | undefined;
    let bestScore = 0;

    for (const [venture, score] of ventureScores.entries()) {
      if (score > bestScore) {
        bestScore = score;
        bestVenture = venture;
      }
    }

    // Build result
    if (!bestVenture || bestScore < 0.3) {
      // Not confident enough - return unknown context
      return {
        context: {},
        confidence: 0,
        signals,
        reasoning: 'No clear venture signals detected'
      };
    }

    const context: ContextScope = {
      venture: bestVenture
    };

    // Try to extract project name from entities
    const projectEntity = content.entities.find(e => e.type === 'project' && e.value !== bestVenture);
    if (projectEntity) {
      context.project = projectEntity.value;
    }

    // Update history
    this.updateHistory(context, application, windowTitle);

    // Normalize confidence to 0-1
    const normalizedConfidence = Math.min(bestScore, 1.0);

    return {
      context,
      confidence: normalizedConfidence,
      signals,
      reasoning: this.buildReasoning(bestVenture, signals, normalizedConfidence)
    };
  }

  /**
   * Detect context switches (when user moves between ventures)
   */
  async detectContextSwitch(
    previousContext: ContextScope | undefined,
    currentDetection: ContextDetectionResult
  ): Promise<boolean> {
    if (!previousContext) return true;

    // Same venture
    if (previousContext.venture === currentDetection.context.venture) {
      // Check if project changed
      if (previousContext.project !== currentDetection.context.project) {
        return currentDetection.confidence > 0.7;
      }
      return false;
    }

    // Different venture - require high confidence
    return currentDetection.confidence > 0.6;
  }

  /**
   * Get current context based on recent detections
   */
  getCurrentContext(): ContextScope | undefined {
    // Find most recent high-confidence detection
    const recentEntries = Array.from(this.contextHistory.values())
      .sort((a, b) => b.last_seen.getTime() - a.last_seen.getTime())
      .slice(0, 5);

    if (recentEntries.length === 0) return undefined;

    // Return most recent with confidence > 0.7
    const highConfidence = recentEntries.find(e => e.confidence > 0.7);
    return highConfidence?.context;
  }

  // === Private Helper Methods ===

  /**
   * Detect venture from keywords in text
   */
  private detectFromKeywords(text: string): DetectionSignal[] {
    const signals: DetectionSignal[] = [];
    const lowerText = text.toLowerCase();

    for (const [venture, ventureSignals] of this.ventureSignals.entries()) {
      for (const keyword of ventureSignals.keywords) {
        if (lowerText.includes(keyword.toLowerCase())) {
          signals.push({
            type: 'venture_keyword',
            value: `${venture}:${keyword}`,
            confidence: 0.8,
            weight: 1.0
          });
        }
      }
    }

    return signals;
  }

  /**
   * Detect venture from extracted entities
   */
  private detectFromEntities(entities: ExtractedEntity[]): DetectionSignal[] {
    const signals: DetectionSignal[] = [];

    for (const entity of entities) {
      if (entity.type === 'project') {
        // Direct venture match
        if (this.ventureSignals.has(entity.value as Venture)) {
          signals.push({
            type: 'venture_keyword',
            value: entity.value,
            confidence: entity.confidence,
            weight: 1.5  // Higher weight for extracted entities
          });
        }
      }

      if (entity.type === 'url') {
        // Check domain matches
        for (const [venture, ventureSignals] of this.ventureSignals.entries()) {
          for (const domain of ventureSignals.domains) {
            if (entity.value.includes(domain)) {
              signals.push({
                type: 'url',
                value: `${venture}:${domain}`,
                confidence: 0.9,
                weight: 1.3
              });
            }
          }
        }
      }

      if (entity.type === 'file') {
        // Check file path patterns
        for (const [venture, ventureSignals] of this.ventureSignals.entries()) {
          for (const pattern of ventureSignals.file_patterns) {
            if (pattern.test(entity.value)) {
              signals.push({
                type: 'file_path',
                value: `${venture}:${entity.value}`,
                confidence: 0.75,
                weight: 1.2
              });
            }
          }
        }
      }
    }

    return signals;
  }

  /**
   * Detect venture from window title
   */
  private detectFromWindowTitle(title: string): DetectionSignal[] {
    const signals: DetectionSignal[] = [];
    const lowerTitle = title.toLowerCase();

    for (const [venture, ventureSignals] of this.ventureSignals.entries()) {
      // Check keywords
      for (const keyword of ventureSignals.keywords) {
        if (lowerTitle.includes(keyword.toLowerCase())) {
          signals.push({
            type: 'window_title',
            value: `${venture}:${keyword}`,
            confidence: 0.85,
            weight: 1.3
          });
        }
      }

      // Check repo patterns (common in IDE window titles)
      for (const repo of ventureSignals.repo_patterns) {
        if (lowerTitle.includes(repo.toLowerCase())) {
          signals.push({
            type: 'window_title',
            value: `${venture}:${repo}`,
            confidence: 0.9,
            weight: 1.4
          });
        }
      }
    }

    return signals;
  }

  /**
   * Detect from application-specific patterns
   */
  private detectFromApplication(application: string, windowTitle?: string): DetectionSignal | undefined {
    // Check if we've learned this app's context
    const key = this.getAppKey(application, windowTitle);
    const learned = this.applicationContextMap.get(key);

    if (learned) {
      return {
        type: 'historical',
        value: `app:${application}`,
        confidence: 0.6,
        weight: 0.8
      };
    }

    return undefined;
  }

  /**
   * Detect from historical context data
   */
  private detectFromHistory(application?: string, windowTitle?: string): DetectionSignal | undefined {
    if (!application) return undefined;

    const key = this.getAppKey(application, windowTitle);
    const history = this.contextHistory.get(key);

    if (history) {
      // Use recent history with decaying confidence
      const ageMinutes = (Date.now() - history.last_seen.getTime()) / (1000 * 60);
      const decayFactor = Math.max(0, 1 - (ageMinutes / 60));  // Decay over 1 hour

      return {
        type: 'historical',
        value: key,
        confidence: history.confidence * decayFactor,
        weight: 0.7
      };
    }

    return undefined;
  }

  /**
   * Extract venture from signal
   */
  private extractVentureFromSignal(signal: DetectionSignal): Venture | undefined {
    const parts = signal.value.split(':');
    if (parts.length > 0) {
      const venture = parts[0];
      if (this.ventureSignals.has(venture as Venture)) {
        return venture as Venture;
      }
    }

    return undefined;
  }

  /**
   * Update context history
   */
  private updateHistory(context: ContextScope, application?: string, windowTitle?: string): void {
    if (!application) return;

    const key = this.getAppKey(application, windowTitle);

    const existing = this.contextHistory.get(key);
    if (existing) {
      existing.count++;
      existing.last_seen = new Date();
      existing.confidence = Math.min(existing.confidence + 0.05, 1.0);
    } else {
      this.contextHistory.set(key, {
        context,
        count: 1,
        first_seen: new Date(),
        last_seen: new Date(),
        confidence: 0.5
      });
    }

    // Also update application context map
    if (context.venture) {
      this.applicationContextMap.set(key, context);
    }
  }

  /**
   * Build human-readable reasoning
   */
  private buildReasoning(venture: Venture, signals: DetectionSignal[], confidence: number): string {
    const reasons: string[] = [];

    // Group signals by type
    const byType = new Map<string, DetectionSignal[]>();
    signals.forEach(signal => {
      const existing = byType.get(signal.type) || [];
      existing.push(signal);
      byType.set(signal.type, existing);
    });

    // Build reasoning
    for (const [type, typeSignals] of byType.entries()) {
      const ventureSignals = typeSignals.filter(s => s.value.startsWith(venture));
      if (ventureSignals.length > 0) {
        switch (type) {
          case 'venture_keyword':
            reasons.push(`Found ${ventureSignals.length} ${venture} keywords`);
            break;
          case 'window_title':
            reasons.push(`Window title matches ${venture}`);
            break;
          case 'file_path':
            reasons.push(`File path contains ${venture}`);
            break;
          case 'url':
            reasons.push(`URL matches ${venture} domain`);
            break;
          case 'historical':
            reasons.push(`Historical context suggests ${venture}`);
            break;
        }
      }
    }

    const confidencePercent = Math.round(confidence * 100);
    return `${reasons.join(', ')} (${confidencePercent}% confidence)`;
  }

  /**
   * Generate key for application + window combo
   */
  private getAppKey(application: string, windowTitle?: string): string {
    if (windowTitle) {
      // Extract just the key part of window title (before dashes, pipes, etc.)
      const titleKey = windowTitle.split(/[-–—|]/)[0].trim();
      return `${application}:${titleKey}`;
    }
    return application;
  }

  /**
   * Clear old history (for memory management)
   */
  async pruneHistory(days = 7): Promise<number> {
    const cutoffTime = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    let removedCount = 0;

    for (const [key, entry] of this.contextHistory.entries()) {
      if (entry.last_seen < cutoffTime) {
        this.contextHistory.delete(key);
        removedCount++;
      }
    }

    return removedCount;
  }
}

// === Supporting Types ===

interface VentureSignals {
  keywords: string[];
  domains: string[];
  file_patterns: RegExp[];
  repo_patterns: string[];
  weight: number;
}

interface ContextHistoryEntry {
  context: ContextScope;
  count: number;
  first_seen: Date;
  last_seen: Date;
  confidence: number;
}
