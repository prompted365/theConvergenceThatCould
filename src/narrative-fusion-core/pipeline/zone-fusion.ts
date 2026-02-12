/**
 * Zone Fusion Algorithm
 *
 * Fuses correlated signals within same narrative zone
 * Creates composite narrative signals from related inputs
 *
 * COMPUTE: Weighted averaging, no heavy ML
 */

import { NarrativeSignal, NarrativeGrammar, VolumeHierarchy, ZoneType } from '../types';
import { CorrelationResult } from './correlation-engine';

export interface ZoneFusionConfig {
  fusionStrategy: 'weighted-average' | 'max-coherence' | 'temporal-blend';
  minCorrelationConfidence: number;  // Only fuse if correlation > threshold (0.7)
  maxSignalsPerFusion: number;       // Max signals to fuse together (5)
  preserveDominantGrammar: boolean;  // Keep highest confidence grammar
}

export interface FusionResult {
  fusedSignal: NarrativeSignal;
  sourceSignals: string[];           // IDs of fused signals
  fusionConfidence: number;          // How confident in fusion
  dominantSignal: string;            // Which signal contributed most
}

/**
 * Zone Fusion Engine
 * Combines correlated signals into composite narratives
 */
export class ZoneFusionEngine {
  private config: ZoneFusionConfig;

  constructor(config: ZoneFusionConfig) {
    this.config = config;
  }

  /**
   * Fuse correlated signals
   */
  async fuse(
    signals: NarrativeSignal[],
    correlations: CorrelationResult[]
  ): Promise<FusionResult[]> {
    if (signals.length === 0) return [];

    console.log(`\n⚡ Fusing ${signals.length} signals with ${correlations.length} correlations...`);

    // Build correlation graph
    const graph = this.buildCorrelationGraph(signals, correlations);

    // Find fusion groups (connected components)
    const groups = this.findFusionGroups(graph);

    console.log(`   → Found ${groups.length} fusion groups`);

    // Fuse each group
    const results: FusionResult[] = [];

    for (const group of groups) {
      if (group.length < 2) continue; // Need at least 2 signals to fuse

      const fusedResult = await this.fuseGroup(
        group.map(id => signals.find(s => s.id === id)!),
        correlations
      );

      results.push(fusedResult);
    }

    console.log(`✓ Created ${results.length} fused signals\n`);

    return results;
  }

  /**
   * Build correlation graph
   */
  private buildCorrelationGraph(
    signals: NarrativeSignal[],
    correlations: CorrelationResult[]
  ): Map<string, Set<string>> {
    const graph = new Map<string, Set<string>>();

    // Initialize nodes
    for (const signal of signals) {
      graph.set(signal.id, new Set());
    }

    // Add edges (correlations)
    for (const corr of correlations) {
      if (corr.confidence < this.config.minCorrelationConfidence) continue;

      graph.get(corr.signal1)?.add(corr.signal2);
      graph.get(corr.signal2)?.add(corr.signal1);
    }

    return graph;
  }

  /**
   * Find connected components (fusion groups)
   */
  private findFusionGroups(graph: Map<string, Set<string>>): string[][] {
    const visited = new Set<string>();
    const groups: string[][] = [];

    for (const [node, _] of graph) {
      if (visited.has(node)) continue;

      const group = this.dfs(node, graph, visited);

      // Limit group size
      if (group.length <= this.config.maxSignalsPerFusion) {
        groups.push(group);
      } else {
        // Split large groups
        for (let i = 0; i < group.length; i += this.config.maxSignalsPerFusion) {
          groups.push(group.slice(i, i + this.config.maxSignalsPerFusion));
        }
      }
    }

    return groups;
  }

  /**
   * Depth-first search for connected component
   */
  private dfs(
    node: string,
    graph: Map<string, Set<string>>,
    visited: Set<string>
  ): string[] {
    visited.add(node);
    const component = [node];

    for (const neighbor of graph.get(node) || []) {
      if (!visited.has(neighbor)) {
        component.push(...this.dfs(neighbor, graph, visited));
      }
    }

    return component;
  }

