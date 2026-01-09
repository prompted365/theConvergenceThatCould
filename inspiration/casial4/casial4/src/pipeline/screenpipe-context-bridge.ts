/**
 * Screenpipe Context Bridge
 * Intelligently connects screen/audio activity to vault content
 * Because if it's on your screen, it's probably related to your work!
 */

import { EventEmitter } from 'events';
import sqlite3 from 'sqlite3';
import { QdrantClient } from '@qdrant/js-client-rest';
import { createHash } from 'crypto';
import pino from 'pino';
import { config } from '../config';
import path from 'path';
import { ObsidianUriBuilder } from '../utils/obsidian-uri';

interface ScreenpipeFrame {
  timestamp: string;
  text: string;
  app_name: string;
  window_name: string;
  audio_transcript?: string;
}

interface ContextualActivity {
  timestamp: string;
  type: 'screen' | 'audio' | 'combined';
  rawContent: string;
  app: string;
  window: string;
  detectedContext: {
    files: string[];
    concepts: string[];
    projects: string[];
    people: string[];
    codeBlocks: string[];
    urls: string[];
  };
  vaultConnections: {
    stronglyRelated: Array<{ file: string; score: number; reason: string }>;
    possiblyRelated: Array<{ file: string; score: number }>;
    activeProject?: string;
  };
}

export class ScreenpipeContextBridge extends EventEmitter {
  private screenpipeDb: string;
  private vaultPath: string;
  private screenpipeFolder: string;
  private qdrantClient: QdrantClient;
  private logger = pino({ name: 'screenpipe-bridge' });
  private uriBuilder: ObsidianUriBuilder;
  private processingInterval?: NodeJS.Timeout;
  private lastProcessedTimestamp: string;
  
  // Context awareness
  private recentFiles: Map<string, number> = new Map(); // file -> access count
  private activeContextWindow = 15 * 60 * 1000; // 15 minutes
  
  constructor(vaultPath: string, screenpipeDbPath?: string) {
    super();
    this.vaultPath = vaultPath;
    this.screenpipeFolder = path.join(vaultPath, '_screenpipe');
    this.screenpipeDb = screenpipeDbPath || path.join(
      process.env.HOME!,
      '.screenpipe',
      'data.db'
    );
    
    this.qdrantClient = new QdrantClient({
      url: config.qdrant.url,
      apiKey: config.qdrant.apiKey,
    });
    
    this.uriBuilder = new ObsidianUriBuilder(config.obsidian.vaultName);
    this.lastProcessedTimestamp = new Date().toISOString();
  }
  
  async start(intervalMinutes: number = 5) {
    this.logger.info('🖥️ Starting Screenpipe context bridge');
    
    // Ensure screenpipe folder exists
    const { mkdir } = await import('fs/promises');
    await mkdir(this.screenpipeFolder, { recursive: true });
    
    // Initial processing
    await this.processRecentActivity();
    
    // Set up interval processing
    this.processingInterval = setInterval(
      () => this.processRecentActivity(),
      intervalMinutes * 60 * 1000
    );
    
    this.emit('started');
  }
  
  async processRecentActivity() {
    try {
      const frames = await this.queryRecentFrames();
      if (frames.length === 0) return;
      
      this.logger.info(`📸 Processing ${frames.length} screenpipe frames`);
      
      // Group frames by time window for context
      const activityWindows = this.groupFramesByContext(frames);
      
      for (const window of activityWindows) {
        const analysis = await this.analyzeActivityWindow(window);
        
        if (analysis.vaultConnections.stronglyRelated.length > 0) {
          // This activity is definitely related to vault content
          await this.createContextualNote(analysis);
          await this.updateRelatedDocuments(analysis);
        } else if (analysis.detectedContext.concepts.length > 2) {
          // Significant activity worth capturing
          await this.createActivityLog(analysis);
        }
      }
      
      // Update last processed timestamp
      this.lastProcessedTimestamp = frames[frames.length - 1].timestamp;
      
    } catch (error) {
      this.logger.error({ error }, 'Failed to process screenpipe activity');
    }
  }
  
