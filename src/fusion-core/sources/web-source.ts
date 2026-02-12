import axios, { AxiosInstance, AxiosError } from "axios";

/**
 * WebSource - Fusion-Core adapter for the crawlset REST API
 *
 * Wraps the crawlset backend endpoints and exposes them as typed
 * methods for use within the operationTorque fusion pipeline.
 *
 * Default base URL: http://localhost:8001/api
 * (matches the docker-compose.web-intelligence.yml mapping)
 */

// -------------------------------------------------------------------
// Types
// -------------------------------------------------------------------

export interface WebsetCreateParams {
    name: string;
    description?: string;
    urls?: string[];
    query?: string;
    max_items?: number;
    enrichments?: string[];
    metadata?: Record<string, unknown>;
}

export interface Webset {
    id: string;
    name: string;
    description: string;
    status: string;
    item_count: number;
    created_at: string;
    updated_at: string;
    metadata?: Record<string, unknown>;
}

export interface WebsetItem {
    id: string;
    webset_id: string;
    url: string;
    title: string;
    content: string;
    extracted_at: string;
    metadata?: Record<string, unknown>;
    enrichments?: Record<string, unknown>;
}

export interface SearchResult {
    id: string;
    url: string;
    title: string;
    content: string;
    score: number;
    source: string;
    metadata?: Record<string, unknown>;
}

export interface HybridSearchParams {
    query: string;
    webset_id?: string;
    top_k?: number;
    vector_weight?: number;
    keyword_weight?: number;
    filters?: Record<string, unknown>;
}

export interface ExtractionResult {
    job_id: string;
    status: string;
    url: string;
    title?: string;
    content?: string;
    metadata?: Record<string, unknown>;
}

export interface Monitor {
    id: string;
    name: string;
    webset_id: string;
    schedule: string;
    behavior: "search" | "refresh" | "hybrid";
    status: string;
    last_run?: string;
    next_run?: string;
    created_at: string;
}

export interface MonitorCreateParams {
    name: string;
    webset_id: string;
    schedule: string;
    behavior?: "search" | "refresh" | "hybrid";
    query?: string;
    config?: Record<string, unknown>;
}

export interface SearchQueryParams {
    query: string;
    top_k?: number;
    filters?: Record<string, unknown>;
}

export interface WebSourceConfig {
    baseUrl?: string;
    apiKey?: string;
    timeout?: number;
}

// -------------------------------------------------------------------
// WebSource class
// -------------------------------------------------------------------

export class WebSource {
    private client: AxiosInstance;
    private baseUrl: string;

    constructor(config: WebSourceConfig = {}) {
        this.baseUrl = config.baseUrl || process.env.CRAWLSET_API_URL || "http://localhost:8001/api";

        const headers: Record<string, string> = {
            "Content-Type": "application/json",
        };

        if (config.apiKey) {
            headers["Authorization"] = `Bearer ${config.apiKey}`;
        }

        this.client = axios.create({
            baseURL: this.baseUrl,
            timeout: config.timeout || 30000,
            headers,
        });
    }

    // ---------------------------------------------------------------
    // Websets
    // ---------------------------------------------------------------

    /**
     * Create a new webset collection.
     */
    async createWebset(params: WebsetCreateParams): Promise<Webset> {
        try {
            const response = await this.client.post<Webset>("/websets", params);
            return response.data;
        } catch (error) {
            throw this.wrapError("createWebset", error);
        }
    }

    /**
     * Get a webset by ID.
     */
    async getWebset(websetId: string): Promise<Webset> {
        try {
            const response = await this.client.get<Webset>(`/websets/${websetId}`);
            return response.data;
        } catch (error) {
            throw this.wrapError("getWebset", error);
        }
    }

    /**
     * List all websets.
     */
    async listWebsets(): Promise<Webset[]> {
        try {
            const response = await this.client.get<Webset[]>("/websets");
            return response.data;
        } catch (error) {
            throw this.wrapError("listWebsets", error);
        }
    }

