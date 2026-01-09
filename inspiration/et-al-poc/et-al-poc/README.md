# et-al-poc — Etlon × Ubiquity Harpoon POC (Rust/WASM + Reflex UI)

**Goal:** Ship a *single monorepo* that validates advanced infrastructure (e.g., Hosted.ai SD‑GPU)
with a novel Hebbian/temporal workload (**Etlon**) and an ingestion/prowling layer (**Ubiquity Harpoon**).
The system is phase‑toggled, hygiene‑first, and built to run fast and clean.

## Stack
- **Rust workspace** (library crates + binary runner)
  - `etlon_core` — Hebbian network primitives
  - `stdp_lib` — STDP learning (pure Rust; optional C-FFI sparkle behind feature)
  - `corr_tracker` — correlation matrix + temporal buffer
  - `hygiene_engine` — hygiene & maintenance primitives
  - `ubiquity_harpoon` — multi‑language ingestion & winching anchors
  - `temporal_cons` — temporal consciousness preview
  - `orchestrator` — resource optimization, phase toggles, runtime glue
  - `ffi_bridge` — optional C hook for low‑level perf (safe by default; gated)
  - `apps/runner` — binary entrypoint
- **UI**
  - `ui/` — Python [Reflex](https://reflex.dev) front‑end + FastAPI backend endpoints to flip phase toggles.

## Phases (toggle in `config/config.toml`)
- Phase 1: Infrastructure setup simulation
- Phase 2: Etlon core implementation (hebbian + STDP)
- Phase 3: Stress tests (memory/correlation)
- Phase 4: Advanced features (Temporal Consciousness + Harpoon punchline)

> All phases can be enabled/disabled independently.

## Quick Start
1) **Build Rust workspace**
```bash
cd et-al-poc
cargo build
```

2) **Run the CLI**
```bash
cargo run -p runner -- --config ./config/config.toml --hosted ./config/hosted_ai.yaml
```

3) **(Optional) Launch UI**
```bash
cd ui
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python app/app.py  # starts Reflex dev; FastAPI available under /api
```

## Notes
- GPU code is feature‑gated; defaults compile everywhere. Enable when environment supports (`--features gpu,c-ffi`).  
- The C module is intentionally minimal to compile portably; compilers will auto‑vectorize on x86_64.
- Hygiene/maintenance are first‑class primitives and run in the harpoon envelope loop.

License: Apache‑2.0
