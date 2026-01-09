# HOSTED\_README.md

**Document owner:** Prompted LLC (Breyden E. Taylor)
**Purpose:** Explain our system implementation, how we plan to integrate with HostedAI’s GPUaaS platform, and enumerate all **assumptions we made** (clearly flagged) so your team can confirm or correct them.

---

## 0) Quick context

We operate a two‑tier, MoE‑aware LLM pipeline:

* **Router (light):** Gemma‑3‑270M (MLX 4/5/6/8‑bit) for classification / extraction / summarization.
* **Reasoner (heavy, MoE):** Qwen3‑30B‑A3B (MLX 4‑bit) for moderate/complex tasks; `<think>` is optional and disabled by default.

Current deliverables:

* **Rust service** (Axum) exposing `/classify` and `/run`.
* **Inference engine** abstraction; current backend embeds **Python MLX** via **PyO3**.
* **WASM module** for client‑side lightweight classification (browser/edge).
* **Python wheel** (maturin) exposing `init()`, `classify()`, and `run()` for teams that prefer Python.

This design anticipates HostedAI’s **software‑defined GPU** model—multi‑tenant vGPU core execution, adaptive scheduling across **GPU pools**, and Intelligent Memory Management (IMM). See *“Software‑Defined GPU requirements” (page 5)* and the *GPUaaS architecture diagram (page 6)* in your whitepaper.&#x20;

---

## 1) Our system architecture (what we run on our side)

### 1.1 Components

* **`crates/orchestrator` (Rust):**

  * Routes requests.
  * Defines `InferenceEngine` trait.
  * Includes `HostedAiConnector` (stub) anticipating allocate→run→release semantics for vGPU resources (TFLOPS/VRAM) from **GPU pools**. **Assumption \[A2], \[A3]**.
  * Maps workload classes to the small (Gemma) vs. MoE (Qwen A3B) path.

* **`crates/engine_pymlx` (Rust + PyO3):**

  * Calls `mlx_lm.load()` and `mlx_lm.generate()` under the hood.
  * Keeps Gemma resident; lazy‑loads Qwen.
  * Enforces prompt/context caps to control KV growth (important for MoE).

* **`crates/service` (Rust / Axum):**

  * `/classify` → JSON `{category, complexity, latency_ms}`
  * `/run` → routed output (Gemma or Qwen)
  * Reads config from `~/.orchestrator/config.yaml`.

* **`crates/wasm_classifier` (WASM):**

  * Heuristic client‑side classifier for portals/edge.

* **`crates/pyffi` (PyO3 + maturin):**

  * Python wheel exposing the Rust orchestrator (for scripting workflows).

### 1.2 Runtime defaults

* **Gemma‑3‑270M (MLX 5‑bit)**

  * `context_limit: 2048`, `temperature: 0.1`, `max_new_tokens: 96`
  * Role: fast classification/extract/summary.

* **Qwen3‑30B‑A3B (MLX 4‑bit, MoE)**

  * `context_limit: 4096`, `temperature: 0.7`, `max_new_tokens: 512`, `enable_thinking: false`
  * Role: moderate/complex reasoning; `<think>` toggled per task.
  * We keep **batch = 1** by design on consumer hardware (MoE batching inefficiency).

### 1.3 Security & data handling

* We redact emails/phones/API keys before any file sync (Obsidian module in the Python build).
* Logs omit request bodies and secrets.
* All calls are budget‑capped (tokens/context) to constrain memory and latency.

---

## 2) Integration model with HostedAI

Our orchestration aligns to HostedAI’s software‑defined GPU approach:

