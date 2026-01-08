/**
 * Pattern Extractor for operationTorque Deduplication System
 *
 * Extracts reusable patterns from code across ventures:
 * - Configuration patterns (API setup, database connections)
 * - Architectural patterns (MVC, repository, service layer)
 * - Implementation patterns (authentication, validation, error handling)
 * - Infrastructure patterns (deployment, monitoring, logging)
 *
 * Follows "solve once, apply everywhere" philosophy
 */

import { promises as fs } from 'fs';
import path from 'path';
import { Venture } from '../context/ContextPersistence.js';

export interface CodePattern {
  id: string;
  name: string;
  category: PatternCategory;
  description: string;
  occurrences: PatternOccurrence[];
  confidence: number;              // 0-100% confidence this is a real pattern
  extractable: boolean;            // Can this be extracted to shared code?
  priority: 'critical' | 'high' | 'medium' | 'low';
  estimatedSavings: {
    linesOfCode: number;
    files: number;
    ventures: number;
  };
  recommendations: string[];
  codeTemplate?: string;           // Extracted template code
}

export type PatternCategory =
  | 'configuration'
  | 'authentication'
  | 'validation'
  | 'error-handling'
  | 'api-client'
  | 'database'
  | 'testing'
  | 'deployment'
  | 'logging'
  | 'caching'
  | 'architecture'
  | 'utilities'
  | 'ui-component'
  | 'state-management';

export interface PatternOccurrence {
  file: string;
  venture?: Venture;
  lineStart: number;
  lineEnd: number;
  code: string;
  context: string;                 // Surrounding context
  variability: string[];           // What changes between implementations
}

export interface PatternAnalysis {
  totalPatterns: number;
  byCategory: Map<PatternCategory, number>;
  byVenture: Map<string, number>;
  extractablePatterns: CodePattern[];
  convergenceOpportunities: ConvergenceOpportunity[];
  estimatedTotalSavings: {
    linesOfCode: number;
    files: number;
    developmentHours: number;
  };
}

export interface ConvergenceOpportunity {
  id: string;
  name: string;
  description: string;
  affectedVentures: Venture[];
  affectedFiles: string[];
  pattern: CodePattern;
  implementation: 'shared-module' | 'npm-package' | 'fusion-core' | 'utility-function';
  effort: 'low' | 'medium' | 'high';
  impact: 'low' | 'medium' | 'high';
  roi: number;                     // Return on investment score (0-100)
}

export class PatternExtractor {
  private patterns: Map<string, CodePattern> = new Map();
  private readonly configDir: string;

  constructor(configDir?: string) {
    this.configDir = configDir || path.join(process.cwd(), 'contexts', 'patterns');
  }

  /**
   * Extract patterns from file content
   */
  async extractFromFile(filePath: string, content?: string): Promise<CodePattern[]> {
    if (!content) {
      content = await fs.readFile(filePath, 'utf-8');
    }

    const patterns: CodePattern[] = [];
    const venture = this.detectVenture(filePath);

    // Extract different pattern types
    patterns.push(...this.extractConfigPatterns(filePath, content, venture));
    patterns.push(...this.extractAuthPatterns(filePath, content, venture));
    patterns.push(...this.extractValidationPatterns(filePath, content, venture));
    patterns.push(...this.extractErrorHandlingPatterns(filePath, content, venture));
    patterns.push(...this.extractAPIClientPatterns(filePath, content, venture));
    patterns.push(...this.extractDatabasePatterns(filePath, content, venture));
    patterns.push(...this.extractLoggingPatterns(filePath, content, venture));

    return patterns;
  }

  /**
   * Extract patterns from multiple files
   */
  async extractFromFiles(files: string[]): Promise<CodePattern[]> {
    const allPatterns: CodePattern[] = [];

    for (const file of files) {
      try {
        const patterns = await this.extractFromFile(file);
        allPatterns.push(...patterns);
      } catch (error) {
        console.error(`Error extracting patterns from ${file}:`, error);
      }
    }

    // Merge similar patterns
    return this.mergePatterns(allPatterns);
  }

