/**
 * Zone-Specific Crossfades
 *
 * Defines crossfade behaviors for transitions between narrative zones
 * Each zone pair has custom crossfade curve and duration
 *
 * ZONES: OPENER → WASTELAND → MODERN_WORLD → RESOLUTION
 */

import { ZoneType } from '../types';

export interface ZoneCrossfadeSpec {
  fromZone: ZoneType;
  toZone: ZoneType;
  duration: number;                    // Crossfade duration (seconds)
  curve: CrossfadeCurveType;
  parameters: Record<string, number>;  // Curve-specific parameters
  narrative: string;                   // What this transition means
}

export type CrossfadeCurveType =
  | 'linear'           // Simple linear fade
  | 'exponential'      // Exponential decay/growth
  | 'equal-power'      // Constant perceived loudness
  | 'logarithmic'      // Logarithmic curve
  | 's-curve'          // Smooth S-shaped curve
  | 'dramatic-cut';    // Quick fade (0.5s) for narrative impact

/**
 * Zone Crossfade Matrix
 * Defines all possible zone transitions
 */
export const ZONE_CROSSFADE_MATRIX: Record<string, ZoneCrossfadeSpec> = {
  // OPENER → *
  'OPENER→WASTELAND': {
    fromZone: ZoneType.OPENER,
    toZone: ZoneType.WASTELAND,
    duration: 3.0,
    curve: 'exponential',
    parameters: { decay: 0.8 },
    narrative: 'Journey begins → harsh reality unfolds',
  },
  'OPENER→MODERN_WORLD': {
    fromZone: ZoneType.OPENER,
    toZone: ZoneType.MODERN_WORLD,
    duration: 2.5,
    curve: 's-curve',
    parameters: { smoothness: 0.7 },
    narrative: 'Journey begins → thrust into civilization',
  },
  'OPENER→RESOLUTION': {
    fromZone: ZoneType.OPENER,
    toZone: ZoneType.RESOLUTION,
    duration: 4.0,
    curve: 'exponential',
    parameters: { decay: 0.9 },
    narrative: 'Journey begins → dissolution into emergence',
  },

  // WASTELAND → *
  'WASTELAND→OPENER': {
    fromZone: ZoneType.WASTELAND,
    toZone: ZoneType.OPENER,
    duration: 2.0,
    curve: 'dramatic-cut',
    parameters: {},
    narrative: 'Return from desolation → fresh start',
  },
  'WASTELAND→MODERN_WORLD': {
    fromZone: ZoneType.WASTELAND,
    toZone: ZoneType.MODERN_WORLD,
    duration: 3.5,
    curve: 'exponential',
    parameters: { decay: 0.7 },
    narrative: 'Emptiness → noise and structure',
  },
  'WASTELAND→RESOLUTION': {
    fromZone: ZoneType.WASTELAND,
    toZone: ZoneType.RESOLUTION,
    duration: 5.0,
    curve: 'equal-power',
    parameters: {},
    narrative: 'Barren land → life reclaims',
  },

  // MODERN_WORLD → *
  'MODERN_WORLD→OPENER': {
    fromZone: ZoneType.MODERN_WORLD,
    toZone: ZoneType.OPENER,
    duration: 2.5,
    curve: 's-curve',
    parameters: { smoothness: 0.6 },
    narrative: 'Escape civilization → new beginning',
  },
  'MODERN_WORLD→WASTELAND': {
    fromZone: ZoneType.MODERN_WORLD,
    toZone: ZoneType.WASTELAND,
    duration: 4.0,
    curve: 'logarithmic',
    parameters: { base: 0.5 },
    narrative: 'Collapse of structure → emptiness',
  },
  'MODERN_WORLD→RESOLUTION': {
    fromZone: ZoneType.MODERN_WORLD,
    toZone: ZoneType.RESOLUTION,
    duration: 6.0,
    curve: 'equal-power',
    parameters: {},
    narrative: 'Dissolution of human world → natural emergence',
  },

  // RESOLUTION → *
  'RESOLUTION→OPENER': {
    fromZone: ZoneType.RESOLUTION,
    toZone: ZoneType.OPENER,
    duration: 3.0,
    curve: 'exponential',
    parameters: { decay: 0.85 },
    narrative: 'Return from transcendence → grounded beginning',
  },
  'RESOLUTION→WASTELAND': {
    fromZone: ZoneType.RESOLUTION,
    toZone: ZoneType.WASTELAND,
    duration: 3.5,
    curve: 's-curve',
    parameters: { smoothness: 0.5 },
    narrative: 'Life recedes → barren silence',
  },
  'RESOLUTION→MODERN_WORLD': {
    fromZone: ZoneType.RESOLUTION,
    toZone: ZoneType.MODERN_WORLD,
    duration: 5.0,
    curve: 'dramatic-cut',
    parameters: {},
    narrative: 'Natural world → abrupt human intrusion',
  },
};

