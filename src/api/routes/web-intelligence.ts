import { Router, Request, Response } from "express";
import axios, { AxiosError } from "axios";

/**
 * Web Intelligence API Routes
 *
 * Proxies key crawlset endpoints through operationTorque so that
 * consumers only need a single API surface. The crawlset backend
 * runs behind Docker on port 8001 by default.
 *
 * Routes:
 *   POST   /extract           -> crawlset /api/extraction/extract
 *   POST   /websets            -> crawlset /api/websets
 *   GET    /websets/:id        -> crawlset /api/websets/:id
 *   GET    /websets/:id/search -> crawlset /api/websets/:id/search
 *   POST   /monitors          -> crawlset /api/monitors
 *   POST   /search            -> crawlset /api/search/query
 */

const CRAWLSET_BASE_URL =
    process.env.CRAWLSET_API_URL || "http://localhost:8001/api";

const router = Router();

// -------------------------------------------------------------------
// Helpers
// -------------------------------------------------------------------

/**
 * Forward a request to the crawlset backend and pipe the response back.
 */
async function proxyRequest(
    req: Request,
    res: Response,
    method: "get" | "post",
    crawlsetPath: string
): Promise<void> {
    const url = `${CRAWLSET_BASE_URL}${crawlsetPath}`;

    try {
        const config: Record<string, unknown> = {
            method,
            url,
            headers: {
                "Content-Type": "application/json",
            },
            timeout: 30000,
        };

        // Forward query params for GET requests
        if (method === "get" && Object.keys(req.query).length > 0) {
            config.params = req.query;
        }

        // Forward body for POST requests
        if (method === "post" && req.body) {
            config.data = req.body;
        }

        const response = await axios(config as any);
        res.status(response.status).json(response.data);
    } catch (error) {
        if (error instanceof AxiosError) {
            const status = error.response?.status || 502;
            const detail =
                error.response?.data?.detail ||
                error.response?.data?.message ||
                error.message;

            console.error(
                `[web-intelligence] Proxy error (${method.toUpperCase()} ${crawlsetPath}): ${status} ${detail}`
            );

            res.status(status).json({
                error: "Crawlset proxy error",
                detail,
                upstream_status: status,
            });
            return;
        }

        console.error("[web-intelligence] Unexpected proxy error:", error);
        res.status(500).json({ error: "Internal proxy error" });
    }
}

// -------------------------------------------------------------------
// Routes
// -------------------------------------------------------------------

/**
 * POST /extract
 * Extract content from a URL via crawlset.
 */
router.post("/extract", async (req: Request, res: Response) => {
    await proxyRequest(req, res, "post", "/extraction/extract");
});

/**
 * POST /websets
 * Create a new webset collection.
 */
router.post("/websets", async (req: Request, res: Response) => {
    await proxyRequest(req, res, "post", "/websets");
});

/**
 * GET /websets/:id
 * Get a specific webset by ID.
 */
router.get("/websets/:id", async (req: Request, res: Response) => {
    await proxyRequest(req, res, "get", `/websets/${req.params.id}`);
});

/**
 * GET /websets/:id/search
 * Search within a specific webset (query params forwarded).
 */
router.get("/websets/:id/search", async (req: Request, res: Response) => {
    await proxyRequest(req, res, "get", `/websets/${req.params.id}/search`);
});

/**
 * POST /monitors
 * Create a new monitor (scheduled content check).
 */
router.post("/monitors", async (req: Request, res: Response) => {
    await proxyRequest(req, res, "post", "/monitors");
});

/**
 * POST /search
 * Global hybrid search across all websets.
 */
router.post("/search", async (req: Request, res: Response) => {
    await proxyRequest(req, res, "post", "/search/query");
});

/**
 * GET /health
 * Health check for the web intelligence proxy layer.
 */
router.get("/health", async (_req: Request, res: Response) => {
    try {
        // Health endpoint is at server root, not under /api base path
        const rootUrl = CRAWLSET_BASE_URL.replace(/\/api\/?$/, "");
        const response = await axios.get(`${rootUrl}/health`, {
            timeout: 5000,
        });
        res.json({
            status: "healthy",
            crawlset: response.data,
            timestamp: new Date().toISOString(),
        });
    } catch (error) {
        res.status(503).json({
            status: "degraded",
            crawlset: "unreachable",
            error: error instanceof Error ? error.message : "Unknown error",
            timestamp: new Date().toISOString(),
        });
    }
});

export { router as webIntelligenceRouter };
export default router;
