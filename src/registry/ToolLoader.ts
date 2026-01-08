import { exec } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import { ToolManifest, StageContext, ExecutionResult } from './types';

const execAsync = promisify(exec);

/**
 * ToolLoader - Dynamic tool loading and execution
 */
export class ToolLoader {
  private toolsBasePath: string;

  constructor(toolsBasePath?: string) {
    this.toolsBasePath = toolsBasePath || path.join(process.cwd(), 'tools');
  }

  /**
   * Execute a tool via CLI interface
   */
  async executeCLI(
    manifest: ToolManifest,
    context: StageContext
  ): Promise<ExecutionResult> {
    const startTime = Date.now();

    try {
      if (!manifest.interfaces.cli) {
        throw new Error(`Tool ${manifest.id} does not support CLI interface`);
      }

      // Build command with variable substitution
      let command = context.config.command || manifest.interfaces.cli.command;

      // Replace template variables
      command = this.replaceVariables(command, context);

      console.log(`[ToolLoader] Executing CLI: ${command}`);

      // Execute command
      const { stdout, stderr } = await execAsync(command, {
        cwd: path.join(this.toolsBasePath, manifest.runtime.language, manifest.id),
        env: { ...process.env }
      });

      if (stderr && !stderr.includes('warning')) {
        console.warn(`[ToolLoader] stderr: ${stderr}`);
      }

      return {
        success: true,
        stageId: context.stageId,
        outputs: this.parseOutputs(stdout, context),
        duration: Date.now() - startTime,
        metadata: {
          stdout: stdout.trim(),
          stderr: stderr.trim()
        }
      };
    } catch (error) {
      return {
        success: false,
        stageId: context.stageId,
        outputs: {},
        duration: Date.now() - startTime,
        error: error as Error
      };
    }
  }

  /**
   * Execute a tool via Python interface
   */
  async executePython(
    manifest: ToolManifest,
    context: StageContext
  ): Promise<ExecutionResult> {
    const startTime = Date.now();

    try {
      if (!manifest.interfaces.python) {
        throw new Error(`Tool ${manifest.id} does not support Python interface`);
      }

      // For Python, we'll generate a wrapper script
      const action = context.config.action || 'process';
      const toolPath = path.join(this.toolsBasePath, 'python', manifest.id);

      // Build Python command
      const pythonScript = this.generatePythonWrapper(manifest, context, action);
      const command = `cd ${toolPath} && python3 -c "${pythonScript}"`;

      console.log(`[ToolLoader] Executing Python: ${manifest.interfaces.python.module}.${action}`);

      const { stdout, stderr } = await execAsync(command);

      if (stderr && !stderr.includes('warning')) {
        console.warn(`[ToolLoader] stderr: ${stderr}`);
      }

      return {
        success: true,
        stageId: context.stageId,
        outputs: JSON.parse(stdout.trim()),
        duration: Date.now() - startTime
      };
    } catch (error) {
      return {
        success: false,
        stageId: context.stageId,
        outputs: {},
        duration: Date.now() - startTime,
        error: error as Error
      };
    }
  }

  /**
   * Execute a tool via TypeScript interface
   */
  async executeTypeScript(
    manifest: ToolManifest,
    context: StageContext
  ): Promise<ExecutionResult> {
    const startTime = Date.now();

    try {
      if (!manifest.interfaces.typescript) {
        throw new Error(`Tool ${manifest.id} does not support TypeScript interface`);
      }

      // Dynamic import of TypeScript module
      const modulePath = path.join(this.toolsBasePath, 'typescript', manifest.id, manifest.interfaces.typescript.module);
      const module = await import(modulePath);

      const action = context.config.action;
      if (!action || typeof module[action] !== 'function') {
        throw new Error(`Action ${action} not found in ${manifest.id}`);
      }

      // Execute action
      const result = await module[action](context.inputs, context.config);

      return {
        success: true,
        stageId: context.stageId,
        outputs: result,
        duration: Date.now() - startTime
      };
    } catch (error) {
      return {
        success: false,
        stageId: context.stageId,
        outputs: {},
        duration: Date.now() - startTime,
        error: error as Error
      };
    }
  }

  /**
   * Replace template variables in command strings
   */
  private replaceVariables(template: string, context: StageContext): string {
    let result = template;

    // Replace {{stage.input.*}}
    for (const [key, value] of Object.entries(context.inputs)) {
      result = result.replace(new RegExp(`{{stage\\.input\\.${key}}}`, 'g'), String(value));
    }

    // Replace {{stage.output.*}}
    for (const [key, value] of Object.entries(context.outputs)) {
      result = result.replace(new RegExp(`{{stage\\.output\\.${key}}}`, 'g'), String(value));
    }

    // Replace {{pipeline.params.*}}
    for (const [key, value] of Object.entries(context.pipelineParams)) {
      result = result.replace(new RegExp(`{{pipeline\\.params\\.${key}}}`, 'g'), String(value));
    }

    return result;
  }

  /**
   * Parse outputs from command execution
   */
  private parseOutputs(stdout: string, context: StageContext): Record<string, any> {
    // If outputs are defined in context, use them
    if (context.outputs && Object.keys(context.outputs).length > 0) {
      return context.outputs;
    }

    // Try to parse as JSON
    try {
      return JSON.parse(stdout);
    } catch {
      // Return raw stdout
      return { stdout: stdout.trim() };
    }
  }

  /**
   * Generate Python wrapper script
   */
  private generatePythonWrapper(
    manifest: ToolManifest,
    context: StageContext,
    action: string
  ): string {
    const inputsJson = JSON.stringify(context.inputs).replace(/"/g, '\\"');
    const configJson = JSON.stringify(context.config).replace(/"/g, '\\"');

    return `
import json
from ${manifest.interfaces.python!.module} import ${action}

inputs = json.loads("${inputsJson}")
config = json.loads("${configJson}")

result = ${action}(inputs, config)
print(json.dumps(result))
`.trim();
  }

  /**
   * Execute tool using appropriate interface
   */
  async execute(
    manifest: ToolManifest,
    context: StageContext,
    interfaceType?: string
  ): Promise<ExecutionResult> {
    // Determine interface to use
    const iface = interfaceType || this.selectInterface(manifest);

    console.log(`[ToolLoader] Executing ${manifest.id} via ${iface} interface`);

    switch (iface) {
      case 'cli':
        return this.executeCLI(manifest, context);
      case 'python':
        return this.executePython(manifest, context);
      case 'typescript':
        return this.executeTypeScript(manifest, context);
      default:
        throw new Error(`Unsupported interface: ${iface}`);
    }
  }

  /**
   * Select best interface for tool
   */
  private selectInterface(manifest: ToolManifest): string {
    // Prefer CLI for cross-language compatibility
    if (manifest.interfaces.cli) return 'cli';
    if (manifest.interfaces.typescript) return 'typescript';
    if (manifest.interfaces.python) return 'python';
    if (manifest.interfaces.api) return 'api';

    throw new Error(`No supported interface found for ${manifest.id}`);
  }
}
