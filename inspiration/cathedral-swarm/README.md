
# Cathedral Swarm — Coordination-as-a-Utility (Prod Scaffold)

This repository initializes a **7‑agent, prompt-native** system that treats **coordination as a utility**. 
It ships with:
- **Rust backend** stubs for core agents and orchestration traits
- **React + TypeScript + Vite** frontend with Tailwind and a minimal **shadcn/ui-like** Button
- Configs: `ubiq.toml`, `cohort-config.yaml`, `fallback-map.yaml`
- A visual heartbeat of the swarm and a states viewer

> Philosophy: failure is expected; recovery is designed. Prompts are current; agents are conductors.

## Quickstart

### Frontend
```bash
cd frontend
npm i
npm run dev   # http://localhost:5173
```

### Backend
```bash
cd backend
cargo build
cargo test
```

## Structure
```
backend/         # Rust trait + agent skeletons
frontend/        # Vite React TS + Tailwind + minimal shadcn-like components
config/          # Orchestration configs
SHIP_AUDIT.md    # Ship-readiness audit & checklist
```

## Agents (7)
- OracleVaultAgent (memory lineage)
- BellCastAgent (broadcast rhythm)
- FlyingButtressAgent (constraints)
- StainedGlassAgent (perspective variants)
- CloisterAgent (quiet verification)
- LatticeWorkAgent (execution mesh)
- MycelialPulseAgent (value ecology)

## Notes
- This is a **prod scaffold**: safe-by-default, opinionated, and ready to extend.
- No external API keys required. You can add LLM calls where indicated.
