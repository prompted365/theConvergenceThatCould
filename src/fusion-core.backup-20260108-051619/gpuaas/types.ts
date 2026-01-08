/**
 * GPUaaS Module Type Definitions
 *
 * operationTorque orchestration layer for Hosted.AI GPU infrastructure
 */

// ============= Customer & Pool Management =============

export interface Customer {
    id: string;
    name: string;
    team_id: string;
    email: string;
    pool_assignments: string[];
    quota_gpu_hours: number;
    billing_period: "hourly" | "daily" | "monthly";
    created_at: string;
}

export interface Pool {
    id: number;
    pool_name: string;
    gpuaas_id: number;
    security_level: "low" | "medium" | "high";
    sharing_ratio: number;
    time_quantum_in_sec: number;
    status: "active" | "disabled" | "maintenance";
    gpu_model_type: string;
    gpu_vendor_type: string;
    attached_gpus: string[];
    created_at: string;
}

export interface PoolConfig {
    pool_name: string;
    gpuaas_id: number;
    security_level: "low" | "medium" | "high";
    sharing_ratio: number;
    time_quantum_in_sec: number;
    attach_gpu_ids: string[];
}

// ============= GPU Job Management =============

export interface GpuJobRequest {
    customer_id: string;
    job_type: "inference" | "training" | "image_processing";
    workload: {
        model?: string;
        input_data: any;
        parameters: Record<string, any>;
    };
    resource_requirements: {
        gpu_memory_mb?: number;
        estimated_duration_sec?: number;
        priority?: "low" | "medium" | "high";
    };
    metadata?: Record<string, any>;
}

export interface GpuJob {
    id: string;
    customer_id: string;
    pool_id: number | null;
    job_type: "inference" | "training" | "image_processing";
    status: "pending" | "queued" | "running" | "completed" | "failed" | "cancelled";
    submitted_at: string;
    started_at?: string;
    completed_at?: string;
    workload: any;
    result?: any;
    error?: string;
    cost_usd?: number;
    gpu_seconds?: number;
    metadata?: Record<string, any>;
}

export interface GpuJobResult {
    job_id: string;
    status: "completed" | "failed";
    result?: any;
    error?: string;
    cost_usd: number;
    gpu_seconds: number;
    pool_id: number;
}

export interface GpuJobStatus {
    job_id: string;
    status: "pending" | "queued" | "running" | "completed" | "failed" | "cancelled";
    progress?: number;
    eta_seconds?: number;
    cost_usd_so_far?: number;
}

// ============= Billing & Usage =============

export interface UsageReport {
    customer_id: string;
    period: {
        start: string;
        end: string;
    };
    total_cost_usd: number;
    total_gpu_hours: number;
    breakdown: UsageBreakdown[];
}

export interface UsageBreakdown {
    date: string;
    gpu_hours: number;
    compute_cost_usd: number;
    storage_cost_usd: number;
    total_cost_usd: number;
    jobs: number;
}

export interface BillingEvent {
    id: string;
    customer_id: string;
    job_id: string;
    timestamp: string;
    event_type: "job_started" | "job_completed" | "gpu_allocated" | "gpu_released";
    gpu_seconds?: number;
    cost_usd?: number;
    pool_id?: number;
    metadata?: Record<string, any>;
}

// ============= Pool & Quota Management =============

export interface PoolAssignment {
    pool_id: number;
    pool_name: string;
    availability: "available" | "busy" | "full";
    estimated_queue_time_sec?: number;
}

export interface QuotaStatus {
    customer_id: string;
    quota_gpu_hours: number;
    used_gpu_hours: number;
    remaining_gpu_hours: number;
    period_start: string;
    period_end: string;
    is_over_quota: boolean;
}

// ============= Admin API Types =============

export interface GpuNode {
    id: number;
    name: string;
    node_ip: string;
    external_service_ip: string;
    region_id: number;
    cores: number;
    total_memory_in_mb: number;
    nvidia_driver_version: string;
    initialize_state_status_code: number;
    k8s_join_state_status_code: number;
    gpus: GpuDevice[];
}

export interface GpuDevice {
    id: number;
    gpu_id: string;
    uuid: string;
    gpu_model: string;
    vendor: string;
    assignment_status: "UNASSIGNED" | "ASSIGNING" | "ASSIGNED" | "UNASSIGNING" | "UNAVAILABLE";
    pool_id?: number;
}

export interface Region {
    id: number;
    region_name: string;
    city: string;
    country: string;
    accelerator_type: "gpu" | "npu";
    status: {
        compute: "enabled" | "disabled";
        gpuaas: "enabled" | "disabled";
    };
}

// ============= User API Types =============

export interface TeamBillingResponse {
    team_id: string;
    billing_period: {
        start: string;
        end: string;
    };
    total_cost_usd: number;
    breakdown: {
        date: string;
        gpu_hours: number;
        compute_cost_usd: number;
        storage_cost_usd: number;
        total_cost_usd: number;
    }[];
}

export interface OneTimeLoginToken {
    otl_token: string;
    login_url: string;
    expires_at: string;
}

export interface UserAuthToken {
    token: string;
    user_id: string;
    team_id: string;
    expires_at: string;
}

// ============= Error Types =============

export class GpuaasError extends Error {
    constructor(
        message: string,
        public code: string,
        public details?: any
    ) {
        super(message);
        this.name = "GpuaasError";
    }
}

export class QuotaExceededError extends GpuaasError {
    constructor(customerId: string, used: number, limit: number) {
        super(
            `Customer ${customerId} exceeded GPU quota: ${used}/${limit} hours`,
            "QUOTA_EXCEEDED",
            { customerId, used, limit }
        );
        this.name = "QuotaExceededError";
    }
}

export class PoolUnavailableError extends GpuaasError {
    constructor(poolId: number, reason: string) {
        super(
            `Pool ${poolId} unavailable: ${reason}`,
            "POOL_UNAVAILABLE",
            { poolId, reason }
        );
        this.name = "PoolUnavailableError";
    }
}

export class JobExecutionError extends GpuaasError {
    constructor(jobId: string, reason: string) {
        super(
            `Job ${jobId} execution failed: ${reason}`,
            "JOB_EXECUTION_FAILED",
            { jobId, reason }
        );
        this.name = "JobExecutionError";
    }
}
