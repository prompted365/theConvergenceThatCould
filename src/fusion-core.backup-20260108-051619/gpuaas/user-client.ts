/**
 * Hosted.AI User API Client
 *
 * Wrapper for customer-facing operations:
 * - Authentication (OTL, login)
 * - Billing and usage tracking
 * - Workload deployment (inference)
 *
 * Base URL: https://user-sandbox2.hostedai.dev/api
 */

import {
    TeamBillingResponse,
    OneTimeLoginToken,
    UserAuthToken,
    GpuaasError,
} from "./types.js";

export interface UserClientConfig {
    baseUrl: string;
    token?: string;
    teamId?: string;
    timeout?: number;
}

export class UserClient {
    private baseUrl: string;
    private token: string | null;
    private teamId: string | null;
    private timeout: number;

    constructor(config: UserClientConfig) {
        this.baseUrl = config.baseUrl;
        this.token = config.token || null;
        this.teamId = config.teamId || null;
        this.timeout = config.timeout || 30000;
    }

    // ============= Authentication =============

    /**
     * Create one-time login token (Admin creates)
     * POST /create-otl
     */
    async createOneTimeLogin(params: {
        email: string;
        name: string;
        team_id: string;
        role_id: string;
        send_email_invite: boolean;
        pre_onboard: boolean;
        randomize_password: boolean;
        user_details?: {
            company?: string;
            use_case?: string;
        };
        onboard_config?: {
            default_pool?: string;
            quota_gpu_hours?: number;
        };
    }): Promise<OneTimeLoginToken> {
        return this.request("POST", "/create-otl", params, false);
    }

    /**
     * User login
     * POST /login
     */
    async login(email: string, password: string): Promise<UserAuthToken> {
        const authToken = await this.request<UserAuthToken>("POST", "/login", {
            email,
            password,
        }, false);

        // Store token for subsequent requests
        this.token = authToken.token;
        this.teamId = authToken.team_id;

        return authToken;
    }

    /**
     * Login with one-time token
     * GET /login/otl?token={otl_token}
     */
    async loginWithOtl(otlToken: string): Promise<UserAuthToken> {
        const authToken = await this.request<UserAuthToken>(
            "GET",
            `/login/otl?token=${otlToken}`,
            undefined,
            false
        );

        this.token = authToken.token;
        this.teamId = authToken.team_id;

        return authToken;
    }

    // ============= Billing & Usage =============

    /**
     * Get team billing
     * GET /team-billing/{team_id}/{start_date}/{end_date}/{interval}/{timezone}
     */
    async getTeamBilling(params: {
        team_id?: string;
        start_date: string;
        end_date: string;
        interval: "hourly" | "daily" | "weekly" | "monthly";
        timezone: string;
    }): Promise<TeamBillingResponse> {
        const teamId = params.team_id || this.teamId;
        if (!teamId) {
            throw new GpuaasError("team_id required", "MISSING_TEAM_ID");
        }

        const path = `/team-billing/${teamId}/${params.start_date}/${params.end_date}/${params.interval}/${encodeURIComponent(params.timezone)}`;
        return this.request("GET", path);
    }

    /**
     * Get billing by workspace
     * GET /team-billing/group-by-workspace/{team_id}/{start_date}/{end_date}/{interval}/{timezone}
     */
    async getBillingByWorkspace(params: {
        team_id?: string;
        start_date: string;
        end_date: string;
        interval: "hourly" | "daily" | "weekly" | "monthly";
        timezone: string;
    }): Promise<{
        team_id: string;
        workspaces: Array<{
            workspace_id: string;
            workspace_name: string;
            total_cost_usd: number;
            gpu_hours: number;
            breakdown: any[];
        }>;
    }> {
        const teamId = params.team_id || this.teamId;
        if (!teamId) {
            throw new GpuaasError("team_id required", "MISSING_TEAM_ID");
        }

        const path = `/team-billing/group-by-workspace/${teamId}/${params.start_date}/${params.end_date}/${params.interval}/${encodeURIComponent(params.timezone)}`;
        return this.request("GET", path);
    }

    /**
     * Get GPUaaS pool billing
     * GET /team-billing/gpuaas-pool/{team_id}/{start_date}/{end_date}/{interval}/{region_id}/{timezone}
     */
    async getPoolBilling(params: {
        team_id?: string;
        start_date: string;
        end_date: string;
        interval: "hourly" | "daily" | "weekly" | "monthly";
        region_id: number;
        timezone: string;
    }): Promise<{
        team_id: string;
        region_id: number;
        pool_usage: Array<{
            pool_id: number;
            pool_name: string;
            gpu_hours: number;
            cost_usd: number;
            breakdown: Array<{
                date: string;
                gpu_hours: number;
                cost_usd: number;
            }>;
        }>;
    }> {
        const teamId = params.team_id || this.teamId;
        if (!teamId) {
            throw new GpuaasError("team_id required", "MISSING_TEAM_ID");
        }

        const path = `/team-billing/gpuaas-pool/${teamId}/${params.start_date}/${params.end_date}/${params.interval}/${params.region_id}/${encodeURIComponent(params.timezone)}`;
        return this.request("GET", path);
    }