    // ---------------------------------------------------------------
    // Search
    // ---------------------------------------------------------------

    /**
     * Perform a hybrid search (vector + keyword) across webset content.
     */
    async hybridSearch(params: HybridSearchParams): Promise<SearchResult[]> {
        try {
            const websetId = params.webset_id;
            let url: string;
            let payload: object;

            if (websetId) {
                // Search within a specific webset
                url = `/websets/${websetId}/search`;
                const { webset_id, ...rest } = params;
                payload = rest;
            } else {
                // Global search
                url = "/search/query";
                payload = params;
            }

            const response = await this.client.post<SearchResult[]>(url, payload);
            return response.data;
        } catch (error) {
            throw this.wrapError("hybridSearch", error);
        }
    }

    // ---------------------------------------------------------------
    // Extraction
    // ---------------------------------------------------------------

    /**
     * Extract content from a URL. Returns a job ID for async tracking.
     */
    async extractUrl(url: string, options?: Record<string, unknown>): Promise<ExtractionResult> {
        try {
            const response = await this.client.post<ExtractionResult>("/extraction/extract", {
                url,
                ...options,
            });
            return response.data;
        } catch (error) {
            throw this.wrapError("extractUrl", error);
        }
    }

    /**
     * Get the status / result of an extraction job.
     */
    async getExtractionJob(jobId: string): Promise<ExtractionResult> {
        try {
            const response = await this.client.get<ExtractionResult>(`/extraction/jobs/${jobId}`);
            return response.data;
        } catch (error) {
            throw this.wrapError("getExtractionJob", error);
        }
    }

    // ---------------------------------------------------------------
    // Monitors
    // ---------------------------------------------------------------

    /**
     * Create a new monitor (scheduled content check).
     */
    async createMonitor(params: MonitorCreateParams): Promise<Monitor> {
        try {
            const response = await this.client.post<Monitor>("/monitors", params);
            return response.data;
        } catch (error) {
            throw this.wrapError("createMonitor", error);
        }
    }

    /**
     * List all monitors.
     */
    async listMonitors(): Promise<Monitor[]> {
        try {
            const response = await this.client.get<Monitor[]>("/monitors");
            return response.data;
        } catch (error) {
            throw this.wrapError("listMonitors", error);
        }
    }

    /**
     * Get a specific monitor by ID.
     */
    async getMonitor(monitorId: string): Promise<Monitor> {
        try {
            const response = await this.client.get<Monitor>(`/monitors/${monitorId}`);
            return response.data;
        } catch (error) {
            throw this.wrapError("getMonitor", error);
        }
    }

    // ---------------------------------------------------------------
    // Health
    // ---------------------------------------------------------------

    /**
     * Check if the crawlset backend is reachable.
     * Note: crawlset serves /health at the server root, not under /api.
     */
    async healthCheck(): Promise<{ status: string }> {
        try {
            // Health endpoint is at server root, not under /api base path
            const rootUrl = this.baseUrl.replace(/\/api\/?$/, "");
            const response = await axios.get<{ status: string }>(`${rootUrl}/health`, {
                timeout: 5000,
            });
            return response.data;
        } catch (error) {
            throw this.wrapError("healthCheck", error);
        }
    }

    // ---------------------------------------------------------------
    // Error handling
    // ---------------------------------------------------------------

    private wrapError(method: string, error: unknown): Error {
        if (error instanceof AxiosError) {
            const status = error.response?.status;
            const message = error.response?.data?.detail || error.response?.data?.message || error.message;
            return new Error(
                `[WebSource.${method}] HTTP ${status || "UNKNOWN"}: ${message}`
            );
        }
        if (error instanceof Error) {
            return new Error(`[WebSource.${method}] ${error.message}`);
        }
        return new Error(`[WebSource.${method}] Unknown error`);
    }
}