  /**
   * Fuse a group of signals
   */
  private async fuseGroup(
    signals: NarrativeSignal[],
    correlations: CorrelationResult[]
  ): Promise<FusionResult> {
    // Find dominant signal (highest confidence)
    let dominantSignal = signals[0];
    for (const signal of signals) {
      if (signal.metadata.confidence > dominantSignal.metadata.confidence) {
        dominantSignal = signal;
      }
    }

    // Select fusion strategy
    let fusedSignal: NarrativeSignal;

    switch (this.config.fusionStrategy) {
      case 'weighted-average':
        fusedSignal = this.weightedAverageFusion(signals, dominantSignal);
        break;

      case 'max-coherence':
        fusedSignal = this.maxCoherenceFusion(signals, dominantSignal);
        break;

      case 'temporal-blend':
        fusedSignal = this.temporalBlendFusion(signals, dominantSignal);
        break;

      default:
        fusedSignal = this.weightedAverageFusion(signals, dominantSignal);
    }

    // Calculate fusion confidence
    const fusionConfidence = this.calculateFusionConfidence(signals, correlations);

    return {
      fusedSignal,
      sourceSignals: signals.map(s => s.id),
      fusionConfidence,
      dominantSignal: dominantSignal.id,
    };
  }

  /**
   * Weighted average fusion
   */
  private weightedAverageFusion(
    signals: NarrativeSignal[],
    dominant: NarrativeSignal
  ): NarrativeSignal {
    const weights = signals.map(s => s.metadata.confidence);
    const totalWeight = weights.reduce((sum, w) => sum + w, 0);

    // Normalize weights
    const normalizedWeights = weights.map(w => w / totalWeight);

    // Fuse grammar
    const fusedGrammar = this.fuseGrammars(
      signals.map(s => s.grammar),
      normalizedWeights,
      dominant.grammar
    );

    // Fuse narrative
    const fusedIntent = this.fuseIntents(
      signals.map(s => s.narrative.intent),
      normalizedWeights
    );

    // Create fused signal
    const fusedSignal: NarrativeSignal = {
      id: `fused-${dominant.id}-${signals.length}`,
      source: 'zone-fusion' as any,
      type: dominant.type,
      payload: dominant.payload,
      anchors: dominant.anchors || [],
      timestamp: new Date(),
      narrative: {
        ...dominant.narrative,
        intent: fusedIntent,
      },
      grammar: fusedGrammar,
      metadata: {
        ...dominant.metadata,
        confidence: weights.reduce((sum, w, i) => sum + w * signals[i].metadata.confidence, 0) / totalWeight,
        processingStage: 'correlated',
      },
    };

    return fusedSignal;
  }

  /**
   * Max coherence fusion (keep highest confidence signal, blend others)
   */
  private maxCoherenceFusion(
    signals: NarrativeSignal[],
    dominant: NarrativeSignal
  ): NarrativeSignal {
    // Use dominant signal as base
    const fusedSignal: NarrativeSignal = {
      ...dominant,
      id: `fused-${dominant.id}-${signals.length}`,
      source: 'zone-fusion' as any,
      timestamp: new Date(),
    };

    // Enhance with top elements from other signals
    for (const signal of signals) {
      if (signal.id === dominant.id) continue;

      // Merge sound design (keep unique elements)
      fusedSignal.grammar.soundDesign = [
        ...new Set([
          ...fusedSignal.grammar.soundDesign,
          ...signal.grammar.soundDesign.slice(0, 2), // Top 2 elements
        ]),
      ];

      // Blend volume layers (slight adjustment)
      fusedSignal.grammar.volumeLayers.background.level =
        fusedSignal.grammar.volumeLayers.background.level * 0.8 +
        signal.grammar.volumeLayers.background.level * 0.2;
    }

    return fusedSignal;
  }

  /**
   * Temporal blend fusion (smooth transition)
   */
  private temporalBlendFusion(
    signals: NarrativeSignal[],
    dominant: NarrativeSignal
  ): NarrativeSignal {
    // Sort signals by timestamp
    const sorted = [...signals].sort((a, b) =>
      a.timestamp.getTime() - b.timestamp.getTime()
    );

    // Use first signal as base
    const fusedSignal = { ...sorted[0] };
    fusedSignal.id = `fused-${dominant.id}-${signals.length}`;
    fusedSignal.source = 'zone-fusion' as any;

    // Blend narratives chronologically
    const intents = sorted.map(s => s.narrative.intent);
    fusedSignal.narrative.intent = intents.join(' → ');

    return fusedSignal;
  }

