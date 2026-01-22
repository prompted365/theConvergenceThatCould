/**
 * InstructOrca Winch System - TypeScript/Node.js Interface
 * Harpoon-based data loader for Microsoft Orca AgentInstruct 1M dataset
 *
 * Location: /Volumes/T7 Shield/instructOrcaWorkBench/orca-agentinstruct-1M-v1/
 * Harpoon Manifest: docs/reference-docs/INSTRUCTORCA_HARPOON_MANIFEST.md
 *
 * Usage:
 *   import { OrcaWinch } from './instructorca-winch';
 *
 *   const winch = new OrcaWinch();
 *   const creative = await winch.pull('creative_content');
 *   const balanced = await winch.pullBalanced(1000);
 */

import { readFile, readdir } from 'fs/promises';
import { join } from 'path';
import { spawn } from 'child_process';

// ============================================================================
// TYPES
// ============================================================================

export type WinchCategory =
  | 'follow_up'
  | 'rag'
  | 'open_domain_qa'
  | 'text_modification'
  | 'text_extraction'
  | 'rc'
  | 'creative_content'
  | 'code_'
  | 'tool_use'
  | 'struct2text_flow'
  | 'mcq'
  | 'text_classification'
  | 'brain_teaser'
  | 'webagent_flow'
  | 'fs_cot_flow'
  | 'analytical_reasoning'
  | 'fermi';

export type StrikeProfile =
  | 'code'
  | 'reasoning'
  | 'knowledge'
  | 'conversation'
  | 'creativity'
  | 'text_processing'
  | 'structured'
  | 'agent';

export interface Message {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface Example {
  messages: string; // JSON-encoded Message[]
}

export interface ParsedMessages {
  system: string | null;
  user: string[];
  assistant: string[];
}

export interface WinchConfig {
  basePath?: string;
  pythonPath?: string;
  usePythonLoader?: boolean;
}

// ============================================================================
// CONSTANTS
// ============================================================================

const BASE_ANCHOR = '/Volumes/T7 Shield/instructOrcaWorkBench/orca-agentinstruct-1M-v1';

const WINCH_CATEGORIES: WinchCategory[] = [
  'follow_up',
  'rag',
  'open_domain_qa',
  'text_modification',
  'text_extraction',
  'rc',
  'creative_content',
  'code_',
  'tool_use',
  'struct2text_flow',
  'mcq',
  'text_classification',
  'brain_teaser',
  'webagent_flow',
  'fs_cot_flow',
  'analytical_reasoning',
  'fermi',
];

const STRIKE_PROFILES: Record<StrikeProfile, WinchCategory[]> = {
  code: ['code_', 'tool_use'],
  reasoning: ['fs_cot_flow', 'analytical_reasoning', 'fermi', 'brain_teaser'],
  knowledge: ['rag', 'open_domain_qa', 'rc'],
  conversation: ['follow_up'],
  creativity: ['creative_content'],
  text_processing: ['text_modification', 'text_extraction', 'text_classification'],
  structured: ['struct2text_flow', 'mcq'],
  agent: ['tool_use', 'webagent_flow'],
};

// ============================================================================
// ORCA WINCH CLASS
// ============================================================================

export class OrcaWinch {
  private basePath: string;
  private pythonPath: string;
  private usePythonLoader: boolean;

  constructor(config: WinchConfig = {}) {
    this.basePath = config.basePath || BASE_ANCHOR;
    this.pythonPath = config.pythonPath || 'python3';
    this.usePythonLoader = config.usePythonLoader ?? true;
  }

  // ==========================================================================
  // PULL METHODS (Winch Retrieval via Python)
  // ==========================================================================

  /**
   * Pull single category using Python loader.
   *
   * @param category - Category name
   * @param samples - Optional sample count
   * @returns Parsed examples
   */
  async pull(category: WinchCategory, samples?: number): Promise<Example[]> {
    if (!WINCH_CATEGORIES.includes(category)) {
      throw new Error(`Invalid category: ${category}`);
    }

    if (this.usePythonLoader) {
      return this.pullViaPython(category, samples);
    } else {
      throw new Error('Direct TypeScript parquet loading not implemented. Use usePythonLoader: true');
    }
  }

  /**
   * Pull multiple categories.
   *
   * @param categories - List of categories
   * @returns Combined examples
   */
  async pullMulti(categories: WinchCategory[]): Promise<Example[]> {
    const results = await Promise.all(categories.map((cat) => this.pull(cat)));
    return results.flat();
  }

  /**
   * Pull predefined strike profile.
   *
   * @param profileName - Profile name
   * @returns Combined examples
   */
  async pullProfile(profileName: StrikeProfile): Promise<Example[]> {
    const categories = STRIKE_PROFILES[profileName];
    if (!categories) {
      throw new Error(`Invalid profile: ${profileName}`);
    }

    return this.pullMulti(categories);
  }

  /**
   * Pull balanced samples across all categories.
   *
   * @param samplesPerCategory - Samples per category
   * @returns Balanced examples
   */
  async pullBalanced(samplesPerCategory: number = 1000): Promise<Example[]> {
    const results = await Promise.all(
      WINCH_CATEGORIES.map((cat) => this.pull(cat, samplesPerCategory))
    );

    return this.shuffle(results.flat());
  }

  // ==========================================================================
  // PYTHON INTEGRATION
  // ==========================================================================