  /**
   * Analyze patterns across codebase
   */
  async analyzePatterns(files: string[]): Promise<PatternAnalysis> {
    console.log(`Analyzing patterns in ${files.length} files...`);
    const patterns = await this.extractFromFiles(files);

    // Store patterns
    patterns.forEach(p => this.patterns.set(p.id, p));

    // Categorize patterns
    const byCategory = new Map<PatternCategory, number>();
    const byVenture = new Map<string, number>();
    const extractablePatterns: CodePattern[] = [];

    for (const pattern of patterns) {
      // By category
      const count = byCategory.get(pattern.category) || 0;
      byCategory.set(pattern.category, count + 1);

      // By venture
      for (const occurrence of pattern.occurrences) {
        if (occurrence.venture) {
          const ventureCount = byVenture.get(occurrence.venture) || 0;
          byVenture.set(occurrence.venture, ventureCount + 1);
        }
      }

      // Extractable patterns
      if (pattern.extractable && pattern.priority !== 'low') {
        extractablePatterns.push(pattern);
      }
    }

    // Find convergence opportunities
    const convergenceOpportunities = this.findConvergenceOpportunities(patterns);

    // Calculate total savings
    const estimatedTotalSavings = this.calculateTotalSavings(patterns);

    return {
      totalPatterns: patterns.length,
      byCategory,
      byVenture,
      extractablePatterns: extractablePatterns.sort((a, b) => b.confidence - a.confidence),
      convergenceOpportunities: convergenceOpportunities.sort((a, b) => b.roi - a.roi),
      estimatedTotalSavings
    };
  }

  /**
   * Extract configuration patterns
   */
  private extractConfigPatterns(
    filePath: string,
    content: string,
    venture?: Venture
  ): CodePattern[] {
    const patterns: CodePattern[] = [];

    // Look for config object patterns
    const configRegex = /(?:const|let|var)\s+(\w*[Cc]onfig\w*)\s*[:=]\s*\{([^}]+)\}/g;
    let match;

    while ((match = configRegex.exec(content)) !== null) {
      const [fullMatch, configName, configBody] = match;
      const lineNum = content.substring(0, match.index).split('\n').length;

      patterns.push({
        id: `config-${this.generateId(filePath, lineNum)}`,
        name: `Configuration: ${configName}`,
        category: 'configuration',
        description: `Configuration object pattern found in ${path.basename(filePath)}`,
        occurrences: [{
          file: filePath,
          venture,
          lineStart: lineNum,
          lineEnd: lineNum + fullMatch.split('\n').length - 1,
          code: fullMatch,
          context: this.extractContext(content, match.index),
          variability: this.detectVariability(configBody)
        }],
        confidence: 75,
        extractable: true,
        priority: 'medium',
        estimatedSavings: {
          linesOfCode: fullMatch.split('\n').length,
          files: 1,
          ventures: venture ? 1 : 0
        },
        recommendations: ['Consider extracting to shared config factory', 'Use environment variables for differences']
      });
    }

