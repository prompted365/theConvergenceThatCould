# Swarm Integration Quick Start

**TL;DR**: Launch 3 agents to integrate crawlset, archive theConvergenceThatCould, and add casial-core to Boris.

---

## 🎯 One-Command Launch (Recommended)

### Sequential Execution (Safe)

```bash
cd /Users/breydentaylor/operationTorque

# Agent 2: Archive theConvergenceThatCould (~5 min)
claude code "Read /private/tmp/claude/-Users-breydentaylor-operationTorque/c332fd9e-7a82-4a53-8c42-8ec4c62d3596/scratchpad/CONVERGENCE_INTEGRATION_INSTRUCTIONS.md and execute the archival plan. Reference docs/SWARM_INTEGRATION_HANDOFF.md Agent 2 for deliverables."

# Agent 3: Add casial-core to Boris (~3 min)
claude code "Add casial-core version 0.1.4 to crates/homeskillet_boris as a Cargo dependency. Reference docs/SWARM_INTEGRATION_HANDOFF.md Agent 3."

# Agent 1: Integrate crawlset (~15 min)
claude code "Read /private/tmp/claude/-Users-breydentaylor-operationTorque/c332fd9e-7a82-4a53-8c42-8ec4c62d3596/scratchpad/CRAWLSET_INTEGRATION_INSTRUCTIONS.md and execute the integration plan. Reference docs/SWARM_INTEGRATION_HANDOFF.md Agent 1."
```

---

## 📁 What Was Created

| File | Purpose |
|------|---------|
| `docs/PROMPTED365_ECOSYSTEM.md` | Integration ecosystem map |
| `docs/INTEGRATION_ACTION_PLAN.md` | Detailed execution plan with code |
| `docs/SWARM_INTEGRATION_HANDOFF.md` | Full swarm orchestration guide |
| `docs/SWARM_QUICK_START.md` | This file - quick reference |

**Agent Instruction Files** (scratchpad):
- `/private/tmp/.../CRAWLSET_INTEGRATION_INSTRUCTIONS.md`
- `/private/tmp/.../CONVERGENCE_INTEGRATION_INSTRUCTIONS.md`

---

## 🤖 Agent Assignments

| Agent | Task | Time | Dependencies |
|-------|------|------|--------------|
| **Agent 2**: convergence-archivist | Archive theConvergenceThatCould | ~5 min | None |
| **Agent 3**: casial-integrator | Add casial-core to Boris | ~3 min | None |
| **Agent 1**: crawlset-integrator | Integrate crawlset submodule | ~15 min | Clean git state |

---

## ✅ Success Criteria

- [ ] `docs/archive/convergence-reference/` exists with docs
- [ ] `crates/homeskillet_boris/Cargo.toml` has casial-core
- [ ] `vendor/crawlset` submodule added
- [ ] `docker-compose.web-intelligence.yml` created
- [ ] `src/webhook/web-signals.ts` created
- [ ] All tests pass

---

## 🚦 Validation

```bash
# Check all work complete
git status
docker-compose -f docker-compose.web-intelligence.yml config
cargo build --manifest-path crates/homeskillet_boris/Cargo.toml
npm test

# Commit if green
git add .
git commit -m "feat: integrate crawlset, archive convergence, add casial-core"
```

---

**Full Details**: See `docs/SWARM_INTEGRATION_HANDOFF.md`
**Execution Plan**: See `docs/INTEGRATION_ACTION_PLAN.md`
**Ecosystem Map**: See `docs/PROMPTED365_ECOSYSTEM.md`
