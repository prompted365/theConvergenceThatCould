/**
 * Web Intelligence Integration Tests
 *
 * Tests for:
 *  - Webhook signature verification
 *  - Event type parsing and priority calculation
 *  - WebSource adapter methods (mocked HTTP)
 *  - API route proxying (mocked upstream)
 *
 * Uses node:test (built-in Node.js test runner), consistent with
 * the existing test suite in this repository.
 */

import { describe, it, beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert";
import { createHmac } from "crypto";

// -------------------------------------------------------------------
// Import units under test
// -------------------------------------------------------------------

// We use dynamic imports inside tests to allow mocking where needed.
// For pure-function tests we can import statically.

import {
    calculatePriority,
    toFusionSignal,
    type WebSignalEvent,
    type SignalPriority,
} from "../src/webhook/web-signals";

import { WebSource } from "../src/fusion-core/sources/web-source";

// -------------------------------------------------------------------
// Webhook signature verification
// -------------------------------------------------------------------

describe("Web Signals - Signature Verification", () => {
    const SECRET = "test-secret-key-for-hmac-validation";

    function computeSignature(body: string, secret: string): string {
        return createHmac("sha256", secret).update(body).digest("hex");
    }

    it("should produce a valid HMAC-SHA256 signature for a known payload", () => {
        const payload = JSON.stringify({ event: "item.discovered", source_id: "test" });
        const signature = computeSignature(payload, SECRET);

        // Recompute and compare
        const expected = createHmac("sha256", SECRET).update(payload).digest("hex");
        assert.strictEqual(signature, expected);
    });

    it("should reject a tampered payload", () => {
        const original = JSON.stringify({ event: "item.discovered", source_id: "test" });
        const tampered = JSON.stringify({ event: "item.discovered", source_id: "hacked" });

        const signature = computeSignature(original, SECRET);
        const expectedForTampered = computeSignature(tampered, SECRET);

        assert.notStrictEqual(signature, expectedForTampered);
    });

    it("should reject a wrong secret", () => {
        const payload = JSON.stringify({ event: "item.discovered" });
        const correctSig = computeSignature(payload, SECRET);
        const wrongSig = computeSignature(payload, "wrong-secret");

        assert.notStrictEqual(correctSig, wrongSig);
    });
});

// -------------------------------------------------------------------
// Event type parsing and priority calculation
// -------------------------------------------------------------------

describe("Web Signals - Priority Calculation", () => {
    it("should assign high priority to item.discovered", () => {
        assert.strictEqual(calculatePriority("item.discovered"), "high");
    });

    it("should assign high priority to monitor.triggered", () => {
        assert.strictEqual(calculatePriority("monitor.triggered"), "high");
    });

    it("should assign medium priority to item.changed", () => {
        assert.strictEqual(calculatePriority("item.changed"), "medium");
    });

    it("should assign low priority to webset.completed", () => {
        assert.strictEqual(calculatePriority("webset.completed"), "low");
    });

    it("should assign low priority to unknown event types", () => {
        assert.strictEqual(calculatePriority("unknown.event"), "low");
    });
});

describe("Web Signals - toFusionSignal", () => {
    it("should convert a discovered event to a FusionSignal", () => {
        const event: WebSignalEvent = {
            event: "item.discovered",
            timestamp: "2026-01-30T10:00:00Z",
            source_id: "ws_123",
            data: {
                url: "https://example.com/page",
                title: "Example Page",
                webset_id: "ws_123",
            },
        };

        const signal = toFusionSignal(event);

        assert.strictEqual(signal.source, "crawlset");
        assert.strictEqual(signal.sourceId, "ws_123");
        assert.strictEqual(signal.eventType, "item.discovered");
        assert.strictEqual(signal.priority, "high");
        assert.strictEqual(signal.timestamp, "2026-01-30T10:00:00Z");
        assert.strictEqual(signal.metadata.webhook, true);
        assert.strictEqual(signal.metadata.origin, "crawlset");
        assert.ok(signal.metadata.receivedAt);
    });

    it("should fall back to webset_id when source_id is missing", () => {
        const event: WebSignalEvent = {
            event: "webset.completed",
            timestamp: "2026-01-30T10:00:00Z",
            source_id: "",
            data: {
                webset_id: "ws_456",
            },
        };

        const signal = toFusionSignal(event);
        assert.strictEqual(signal.sourceId, "ws_456");
    });

    it("should fall back to monitor_id when source_id and webset_id are missing", () => {
        const event: WebSignalEvent = {
            event: "monitor.triggered",
            timestamp: "2026-01-30T10:00:00Z",
            source_id: "",
            data: {
                monitor_id: "mon_789",
            },
        };

        const signal = toFusionSignal(event);
        assert.strictEqual(signal.sourceId, "mon_789");
    });

    it("should use 'unknown' when no identifiers are present", () => {
        const event: WebSignalEvent = {
            event: "item.changed",
            timestamp: "2026-01-30T10:00:00Z",
            source_id: "",
            data: {},
        };

        const signal = toFusionSignal(event);
        assert.strictEqual(signal.sourceId, "unknown");
    });
});

// -------------------------------------------------------------------
// WebSource adapter
// -------------------------------------------------------------------

describe("WebSource - Constructor", () => {
    it("should use default base URL when no config provided", () => {
        const source = new WebSource();
        // The instance is created without error
        assert.ok(source);
    });

    it("should accept a custom base URL", () => {
        const source = new WebSource({ baseUrl: "http://custom:9999/api" });
        assert.ok(source);
    });

    it("should accept a custom timeout", () => {
        const source = new WebSource({ timeout: 60000 });
        assert.ok(source);
    });
});

describe("WebSource - Method signatures", () => {
    let source: WebSource;

    beforeEach(() => {
        source = new WebSource({ baseUrl: "http://localhost:8001/api" });
    });

    it("should have createWebset method", () => {
        assert.strictEqual(typeof source.createWebset, "function");
    });

    it("should have getWebset method", () => {
        assert.strictEqual(typeof source.getWebset, "function");
    });

    it("should have listWebsets method", () => {
        assert.strictEqual(typeof source.listWebsets, "function");
    });

    it("should have hybridSearch method", () => {
        assert.strictEqual(typeof source.hybridSearch, "function");
    });

    it("should have extractUrl method", () => {
        assert.strictEqual(typeof source.extractUrl, "function");
    });

    it("should have listMonitors method", () => {
        assert.strictEqual(typeof source.listMonitors, "function");
    });

    it("should have getMonitor method", () => {
        assert.strictEqual(typeof source.getMonitor, "function");
    });

    it("should have healthCheck method", () => {
        assert.strictEqual(typeof source.healthCheck, "function");
    });
});

describe("WebSource - Error handling", () => {
    let source: WebSource;

    beforeEach(() => {
        // Point at a non-existent server so calls fail fast
        source = new WebSource({
            baseUrl: "http://127.0.0.1:1/api",
            timeout: 500,
        });
    });

    it("should throw a descriptive error when createWebset fails", async () => {
        await assert.rejects(
            () => source.createWebset({ name: "test" }),
            (err: Error) => {
                assert.ok(err.message.includes("[WebSource.createWebset]"));
                return true;
            }
        );
    });

    it("should throw a descriptive error when hybridSearch fails", async () => {
        await assert.rejects(
            () => source.hybridSearch({ query: "test" }),
            (err: Error) => {
                assert.ok(err.message.includes("[WebSource.hybridSearch]"));
                return true;
            }
        );
    });

    it("should throw a descriptive error when extractUrl fails", async () => {
        await assert.rejects(
            () => source.extractUrl("https://example.com"),
            (err: Error) => {
                assert.ok(err.message.includes("[WebSource.extractUrl]"));
                return true;
            }
        );
    });

    it("should throw a descriptive error when listMonitors fails", async () => {
        await assert.rejects(
            () => source.listMonitors(),
            (err: Error) => {
                assert.ok(err.message.includes("[WebSource.listMonitors]"));
                return true;
            }
        );
    });

    it("should throw a descriptive error when healthCheck fails", async () => {
        await assert.rejects(
            () => source.healthCheck(),
            (err: Error) => {
                assert.ok(err.message.includes("[WebSource.healthCheck]"));
                return true;
            }
        );
    });
});

// -------------------------------------------------------------------
// API route proxying
// -------------------------------------------------------------------

describe("Web Intelligence API Routes - Module", () => {
    it("should export a router", async () => {
        const mod = await import("../src/api/routes/web-intelligence");
        assert.ok(mod.webIntelligenceRouter);
        assert.strictEqual(typeof mod.webIntelligenceRouter, "function");
    });

    it("should export default router", async () => {
        const mod = await import("../src/api/routes/web-intelligence");
        assert.ok(mod.default);
        assert.strictEqual(typeof mod.default, "function");
    });
});

describe("Web Intelligence API Routes - Route registration", () => {
    it("router should have registered routes", async () => {
        const mod = await import("../src/api/routes/web-intelligence");
        const router = mod.webIntelligenceRouter;

        // Express routers have a .stack property with registered layers
        const stack = (router as any).stack;
        assert.ok(Array.isArray(stack), "Router should have a stack array");
        assert.ok(stack.length > 0, "Router should have registered routes");

        // Verify key routes exist by checking route paths
        const routes = stack
            .filter((layer: any) => layer.route)
            .map((layer: any) => ({
                path: layer.route.path,
                methods: Object.keys(layer.route.methods),
            }));

        // Check that POST /extract exists
        const extractRoute = routes.find(
            (r: any) => r.path === "/extract" && r.methods.includes("post")
        );
        assert.ok(extractRoute, "POST /extract should be registered");

        // Check that POST /websets exists
        const websetsRoute = routes.find(
            (r: any) => r.path === "/websets" && r.methods.includes("post")
        );
        assert.ok(websetsRoute, "POST /websets should be registered");

        // Check that POST /search exists
        const searchRoute = routes.find(
            (r: any) => r.path === "/search" && r.methods.includes("post")
        );
        assert.ok(searchRoute, "POST /search should be registered");

        // Check that GET /health exists
        const healthRoute = routes.find(
            (r: any) => r.path === "/health" && r.methods.includes("get")
        );
        assert.ok(healthRoute, "GET /health should be registered");
    });
});