    return patterns;
  }

  /**
   * Extract authentication patterns
   */
  private extractAuthPatterns(
    filePath: string,
    content: string,
    venture?: Venture
  ): CodePattern[] {
    const patterns: CodePattern[] = [];

    // Look for auth-related functions
    const authRegex = /(?:async\s+)?function\s+(\w*[Aa]uth\w*)\s*\([^)]*\)\s*\{[^}]+\}/g;
    let match;

    while ((match = authRegex.exec(content)) !== null) {
      const [fullMatch, funcName] = match;
      const lineNum = content.substring(0, match.index).split('\n').length;

      patterns.push({
        id: `auth-${this.generateId(filePath, lineNum)}`,
        name: `Authentication: ${funcName}`,
        category: 'authentication',
        description: `Authentication function in ${path.basename(filePath)}`,
        occurrences: [{
          file: filePath,
          venture,
          lineStart: lineNum,
          lineEnd: lineNum + fullMatch.split('\n').length - 1,
          code: fullMatch,
          context: this.extractContext(content, match.index),
          variability: ['token type', 'storage mechanism', 'validation logic']
        }],
        confidence: 80,
        extractable: true,
        priority: 'high',
        estimatedSavings: {
          linesOfCode: fullMatch.split('\n').length,
          files: 1,
          ventures: venture ? 1 : 0
        },
        recommendations: ['Extract to shared auth module', 'Standardize across ventures', 'Consider using passport.js or similar']
      });
    }

    return patterns;
  }

  /**
   * Extract validation patterns
   */
  private extractValidationPatterns(
    filePath: string,
    content: string,
    venture?: Venture
  ): CodePattern[] {
    const patterns: CodePattern[] = [];

    // Look for validation functions or schema definitions
    const validationRegex = /(?:const|let|var)\s+(\w*[Vv]alidation\w*|\w*[Ss]chema\w*)\s*[:=]/g;
    let match;

    while ((match = validationRegex.exec(content)) !== null) {
      const lineNum = content.substring(0, match.index).split('\n').length;
      const code = this.extractCodeBlock(content, match.index);

      patterns.push({
        id: `validation-${this.generateId(filePath, lineNum)}`,
        name: `Validation: ${match[1]}`,
        category: 'validation',
        description: `Validation pattern in ${path.basename(filePath)}`,
        occurrences: [{
          file: filePath,
          venture,
          lineStart: lineNum,
          lineEnd: lineNum + code.split('\n').length - 1,
          code,
          context: this.extractContext(content, match.index),
          variability: ['validation rules', 'error messages', 'field names']
        }],
        confidence: 70,
        extractable: true,
        priority: 'medium',
        estimatedSavings: {
          linesOfCode: code.split('\n').length,
          files: 1,
          ventures: venture ? 1 : 0
        },
        recommendations: ['Use shared validation library (zod, yup)', 'Standardize error formats']
      });
    }

    return patterns;
  }

  /**
   * Extract error handling patterns
   */
  private extractErrorHandlingPatterns(
    filePath: string,
    content: string,
    venture?: Venture
  ): CodePattern[] {
    const patterns: CodePattern[] = [];

    // Look for try-catch blocks
    const errorRegex = /try\s*\{[^}]+\}\s*catch\s*\([^)]*\)\s*\{[^}]+\}/g;
    let match;

    while ((match = errorRegex.exec(content)) !== null) {
      const lineNum = content.substring(0, match.index).split('\n').length;

      patterns.push({
        id: `error-${this.generateId(filePath, lineNum)}`,
        name: `Error Handling Block`,
        category: 'error-handling',
        description: `Error handling pattern in ${path.basename(filePath)}`,
        occurrences: [{
          file: filePath,
          venture,
          lineStart: lineNum,
          lineEnd: lineNum + match[0].split('\n').length - 1,
          code: match[0],
          context: this.extractContext(content, match.index),
          variability: ['error types', 'logging approach', 'recovery strategy']
        }],
        confidence: 85,
        extractable: true,
        priority: 'high',
        estimatedSavings: {
          linesOfCode: match[0].split('\n').length,
          files: 1,
          ventures: venture ? 1 : 0
        },
        recommendations: ['Create standardized error handling utility', 'Use error boundary pattern', 'Centralize error logging']
      });
    }

    return patterns;
  }

  /**
   * Extract API client patterns
   */
  private extractAPIClientPatterns(
    filePath: string,
    content: string,
    venture?: Venture
  ): CodePattern[] {
    const patterns: CodePattern[] = [];

    // Look for API client initialization
    const apiRegex = /(?:const|let|var)\s+(\w*[Cc]lient\w*|\w*[Aa]pi\w*)\s*=\s*(?:axios|fetch|new\s+\w+Client)/g;
    let match;

    while ((match = apiRegex.exec(content)) !== null) {
      const lineNum = content.substring(0, match.index).split('\n').length;
      const code = this.extractCodeBlock(content, match.index);

      patterns.push({
        id: `api-${this.generateId(filePath, lineNum)}`,
        name: `API Client: ${match[1]}`,
        category: 'api-client',
        description: `API client pattern in ${path.basename(filePath)}`,
        occurrences: [{
          file: filePath,
          venture,
          lineStart: lineNum,
          lineEnd: lineNum + code.split('\n').length - 1,
          code,
          context: this.extractContext(content, match.index),
          variability: ['base URL', 'headers', 'interceptors', 'timeout']
        }],
        confidence: 90,
        extractable: true,
        priority: 'critical',
        estimatedSavings: {
          linesOfCode: code.split('\n').length,
          files: 1,
          ventures: venture ? 1 : 0
        },
        recommendations: ['Create shared API client factory', 'Standardize error handling', 'Use interceptors for auth']
      });
    }

    return patterns;
  }

  /**
   * Extract database patterns
   */
  private extractDatabasePatterns(
    filePath: string,
    content: string,
    venture?: Venture
  ): CodePattern[] {
    const patterns: CodePattern[] = [];

    // Look for database connections
    const dbRegex = /(?:const|let|var)\s+(\w*[Dd]b\w*|\w*[Cc]onnection\w*)\s*=\s*(?:mongoose|pg|mysql|new\s+\w+)/g;
    let match;

    while ((match = dbRegex.exec(content)) !== null) {
      const lineNum = content.substring(0, match.index).split('\n').length;
      const code = this.extractCodeBlock(content, match.index);

      patterns.push({
        id: `db-${this.generateId(filePath, lineNum)}`,
        name: `Database: ${match[1]}`,
        category: 'database',
        description: `Database connection pattern in ${path.basename(filePath)}`,
        occurrences: [{
          file: filePath,
          venture,
          lineStart: lineNum,
          lineEnd: lineNum + code.split('\n').length - 1,
          code,
          context: this.extractContext(content, match.index),
          variability: ['connection string', 'pool settings', 'database name']
        }],
        confidence: 85,
        extractable: true,
        priority: 'high',
        estimatedSavings: {
          linesOfCode: code.split('\n').length,
          files: 1,
          ventures: venture ? 1 : 0
        },
        recommendations: ['Create database connection factory', 'Use connection pooling', 'Centralize migrations']
      });
    }

    return patterns;
  }

  /**
   * Extract logging patterns
   */
  private extractLoggingPatterns(
    filePath: string,
    content: string,
    venture?: Venture
  ): CodePattern[] {
    const patterns: CodePattern[] = [];

    // Look for logger initialization
    const logRegex = /(?:const|let|var)\s+(\w*[Ll]ogger\w*)\s*=\s*(?:winston|pino|console|new\s+\w+Logger)/g;
    let match;

    while ((match = logRegex.exec(content)) !== null) {
      const lineNum = content.substring(0, match.index).split('\n').length;
      const code = this.extractCodeBlock(content, match.index);

      patterns.push({
        id: `logging-${this.generateId(filePath, lineNum)}`,
        name: `Logger: ${match[1]}`,
        category: 'logging',
        description: `Logging pattern in ${path.basename(filePath)}`,
        occurrences: [{
          file: filePath,
          venture,
          lineStart: lineNum,
          lineEnd: lineNum + code.split('\n').length - 1,
          code,
          context: this.extractContext(content, match.index),
          variability: ['log format', 'transport', 'log level']
        }],
        confidence: 80,
        extractable: true,
        priority: 'medium',
        estimatedSavings: {
          linesOfCode: code.split('\n').length,
          files: 1,
          ventures: venture ? 1 : 0
        },
        recommendations: ['Standardize on single logging library', 'Use structured logging', 'Centralize log aggregation']
      });
    }

    return patterns;
  }

  /**
   * Merge similar patterns
   */
  private mergePatterns(patterns: CodePattern[]): CodePattern[] {
    const merged = new Map<string, CodePattern>();

    for (const pattern of patterns) {
      const key = `${pattern.category}-${pattern.name}`;
      const existing = merged.get(key);

      if (existing) {
        // Merge occurrences
        existing.occurrences.push(...pattern.occurrences);

        // Update confidence (average)
        existing.confidence = (existing.confidence + pattern.confidence) / 2;

        // Update savings
        existing.estimatedSavings.linesOfCode += pattern.estimatedSavings.linesOfCode;
        existing.estimatedSavings.files += pattern.estimatedSavings.files;

        // Update ventures
        const ventures = new Set(existing.occurrences.map(o => o.venture).filter(v => v));
        existing.estimatedSavings.ventures = ventures.size;

        // Increase priority if seen multiple times
        if (existing.occurrences.length > 3 && existing.priority === 'medium') {
          existing.priority = 'high';
        }
      } else {
        merged.set(key, { ...pattern });
      }
    }

    return Array.from(merged.values());
  }

  /**
   * Find convergence opportunities
   */
  private findConvergenceOpportunities(patterns: CodePattern[]): ConvergenceOpportunity[] {
    const opportunities: ConvergenceOpportunity[] = [];

    for (const pattern of patterns) {
      if (!pattern.extractable || pattern.occurrences.length < 2) continue;

      const ventures = new Set(pattern.occurrences.map(o => o.venture).filter(v => v));
      const files = pattern.occurrences.map(o => o.file);

      // Determine implementation strategy
      let implementation: ConvergenceOpportunity['implementation'];
      if (ventures.size > 2 || pattern.priority === 'critical') {
        implementation = 'fusion-core';
      } else if (pattern.category === 'ui-component') {
        implementation = 'npm-package';
      } else if (ventures.size > 1) {
        implementation = 'shared-module';
      } else {
        implementation = 'utility-function';
      }

      // Estimate effort
      const linesOfCode = pattern.estimatedSavings.linesOfCode;
      const effort: ConvergenceOpportunity['effort'] =
        linesOfCode > 200 ? 'high' :
        linesOfCode > 50 ? 'medium' : 'low';

      // Estimate impact
      const impact: ConvergenceOpportunity['impact'] =
        ventures.size > 2 ? 'high' :
        ventures.size > 1 ? 'medium' : 'low';

      // Calculate ROI
      const roi = this.calculateROI(pattern, effort, impact);

      opportunities.push({
        id: `opportunity-${pattern.id}`,
        name: `Converge: ${pattern.name}`,
        description: `${pattern.occurrences.length} similar implementations found across ${ventures.size} venture(s)`,
        affectedVentures: Array.from(ventures) as Venture[],
        affectedFiles: files,
        pattern,
        implementation,
        effort,
        impact,
        roi
      });
    }

    return opportunities;
  }

  /**
   * Calculate ROI for convergence opportunity
   */
  private calculateROI(
    pattern: CodePattern,
    effort: 'low' | 'medium' | 'high',
    impact: 'low' | 'medium' | 'high'
  ): number {
    const effortScore = { low: 10, medium: 30, high: 60 }[effort];
    const impactScore = { low: 20, medium: 50, high: 100 }[impact];
    const savingsScore = Math.min(pattern.estimatedSavings.linesOfCode / 10, 50);
    const occurrenceScore = Math.min(pattern.occurrences.length * 10, 30);

    return Math.round(
      (impactScore + savingsScore + occurrenceScore - effortScore)
    );
  }

  /**
   * Calculate total estimated savings
   */
  private calculateTotalSavings(patterns: CodePattern[]): PatternAnalysis['estimatedTotalSavings'] {
    const extractablePatterns = patterns.filter(p => p.extractable);

    const totalLinesOfCode = extractablePatterns.reduce(
      (sum, p) => sum + p.estimatedSavings.linesOfCode,
      0
    );

    const totalFiles = extractablePatterns.reduce(
      (sum, p) => sum + p.estimatedSavings.files,
      0
    );

    // Estimate development hours (rough: 1 hour per 50 lines saved)
    const developmentHours = Math.round(totalLinesOfCode / 50);

    return {
      linesOfCode: totalLinesOfCode,
      files: totalFiles,
      developmentHours
    };
  }

  /**
   * Detect venture from file path
   */
  private detectVenture(filePath: string): Venture | undefined {
    const lower = filePath.toLowerCase();
    if (lower.includes('sunlink')) return 'sunlink';
    if (lower.includes('voicelens')) return 'voicelens';
    if (lower.includes('eesystem')) return 'eesystem';
    if (lower.includes('forge')) return 'forge';
    if (lower.includes('ubiquity')) return 'ubiquity';
    return undefined;
  }

  /**
   * Generate unique pattern ID
   */
  private generateId(filePath: string, lineNum: number): string {
    return `${path.basename(filePath)}-${lineNum}`;
  }

  /**
   * Extract code block at position
   */
  private extractCodeBlock(content: string, startIndex: number): string {
    let depth = 0;
    let inBlock = false;
    let code = '';

    for (let i = startIndex; i < content.length; i++) {
      const char = content[i];
      code += char;

      if (char === '{') {
        depth++;
        inBlock = true;
      } else if (char === '}') {
        depth--;
        if (depth === 0 && inBlock) {
          break;
        }
      }
    }

    return code;
  }

  /**
   * Extract context around code (3 lines before and after)
   */
  private extractContext(content: string, index: number): string {
    const lines = content.split('\n');
    const lineNum = content.substring(0, index).split('\n').length;

    const start = Math.max(0, lineNum - 3);
    const end = Math.min(lines.length, lineNum + 3);

    return lines.slice(start, end).join('\n');
  }

  /**
   * Detect variability in code
   */
  private detectVariability(code: string): string[] {
    const variability: string[] = [];

    if (code.includes('process.env')) variability.push('environment variables');
    if (/['"]http/.test(code)) variability.push('URLs');
    if (/\d{4,}/.test(code)) variability.push('port numbers');
    if (/'.*'|".*"/.test(code)) variability.push('string literals');

    return variability;
  }

  /**
   * Save patterns to disk
   */
  async savePatterns(): Promise<void> {
    await fs.mkdir(this.configDir, { recursive: true });
    const patternsPath = path.join(this.configDir, 'extracted-patterns.json');

    const data = Object.fromEntries(this.patterns);
    await fs.writeFile(patternsPath, JSON.stringify(data, null, 2));
  }

  /**
   * Load patterns from disk
   */
  async loadPatterns(): Promise<void> {
    const patternsPath = path.join(this.configDir, 'extracted-patterns.json');

    try {
      const data = await fs.readFile(patternsPath, 'utf-8');
      const parsed = JSON.parse(data);
      this.patterns = new Map(Object.entries(parsed));
    } catch {
      // No saved patterns
    }
  }

  /**
   * Get all patterns
   */
  getPatterns(): CodePattern[] {
    return Array.from(this.patterns.values());
  }

  /**
   * Clear patterns
   */
  clearPatterns(): void {
    this.patterns.clear();
  }
}

// Singleton instance
let patternExtractorInstance: PatternExtractor | null = null;

export function getPatternExtractor(configDir?: string): PatternExtractor {
  if (!patternExtractorInstance) {
    patternExtractorInstance = new PatternExtractor(configDir);
  }
  return patternExtractorInstance;
}
