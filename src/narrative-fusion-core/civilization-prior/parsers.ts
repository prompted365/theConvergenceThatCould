/**
 * Civilization Prior Parsers
 *
 * Parses Aesop's Fables and The Prophet into structured prior knowledge
 */

import * as fs from 'fs';

export interface ParsedFable {
  title: string;
  text: string;
  moral?: string;
  characters: string[];
  archetypes: string[];
}

export interface ParsedProphetChapter {
  title: string;
  text: string;
  theme: string;
  archetypes: string[];
}

/**
 * Parse Aesop's Fables from scraped text
 */
export class AesopParser {
  private pageBreakHeader = '~~~~~~page_break_HEADER~~~';
  private pageBreakFooter = '~~~~~~page_break_FOOTER~~~';

  /**
   * Parse entire fables file
   */
  parseFables(filePath: string): ParsedFable[] {
    const content = fs.readFileSync(filePath, 'utf-8');
    const fables: ParsedFable[] = [];

    // Split into pages
    const pages = content.split(this.pageBreakHeader);

    // Find start of fables (after table of contents)
    let inFableSection = false;
    let currentFable: Partial<ParsedFable> | null = null;
    let currentText: string[] = [];

    for (const page of pages) {
      const cleanPage = page.replace(this.pageBreakFooter, '').trim();
      if (!cleanPage) continue;

      const lines = cleanPage.split('\n').map(l => l.trim()).filter(l => l);

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];

        // Skip header material
        if (line.includes('PROJECT GUTENBERG') ||
            line.includes('CONTENTS') ||
            line.includes('PREFACE') ||
            line.includes('George Fyler Townsend')) {
          continue;
        }

        // Check if this looks like a fable title
        if (this.isFableTitle(line)) {
          // Save previous fable
          if (currentFable && currentFable.title) {
            fables.push(this.completeFable(currentFable, currentText));
          }

          // Start new fable
          currentFable = {
            title: line,
            characters: this.extractCharacters(line),
            archetypes: [],
          };
          currentText = [];
          inFableSection = true;
        } else if (inFableSection && currentFable) {
          // Accumulate fable text
          currentText.push(line);
        }
      }
    }

    // Save last fable
    if (currentFable && currentFable.title) {
      fables.push(this.completeFable(currentFable, currentText));
    }

    return fables;
  }

  /**
   * Check if line is a fable title
   */
  private isFableTitle(line: string): boolean {
    // Fable titles are typically:
    // - Start with "The"
    // - Contain "and" or commas
    // - Are relatively short (< 80 chars)
    // - Start with capital letters

    if (line.length > 80 || line.length < 5) return false;
    if (!line.match(/^[A-Z]/)) return false;
    if (line.includes('http') || line.includes('www')) return false;
    if (line.match(/^\d+$/)) return false; // Just a number

    // Common title patterns
    if (line.startsWith('The ') && (line.includes(' and ') || line.includes(', '))) {
      return true;
    }

    return false;
  }

  /**
   * Extract character names from title
   */
  private extractCharacters(title: string): string[] {
    const characters: string[] = [];

    // Extract from "The X and The Y" pattern
    const parts = title.split(/ and |, | the /i);

    for (const part of parts) {
      const cleaned = part.replace(/^The /i, '').trim();
      if (cleaned && cleaned.length > 0) {
        characters.push(cleaned);
      }
    }

    return characters;
  }

  /**
   * Complete fable with text and extract moral
   */
  private completeFable(fable: Partial<ParsedFable>, textLines: string[]): ParsedFable {
    const text = textLines.join(' ').trim();

    // Try to extract moral (often at the end)
    let moral: string | undefined;
    const moralIndicators = ['moral:', 'lesson:', 'application:'];

    for (const indicator of moralIndicators) {
      const idx = text.toLowerCase().indexOf(indicator);
      if (idx !== -1) {
        moral = text.substring(idx).trim();
        break;
      }
    }

    // Extract archetypes from characters
    const archetypes = this.inferArchetypes(fable.characters || []);

    return {
      title: fable.title || 'Untitled',
      text,
      moral,
      characters: fable.characters || [],
      archetypes,
    };
  }

  /**
   * Infer narrative archetypes from characters
   */
  private inferArchetypes(characters: string[]): string[] {
    const archetypes: Set<string> = new Set();

    const archetypeMap: Record<string, string> = {
      'Lion': 'king',
      'Wolf': 'predator',
      'Fox': 'trickster',
      'Ass': 'fool',
      'Mouse': 'underdog',
      'Eagle': 'power',
      'Crow': 'vanity',
      'Dog': 'loyalty',
      'Shepherd': 'guardian',
      'Farmer': 'worker',
      'Man': 'human',
      'Woman': 'human',
      'Boy': 'innocent',
      'Hare': 'coward',
      'Tortoise': 'persistent',
      'Ant': 'industrious',
      'Grasshopper': 'carefree',
    };

    for (const character of characters) {
      for (const [key, archetype] of Object.entries(archetypeMap)) {
        if (character.includes(key)) {
          archetypes.add(archetype);
        }
      }
    }

    return Array.from(archetypes);
  }
}

