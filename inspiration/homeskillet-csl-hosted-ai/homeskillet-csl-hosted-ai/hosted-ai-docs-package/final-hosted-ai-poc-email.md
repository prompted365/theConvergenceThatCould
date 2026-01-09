# Final Hosted AI POC Email

**Subject:** Hosted AI POC – Technical Package & Repository Reference

---

Hi Tom, Julian, Vlad,

Here is the technical package for our Hosted AI POC. The repository includes the full orchestration platform, documentation, and audit evidence.

**Repository:** https://github.com/prompted365/homeskillet-csl.git  
**Platform:** Harpoon Orchestration Platform
**Branch:** `hosted-ai`

**Integration model**  
– Our platform runs orchestration and routing at the **platform layer**, consuming Hosted AI GPUaaS endpoints at the **compute layer**.  
– Current build is **CPU-first**, validated locally; the Hosted AI API adapter and live-test harness are complete and await endpoint credentials.

**Key contents**  
– `crates/orchestrator/src/hosted_ai.rs` – HTTP client with retry / circuit breaker  
– `crates/orchestrator/src/metrics.rs` – Prometheus instrumentation (`/metrics`)  
– `HOSTED_AI_README.md` – POC architecture and integration notes  
– `docs/status.yaml` – feature flags & readiness matrix  
– `docs/audits/` – capabilities log + test evidence  
– `configs/models.yaml` – model mapping for your catalog  
– `.env.example` – safe POC defaults configured

Happy to supply any additional materials or clarifications you may need.

Thank you again for your patience.

Best,  
Breyden Taylor | Prompted LLC  
breyden@prompted.community | (+1) 877-821-2765.
