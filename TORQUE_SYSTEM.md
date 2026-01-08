# operationTorque System Overview

## 🎯 What We Built

### Context-Aware Intelligence Engine
operationTorque is now a **context-aware force multiplier** that understands your entire operational landscape. No dashboards, just pure command-driven speed.

## 🏗️ Architecture

```
operationTorque/
├── src/
│   ├── fusion-core/           # Unified signal processing
│   │   ├── context/           # Context persistence layer
│   │   ├── automate/          # Action routing
│   │   ├── classify/          # Signal evaluation
│   │   ├── ingest/            # Raw signal intake
│   │   └── anchors/           # Actor & pattern tracking
│   ├── torque-ui/             # Raycast-style interface
│   │   ├── CommandPalette.ts # Command system
│   │   └── cli.ts            # Terminal interface
│   └── registry/              # Boris orchestration
│       └── BorisPipelineExecutor.ts
└── contexts/                  # Persistent context storage
    ├── ventures/
    ├── stakeholders/
    └── projects/
```

## 🚀 Quick Start

### Launch the Torque CLI
```bash
npx ts-node src/torque-ui/cli.ts
# or alias it:
alias torque='npx ts-node /path/to/operationTorque/src/torque-ui/cli.ts'
```

### Key Commands

**Global Hotkeys:**
- `Cmd+K` - Quick search across everything
- `Cmd+/` - Switch context (venture/project)
- `Tab` - Open radial menu
- `Cmd+Space` - Toggle command palette

**Context Commands:**
- `Cmd+1` - Switch to Sunlink
- `Cmd+2` - Switch to VoiceLens
- `Cmd+3` - Switch to EESystem
- `Cmd+4` - Switch to Forge
- `Cmd+5` - Switch to Ubiquity

**Capture Commands:**
- `Cmd+T` - Capture thought
- `Cmd+D` - Capture decision
- `Cmd+B` - Capture blocker

**Analysis Commands:**
- `Cmd+Shift+C` - Correlate in current context
- `Cmd+Shift+X` - Cross-venture correlation
- `Cmd+Shift+P` - Search patterns

## 🧠 Core Concepts

### Context-Centric Architecture
Every piece of data knows where it belongs:
- **Venture** (sunlink, voicelens, eesystem, forge, ubiquity)
- **Project** (specific initiatives)
- **Stakeholder** (people involved)
- **Thread** (conversation/work streams)

### Memory Pools
Inspired by Ubiquity but practical:
- **Immediate** - Current session
- **Working** - Last 24 hours
- **Contextual** - Project lifetime
- **Pattern** - Discovered patterns
- **Relationships** - People connections

### Signal Sources
Multi-stream awareness from:
- MeetGeek transcripts
- Screenpipe OCR (coming)
- Filesystem changes (coming)
- GitHub activity (coming)
- Manual captures

## 🎭 Boris Integration

The system uses **HomeSkilletBoris** for parallel orchestration:
- **Constructor Mode** - Building and compilation
- **Infrastructure Mode** - Processing and analysis
- **Governor Mode** - Monitoring and governance
- **Hybrid Mode** - Mixed operations

Boris provides 3-4.5x speedup through parallel execution while maintaining semantic coherence.

## 📊 No Dashboards Philosophy

This system has **NO DASHBOARDS**. Everything is:
- Command-driven
- Keyboard-first
- Context-aware
- Lightning fast

Information appears when you need it, where you need it, in the format you need it.

## 🔄 Current State

### ✅ Completed
- Context persistence layer
- Raycast-style command palette
- Hotkey and radial menu controls
- Fusion-core consolidation
- Boris orchestration integration

### 🚧 In Progress
- Multi-stream correlation engine
- Filesystem deduplication
- Screenpipe OCR integration
- Relationship graph visualization

## 💡 Usage Examples

### Quick Context Switch
```
torque> Cmd+/
[1] Sunlink
[2] VoiceLens
[3] EESystem
> 2
Context: voicelens: 42 active | 15 patterns | 8 people
```

### Search Across Everything
```
torque> Cmd+K
> dylan solar
▶ Meeting with Dylan - Solar panel discussion
  Decision: Implement lighter GTM variant
  Blocker: Kalhar departure, John J onboarding
```

### Capture Decision
```
torque> Cmd+D
Content: Deploy Boris to production with Governor mode for EESystem
✓ Decision captured
```

### Cross-Venture Correlation
```
torque> Cmd+Shift+X
🔗 Correlations Found:
Common Patterns:
  • deployment-strategy: 3 occurrences
  • stakeholder-alignment: 5 occurrences
Shared Stakeholders:
  • Michael Scalar
  • Dylan
  • Jakin
```

## 🎯 The Vision

operationTorque is your **contextual exocortex** - it knows:
- Who you're working with
- What you're working on
- How things connect
- What was already solved

It multiplies your force by ensuring you:
- Never solve the same problem twice
- Always have context when you need it
- Can correlate across all ventures instantly
- Maintain relationships without mental overhead

## 🚀 Next Steps

1. **Set up your contexts** - Define your ventures/projects
2. **Start capturing** - Use Cmd+T/D/B to build memory
3. **Let it correlate** - Patterns emerge automatically
4. **Query naturally** - Search finds everything

---

*"Solve once, apply everywhere"* - The operationTorque Way

Built with Boris orchestration for maximum parallelism and zero dashboards for maximum speed.