# Ubiquitous GTM Engine — Upgraded (v0.2.0)

Primitive, brand-agnostic GTM runtime that treats **strategy as code**:
- SQLite persistence via `sqlx`
- Idempotent ingest (`event_id` / `(source, external_id)`)
- JWT auth (roles: `admin`, `ops`, `viewer`)
- Event mapping (`config/event_map.yaml`) → `{kind,tags,props}`
- Dependency-aware milestone engine
- Seed simulation packs
- Minimal dark-mode dashboard shell

## Quickstart
```bash
cp .env.example .env
cargo run
# http://127.0.0.1:8080
```

## Endpoints
- `POST /api/ingest/{partner}` — raw partner payload → normalized events
- `POST /api/events` — push normalized events
- `GET /api/kpis` / `POST /api/kpis`
- `GET /api/milestones` / `POST /api/milestones/evaluate`
- `GET /api/graph`

## Configure
- `config/ubiquitous.yaml` — actors, KPIs, graph, milestones (primitive)
- `config/event_map.yaml` — partners → transforms
- `migrations/` — schema
- `templates/` — UI shell
