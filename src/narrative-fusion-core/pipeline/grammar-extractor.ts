/**
 * Grammar Extractor
 *
 * Extracts 5-section AudioX narrative grammar:
 * 1. SOUND_DESIGN - Positive audio elements
 * 2. VOLUME_LAYERS - Background/midground/foreground hierarchy
 * 3. SPATIAL - Positioning and movement
 * 4. NARRATIVE - Emotional/story beat
 * 5. EXCLUDE - Hard negative boundaries
 *
 * COMPUTE: Lightweight text processing, no heavy ML
 */

import { NarrativeGrammar, VolumeHierarchy, SpatialConfig } from '../types';

export interface GrammarExtractionResult {
  grammar: NarrativeGrammar;
  confidence: number;
  extractedSections: string[];  // Which sections were successfully extracted
}

/**
 * Grammar Extractor
 * Parses text/metadata into 5-section AudioX grammar
 */
export class GrammarExtractor {
  /**
   * Extract grammar from raw input
   */
  async extract(input: {
    text?: string;
    metadata?: Record<string, any>;
    intent?: string;
  }): Promise<GrammarExtractionResult> {
    const grammar: NarrativeGrammar = {
      soundDesign: [],
      volumeLayers: this.createDefaultVolumeLayers(),
      spatial: this.createDefaultSpatial(),
      narrative: '',
      exclude: [],
    };

    const extractedSections: string[] = [];
    let confidence = 0;

    // 1. Extract SOUND_DESIGN
    const soundDesign = this.extractSoundDesign(input);
    if (soundDesign.length > 0) {
      grammar.soundDesign = soundDesign;
      extractedSections.push('SOUND_DESIGN');
      confidence += 0.2;
    }

    // 2. Extract VOLUME_LAYERS
    const volumeLayers = this.extractVolumeLayers(input);
    if (volumeLayers) {
      grammar.volumeLayers = volumeLayers;
      extractedSections.push('VOLUME_LAYERS');
      confidence += 0.2;
    }

    // 3. Extract SPATIAL
    const spatial = this.extractSpatial(input);
    if (spatial) {
      grammar.spatial = spatial;
      extractedSections.push('SPATIAL');
      confidence += 0.2;
    }

    // 4. Extract NARRATIVE
    const narrative = this.extractNarrative(input);
    if (narrative) {
      grammar.narrative = narrative;
      extractedSections.push('NARRATIVE');
      confidence += 0.2;
    }

    // 5. Extract EXCLUDE
    const exclude = this.extractExclude(input);
    if (exclude.length > 0) {
      grammar.exclude = exclude;
      extractedSections.push('EXCLUDE');
      confidence += 0.2;
    }

    return {
      grammar,
      confidence,
      extractedSections,
    };
  }

  /**
   * Extract SOUND_DESIGN section
   * Positive audio elements (instruments, sounds, textures)
   */
  private extractSoundDesign(input: any): string[] {
    const elements: string[] = [];

    // Check metadata for explicit sound design
    if (input.metadata?.soundDesign) {
      return Array.isArray(input.metadata.soundDesign)
        ? input.metadata.soundDesign
        : [input.metadata.soundDesign];
    }

    // Parse from text using keywords
    const text = (input.text || input.intent || '').toLowerCase();

    const soundKeywords: Record<string, string[]> = {
      'piano': ['piano', 'keys', 'keyboard'],
      'strings': ['strings', 'violin', 'cello', 'orchestra'],
      'drums': ['drums', 'percussion', 'beat', 'rhythm'],
      'bass': ['bass', 'low-end', 'sub'],
      'synth': ['synth', 'electronic', 'digital'],
      'ambient': ['ambient', 'atmosphere', 'pad'],
      'nature': ['nature', 'wind', 'water', 'rain', 'birds'],
      'voice': ['voice', 'vocal', 'singing', 'choir'],
    };

    for (const [element, keywords] of Object.entries(soundKeywords)) {
      for (const keyword of keywords) {
        if (text.includes(keyword)) {
          elements.push(element);
          break;
        }
      }
    }

    return elements;
  }

  /**
   * Extract VOLUME_LAYERS section
   * Background/midground/foreground hierarchy
   */
  private extractVolumeLayers(input: any): VolumeHierarchy | null {
    // Check metadata for explicit layers
    if (input.metadata?.volumeLayers) {
      return input.metadata.volumeLayers;
    }

    // Infer from text
    const text = (input.text || input.intent || '').toLowerCase();

    const background: string[] = [];
    const midground: string[] = [];
    const foreground: string[] = [];

    // Background: ambient, atmospheric elements
    if (text.includes('ambient') || text.includes('atmosphere')) {
      background.push('ambient pad');
    }
    if (text.includes('drone')) {
      background.push('drone');
    }

    // Midground: harmonic/melodic elements
    if (text.includes('piano') || text.includes('strings')) {
      midground.push('harmonic layer');
    }

    // Foreground: prominent/lead elements
    if (text.includes('voice') || text.includes('lead')) {
      foreground.push('lead element');
    }
    if (text.includes('melody')) {
      foreground.push('melody');
    }

    // If we extracted anything, build hierarchy
    if (background.length > 0 || midground.length > 0 || foreground.length > 0) {
      return {
        background: {
          elements: background.length > 0 ? background : ['subtle atmosphere'],
          level: -12,  // dB
          density: 0.3,
        },
        midground: {
          elements: midground.length > 0 ? midground : ['harmonic foundation'],
          level: -6,   // dB
          density: 0.6,
        },
        foreground: {
          elements: foreground.length > 0 ? foreground : ['focal element'],
          level: 0,    // dB
          density: 0.9,
        },
      };
    }

    return null;
  }