    /**
     * Get shared storage billing
     * GET /team-billing/shared-storage/{team_id}/{start_date}/{end_date}/{interval}/{region_id}/{timezone}
     */
    async getStorageBilling(params: {
        team_id?: string;
        start_date: string;
        end_date: string;
        interval: "hourly" | "daily" | "weekly" | "monthly";
        region_id: number;
        timezone: string;
    }): Promise<{
        team_id: string;
        storage_usage_gb: number;
        cost_usd: number;
        breakdown: any[];
    }> {
        const teamId = params.team_id || this.teamId;
        if (!teamId) {
            throw new GpuaasError("team_id required", "MISSING_TEAM_ID");
        }

        const path = `/team-billing/shared-storage/${teamId}/${params.start_date}/${params.end_date}/${params.interval}/${params.region_id}/${encodeURIComponent(params.timezone)}`;
        return this.request("GET", path);
    }

    /**
     * Get workspace billing
     * GET /workspace-billing/{workspace_id}/{start_date}/{end_date}/{interval}/{timezone}
     */
    async getWorkspaceBilling(params: {
        workspace_id: string;
        start_date: string;
        end_date: string;
        interval: "hourly" | "daily" | "weekly" | "monthly";
        timezone: string;
    }): Promise<TeamBillingResponse> {
        const path = `/workspace-billing/${params.workspace_id}/${params.start_date}/${params.end_date}/${params.interval}/${encodeURIComponent(params.timezone)}`;
        return this.request("GET", path);
    }

    // ============= Workload Management (Inferred) =============

    /**
     * NOTE: Workload deployment endpoints not in API extract.
     * These are likely handled via:
     * 1. Kubernetes API (kubectl)
     * 2. Hosted.AI CLI
     * 3. Separate Compute API
     *
     * Placeholder for future implementation.
     */

    /**
     * Deploy workload (PLACEHOLDER - endpoint not confirmed)
     */
    async deployWorkload(params: {
        pool_id: number;
        image: string;
        replicas: number;
        resources: {
            gpu_count: number;
            memory_mb?: number;
        };
        env?: Record<string, string>;
    }): Promise<{
        deployment_id: string;
        status: string;
    }> {
        // TODO: Implement when endpoint is confirmed
        throw new GpuaasError(
            "Workload deployment endpoint not yet implemented",
            "NOT_IMPLEMENTED"
        );
    }

    /**
     * Get deployment status (PLACEHOLDER)
     */
    async getDeploymentStatus(deploymentId: string): Promise<{
        id: string;
        status: string;
        replicas: number;
        ready_replicas: number;
    }> {
        // TODO: Implement when endpoint is confirmed
        throw new GpuaasError(
            "Deployment status endpoint not yet implemented",
            "NOT_IMPLEMENTED"
        );
    }

    // ============= HTTP Request Helper =============

    private async request<T>(
        method: "GET" | "POST" | "PUT" | "DELETE",
        path: string,
        body?: any,
        requireAuth: boolean = true
    ): Promise<T> {
        const url = `${this.baseUrl}${path}`;

        const headers: Record<string, string> = {
            "Content-Type": "application/json",
        };

        if (requireAuth) {
            if (!this.token) {
                throw new GpuaasError(
                    "Authentication required. Call login() first.",
                    "AUTH_REQUIRED"
                );
            }
            headers["Authorization"] = `Bearer ${this.token}`;
        }

        const options: RequestInit = {
            method,
            headers,
            signal: AbortSignal.timeout(this.timeout),
        };

        if (body && (method === "POST" || method === "PUT")) {
            options.body = JSON.stringify(body);
        }

        try {
            const response = await fetch(url, options);

            if (!response.ok) {
                const errorText = await response.text();
                throw new GpuaasError(
                    `User API request failed: ${response.status} ${response.statusText}`,
                    "USER_API_ERROR",
                    { status: response.status, body: errorText }
                );
            }

            return await response.json();
        } catch (error: any) {
            if (error instanceof GpuaasError) {
                throw error;
            }

            throw new GpuaasError(
                `User API request failed: ${error.message}`,
                "NETWORK_ERROR",
                { originalError: error }
            );
        }
    }

    /**
     * Set authentication token manually
     */
    setToken(token: string, teamId?: string): void {
        this.token = token;
        if (teamId) {
            this.teamId = teamId;
        }
    }

    /**
     * Get current team ID
     */
    getTeamId(): string | null {
        return this.teamId;
    }
}

// Singleton instance
let userClientInstance: UserClient | null = null;

export async function getUserClient(config?: UserClientConfig): Promise<UserClient> {
    if (!userClientInstance && config) {
        userClientInstance = new UserClient(config);
    }

    if (!userClientInstance) {
        // Load from environment
        const baseUrl = process.env.HOSTED_AI_USER_URL || "https://user-sandbox2.hostedai.dev/api";
        const token = process.env.HOSTED_AI_USER_TOKEN || null;
        const teamId = process.env.HOSTED_AI_TEAM_ID || null;

        userClientInstance = new UserClient({ baseUrl, token: token || undefined, teamId: teamId || undefined });
    }

    return userClientInstance;
}