/**
 * Zone Crossfade Engine
 * Applies zone-specific crossfades to audio buffers
 */
export class ZoneCrossfadeEngine {
  /**
   * Get crossfade spec for zone transition
   */
  getCrossfadeSpec(fromZone: ZoneType, toZone: ZoneType): ZoneCrossfadeSpec {
    const key = `${fromZone}→${toZone}`;

    if (ZONE_CROSSFADE_MATRIX[key]) {
      return ZONE_CROSSFADE_MATRIX[key];
    }

    // Default fallback
    return {
      fromZone,
      toZone,
      duration: 3.0,
      curve: 'equal-power',
      parameters: {},
      narrative: `Transition from ${fromZone} to ${toZone}`,
    };
  }

  /**
   * Apply crossfade between two audio buffers
   */
  applyCrossfade(
    fromBuffer: Float32Array[],
    toBuffer: Float32Array[],
    fromZone: ZoneType,
    toZone: ZoneType,
    sampleRate: number
  ): Float32Array[] {
    const spec = this.getCrossfadeSpec(fromZone, toZone);
    const crossfadeSamples = Math.floor(spec.duration * sampleRate);

    console.log(`\n🔀 Applying ${spec.curve} crossfade: ${fromZone} → ${toZone}`);
    console.log(`   Duration: ${spec.duration}s (${crossfadeSamples} samples)`);
    console.log(`   Narrative: ${spec.narrative}`);

    // Generate crossfade curves
    const fromCurve = this.generateCurve(spec.curve, crossfadeSamples, spec.parameters, 'out');
    const toCurve = this.generateCurve(spec.curve, crossfadeSamples, spec.parameters, 'in');

    // Ensure buffers have same channel count
    const channels = Math.min(fromBuffer.length, toBuffer.length);

    const crossfadedBuffer: Float32Array[] = [];

    for (let ch = 0; ch < channels; ch++) {
      const from = fromBuffer[ch];
      const to = toBuffer[ch];

      // Crossfade region starts at end of fromBuffer
      const fromStart = Math.max(0, from.length - crossfadeSamples);
      const outputLength = from.length + to.length - crossfadeSamples;

      const output = new Float32Array(outputLength);

      // Copy pre-crossfade from fromBuffer
      for (let i = 0; i < fromStart; i++) {
        output[i] = from[i];
      }

      // Apply crossfade
      for (let i = 0; i < crossfadeSamples; i++) {
        const fromIdx = fromStart + i;
        const toIdx = i;

        const fromSample = fromIdx < from.length ? from[fromIdx] : 0;
        const toSample = toIdx < to.length ? to[toIdx] : 0;

        output[fromStart + i] = fromSample * fromCurve[i] + toSample * toCurve[i];
      }

      // Copy post-crossfade from toBuffer
      const postCrossfadeStart = fromStart + crossfadeSamples;
      const toPostCrossfadeStart = crossfadeSamples;

      for (let i = 0; i < to.length - toPostCrossfadeStart; i++) {
        output[postCrossfadeStart + i] = to[toPostCrossfadeStart + i];
      }

      crossfadedBuffer.push(output);
    }

    console.log(`✓ Crossfade applied: ${crossfadedBuffer[0].length} samples\n`);

    return crossfadedBuffer;
  }