/**
 * Parse The Prophet chapters
 */
export class ProphetParser {
  private pageBreakHeader = '~~~~~~page_break_HEADER~~~';
  private pageBreakFooter = '~~~~~~page_break_FOOTER~~~';

  /**
   * Parse The Prophet into chapters
   */
  parseChapters(filePath: string): ParsedProphetChapter[] {
    const content = fs.readFileSync(filePath, 'utf-8');
    const chapters: ParsedProphetChapter[] = [];

    // Known chapter themes from contents
    const themes = [
      'THE COMING OF THE SHIP',
      'ON LOVE', 'ON MARRIAGE', 'ON CHILDREN', 'ON GIVING',
      'ON EATING AND DRINKING', 'ON WORK', 'ON JOY AND SORROW',
      'ON HOUSES', 'ON CLOTHES', 'ON BUYING AND SELLING',
      'ON CRIME AND PUNISHMENT', 'ON LAWS', 'ON FREEDOM',
      'ON REASON AND PASSION', 'ON PAIN', 'ON SELF-KNOWLEDGE',
      'ON TEACHING', 'ON FRIENDSHIP', 'ON TALKING', 'ON TIME',
      'ON GOOD AND EVIL', 'ON PRAYER', 'ON PLEASURE', 'ON BEAUTY',
      'ON RELIGION', 'ON DEATH', 'THE FAREWELL',
    ];

    // Split into pages
    const pages = content.split(this.pageBreakHeader);

    let currentChapter: Partial<ParsedProphetChapter> | null = null;
    let currentText: string[] = [];

    for (const page of pages) {
      const cleanPage = page.replace(this.pageBreakFooter, '').trim();
      if (!cleanPage) continue;

      const lines = cleanPage.split('\n').map(l => l.trim()).filter(l => l);

      for (const line of lines) {
        // Skip URLs and metadata
        if (line.includes('http') || line.includes('www') ||
            line.includes('KAHLIL GIBRAN') || line.match(/^\d+$/)) {
          continue;
        }

        // Check if this is a chapter title
        const matchedTheme = themes.find(t => line.toUpperCase().includes(t));
        if (matchedTheme) {
          // Save previous chapter
          if (currentChapter && currentChapter.title) {
            chapters.push(this.completeChapter(currentChapter, currentText));
          }

          // Start new chapter
          currentChapter = {
            title: matchedTheme,
            theme: this.extractTheme(matchedTheme),
          };
          currentText = [];
        } else if (currentChapter && line.length > 0) {
          // Accumulate chapter text
          currentText.push(line);
        }
      }
    }

    // Save last chapter
    if (currentChapter && currentChapter.title) {
      chapters.push(this.completeChapter(currentChapter, currentText));
    }

    return chapters;
  }

  /**
   * Extract theme from chapter title
   */
  private extractTheme(title: string): string {
    if (title.startsWith('ON ')) {
      return title.substring(3).toLowerCase();
    }
    return title.toLowerCase();
  }

  /**
   * Complete chapter with text and archetypes
   */
  private completeChapter(
    chapter: Partial<ParsedProphetChapter>,
    textLines: string[]
  ): ParsedProphetChapter {
    const text = textLines.join(' ').trim();
    const archetypes = this.inferArchetypes(chapter.theme || '');

    return {
      title: chapter.title || 'Untitled',
      text,
      theme: chapter.theme || 'unknown',
      archetypes,
    };
  }

  /**
   * Infer archetypes from chapter theme
   */
  private inferArchetypes(theme: string): string[] {
    const archetypeMap: Record<string, string[]> = {
      'love': ['lover', 'seeker', 'innocent'],
      'marriage': ['partner', 'commitment', 'union'],
      'children': ['creator', 'nurturer', 'innocent'],
      'giving': ['caregiver', 'sage', 'altruist'],
      'work': ['creator', 'warrior', 'builder'],
      'joy and sorrow': ['sage', 'seeker', 'realist'],
      'freedom': ['rebel', 'seeker', 'wanderer'],
      'teaching': ['sage', 'mentor', 'guide'],
      'friendship': ['companion', 'loyal', 'everyman'],
      'death': ['sage', 'realist', 'transformer'],
      'self-knowledge': ['sage', 'seeker', 'philosopher'],
    };

    return archetypeMap[theme] || ['sage'];
  }
}

/**
 * Export convenience function
 */
export function parseAllPriors(config: {
  aesopPath: string;
  prophetPath: string;
}): {
  fables: ParsedFable[];
  prophetChapters: ParsedProphetChapter[];
} {
  const aesopParser = new AesopParser();
  const prophetParser = new ProphetParser();

  const fables = aesopParser.parseFables(config.aesopPath);
  const prophetChapters = prophetParser.parseChapters(config.prophetPath);

  console.log(`✓ Parsed ${fables.length} Aesop's Fables`);
  console.log(`✓ Parsed ${prophetChapters.length} Prophet chapters`);

  return { fables, prophetChapters };
}
