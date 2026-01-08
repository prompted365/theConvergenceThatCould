/**
 * Hosted.AI Admin API Client
 *
 * Wrapper for Prompted LLC's admin operations:
 * - GPU node management
 * - Pool creation and lifecycle
 * - Region administration
 * - Service exposure monitoring
 *
 * Base URL: https://admin-sandbox2.hostedai.dev/api
 */

import {
    GpuNode,
    GpuDevice,
    Pool,
    PoolConfig,
    Region,
    GpuaasError,
} from "./types.js";

export interface AdminClientConfig {
    baseUrl: string;
    token: string;
    timeout?: number;
}

export class AdminClient {
    private baseUrl: string;
    private token: string;
    private timeout: number;

    constructor(config: AdminClientConfig) {
        this.baseUrl = config.baseUrl;
        this.token = config.token;
        this.timeout = config.timeout || 30000;
    }

    // ============= GPU Node Management =============

    /**
     * Add GPU node to cluster
     * POST /gpuaas/node/add
     */
    async addNode(params: {
        external_service_ip: string;
        node_ip: string;
        port: number;
        username: string;
        name: string;
        region_id: number;
        volume_group: string;
        is_controller_node: boolean;
        is_worker_node: boolean;
        is_gateway_service: boolean;
        is_storage_service: boolean;
    }): Promise<GpuNode> {
        return this.request("POST", "/gpuaas/node/add", params);
    }

    /**
     * Initialize node (Ansible playbook)
     * GET /gpuaas/node/init?gpuaas_node_id={id}
     */
    async initNode(gpuaasNodeId: number): Promise<{ status: string; request_id: string }> {
        return this.request("GET", `/gpuaas/node/init?gpuaas_node_id=${gpuaasNodeId}`);
    }

    /**
     * Get node details
     * GET /gpuaas/node/{gpuaas_node_id}
     */
    async getNode(gpuaasNodeId: number): Promise<GpuNode> {
        return this.request("GET", `/gpuaas/node/${gpuaasNodeId}`);
    }

    /**
     * Scan GPUs on node
     * GET /gpuaas/node/scan_gpus?gpuaas_node_id={id}
     */
    async scanGpus(gpuaasNodeId: number): Promise<{
        request_id: string;
        status: string;
        gpuaas_node_id: number;
        gpus: GpuDevice[];
    }> {
        return this.request("GET", `/gpuaas/node/scan_gpus?gpuaas_node_id=${gpuaasNodeId}`);
    }

    /**
     * List all nodes in region
     * GET /gpuaas/node/list?region_id={id}
     */
    async listNodes(regionId?: number): Promise<GpuNode[]> {
        const url = regionId ? `/gpuaas/node/list?region_id=${regionId}` : "/gpuaas/node/list";
        return this.request("GET", url);
    }

    /**
     * Get node logs
     * GET /gpuaas/node/{gpuaas_node_id}/logs?page=1&itemsPerPage=50
     */
    async getNodeLogs(
        gpuaasNodeId: number,
        page: number = 1,
        itemsPerPage: number = 50
    ): Promise<{
        items: Array<{
            id: number;
            gpuaas_node_id: number;
            created_at: string;
            log_type: string;
            log_level: string;
            raw_log: string;
            metadata?: any;
        }>;
        page: number;
        per_page: number;
        total_items: number;
        total_pages: number;
    }> {
        return this.request(
            "GET",
            `/gpuaas/node/${gpuaasNodeId}/logs?page=${page}&itemsPerPage=${itemsPerPage}`
        );
    }

    /**
     * Lock node (prevent modifications)
     * POST /gpuaas/node/{gpuaas_node_id}/lock
     */
    async lockNode(gpuaasNodeId: number): Promise<{ success: boolean; message: string }> {
        return this.request("POST", `/gpuaas/node/${gpuaasNodeId}/lock`);
    }

    /**
     * Unlock node
     * POST /gpuaas/node/{gpuaas_node_id}/unlock
     */
    async unlockNode(gpuaasNodeId: number): Promise<{ success: boolean; message: string }> {
        return this.request("POST", `/gpuaas/node/${gpuaasNodeId}/unlock`);
    }

    /**
     * Test SSH connectivity
     * GET /gpuaas/node/test_conn?gpuaas_node_id={id}
     */
    async testConnection(gpuaasNodeId: number): Promise<{ status: string; message: string }> {
        return this.request("GET", `/gpuaas/node/test_conn?gpuaas_node_id=${gpuaasNodeId}`);
    }

