# prompted365 Integration Action Plan

**Date**: 2026-01-30
**Status**: Ready for Execution
**Based on**: Parallel subagent analysis of crawlset and theConvergenceThatCould

---

## Executive Summary

Two parallel subagent analyses have been completed:

### crawlset Analysis
**Verdict**: ✅ **INTEGRATE as Git Submodule + HTTP Service**
- Mature, production-ready web intelligence platform (15K+ lines Python, 8K+ TypeScript)
- Perfect architectural fit with operationTorque's signal processing substrate
- No dependency conflicts (Python backend, separate service)
- Complements MeetGeek webhooks for web signal ingestion

### theConvergenceThatCould Analysis
**Verdict**: 📚 **ARCHIVE for Reference + Selective Pattern Extraction**
- Redundant predecessor/parallel implementation (Jan 4-8, 2026)
- Boris WASM patterns 99% identical (theConvergenceThatCould predates current evolution)
- operationTorque's Boris WASM is canonical (published to crates.io)
- Extract confidence gates and meta-learning patterns only

---

## Recommended Actions

### Phase 1: Immediate (This Week)

#### A. Archive theConvergenceThatCould
```bash
# Create archive directory
mkdir -p docs/archive/convergence-reference

# Copy key documentation (from scratchpad analysis)
cp /private/tmp/claude/-Users-breydentaylor-operationTorque/c332fd9e-7a82-4a53-8c42-8ec4c62d3596/scratchpad/theConvergenceThatCould/HOMESKILLET_BORIS_V1_ARCHITECTURE.md docs/archive/convergence-reference/
cp /private/tmp/claude/-Users-breydentaylor-operationTorque/c332fd9e-7a82-4a53-8c42-8ec4c62d3596/scratchpad/theConvergenceThatCould/GPU_COST_COMPARISON.md docs/archive/convergence-reference/
cp /private/tmp/claude/-Users-breydentaylor-operationTorque/c332fd9e-7a82-4a53-8c42-8ec4c62d3596/scratchpad/theConvergenceThatCould/PRODUCTION_DEPLOYMENT.md docs/archive/convergence-reference/

# Create integration notes
cat > docs/archive/convergence-reference/README.md << 'EOF'
# theConvergenceThatCould Reference Archive

**Purpose**: Historical reference for operationTorque evolution
**Date Range**: January 4-8, 2026
**Status**: Archived - Boris WASM is canonical implementation

## What This Was

theConvergenceThatCould was an exploratory snapshot of operationTorque created during Boris WASM development. It demonstrates:
- Complete webhook/audit/fusion architecture
- GPU orchestration patterns
- Covenant/Fusion/Strike implementations (identical to Boris WASM)

## Why Archived

- Boris WASM (crates.io v1.0.0) is the canonical orchestration layer
- operationTorque's current implementation has evolved beyond this snapshot
- Code duplication would create maintenance burden

## What We Extracted

- Confidence gate patterns → Boris WASM enhancement candidate
- Meta-learning analysis → Already in operationTorque
- GPU cost analysis → Reference for future optimization

## Reference URL
https://github.com/prompted365/theConvergenceThatCould
EOF

# Update PROMPTED365_ECOSYSTEM.md
```

#### B. Integrate crawlset as Submodule
```bash
cd /Users/breydentaylor/operationTorque

# Add as submodule
git submodule add https://github.com/prompted365/crawlset.git vendor/crawlset
git submodule update --init --recursive

# Create docker-compose override for web intelligence
cat > docker-compose.web-intelligence.yml << 'EOF'
version: '3.8'

services:
  crawlset-redis:
    image: redis:7-alpine
    container_name: operationTorque-crawlset-redis
    ports:
      - "6379:6379"
    volumes:
      - crawlset-redis-data:/data

  crawlset-ruvector:
    build:
      context: ./vendor/crawlset/ruvector-service
    container_name: operationTorque-ruvector
    ports:
      - "6333:6333"
    volumes:
      - ruvector-data:/data

  crawlset-backend:
    build:
      context: ./vendor/crawlset/backend
    container_name: operationTorque-crawlset-backend
    ports:
      - "8001:8000"
    environment:
      - REDIS_URL=redis://crawlset-redis:6379/0
      - RUVECTOR_URL=http://crawlset-ruvector:6333
      - WEBHOOK_URL=http://host.docker.internal:3000/webhook/web-signals
      - WEBHOOK_SECRET=${CRAWLSET_WEBHOOK_SECRET}
      - ENABLE_WEBHOOKS=true
    depends_on:
      - crawlset-redis
      - crawlset-ruvector
    volumes:
      - crawlset-db:/app/data

volumes:
  crawlset-redis-data:
  ruvector-data:
  crawlset-db:
EOF

# Initialize environment
cp vendor/crawlset/.env.example vendor/crawlset/.env
# Edit vendor/crawlset/.env with your API keys

# Update .gitignore
echo "vendor/crawlset/.env" >> .gitignore

# Commit submodule
git add .gitmodules vendor/crawlset docker-compose.web-intelligence.yml .gitignore
git commit -m "feat: add crawlset as submodule for web intelligence layer"
```

