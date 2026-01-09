import { z } from 'zod';
import { config } from '../config';
import pino from 'pino';
import { ObsidianUriBuilder } from '../utils/obsidian-uri';
import { spawn } from 'child_process';

const logger = pino({ name: 'create-note-tool' });

// Input schema for the create_note tool
export const CreateNoteInputSchema = z.object({
  title: z.string().min(1).describe('Title of the note to create'),
  content: z.string().describe('Content of the note'),
  folder: z.string().optional().describe('Optional folder path within the vault'),
  tags: z.array(z.string()).optional().describe('Optional tags to add to the note'),
  append_to_daily: z.boolean().optional().default(false).describe('Append summary to daily note'),
  open_in_obsidian: z.boolean().optional().default(true).describe('Open the note in Obsidian after creation'),
  sources: z.array(z.string()).optional().describe('Source URIs or references to include'),
});

export type CreateNoteInput = z.infer<typeof CreateNoteInputSchema>;

export interface CreateNoteResult {
  content: Array<{
    type: string;
    text: string;
  }>;
  metadata?: {
    filePath?: string;
    obsidianUri?: string;
    dailyNoteUri?: string;
  };
}

export class CreateNoteTool {
  name = 'create_note';
  description = 'Create a new note in Obsidian with optional metadata and backlinks';
  inputSchema = CreateNoteInputSchema;
  
  private uriBuilder: ObsidianUriBuilder;
  
  constructor() {
    this.uriBuilder = new ObsidianUriBuilder(config.obsidian.vaultName);
  }
  
  getToolDefinition() {
    return {
      name: this.name,
      description: this.description,
      inputSchema: this.inputSchema,
    };
  }
  
  async execute(input: CreateNoteInput): Promise<CreateNoteResult> {
    try {
      logger.info({ input }, 'Creating Obsidian note');
      
      // Format the content with frontmatter if tags are provided
      let formattedContent = '';
      
      if (input.tags && input.tags.length > 0) {
        formattedContent += '---\n';
        formattedContent += `tags: [${input.tags.join(', ')}]\n`;
        formattedContent += `created: ${new Date().toISOString()}\n`;
        if (input.sources && input.sources.length > 0) {
          formattedContent += `sources:\n${input.sources.map(s => `  - ${s}`).join('\n')}\n`;
        }
        formattedContent += '---\n\n';
      }
      
      formattedContent += `# ${input.title}\n\n`;
      formattedContent += input.content;
      
      // Add sources section if provided
      if (input.sources && input.sources.length > 0) {
        formattedContent += '\n\n## Sources\n\n';
        input.sources.forEach((source, i) => {
          formattedContent += `${i + 1}. ${source}\n`;
        });
      }
      
      // Create the note path
      const fileName = this.sanitizeFileName(input.title);
      const filePath = input.folder ? `${input.folder}/${fileName}` : fileName;
      
      // Create the Obsidian URI
      const createUri = this.uriBuilder.create({
        path: filePath,
        content: formattedContent,
        silent: !input.open_in_obsidian,
      });
      
      // Execute the URI to create the note
      await this.executeUri(createUri);
      
      // Generate the open URI for the response
      const openUri = this.uriBuilder.open(filePath);
      
      // Handle daily note append if requested
      let dailyNoteUri: string | undefined;
      if (input.append_to_daily) {
        const dailySummary = this.createDailySummary(input.title, input.tags);
        dailyNoteUri = this.uriBuilder.daily(dailySummary);
        
        // Execute daily note append in background
        this.executeUri(dailyNoteUri).catch(err => 
          logger.error({ err }, 'Failed to append to daily note')
        );
      }
      
      return {
        content: [{
          type: 'text',
          text: `Note created successfully: ${input.title}`
        }],
        metadata: {
          filePath,
          obsidianUri: openUri,
          dailyNoteUri,
        },
      };
      
    } catch (error) {
      logger.error({ error }, 'Failed to create note');
      return {
        content: [{
          type: 'text',
          text: `Failed to create note: ${error instanceof Error ? error.message : 'Unknown error'}`
        }],
      };
    }
  }
  
  /**
   * Sanitize a title to be a valid file name
   */
  private sanitizeFileName(title: string): string {
    // Remove invalid characters for file names
    return title
      .replace(/[<>:"/\\|?*]/g, '')
      .replace(/\s+/g, ' ')
      .trim() + '.md';
  }
  
  /**
   * Create a summary for the daily note
   */
  private createDailySummary(title: string, tags?: string[]): string {
    const time = new Date().toLocaleTimeString();
    let summary = `\n### ${time} - Created Note: [[${title}]]\n`;
    
    if (tags && tags.length > 0) {
      summary += `Tags: ${tags.map(t => `#${t}`).join(' ')}\n`;
    }
    
    return summary;
  }
  
  /**
   * Execute an Obsidian URI
   */
  private async executeUri(uri: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const command = process.platform === 'darwin' ? 'open' : 
                     process.platform === 'win32' ? 'start' : 'xdg-open';
      
      const child = spawn(command, [uri], { shell: true });
      
      child.on('error', reject);
      child.on('exit', (code) => {
        if (code === 0) {
          resolve();
        } else {
          reject(new Error(`Failed to execute URI, exit code: ${code}`));
        }
      });
    });
  }
}