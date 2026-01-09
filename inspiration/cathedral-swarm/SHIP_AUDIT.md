
# Ship Readiness Audit — Cathedral Swarm

## ✅ Included
- ✅ **Buildable Rust crate** (`backend/`) with agents and traits
- ✅ **Vite React TS** app (`frontend/`) with Tailwind
- ✅ Minimal **shadcn/ui-like Button** (local component to avoid generator coupling)
- ✅ **Configs** (`config/ubiq.toml`, `config/cohort-config.yaml`, `config/fallback-map.yaml`)
- ✅ **States viewer** and **Harmony graph stub**

## 🔐 Resilience Primitives (baked-in)
- Heartbeat state (`/frontend/src/lib/pulseChannel.ts`) with synthetic pulse
- Fallback map (`config/fallback-map.yaml`) describing trip conditions
- Constraint guard in backend trait (`ConstraintGuard`) applied by agents

## 🧪 Tests
- `backend/src/lib.rs` includes simple unit tests for the agent trait contracts.

## ⚠️ Known Gaps (deliberate for clarity)
- No external LLM provider wired. Add your provider in `frontend/src/lib/promptRouter.ts`.
- No HTTP between FE/BE yet. Add Actix/Axum (Rust) as needed.
- Shadcn/ui is emulated locally to avoid a long init; replace with real shadcn generator later.

## 📦 Deployment
- Frontend: Vite static build → any CDN
- Backend: Cargo build → containerize when HTTP added (suggest: Axum + Tokio)

## Next 60–90 minutes (owner’s checklist)
- [ ] Wire a health endpoint in Rust (`/healthz`)
- [ ] Add `Axum` + `serde` to expose `states.json`
- [ ] Replace local `Button` with official shadcn/ui via generator
- [ ] Connect real-time bus (Pulsar/Kafka) or persist states in Postgres
- [ ] Add auth (Clerk/Auth.js) if needed
