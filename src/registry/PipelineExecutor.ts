import fs from 'fs/promises';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { ToolRegistry } from './ToolRegistry';
import { ToolLoader } from './ToolLoader';
import {
  PipelineManifest,
  PipelineExecutionContext,
  ExecutionResult,
  StageContext,
  PipelineStage
} from './types';

/**
 * PipelineExecutor - Execute operationTorque pipelines
 */
export class PipelineExecutor {
  private registry: ToolRegistry;
  private loader: ToolLoader;
  private pipelinesPath: string;

  constructor(pipelinesPath?: string) {
    this.registry = new ToolRegistry();
    this.loader = new ToolLoader();
    this.pipelinesPath = pipelinesPath || path.join(process.cwd(), 'pipelines');
  }

  /**
   * Load pipeline manifest
   */
  async loadPipeline(pipelineId: string): Promise<PipelineManifest> {
    const pipelinePath = path.join(this.pipelinesPath, pipelineId, 'pipeline.json');

    try {
      const data = await fs.readFile(pipelinePath, 'utf-8');
      return JSON.parse(data);
    } catch (error) {
      throw new Error(`Failed to load pipeline ${pipelineId}: ${error}`);
    }
  }

  /**
   * Execute a pipeline
   */
  async run(
    pipelineId: string,
    parameters: Record<string, any> = {}
  ): Promise<PipelineExecutionContext> {
    console.log(`\n=== Starting Pipeline: ${pipelineId} ===\n`);

    // Load pipeline manifest
    const pipeline = await this.loadPipeline(pipelineId);

    // Create execution context
    const context: PipelineExecutionContext = {
      pipelineId,
      executionId: uuidv4(),
      startTime: Date.now(),
      parameters: this.mergeParameters(pipeline, parameters),
      stageResults: new Map(),
      artifacts: new Map()
    };

    console.log(`Execution ID: ${context.executionId}`);
    console.log(`Parameters:`, context.parameters);
    console.log();

    try {
      // Execute stages in order
      for (const stage of pipeline.stages) {
        await this.executeStage(pipeline, stage, context);

        // Check if we should abort on error
        const result = context.stageResults.get(stage.id);
        if (!result?.success && pipeline.error_handling?.strategy === 'abort') {
          throw new Error(`Stage ${stage.id} failed, aborting pipeline`);
        }
      }

      const duration = Date.now() - context.startTime;
      console.log(`\n=== Pipeline Complete (${duration}ms) ===\n`);

      return context;
    } catch (error) {
      console.error(`\n=== Pipeline Failed ===`);
      console.error(error);
      throw error;
    }
  }

  /**
   * Execute a single pipeline stage
   */
  private async executeStage(
    pipeline: PipelineManifest,
    stage: PipelineStage,
    context: PipelineExecutionContext
  ): Promise<void> {
    console.log(`[Stage: ${stage.id}] Starting...`);

    // Get tool manifest
    const toolManifest = await this.registry.getManifest(stage.tool);
    if (!toolManifest) {
      throw new Error(`Tool ${stage.tool} not found in registry`);
    }

    // Build stage context
    const stageContext: StageContext = {
      stageId: stage.id,
      inputs: this.resolveInputs(stage, context),
      outputs: this.resolveOutputPaths(stage, context),
      config: { ...stage.config, command: stage.command, action: stage.action },
      pipelineParams: context.parameters
    };

    // Execute with retry logic
    const maxAttempts = pipeline.error_handling?.retry?.max_attempts || 1;
    let attempt = 0;
    let result: ExecutionResult | null = null;

    while (attempt < maxAttempts) {
      attempt++;

      if (attempt > 1) {
        const delay = this.calculateBackoff(
          attempt,
          pipeline.error_handling?.retry?.backoff || 'exponential',
          pipeline.error_handling?.retry?.initial_delay_ms || 1000
        );
        console.log(`[Stage: ${stage.id}] Retry attempt ${attempt}/${maxAttempts} (waiting ${delay}ms)...`);
        await this.sleep(delay);
      }

      // Execute tool
      result = await this.loader.execute(toolManifest, stageContext, stage.interface);

      if (result.success) {
        break;
      }

      if (attempt >= maxAttempts) {
        console.error(`[Stage: ${stage.id}] Failed after ${maxAttempts} attempts`);
      }
    }

    if (!result) {
      throw new Error(`Stage ${stage.id} failed to execute`);
    }

    // Store result
    context.stageResults.set(stage.id, result);

    // Store artifacts
    if (result.outputs) {
      context.artifacts.set(stage.id, result.outputs);
    }

    console.log(`[Stage: ${stage.id}] ${result.success ? 'Complete' : 'Failed'} (${result.duration}ms)`);

    if (!result.success && result.error) {
      console.error(`[Stage: ${stage.id}] Error:`, result.error.message);
    }
  }