  /**
   * Fuse grammars with weights
   */
  private fuseGrammars(
    grammars: NarrativeGrammar[],
    weights: number[],
    dominant: NarrativeGrammar
  ): NarrativeGrammar {
    if (this.config.preserveDominantGrammar) {
      return dominant;
    }

    // Merge sound design
    const allSoundDesign = new Set<string>();
    for (let i = 0; i < grammars.length; i++) {
      for (const element of grammars[i].soundDesign) {
        if (weights[i] > 0.3) { // Only include from significant contributors
          allSoundDesign.add(element);
        }
      }
    }

    // Weighted average volume levels
    const bgLevel = grammars.reduce((sum, g, i) =>
      sum + g.volumeLayers.background.level * weights[i], 0
    );
    const mgLevel = grammars.reduce((sum, g, i) =>
      sum + g.volumeLayers.midground.level * weights[i], 0
    );
    const fgLevel = grammars.reduce((sum, g, i) =>
      sum + g.volumeLayers.foreground.level * weights[i], 0
    );

    // Merge exclude lists
    const allExclude = new Set<string>();
    for (const grammar of grammars) {
      for (const element of grammar.exclude) {
        allExclude.add(element);
      }
    }

    return {
      soundDesign: Array.from(allSoundDesign),
      volumeLayers: {
        background: {
          elements: dominant.volumeLayers.background.elements,
          level: bgLevel,
          density: dominant.volumeLayers.background.density,
        },
        midground: {
          elements: dominant.volumeLayers.midground.elements,
          level: mgLevel,
          density: dominant.volumeLayers.midground.density,
        },
        foreground: {
          elements: dominant.volumeLayers.foreground.elements,
          level: fgLevel,
          density: dominant.volumeLayers.foreground.density,
        },
      },
      spatial: dominant.spatial,
      narrative: this.fuseNarratives(grammars.map(g => g.narrative), weights),
      exclude: Array.from(allExclude),
    };
  }

  /**
   * Fuse intents with weights
   */
  private fuseIntents(intents: string[], weights: number[]): string {
    // Find most weighted intent
    let maxWeight = 0;
    let dominantIntent = intents[0];

    for (let i = 0; i < intents.length; i++) {
      if (weights[i] > maxWeight) {
        maxWeight = weights[i];
        dominantIntent = intents[i];
      }
    }

    return dominantIntent;
  }

  /**
   * Fuse narratives with weights
   */
  private fuseNarratives(narratives: string[], weights: number[]): string {
    // Combine narratives from significant contributors
    const combined: string[] = [];

    for (let i = 0; i < narratives.length; i++) {
      if (weights[i] > 0.3) {
        combined.push(narratives[i]);
      }
    }

    return combined.join(', ');
  }

  /**
   * Calculate fusion confidence
   */
  private calculateFusionConfidence(
    signals: NarrativeSignal[],
    correlations: CorrelationResult[]
  ): number {
    // Average signal confidence
    const avgSignalConfidence =
      signals.reduce((sum, s) => sum + s.metadata.confidence, 0) / signals.length;

    // Average correlation confidence for this group
    const signalIds = new Set(signals.map(s => s.id));
    const groupCorrelations = correlations.filter(c =>
      signalIds.has(c.signal1) && signalIds.has(c.signal2)
    );

    const avgCorrConfidence = groupCorrelations.length > 0
      ? groupCorrelations.reduce((sum, c) => sum + c.confidence, 0) / groupCorrelations.length
      : 0;

    // Weighted combination
    return avgSignalConfidence * 0.6 + avgCorrConfidence * 0.4;
  }
}

/**
 * Create zone fusion engine
 */
export function createZoneFusionEngine(
  config?: Partial<ZoneFusionConfig>
): ZoneFusionEngine {
  const defaultConfig: ZoneFusionConfig = {
    fusionStrategy: 'weighted-average',
    minCorrelationConfidence: 0.7,
    maxSignalsPerFusion: 5,
    preserveDominantGrammar: false,
  };

  return new ZoneFusionEngine({ ...defaultConfig, ...config });
}