  /**
   * Generate crossfade curve
   */
  private generateCurve(
    curveType: CrossfadeCurveType,
    numSamples: number,
    parameters: Record<string, number>,
    direction: 'in' | 'out'
  ): Float32Array {
    const curve = new Float32Array(numSamples);

    switch (curveType) {
      case 'linear':
        for (let i = 0; i < numSamples; i++) {
          const t = i / (numSamples - 1);
          curve[i] = direction === 'in' ? t : 1 - t;
        }
        break;

      case 'exponential':
        const decay = parameters.decay || 0.8;
        for (let i = 0; i < numSamples; i++) {
          const t = i / (numSamples - 1);
          curve[i] = direction === 'in'
            ? Math.pow(t, decay)
            : Math.pow(1 - t, decay);
        }
        break;

      case 'equal-power':
        // Constant power crossfade (sqrt curves)
        for (let i = 0; i < numSamples; i++) {
          const t = i / (numSamples - 1);
          const angle = t * (Math.PI / 2);
          curve[i] = direction === 'in'
            ? Math.sin(angle)
            : Math.cos(angle);
        }
        break;

      case 'logarithmic':
        const base = parameters.base || 0.5;
        for (let i = 0; i < numSamples; i++) {
          const t = i / (numSamples - 1);
          const logT = Math.log(1 + t * (Math.E - 1)) / Math.log(Math.E);
          curve[i] = direction === 'in'
            ? logT * (1 - base) + base
            : (1 - logT) * (1 - base) + base;
        }
        break;

      case 's-curve':
        const smoothness = parameters.smoothness || 0.7;
        for (let i = 0; i < numSamples; i++) {
          const t = i / (numSamples - 1);
          // Smoothstep function
          const smooth = t * t * (3 - 2 * t);
          const blended = smooth * smoothness + t * (1 - smoothness);
          curve[i] = direction === 'in' ? blended : 1 - blended;
        }
        break;

      case 'dramatic-cut':
        // Very short fade (first 10% of duration)
        const cutoff = Math.floor(numSamples * 0.1);
        for (let i = 0; i < numSamples; i++) {
          if (i < cutoff) {
            const t = i / cutoff;
            curve[i] = direction === 'in' ? t : 1 - t;
          } else {
            curve[i] = direction === 'in' ? 1 : 0;
          }
        }
        break;

      default:
        // Fallback to linear
        for (let i = 0; i < numSamples; i++) {
          const t = i / (numSamples - 1);
          curve[i] = direction === 'in' ? t : 1 - t;
        }
    }

    return curve;
  }

  /**
   * Batch apply crossfades to sequence of audio segments
   */
  batchCrossfade(
    segments: Array<{ buffer: Float32Array[]; zone: ZoneType }>,
    sampleRate: number
  ): Float32Array[] {
    if (segments.length === 0) {
      return [];
    }

    if (segments.length === 1) {
      return segments[0].buffer;
    }

    console.log(`\n🔀 Batch crossfading ${segments.length} segments...`);

    let result = segments[0].buffer;

    for (let i = 1; i < segments.length; i++) {
      const fromZone = segments[i - 1].zone;
      const toZone = segments[i].zone;

      result = this.applyCrossfade(
        result,
        segments[i].buffer,
        fromZone,
        toZone,
        sampleRate
      );
    }

    console.log(`✓ Batch crossfade complete\n`);

    return result;
  }

  /**
   * Get all crossfade specs for a zone
   */
  getZoneCrossfades(zone: ZoneType): ZoneCrossfadeSpec[] {
    return Object.values(ZONE_CROSSFADE_MATRIX).filter(
      spec => spec.fromZone === zone
    );
  }

  /**
   * Print crossfade matrix
   */
  printMatrix(): void {
    console.log('\n🔀 Zone Crossfade Matrix');
    console.log('='.repeat(80));

    const zones = [ZoneType.OPENER, ZoneType.WASTELAND, ZoneType.MODERN_WORLD, ZoneType.RESOLUTION];

    for (const fromZone of zones) {
      console.log(`\n${fromZone} →`);

      for (const toZone of zones) {
        if (fromZone === toZone) continue;

        const spec = this.getCrossfadeSpec(fromZone, toZone);
        console.log(`  → ${toZone}: ${spec.curve} (${spec.duration}s)`);
        console.log(`     "${spec.narrative}"`);
      }
    }

    console.log('\n' + '='.repeat(80) + '\n');
  }
}

/**
 * Create zone crossfade engine
 */
export function createZoneCrossfadeEngine(): ZoneCrossfadeEngine {
  return new ZoneCrossfadeEngine();
}