  /**
   * Extract SPATIAL section
   * Positioning and movement in space
   */
  private extractSpatial(input: any): SpatialConfig | null {
    // Check metadata
    if (input.metadata?.spatial) {
      return input.metadata.spatial;
    }

    // Infer from text
    const text = (input.text || input.intent || '').toLowerCase();

    const spatial: SpatialConfig = {
      position: 'center',
      width: 0.5,
      depth: 0.5,
      movement: 'static',
    };

    let modified = false;

    // Position
    if (text.includes('left')) {
      spatial.position = 'left';
      modified = true;
    } else if (text.includes('right')) {
      spatial.position = 'right';
      modified = true;
    } else if (text.includes('wide') || text.includes('stereo')) {
      spatial.position = 'wide';
      modified = true;
    }

    // Width
    if (text.includes('wide') || text.includes('expansive')) {
      spatial.width = 0.9;
      modified = true;
    } else if (text.includes('narrow') || text.includes('focused')) {
      spatial.width = 0.3;
      modified = true;
    }

    // Depth
    if (text.includes('close') || text.includes('intimate')) {
      spatial.depth = 0.2;
      modified = true;
    } else if (text.includes('distant') || text.includes('far')) {
      spatial.depth = 0.9;
      modified = true;
    }

    // Movement
    if (text.includes('moving') || text.includes('sweep')) {
      spatial.movement = 'sweep';
      modified = true;
    } else if (text.includes('panning')) {
      spatial.movement = 'pan';
      modified = true;
    } else if (text.includes('rotating')) {
      spatial.movement = 'circular';
      modified = true;
    }

    return modified ? spatial : null;
  }

  /**
   * Extract NARRATIVE section
   * Emotional/story beat
   */
  private extractNarrative(input: any): string | null {
    // Use intent if available
    if (input.intent) {
      return input.intent;
    }

    // Use metadata narrative
    if (input.metadata?.narrative) {
      return input.metadata.narrative;
    }

    // Extract emotional keywords from text
    const text = (input.text || '').toLowerCase();

    const emotions: string[] = [];

    const emotionKeywords: Record<string, string[]> = {
      'tense': ['tense', 'anxious', 'nervous', 'worried'],
      'peaceful': ['peaceful', 'calm', 'serene', 'tranquil'],
      'hopeful': ['hopeful', 'optimistic', 'bright', 'uplifting'],
      'melancholic': ['sad', 'melancholic', 'somber', 'mournful'],
      'triumphant': ['triumphant', 'victorious', 'celebratory'],
      'mysterious': ['mysterious', 'enigmatic', 'cryptic'],
      'energetic': ['energetic', 'exciting', 'dynamic', 'vibrant'],
    };

    for (const [emotion, keywords] of Object.entries(emotionKeywords)) {
      for (const keyword of keywords) {
        if (text.includes(keyword)) {
          emotions.push(emotion);
          break;
        }
      }
    }

    return emotions.length > 0 ? emotions.join(', ') : null;
  }

  /**
   * Extract EXCLUDE section
   * Hard negative boundaries
   */
  private extractExclude(input: any): string[] {
    const exclude: string[] = [];

    // Check metadata
    if (input.metadata?.exclude) {
      return Array.isArray(input.metadata.exclude)
        ? input.metadata.exclude
        : [input.metadata.exclude];
    }

    // Parse from text using negative keywords
    const text = (input.text || input.intent || '').toLowerCase();

    if (text.includes('no drums') || text.includes('without drums')) {
      exclude.push('drums');
    }
    if (text.includes('no voice') || text.includes('instrumental')) {
      exclude.push('voice');
    }
    if (text.includes('no synth')) {
      exclude.push('synth');
    }

    // Common exclusions
    if (text.includes('minimal')) {
      exclude.push('excessive layers');
    }
    if (text.includes('organic')) {
      exclude.push('electronic');
    }

    return exclude;
  }

  /**
   * Create default volume layers
   */
  private createDefaultVolumeLayers(): VolumeHierarchy {
    return {
      background: {
        elements: ['ambient pad'],
        level: -12,
        density: 0.3,
      },
      midground: {
        elements: ['harmonic layer'],
        level: -6,
        density: 0.6,
      },
      foreground: {
        elements: ['focal element'],
        level: 0,
        density: 0.9,
      },
    };
  }

  /**
   * Create default spatial config
   */
  private createDefaultSpatial(): SpatialConfig {
    return {
      position: 'center',
      width: 0.5,
      depth: 0.5,
      movement: 'static',
    };
  }

  /**
   * Validate grammar completeness
   */
  validate(grammar: NarrativeGrammar): {
    valid: boolean;
    missing: string[];
  } {
    const missing: string[] = [];

    if (grammar.soundDesign.length === 0) {
      missing.push('SOUND_DESIGN');
    }
    if (!grammar.narrative) {
      missing.push('NARRATIVE');
    }

    return {
      valid: missing.length === 0,
      missing,
    };
  }
}

/**
 * Create grammar extractor
 */
export function createGrammarExtractor(): GrammarExtractor {
  return new GrammarExtractor();
}
