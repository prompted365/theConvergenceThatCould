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

// Import Boris WASM module
import * as BorisModule from '../../crates/homeskillet_boris/pkg/homeskillet_boris';

const { BorisWASM, ConfigFactory, MissionFactory, Utils } = BorisModule;

/**
 * BorisPipelineExecutor - Execute operationTorque pipelines with Boris orchestration
 *
 * Enhances PipelineExecutor with parallel execution capabilities using HomeSkilletBoris.
 * Groups parallel stages into Boris missions for coordinated execution.
 */
export class BorisPipelineExecutor {
  private registry: ToolRegistry;
  private loader: ToolLoader;
  private pipelinesPath: string;
  private boris: any;
  private mode: 'governor' | 'constructor' | 'infrastructure' | 'hybrid';

  constructor(
    pipelinesPath?: string,
    mode: 'governor' | 'constructor' | 'infrastructure' | 'hybrid' = 'hybrid'
  ) {
    this.registry = new ToolRegistry();
    this.loader = new ToolLoader();
    this.pipelinesPath = pipelinesPath || path.join(process.cwd(), 'pipelines');
    this.mode = mode;

    // Initialize Boris with appropriate mode
    this.initializeBoris();
  }

  /**
   * Initialize Boris instance with configuration
   */
  private initializeBoris(): void {
    try {
      // Initialize the WASM module
      BorisModule.init();

      // Create configuration based on mode
      let config;
      const cadenceEnabled = true;
      const tempoBpm = 120; // 120 BPM for steady coordination

      switch (this.mode) {
        case 'governor':
          config = ConfigFactory.governor(cadenceEnabled, tempoBpm);
          break;
        case 'constructor':
          config = ConfigFactory.constructor(cadenceEnabled, tempoBpm);
          break;
        case 'infrastructure':
          config = ConfigFactory.infrastructure(cadenceEnabled, tempoBpm);
          break;
        case 'hybrid':
        default:
          config = ConfigFactory.hybrid(cadenceEnabled, tempoBpm);
      }

      this.boris = new BorisWASM(config);
      console.log(`Boris initialized in ${this.mode} mode (ID: ${this.boris.get_id()})`);
    } catch (error) {
      console.error('Failed to initialize Boris:', error);
      throw new Error('Boris initialization failed');
    }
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
   * Execute a pipeline with Boris orchestration
   */
  async run(
    pipelineId: string,
    parameters: Record<string, any> = {}
  ): Promise<PipelineExecutionContext> {
    console.log(`\n=== Starting Boris Pipeline: ${pipelineId} ===`);
    console.log(`Boris Mode: ${this.boris.get_mode()}`);
    console.log(`Boris ID: ${this.boris.get_id()}\n`);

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
      // Group stages by parallel execution capability
      const stageGroups = this.groupStagesByParallelism(pipeline.stages);

      // Execute stage groups
      for (const group of stageGroups) {
        if (group.parallel && group.stages.length > 1) {
          // Execute parallel stages with Boris
          await this.executeParallelStages(pipeline, group.stages, context);
        } else {
          // Execute sequential stages
          for (const stage of group.stages) {
            await this.executeStage(pipeline, stage, context);

            // Check if we should abort on error
            const result = context.stageResults.get(stage.id);
            if (!result?.success && pipeline.error_handling?.strategy === 'abort') {
              throw new Error(`Stage ${stage.id} failed, aborting pipeline`);
            }
          }
        }
      }

      const duration = Date.now() - context.startTime;
      const metrics = this.boris.get_metrics();
      const successRate = this.boris.get_success_rate();

      console.log(`\n=== Boris Pipeline Complete ===`);
      console.log(`Duration: ${duration}ms`);
      console.log(`Boris Success Rate: ${successRate}%`);
      console.log(`Metrics:`, metrics);
      console.log();

      return context;
    } catch (error) {
      console.error(`\n=== Boris Pipeline Failed ===`);
      console.error(error);
      throw error;
    }
  }

  /**
   * Group stages by parallelism capability
   */
  private groupStagesByParallelism(stages: PipelineStage[]): Array<{ parallel: boolean; stages: PipelineStage[] }> {
    const groups: Array<{ parallel: boolean; stages: PipelineStage[] }> = [];
    let currentGroup: { parallel: boolean; stages: PipelineStage[] } | null = null;

    for (const stage of stages) {
      const isParallel = stage.parallel || false;

      if (!currentGroup || currentGroup.parallel !== isParallel) {
        // Start a new group
        currentGroup = { parallel: isParallel, stages: [stage] };
        groups.push(currentGroup);
      } else {
        // Add to current group
        currentGroup.stages.push(stage);
      }
    }

    return groups;
  }

  /**
   * Execute parallel stages using Boris orchestration
   */
  private async executeParallelStages(
    pipeline: PipelineManifest,
    stages: PipelineStage[],
    context: PipelineExecutionContext
  ): Promise<void> {
    console.log(`\n[Boris Parallel Execution] Starting ${stages.length} parallel stages...`);

    // Create Boris missions for each stage
    const missions = stages.map(stage => {
      const requiresBuilding = stage.interface === 'typescript' || stage.interface === 'python';
      const requiresProcessing = stage.interface === 'cli' || stage.interface === 'api';
      const requiresGovernance = stage.config?.monitoring === true;

      return MissionFactory.complex(
        stage.id,
        `Execute stage ${stage.id} using ${stage.tool}`,
        requiresBuilding,
        requiresProcessing,
        requiresGovernance
      );
    });

    // Execute missions in parallel with Boris
    const results = await Promise.all(
      missions.map(async (mission, index) => {
        const stage = stages[index];
        try {
          // Execute mission with Boris
          const borisResult = await this.boris.execute_mission(mission);

          // Execute actual stage
          const stageResult = await this.executeStageInternal(pipeline, stage, context);

          // Parse Boris result
          const parsedResult = Utils.parse_result(borisResult);
          console.log(`[Boris Stage: ${stage.id}] ${parsedResult}`);

          return stageResult;
        } catch (error) {
          console.error(`[Boris Stage: ${stage.id}] Failed:`, error);
          return {
            success: false,
            stageId: stage.id,
            outputs: {},
            duration: 0,
            error: error as Error
          };
        }
      })
    );

    // Store results in context
    results.forEach((result, index) => {
      const stage = stages[index];
      context.stageResults.set(stage.id, result);
      if (result.outputs) {
        context.artifacts.set(stage.id, result.outputs);
      }
    });

    console.log(`[Boris Parallel Execution] Completed ${stages.length} stages\n`);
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

    const result = await this.executeStageInternal(pipeline, stage, context);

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
   * Internal stage execution logic
   */
  private async executeStageInternal(
    pipeline: PipelineManifest,
    stage: PipelineStage,
    context: PipelineExecutionContext
  ): Promise<ExecutionResult> {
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

    return result;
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
        // For parallel stages, inputs may not be available yet
        if (!stage.parallel) {
          throw new Error(`Stage ${stageId} not found for input ${inputRef}`);
        }
        continue;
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
   * Get pipeline execution summary with Boris metrics
   */
  getExecutionSummary(context: PipelineExecutionContext): any {
    const results = Array.from(context.stageResults.values());
    const borisState = this.boris.get_state();
    const borisMetrics = this.boris.get_metrics();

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
      status: results.every(r => r.success) ? 'success' : 'partial-failure',
      boris: {
        mode: this.boris.get_mode(),
        id: this.boris.get_id(),
        successRate: this.boris.get_success_rate(),
        state: borisState,
        metrics: borisMetrics
      }
    };
  }
}