* **Multi‑tenant GPUaaS:** multiple users share GPU pools concurrently with isolation. (*Diagram & text on page 6.*)&#x20;
* **Adaptive scheduling across GPU pools:** the scheduler optimizes utilization for multiple processes sharing GPUs. (*Diagram box: “Adaptive Scheduling”.*)&#x20;
* **Intelligent Memory Management (IMM):** system RAM can supplement VRAM; user tasks are prioritized and isolated. (*Diagram box: “Intelligent Memory Management”.*)&#x20;
* **Overcommit/overprovisioning:** provision workloads > physical GPU capacity while controlling contention. (*Right column on page 6; and list on page 4.*)&#x20;
* **Requirements we rely on:** multi‑tenancy, GPU core isolation, GPU memory allocation isolation, efficient scheduling across pools, fast storage/network IO, and normalization across different GPU cards/vendors. (*Page 5 requirements grid.*)&#x20;

### 2.1 Control plane flow (allocate→run→release)

We propose a simple REST flow; method names/paths are placeholders pending your API:

1. **Allocate vGPU resources** (from a pool)

   * `POST /v1/pools/{pool_id}/allocations`
   * Body: `{ "flops_t": <tera_flops>, "vram_mb": <int>, "job_id": "<uuid>", "overcommit": <bool> }`
   * Returns: `{ "alloc_id": "<id>", "expires_at": "<ts>", "limits": { "flops_t": ..., "vram_mb": ... } }`
   * **Assumptions \[A2], \[A3], \[A5]** (pooling, overcommit, REST). See *page 6* (“GPU pools”, “Overcommit/overprovisioning”).&#x20;

2. **Run workload**

   * We bind the allocation to a job execution on our side (Qwen A3B or Gemma path).
   * IMM on your side ensures VRAM/RAM interplay & priority; scheduler keeps multi‑tenant fairness. (*Page 6 diagram narrative; page 5 requirements.*)&#x20;

3. **Release**

   * `POST /v1/allocations/{alloc_id}/release`
   * Optional metrics upload (tokens, duration, peak RSS, model id).

4. **Telemetry (optional)**

   * `POST /v1/metrics` with per‑job utilization and billing attributes.
   * **Assumption \[A10]**: we can push job‑level metrics to align with HostedAI metering/billing components described in the *hyperconverged platform* section. (*Page 7 bullets: metering/billing, REST API.*)&#x20;

### 2.2 Scheduling & isolation mapping

* We **never** request full‑GPU passthrough; we always request **resource shares** (TFLOPS/VRAM) from a **pool**, expecting **core isolation** and **memory allocation isolation**. (*Page 5 “GPU core isolation”, “GPU memory allocation isolation”.*)&#x20;
* We expect HostedAI to **normalize heterogeneous GPU cards** so our request units remain portable. (*Page 5 “Normalization of GPU cards”.*)&#x20;
* We rely on **fast storage and network IO** between the scheduler and our workers. (*Page 5 “Fast Storage IO”, “Fast Network IO”.*)&#x20;

---

## 3) API shapes we will call (proposed)

> **Note:** These are **assumptions** pending your published API or OpenAPI spec.

* `POST /v1/pools/{pool_id}/allocations` → Allocation request
  Body:

  ```json
  {
    "flops_t": 30,
    "vram_mb": 20000,
    "job_id": "a1b2c3",
    "overcommit": true
  }
  ```

  Response:

  ```json
  {
    "alloc_id": "vgpu_123",
    "expires_at": "2025-10-01T12:30:00Z",
    "limits": { "flops_t": 30, "vram_mb": 20000 }
  }
  ```

* `POST /v1/allocations/{alloc_id}/release` → Release resources

* `GET /v1/pools` → enumerate pools (public vs. reserved); **Assumption \[A5]**; see *“Scaling” section about public/private pools (page 6).*&#x20;

* `POST /v1/metrics` → append job metrics (tokens, duration, model, billable units); **Assumption \[A10]**; see *page 7 (“Metering and billing tools”, “REST API”)*.&#x20;

---

## 4) Failure modes & backoff