    // ============= GPU Pool Management =============

    /**
     * Create GPU pool
     * POST /gpuaas/pool/create
     */
    async createPool(gpuaasId: number, poolConfig: PoolConfig): Promise<Pool> {
        return this.request("POST", "/gpuaas/pool/create", {
            gpuaas_id: gpuaasId,
            pool: poolConfig,
        });
    }

    /**
     * List all pools
     * GET /gpuaas/pools/all
     */
    async listPools(): Promise<Pool[]> {
        return this.request("GET", "/gpuaas/pools/all");
    }

    /**
     * Delete pool
     * DELETE /gpuaas/pools/{pool_id}/delete
     */
    async deletePool(poolId: number): Promise<{ success: boolean; message: string }> {
        return this.request("DELETE", `/gpuaas/pools/${poolId}/delete`);
    }

    // ============= Region Management =============

    /**
     * Create region
     * POST /regions
     */
    async createRegion(params: {
        region_name: string;
        accelerator_type: "gpu" | "npu";
        city: string;
        country: string;
        country_code: string;
        address: string;
        zipcode: string;
        lat: number;
        lng: number;
    }): Promise<{ id: number; status: string; message: string }> {
        return this.request("POST", "/regions", params);
    }

    /**
     * List regions
     * GET /regions
     */
    async listRegions(): Promise<Region[]> {
        return this.request("GET", "/regions");
    }

    /**
     * Get region details
     * GET /regions/{id}
     */
    async getRegion(regionId: number): Promise<{
        region: Region;
        cluster_name: string;
        gpuaas_node: string;
        compute_status: string;
        gpuaas_status: string;
    }> {
        return this.request("GET", `/regions/${regionId}`);
    }

    /**
     * Map cluster to region
     * PUT /regions/{id}/cluster-mapping
     */
    async mapClusterToRegion(
        regionId: number,
        clusterId: number
    ): Promise<{ success: boolean; message: string }> {
        return this.request("PUT", `/regions/${regionId}/cluster-mapping`, {
            cluster_id: clusterId,
        });
    }

    // ============= Service Exposure =============

    /**
     * Get exposed services
     * GET /gpuaas/{gpuaas_id}/exposed-services?team_id={team_id}
     */
    async getExposedServices(
        gpuaasId: number,
        teamId: string
    ): Promise<{
        count: number;
        services: Array<{
            id: number;
            service_name: string;
            pod_name: string;
            service_ip: string;
            node_port: number;
            pod_port: number;
            protocol: string;
            team_id: string;
            status: string;
            created_at: string;
        }>;
    }> {
        return this.request("GET", `/gpuaas/${gpuaasId}/exposed-services?team_id=${teamId}`);
    }

    // ============= HTTP Request Helper =============

    private async request<T>(
        method: "GET" | "POST" | "PUT" | "DELETE",
        path: string,
        body?: any
    ): Promise<T> {
        const url = `${this.baseUrl}${path}`;

        const options: RequestInit = {
            method,
            headers: {
                "Authorization": `Bearer ${this.token}`,
                "Content-Type": "application/json",
            },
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
                    `Admin API request failed: ${response.status} ${response.statusText}`,
                    "ADMIN_API_ERROR",
                    { status: response.status, body: errorText }
                );
            }

            return await response.json();
        } catch (error: any) {
            if (error instanceof GpuaasError) {
                throw error;
            }

            throw new GpuaasError(
                `Admin API request failed: ${error.message}`,
                "NETWORK_ERROR",
                { originalError: error }
            );
        }
    }
}

// Singleton instance
let adminClientInstance: AdminClient | null = null;

export async function getAdminClient(config?: AdminClientConfig): Promise<AdminClient> {
    if (!adminClientInstance && config) {
        adminClientInstance = new AdminClient(config);
    }

    if (!adminClientInstance) {
        // Load from environment
        const baseUrl = process.env.HOSTED_AI_ADMIN_URL || "https://admin-sandbox2.hostedai.dev/api";
        const token = process.env.HOSTED_AI_ADMIN_TOKEN;

        if (!token) {
            throw new Error("HOSTED_AI_ADMIN_TOKEN not set in environment");
        }

        adminClientInstance = new AdminClient({ baseUrl, token });
    }

    return adminClientInstance;
}