  /**
   * Resolve stage inputs from previous stage outputs
   */
  private resolveInputs(
    stage: PipelineStage,
    context: PipelineExecutionContext
  ): Record<string, any> {
    const inputs: Record<string, any> = {};

    if (!stage.inputs) return inputs;

    for (const inputRef of stage.inputs) {
      // Parse reference: "stage-id.output-name"
      const [stageId, outputName] = inputRef.split('.');

      const stageResult = context.stageResults.get(stageId);
      if (!stageResult) {
        throw new Error(`Stage ${stageId} not found for input ${inputRef}`);
      }

      if (outputName) {
        inputs[outputName] = stageResult.outputs[outputName];
      } else {
        // No specific output, use all outputs
        Object.assign(inputs, stageResult.outputs);
      }
    }

    return inputs;
  }

  /**
   * Resolve output paths for stage
   */
  private resolveOutputPaths(
    stage: PipelineStage,
    context: PipelineExecutionContext
  ): Record<string, string> {
    if (!stage.outputs) return {};

    const basePath = path.join(this.pipelinesPath, context.pipelineId, 'outputs', context.executionId);
    const outputs: Record<string, string> = {};

    for (const [key, filename] of Object.entries(stage.outputs)) {
      outputs[key] = path.join(basePath, stage.id, filename);
    }

    return outputs;
  }

  /**
   * Merge pipeline parameters with defaults
   */
  private mergeParameters(
    pipeline: PipelineManifest,
    parameters: Record<string, any>
  ): Record<string, any> {
    const merged: Record<string, any> = {};

    // Apply defaults
    if (pipeline.parameters) {
      for (const [key, param] of Object.entries(pipeline.parameters)) {
        merged[key] = param.default;
      }
    }

    // Override with provided parameters
    Object.assign(merged, parameters);

    // Validate required parameters
    if (pipeline.parameters) {
      for (const [key, param] of Object.entries(pipeline.parameters)) {
        if (param.required && !(key in merged)) {
          throw new Error(`Required parameter missing: ${key}`);
        }
      }
    }

    return merged;
  }

  /**
   * Calculate exponential or linear backoff delay
   */
  private calculateBackoff(
    attempt: number,
    strategy: 'exponential' | 'linear',
    initialDelay: number
  ): number {
    if (strategy === 'exponential') {
      return initialDelay * Math.pow(2, attempt - 1);
    } else {
      return initialDelay * attempt;
    }
  }

  /**
   * Sleep utility
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get pipeline execution status
   */
  getExecutionSummary(context: PipelineExecutionContext): any {
    const results = Array.from(context.stageResults.values());

    return {
      executionId: context.executionId,
      pipelineId: context.pipelineId,
      duration: Date.now() - context.startTime,
      stages: {
        total: results.length,
        succeeded: results.filter(r => r.success).length,
        failed: results.filter(r => !r.success).length
      },
      artifacts: Array.from(context.artifacts.keys()),
      status: results.every(r => r.success) ? 'success' : 'partial-failure'
    };
  }
}