### Phase 2: Integration Development (Week 2-3)

#### C. Create Web Signals Webhook
**File**: `src/webhook/web-signals.ts`

```typescript
import express, { Request, Response } from "express";
import { createHmac } from "crypto";
import { getFusionCore } from "../fusion-core/index.js";

export class WebSignalsWebhook {
  constructor(
    private port: number,
    private secret: string
  ) {}

  private verifySignature(rawBody: string, signature: string): boolean {
    const expected = createHmac("sha256", this.secret)
      .update(rawBody)
      .digest("hex");
    return signature === expected;
  }

  async handleWebsetEvent(req: Request, res: Response) {
    const signature = req.headers["x-crawlset-signature"] as string;

    if (!this.verifySignature(JSON.stringify(req.body), signature)) {
      return res.status(401).json({ error: "Invalid signature" });
    }

    const { event_type, webset_id, data, timestamp } = req.body;

    // Convert to fusion-core signal
    const signal = {
      type: `web.${event_type}`,
      timestamp,
      source: "crawlset",
      priority: this.calculatePriority(event_type),
      payload: {
        webset_id,
        data
      }
    };

    // Inject into fusion-core
    const fusionCore = getFusionCore();
    const result = await fusionCore.processSignal(signal);

    res.json({ status: "processed", result_id: result.id });
  }

  private calculatePriority(eventType: string): "high" | "medium" | "low" {
    if (eventType.includes("discovered")) return "high";
    if (eventType.includes("changed")) return "medium";
    return "low";
  }
}
```

#### D. Create Fusion-Core Web Source Adapter
**File**: `src/fusion-core/sources/web-source.ts`

```typescript
import axios from "axios";
import { SignalSource, Signal } from "./index.js";

export class WebSource implements SignalSource {
  name = "web-intelligence";
  private crawlsetUrl = "http://localhost:8001/api";

  async subscribe(handler: (signal: Signal) => Promise<void>) {
    this.signalHandler = handler;
  }

  async createWebset(name: string, searchQuery: string): Promise<string> {
    const response = await axios.post(`${this.crawlsetUrl}/websets`, {
      name,
      search_query: searchQuery,
      entity_type: "webpage"
    });
    return response.data.id;
  }

  async hybridSearch(query: string, alpha: number = 0.7): Promise<any[]> {
    const response = await axios.post(`${this.crawlsetUrl}/search/query`, {
      query,
      mode: "hybrid",
      alpha,  // 70% semantic, 30% keyword
      top_k: 20
    });

    return response.data.results.map(result => ({
      title: result.title,
      url: result.url,
      relevance_score: result.score,
      source: "web_intelligence"
    }));
  }

  async extractUrl(url: string): Promise<any> {
    const response = await axios.post(`${this.crawlsetUrl}/extraction/extract`, {
      url,
      extraction_type: "comprehensive"
    });
    return response.data;
  }
}
```

#### E. Create API Wrapper Routes
**File**: `src/api/routes/web-intelligence.ts`

```typescript
import express from "express";
import axios from "axios";

const router = express.Router();
const CRAWLSET_API = "http://localhost:8001/api";

// Proxy extract endpoint
router.post("/extract", async (req, res) => {
  try {
    const { url, extraction_type = "comprehensive" } = req.body;
    const response = await axios.post(`${CRAWLSET_API}/extraction/extract`, {
      url,
      extraction_type
    });
    res.json(response.data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Proxy webset operations
router.post("/websets", async (req, res) => {
  try {
    const response = await axios.post(`${CRAWLSET_API}/websets`, req.body);
    res.json(response.data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get("/websets/:id/search", async (req, res) => {
  try {
    const response = await axios.get(
      `${CRAWLSET_API}/websets/${req.params.id}/search`,
      { params: req.query }
    );
    res.json(response.data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Monitor operations
router.post("/monitors", async (req, res) => {
  try {
    const response = await axios.post(`${CRAWLSET_API}/monitors`, req.body);
    res.json(response.data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
```

### Phase 3: Documentation & Testing (Week 4)

#### F. Update Documentation