  private async pullViaPython(category: string, samples?: number): Promise<Example[]> {
    const scriptPath = join(
      __dirname,
      '../python/instructorca-loader/instructorca_winch.py'
    );

    return new Promise((resolve, reject) => {
      const args = ['pull', '--category', category, '--output', '/tmp/orca_temp.parquet'];

      const pythonProcess = spawn(this.pythonPath, [scriptPath, ...args]);

      let stdout = '';
      let stderr = '';

      pythonProcess.stdout.on('data', (data) => {
        stdout += data.toString();
      });

      pythonProcess.stderr.on('data', (data) => {
        stderr += data.toString();
      });

      pythonProcess.on('close', async (code) => {
        if (code !== 0) {
          reject(new Error(`Python process exited with code ${code}\n${stderr}`));
          return;
        }

        try {
          // Load the parquet file (requires @duckdb/node-api or similar)
          // For now, we'll use a simple JSON conversion approach
          const jsonData = await this.convertParquetToJson('/tmp/orca_temp.parquet');

          let examples = jsonData;

          if (samples && samples < examples.length) {
            examples = this.shuffle(examples).slice(0, samples);
          }

          resolve(examples);
        } catch (error) {
          reject(error);
        }
      });
    });
  }

  private async convertParquetToJson(parquetPath: string): Promise<Example[]> {
    // This is a simplified version - in production, use a proper parquet library
    // like @duckdb/node-api or arrow.js

    // For now, use Python to convert
    return new Promise((resolve, reject) => {
      const pythonCode = `
import pandas as pd
import json
df = pd.read_parquet('${parquetPath}')
print(df.to_json(orient='records'))
      `;

      const pythonProcess = spawn(this.pythonPath, ['-c', pythonCode]);

      let stdout = '';
      let stderr = '';

      pythonProcess.stdout.on('data', (data) => {
        stdout += data.toString();
      });

      pythonProcess.stderr.on('data', (data) => {
        stderr += data.toString();
      });

      pythonProcess.on('close', (code) => {
        if (code !== 0) {
          reject(new Error(`Python conversion failed: ${stderr}`));
          return;
        }

        try {
          const data = JSON.parse(stdout);
          resolve(data);
        } catch (error) {
          reject(error);
        }
      });
    });
  }

  // ==========================================================================
  // PARSING & FORMATTING
  // ==========================================================================

  /**
   * Parse OpenAI message format.
   *
   * @param example - Dataset example
   * @returns Parsed messages
   */
  parseMessages(example: Example | string): ParsedMessages {
    const messagesStr = typeof example === 'string' ? example : example.messages;
    const messages: Message[] = JSON.parse(messagesStr);

    return {
      system: messages.find((m) => m.role === 'system')?.content || null,
      user: messages.filter((m) => m.role === 'user').map((m) => m.content),
      assistant: messages.filter((m) => m.role === 'assistant').map((m) => m.content),
    };
  }

  /**
   * Format for instruction fine-tuning.
   *
   * @param examples - Input examples
   * @returns Formatted instruction-response pairs
   */
  formatForTraining(examples: Example[]): { instruction: string; response: string }[] {
    return examples.map((example) => {
      const parsed = this.parseMessages(example);

      return {
        instruction: parsed.user[0] || '',
        response: parsed.assistant[0] || '',
      };
    });
  }

  // ==========================================================================
  // UTILITY METHODS
  // ==========================================================================

  private shuffle<T>(array: T[]): T[] {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  listCategories(): WinchCategory[] {
    return [...WINCH_CATEGORIES];
  }

  listProfiles(): Record<StrikeProfile, WinchCategory[]> {
    return { ...STRIKE_PROFILES };
  }

  getStats() {
    return {
      totalCategories: WINCH_CATEGORIES.length,
      totalExamples: 1_050_040,
      totalSizeGb: 2.27,
      categories: WINCH_CATEGORIES,
      profiles: Object.keys(STRIKE_PROFILES),
    };
  }
}

// ============================================================================
// CONVENIENCE FUNCTIONS
// ============================================================================

/**
 * Quick pull single category.
 */
export async function quickPull(
  category: WinchCategory,
  samples?: number
): Promise<Example[]> {
  const winch = new OrcaWinch();
  return winch.pull(category, samples);
}

/**
 * Quick pull strike profile.
 */
export async function quickProfile(profileName: StrikeProfile): Promise<Example[]> {
  const winch = new OrcaWinch();
  return winch.pullProfile(profileName);
}

/**
 * Quick balanced pull.
 */
export async function quickBalanced(samplesPerCategory: number = 1000): Promise<Example[]> {
  const winch = new OrcaWinch();
  return winch.pullBalanced(samplesPerCategory);
}

// ============================================================================
// EXAMPLE USAGE
// ============================================================================

/**
 * Example: Load creative content and format for training
 */
export async function exampleCreativeTraining() {
  const winch = new OrcaWinch();

  // Pull creative content
  const creative = await winch.pull('creative_content', 1000);

  // Format for training
  const formatted = winch.formatForTraining(creative);

  console.log('Sample instruction-response pair:');
  console.log('Instruction:', formatted[0].instruction);
  console.log('Response:', formatted[0].response);

  return formatted;
}

/**
 * Example: Load reasoning profile
 */
export async function exampleReasoningProfile() {
  const winch = new OrcaWinch();

  // Pull reasoning profile (fs_cot_flow, analytical_reasoning, fermi, brain_teaser)
  const reasoning = await winch.pullProfile('reasoning');

  console.log(`Loaded ${reasoning.length} reasoning examples`);

  // Parse a sample
  const sample = winch.parseMessages(reasoning[0]);
  console.log('System:', sample.system);
  console.log('User turns:', sample.user.length);
  console.log('Assistant turns:', sample.assistant.length);

  return reasoning;
}