  private async queryRecentFrames(): Promise<ScreenpipeFrame[]> {
    return new Promise((resolve, reject) => {
      const db = new sqlite3.Database(this.screenpipeDb, sqlite3.OPEN_READONLY);
      
      const query = `
        SELECT 
          f.timestamp,
          o.text,
          o.app_name,
          o.window_name,
          a.transcription as audio_transcript
        FROM frames f
        LEFT JOIN ocr_text o ON f.id = o.frame_id
        LEFT JOIN audio_transcriptions a ON 
          a.timestamp BETWEEN datetime(f.timestamp, '-30 seconds') 
          AND datetime(f.timestamp, '+30 seconds')
        WHERE f.timestamp > ?
        AND (o.text IS NOT NULL OR a.transcription IS NOT NULL)
        ORDER BY f.timestamp ASC
        LIMIT 1000
      `;
      
      db.all(query, [this.lastProcessedTimestamp], (err, rows: any[]) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows as ScreenpipeFrame[]);
        }
        db.close();
      });
    });
  }
  
  private groupFramesByContext(frames: ScreenpipeFrame[]): ScreenpipeFrame[][] {
    const windows: ScreenpipeFrame[][] = [];
    let currentWindow: ScreenpipeFrame[] = [];
    let lastTimestamp = new Date(frames[0]?.timestamp || 0).getTime();
    
    for (const frame of frames) {
      const timestamp = new Date(frame.timestamp).getTime();
      
      // New window if gap > 1 minute or app change
      if (timestamp - lastTimestamp > 60000 || 
          (currentWindow.length > 0 && 
           frame.app_name !== currentWindow[currentWindow.length - 1].app_name)) {
        if (currentWindow.length > 0) {
          windows.push(currentWindow);
        }
        currentWindow = [frame];
      } else {
        currentWindow.push(frame);
      }
      
      lastTimestamp = timestamp;
    }
    
    if (currentWindow.length > 0) {
      windows.push(currentWindow);
    }
    
    return windows;
  }
  
  private async analyzeActivityWindow(frames: ScreenpipeFrame[]): Promise<ContextualActivity> {
    // Combine all text and audio
    const combinedText = frames
      .map(f => `${f.text || ''} ${f.audio_transcript || ''}`)
      .join(' ');
    
    const appName = frames[0].app_name;
    const windowName = frames[0].window_name;
    
    // Extract context clues
    const detectedContext = this.extractContextClues(combinedText, windowName);
    
    // Use Qwen3 to understand the activity deeply
    const deepAnalysis = await this.qwen3AnalyzeActivity(
      combinedText,
      appName,
      windowName,
      detectedContext
    );
    
    // Find vault connections with high confidence
    const vaultConnections = await this.findVaultConnections(
      deepAnalysis,
      detectedContext
    );
    
    return {
      timestamp: frames[0].timestamp,
      type: frames.some(f => f.audio_transcript) ? 'combined' : 'screen',
      rawContent: combinedText,
      app: appName,
      window: windowName,
      detectedContext,
      vaultConnections
    };
  }
  
  private extractContextClues(text: string, windowName: string) {
    const context = {
      files: [] as string[],
      concepts: [] as string[],
      projects: [] as string[],
      people: [] as string[],
      codeBlocks: [] as string[],
      urls: [] as string[]
    };
    
    // Extract file names (common patterns)
    const filePatterns = [
      /([a-zA-Z0-9_-]+\.(md|ts|js|py|yaml|json|css|html))/g,
      /\[\[([^\]]+)\]\]/g, // Obsidian links
      /`([^`]+\.[a-zA-Z]+)`/g // Code mentions
    ];
    
    for (const pattern of filePatterns) {
      const matches = text.matchAll(pattern);
      for (const match of matches) {
        context.files.push(match[1]);
      }
    }
    
    // Extract code blocks
    const codeMatches = text.matchAll(/```[a-zA-Z]*\n([^`]+)\n```/g);
    for (const match of codeMatches) {
      context.codeBlocks.push(match[1]);
    }
    
    // Extract URLs
    const urlMatches = text.matchAll(/https?:\/\/[^\s]+/g);
    for (const match of urlMatches) {
      context.urls.push(match[0]);
    }
    
    // Extract from window title (often contains project/file info)
    if (windowName) {
      const windowFiles = windowName.match(/([a-zA-Z0-9_-]+\.[a-zA-Z]+)/g);
      if (windowFiles) {
        context.files.push(...windowFiles);
      }
    }
    
    return context;
  }
  
  private async qwen3AnalyzeActivity(
    text: string,
    app: string,
    window: string,
    context: any
  ): Promise<any> {
    const prompt = `Analyze this screen/audio activity in the context of a knowledge worker's vault.

App: ${app}
Window: ${window}
Detected files: ${context.files.join(', ')}
Text sample: ${text.substring(0, 2000)}

This is from the user's screen, so it's almost certainly related to their current work.

Extract:
1. Main concepts and topics being worked on
2. Project or task context
3. Key technical terms or frameworks
4. People mentioned or communicated with
5. The type of work (coding, writing, researching, debugging, planning)
6. Likely vault documents this relates to

Consider that file names on screen often match vault documents.
Be specific about connections - this is the user's actual work context.

Return JSON with your analysis.`;

    try {
      const response = await this.callQwen3(prompt, 0.3);
      return JSON.parse(response);
    } catch (error) {
      this.logger.error({ error }, 'Qwen3 analysis failed');
      return {};
    }
  }
  
  private async findVaultConnections(analysis: any, context: any) {
    const connections = {
      stronglyRelated: [] as any[],
      possiblyRelated: [] as any[],
      activeProject: undefined as string | undefined
    };
    
    // Direct file matches are strongly related
    for (const file of context.files) {
      const vaultFile = await this.findFileInVault(file);
      if (vaultFile) {
        connections.stronglyRelated.push({
          file: vaultFile,
          score: 0.95,
          reason: 'Direct file reference on screen'
        });
      }
    }
    
    // Semantic search for concepts
    if (analysis.concepts && analysis.concepts.length > 0) {
      const searchQuery = analysis.concepts.join(' ');
      const semanticMatches = await this.semanticSearchVault(searchQuery, 10);
      
      for (const match of semanticMatches) {
        if (match.score > 0.8) {
          connections.stronglyRelated.push({
            file: match.file,
            score: match.score,
            reason: `High semantic match: ${analysis.concepts.join(', ')}`
          });
        } else if (match.score > 0.6) {
          connections.possiblyRelated.push({
            file: match.file,
            score: match.score
          });
        }
      }
    }
    
    // Detect active project
    if (analysis.project) {
      connections.activeProject = analysis.project;
    }
    
    return connections;
  }
  
  private async createContextualNote(activity: ContextualActivity) {
    const timestamp = new Date(activity.timestamp);
    const dateStr = timestamp.toISOString().split('T')[0];
    const timeStr = timestamp.toTimeString().split(' ')[0].replace(/:/g, '-');
    
    const filename = `${dateStr}_${timeStr}_${activity.app.toLowerCase()}.md`;
    const filepath = path.join(this.screenpipeFolder, filename);
    
    // Build the note content
    let content = `---
timestamp: ${activity.timestamp}
type: screenpipe-context
app: ${activity.app}
window: ${activity.window}
context_type: ${activity.type}
auto_linked: true
confidence: high
related_files: [${activity.vaultConnections.stronglyRelated.map(r => r.file).join(', ')}]
`;
    
    if (activity.vaultConnections.activeProject) {
      content += `project: ${activity.vaultConnections.activeProject}\n`;
    }
    
    content += `---

# Context Capture: ${activity.app}

## Activity Summary
Captured ${activity.type} activity showing work on: **${activity.detectedContext.concepts.join(', ')}**

## Related Vault Content
`;
    
    // Add links to strongly related files
    for (const related of activity.vaultConnections.stronglyRelated) {
      content += `- [[${related.file.replace('.md', '')}]] - ${related.reason} (${(related.score * 100).toFixed(0)}% match)\n`;
    }
    
    if (activity.detectedContext.files.length > 0) {
      content += `\n## Files Detected on Screen\n`;
      for (const file of activity.detectedContext.files) {
        content += `- \`${file}\`\n`;
      }
    }
    
    if (activity.detectedContext.codeBlocks.length > 0) {
      content += `\n## Code Context\n`;
      for (const code of activity.detectedContext.codeBlocks) {
        content += `\`\`\`\n${code}\n\`\`\`\n\n`;
      }
    }
    
    if (activity.detectedContext.urls.length > 0) {
      content += `\n## Resources\n`;
      for (const url of activity.detectedContext.urls) {
        content += `- ${url}\n`;
      }
    }
    
    content += `\n## Raw Activity\n<details>\n<summary>Click to expand</summary>\n\n${activity.rawContent}\n</details>`;
    
    // Write the file
    const { writeFile } = await import('fs/promises');
    await writeFile(filepath, content);
    
    this.logger.info({ 
      file: filename,
      relatedFiles: activity.vaultConnections.stronglyRelated.length 
    }, '📝 Created contextual screenpipe note');
    
    this.emit('note:created', { path: filepath, activity });
  }
  
  private async updateRelatedDocuments(activity: ContextualActivity) {
    // Add context references to strongly related documents
    for (const related of activity.vaultConnections.stronglyRelated) {
      await this.addScreenpipeContext(related.file, activity);
    }
  }
  
  private async addScreenpipeContext(vaultFile: string, activity: ContextualActivity) {
    try {
      const fullPath = path.join(this.vaultPath, vaultFile);
      const { readFile, writeFile } = await import('fs/promises');
      
      let content = await readFile(fullPath, 'utf-8');
      
      // Check if screenpipe context section exists
      if (!content.includes('## Screenpipe Context')) {
        content += '\n\n## Screenpipe Context\n\n';
      }
      
      // Add context entry
      const timestamp = new Date(activity.timestamp);
      const contextEntry = `- ${timestamp.toLocaleString()} - ${activity.app}: ${activity.detectedContext.concepts.slice(0, 3).join(', ')}\n`;
      
      content = content.replace(
        /## Screenpipe Context\n+/,
        `## Screenpipe Context\n\n${contextEntry}`
      );
      
      await writeFile(fullPath, content);
      
    } catch (error) {
      this.logger.error({ error, file: vaultFile }, 'Failed to update document with screenpipe context');
    }
  }
  
  private async createActivityLog(activity: ContextualActivity) {
    // For less connected activity, create simple logs
    const timestamp = new Date(activity.timestamp);
    const dateStr = timestamp.toISOString().split('T')[0];
    const logFile = path.join(this.screenpipeFolder, `activity-log-${dateStr}.md`);
    
    const logEntry = `\n### ${timestamp.toLocaleTimeString()} - ${activity.app}
- **Concepts**: ${activity.detectedContext.concepts.join(', ')}
- **Type**: ${activity.type}
- **Files**: ${activity.detectedContext.files.join(', ') || 'none detected'}

---\n`;
    
    const { appendFile } = await import('fs/promises');
    await appendFile(logFile, logEntry);
  }
  
  private async findFileInVault(filename: string): Promise<string | null> {
    // Search for file in vault
    const { readdir } = await import('fs/promises');
    
    async function searchDir(dir: string): Promise<string | null> {
      const entries = await readdir(dir, { withFileTypes: true });
      
      for (const entry of entries) {
        if (entry.isDirectory() && !entry.name.startsWith('.')) {
          const found = await searchDir(path.join(dir, entry.name));
          if (found) return found;
        } else if (entry.name === filename || entry.name === `${filename}.md`) {
          return path.relative(this.vaultPath, path.join(dir, entry.name));
        }
      }
      
      return null;
    }
    
    return searchDir(this.vaultPath);
  }
  
  private async semanticSearchVault(query: string, limit: number): Promise<any[]> {
    // Use existing semantic search
    try {
      const results = await this.qdrantClient.search(config.qdrant.collectionName, {
        vector: await this.generateEmbedding(query),
        limit,
        with_payload: true
      });
      
      return results.map((r: any) => ({
        file: r.payload.filePath,
        score: r.score
      }));
    } catch (error) {
      this.logger.error({ error }, 'Semantic search failed');
      return [];
    }
  }
  
  private async generateEmbedding(text: string): Promise<number[]> {
    // Generate embedding using Qwen3
    // ... implementation
    return [];
  }
  
  private async callQwen3(prompt: string, temperature: number = 0.5): Promise<string> {
    // Call Qwen3 via Ollama
    // ... implementation
    return '{}';
  }
  
  async stop() {
    if (this.processingInterval) {
      clearInterval(this.processingInterval);
    }
    this.emit('stopped');
  }
}

export default ScreenpipeContextBridge;