* **Allocation denied / 429** → exponential backoff with jitter; failover to next pool (if configured).
* **Preemption** (if overcommit triggers reclaim): we checkpoint prompt/state and resubmit. **Assumption \[A9]** (preemption semantics documented—TBD).
* **IMM spill to system RAM** on your side should be transparent to us; we only observe latency variance. (*IMM notes on page 6.*)&#x20;

---

## 5) Security & multi‑tenancy expectations

* **User access isolation** and **secure multi‑tenancy**: mandatory. (*Page 5: “User access isolation and security”, “Multi‑tenancy”.*)&#x20;
* **No side‑channel leakage** across tenants in the same pool.
* **RBAC & team workspaces** in your user/admin panels map to our project IDs & API keys. (*Page 7: “Team roles, Workspaces, RBAC”.*)&#x20;

---

## 6) Deployment steps

### 6.1 Our side

1. Build service:

```bash
# Python deps for local MLX engine
python -m pip install -U mlx mlx-lm

# Run Rust HTTP service
cargo run -p service
```

2. Configure:

```yaml
# ~/.orchestrator/config.yaml
models:
  gemma: { repo: "mlx-community/gemma-3-270m-5bit", context_limit: 2048, temperature: 0.1, top_p: 0.9, max_new_tokens: 96 }
  qwen:  { repo: "lmstudio-community/Qwen3-30B-A3B-MLX-4bit", context_limit: 4096, temperature: 0.7, top_p: 0.95, max_new_tokens: 512, enable_thinking: false }
hosted_ai:
  base_url: "https://api.hosted.ai"     # placeholder
  api_key: "…"
  pool: "default"
  overcommit: true
```

3. Health checks: `/classify` warm → `/run` with moderate prompt; watch latency envelopes.

### 6.2 Your side (what we expect)

* Provide a **pool ID** (public or reserved) and API credentials. (*Public/private pools per “Scaling”, page 6.*)&#x20;
* Confirm **allocation endpoint** and the exact resource units (TFLOPS, VRAM MB) we can request.
* Confirm **overcommit** policy and **preemption** semantics. (*Overcommit on page 6; 100% utilization and lower CAPEX/pricing goals on page 4.*)&#x20;
* Share rate limits, quotas, and SLOs.

---

## 7) Validation plan

* **Functional:** 100 sample jobs across categories; correct routing 95%+.
* **Performance:** p50/p95 latency within target windows under pool allocations we request.
* **Isolation:** no cross‑tenant leakage; synthetic adversarial tests pass.
* **Billing/metrics:** token counts and durations reconcile between our logs and your metering. (*“Metering and billing tools”, page 7.*)&#x20;

---

## 8) **ASSUMPTIONS WE MADE**  ✅ **(PLEASE CONFIRM / CORRECT)**

