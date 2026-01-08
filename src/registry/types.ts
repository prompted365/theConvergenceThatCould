/**
 * Type definitions for operationTorque Registry
 */

export interface ToolManifest {
  id: string;
  version: string;
  name: string;
  description?: string;
  author?: string;
  license?: string;
  runtime: {
    language: "python" | "typescript" | "javascript" | "rust" | "go" | "mcp";
    minVersion?: string;
    interpreter?: string;
  };
  capabilities: string[];
  interfaces: {
    cli?: {
      command: string;
      args?: string[];
      flags?: Record<string, any>;
    };
    python?: {
      module: string;
      exports: string[];
    };
    typescript?: {
      module: string;
      exports: string[];
    };
    api?: {
      baseUrl: string;
      endpoints?: any[];
    };
    mcp?: {
      protocol: string;
      tools: any[];
    };
  };
  inputs?: {
    type: string;
    required_columns?: string[];
    optional_columns?: string[];
    description?: string;
  };
  outputs?: Array<{
    type: string;
    name: string;
    description?: string;
    schema?: Record<string, any>;
  }>;
  dependencies?: {
    python?: string[];
    npm?: string[];
    system?: string[];
    tools?: string[];
  };
  performance?: {
    benchmark?: string;
    scaling?: string;
    memory?: string;
  };
  tags?: string[];
  metadata?: Record<string, any>;
}

export interface RegistryEntry {
  id: string;
  version: string;
  path: string;
  manifest: string;
  registered: string;
}

export interface Registry {
  $schema?: string;
  version: string;
  updated: string;
  tools: RegistryEntry[];
  pipelines: any[];
  metadata?: {
    description?: string;
    organization?: string;
    maintainers?: string[];
  };
}

export interface PipelineStage {
  id: string;
  tool: string;
  interface?: "cli" | "python" | "typescript" | "api" | "mcp";
  action?: string;
  command?: string;
  config?: Record<string, any>;
  inputs?: string[];
  outputs?: Record<string, string>;
  condition?: string;
  parallel?: boolean;
}

export interface PipelineManifest {
  id: string;
  version: string;
  name: string;
  description?: string;
  author?: string;
  inputs?: {
    source?: string;
    format?: string;
    schema?: Record<string, any>;
  };
  parameters?: Record<string, {
    type: string;
    default?: any;
    description?: string;
    required?: boolean;
  }>;
  stages: PipelineStage[];
  error_handling?: {
    strategy?: "abort" | "continue" | "retry";
    retry?: {
      max_attempts?: number;
      backoff?: "linear" | "exponential";
      initial_delay_ms?: number;
    };
    on_error?: Record<string, {
      tool: string;
      action: string;
    }>;
  };
  monitoring?: {
    log_level?: "debug" | "info" | "warn" | "error";
    metrics?: string[];
    alerts?: Array<{
      condition: string;
      channel: string;
      severity: string;
    }>;
  };
  scheduling?: {
    cron?: string;
    timezone?: string;
    enabled?: boolean;
  };
  tags?: string[];
  metadata?: Record<string, any>;
}

export interface StageContext {
  stageId: string;
  inputs: Record<string, any>;
  outputs: Record<string, any>;
  config: Record<string, any>;
  pipelineParams: Record<string, any>;
}

export interface ExecutionResult {
  success: boolean;
  stageId: string;
  outputs: Record<string, any>;
  duration: number;
  error?: Error;
  metadata?: Record<string, any>;
}

export interface PipelineExecutionContext {
  pipelineId: string;
  executionId: string;
  startTime: number;
  parameters: Record<string, any>;
  stageResults: Map<string, ExecutionResult>;
  artifacts: Map<string, any>;
}