**Update**: `docs/PROMPTED365_ECOSYSTEM.md`
- Mark crawlset as ✅ Active Submodule
- Mark theConvergenceThatCould as 📚 Archived Reference
- Document integration points

**Create**: `docs/guides/WEB_INTELLIGENCE_GUIDE.md`
- How to use crawlset via operationTorque
- Webhook configuration
- Example workflows (monitoring, extraction, search)

**Create**: `docs/architecture/WEB_SIGNALS_ARCHITECTURE.md`
- Signal flow diagram: crawlset → webhook → fusion-core
- Integration patterns
- Performance characteristics

#### G. Testing Strategy

**Integration Tests**: `test/web-intelligence.test.ts`
```typescript
describe("Web Intelligence Integration", () => {
  it("should create webset via API", async () => {
    const res = await fetch("http://localhost:3000/api/web-intelligence/websets", {
      method: "POST",
      body: JSON.stringify({ name: "Test Webset", search_query: "AI news" })
    });
    expect(res.status).toBe(201);
  });

  it("should process web signals through fusion-core", async () => {
    const signal = {
      type: "web.item.discovered",
      source: "crawlset",
      payload: { url: "https://example.com" }
    };

    const result = await fusionCore.processSignal(signal);
    expect(result.processed).toBe(true);
  });

  it("should hybrid search across websets", async () => {
    const results = await webSource.hybridSearch("machine learning", 0.7);
    expect(results.length).toBeGreaterThan(0);
    expect(results[0]).toHaveProperty("relevance_score");
  });
});
```

---

## Casial-Core Integration (Bonus)

Based on PROMPTED365_ECOSYSTEM.md findings:

```bash
# Add casial-core to Boris WASM
cd crates/homeskillet_boris
cargo add casial-core --version 0.1.4

# Update Cargo.toml
[dependencies]
casial-core = "0.1.4"

# Use in Boris for paradox-resilient context coordination
```

**Why**: casial-core is YOUR published package (crates.io), provides consciousness-aware context management perfect for Boris orchestration.

---

## Success Metrics

### crawlset Integration
- [ ] Submodule added and initialized
- [ ] Docker Compose services running (Redis, RuVector, Backend)
- [ ] Web signals webhook receiving events
- [ ] Fusion-core processing web signals
- [ ] API wrapper routes functional
- [ ] Integration tests passing
- [ ] Documentation complete

### theConvergenceThatCould Archive
- [ ] Archive directory created (`docs/archive/convergence-reference/`)
- [ ] Key documentation copied
- [ ] Integration notes written
- [ ] PROMPTED365_ECOSYSTEM.md updated
- [ ] No code duplication (Boris WASM remains canonical)

### casial-core Integration (Optional)
- [ ] casial-core added to Boris Cargo.toml
- [ ] Context coordination patterns implemented
- [ ] Tests validate paradox resilience

---

## Risk Mitigation

| Risk | Mitigation |
|------|-----------|
| **Python/TypeScript Language Barrier** | HTTP APIs provide clean interface; no direct code coupling |
| **RuVector Shared State** | Namespace collections (crawlset_*, fusion_*) |
| **Webhook Delivery Reliability** | Implement retry logic with exponential backoff |
| **Boris WASM Confusion** | Clear documentation: Boris WASM (crates.io) is canonical |
| **Dependency Drift** | Pin versions in docker-compose, use submodule locks |

---

## Timeline

**Week 1** (This Week):
- Archive theConvergenceThatCould
- Add crawlset submodule
- Set up Docker Compose services

**Week 2-3**:
- Implement web signals webhook
- Create fusion-core web source adapter
- Build API wrapper routes

**Week 4**:
- Documentation
- Integration testing
- Production deployment prep

**Optional (Ongoing)**:
- casial-core Boris enhancement
- Confidence gate pattern extraction from theConvergenceThatCould

---

## Next Commands to Execute

```bash
# 1. Archive theConvergenceThatCould
mkdir -p docs/archive/convergence-reference
# (copy docs as shown in Phase 1A)

# 2. Integrate crawlset
git submodule add https://github.com/prompted365/crawlset.git vendor/crawlset
git submodule update --init --recursive

# 3. Create docker-compose override
# (as shown in Phase 1B)

# 4. Add casial-core to Boris
cd crates/homeskillet_boris && cargo add casial-core --version 0.1.4

# 5. Commit changes
git add .
git commit -m "feat: integrate crawlset submodule, archive theConvergenceThatCould reference"
```

---

**Status**: ✅ Ready for Execution
**Approver**: @breydentaylor
**Next Review**: After Phase 1 completion