We call these out inline above using labels **\[A#]**:

**\[A1]** HostedAI exposes a **REST API** for GPUaaS control plane (allocate, release, metrics).
*Rationale:* Whitepaper lists **REST API** and integration surfaces in the hyperconverged platform. (*Page 7.*)&#x20;

**\[A2]** Allocation is **pool‑scoped**, and requests are expressed in **TFLOPS** and **VRAM MB** (not “entire GPU instances”).
*Rationale:* “Users pay for GPU resources… allocated from GPU pools,” not whole cards. (*Page 6.*)&#x20;

**\[A3]** **Overcommit/overprovisioning** is supported and configurable per pool or allocation; preemption or throttling semantics are documented.
*Rationale:* Overcommit is a first‑class feature; IMM and scheduling arbitrate contention. (*Page 6 and bullet list on page 4.*)&#x20;

**\[A4]** **Intelligent Memory Management (IMM)** allows **system RAM to supplement VRAM** transparently to our client.
*Rationale:* Diagram and caption indicate this; we expect only latency variance. (*Page 6.*)&#x20;

**\[A5]** There are **public** and **private/reserved** GPU pools; we will be assigned at least one.
*Rationale:* “Scaling” sub‑section specifies pool types. (*Page 6.*)&#x20;

**\[A6]** **GPU core isolation** and **GPU memory allocation isolation** are enforced per allocation.
*Rationale:* Listed as core requirements. (*Page 5.*)&#x20;

**\[A7]** **User access isolation & security** are guaranteed for multi‑tenant pools.
*Rationale:* Requirement item. (*Page 5.*)&#x20;

**\[A8]** **Normalization across GPU vendors** exists, so our TFLOPS/VRAM requests are portable.
*Rationale:* Requirement item. (*Page 5.*)&#x20;

**\[A9]** If overcommit triggers **preemption/reallocation**, we receive a clear signal (status or webhook) to retry or resume.
*Rationale:* Not explicitly in the paper; inferred from overcommit practical ops. **Please confirm.**

**\[A10]** We can push **metrics** or you will pull them; either way, job‑level metering integrates with your **billing tools**.
*Rationale:* “Metering and billing tools,” “REST API”. (*Page 7.*)&#x20;

**\[A11]** Network/storage fabrics meet the “**Fast Network IO / Fast Storage IO**” thresholds so scheduling isn’t IO‑bound.
*Rationale:* Requirements list. (*Page 5.*)&#x20;

**\[A12]** SLO targets: Utilization driven toward **≈100%** at pool level without breaching latency SLOs for interactive inference.
*Rationale:* Goals listed (100% utilization, lower CAPEX/pricing). (*Page 4.*)&#x20;

**\[A13]** Admin & user panels support **RBAC/workspaces**, and we can map our project IDs to your tenants.
*Rationale:* Hyperconverged platform capabilities. (*Page 7.*)&#x20;

---

## 9) What we need from HostedAI to finalize

1. **OpenAPI/Swagger** (or equivalent) for allocate/release/metrics/pools endpoints.
2. **Pool assignment** (public or reserved) + rate limits/quotas.
3. **Overcommit policy** & **preemption contract** (signals, grace windows).
4. **Billing unit** definition (per‑second TFLOPS? VRAM‑seconds? request tokens?).
5. **Isolation guarantees** (core/memory isolation levels, side‑channel mitigations).
6. **Staging environment** access for end‑to‑end tests.

---

## 10) Appendix A — Config keys we honor

```yaml
models.gemma|qwen.repo
models.gemma|qwen.context_limit
models.gemma|qwen.temperature
models.gemma|qwen.top_p
models.gemma|qwen.max_new_tokens
models.qwen.enable_thinking
hosted_ai.base_url | api_key | pool | overcommit
```

---

## 11) Appendix B — Local test commands

```bash
# Start service
cargo run -p service

# Classify
curl -s http://localhost:8080/classify -X POST -H 'content-type: application/json' \
  -d '{"text":"Summarize MoE routing on MLX."}'

# Run (routed)
curl -s http://localhost:8080/run -X POST -H 'content-type: application/json' \
  -d '{"text":"Explain how to cap KV cache growth for a 30B MoE on M2 Max."}'
```

---

## 12) Appendix C — Glossary mapping

* **vGPU:** Virtualized share of GPU compute/memory from a pool. (*Page 6 visuals/text.*)&#x20;
* **IMM:** Intelligent Memory Management (spill/priority across VRAM & system RAM). (*Page 6.*)&#x20;
* **Adaptive scheduling:** Optimizes multi‑process sharing on a GPU. (*Page 6.*)&#x20;

---

**Contact:** [integrations@prompted.ai](mailto:integrations@prompted.ai) (Prompted LLC)

---

⏩ **Potential Next Step**
Send us your **staging API details** (endpoints, auth, pool IDs) and confirm or edit the **Assumptions** list above (especially \[A2], \[A3], \[A4], \[A5], \[A9], \[A10]). We’ll wire the real calls and ship a conformance test run.
