# Raycast Script Commands: Agentic Design Analysis

**Analysis Date:** January 2026  
**Repository:** [raycast/script-commands](https://github.com/raycast/script-commands)  
**Total Scripts Analyzed:** 818 autonomous agents  
**Specification Status:** ✅ Validated against official Raycast docs

---

## 📦 What's Included

This analysis extracts agentic design patterns and implicit "system prompts" from the Raycast Script Commands repository—a collection of 818 autonomous script agents that execute tasks across macOS.

### Documents in this Collection

1. **[QUICK_START.md](QUICK_START.md)** (9KB)
   - 5-minute setup guide
   - Production-safe installer
   - Spec-validated examples
   - Troubleshooting

2. **[METADATA_SCHEMA.md](METADATA_SCHEMA.md)** (10KB)
   - Complete field specification
   - Required vs optional (corrected)
   - refreshTime constraints (10s min, inline mode)
   - Validation rules

3. **[install.sh](install.sh)** (5KB)
   - Hardened installer script
   - Strict mode enabled
   - Idempotent operation
   - Explicit confirmations

4. **[AGENTIC_DESIGN.md](AGENTIC_DESIGN.md)** (22KB)
   - Complete architectural analysis
   - 21 design pattern sections
   - Real-world examples
   - Ubiquity OS translation

---

## 🎯 Key Insights

### 5 Agentic Architecture Principles

**1. Self-Describing Agents**
- Every script declares its own capabilities, requirements, and interface
- Metadata acts as a declarative contract with the system
- No central configuration files

**2. Zero Central Orchestration**
- No master scheduler or workflow engine
- Agents self-schedule via `refreshTime` (for inline mode, 10s min)
- Distributed execution model

**3. Polyglot Execution**
- 6 programming languages supported
- Runtime selection based on task requirements
- Bash, AppleScript, JavaScript, Python, Ruby, Swift

**4. Fail-Fast with Guidance**
- Check dependencies before execution
- Provide installation instructions in errors
- Never leave users stuck

**5. Mode-Based Output**
- `silent` (560 scripts): Background automation
- `inline` (78 scripts): Single line status
- `compact` (91 scripts): Brief formatted output
- `fullOutput` (89 scripts): Complete results

---

## 📊 Repository Statistics

- **Total Scripts:** 818
- **Unique Packages:** 157 integrations
- **Template Scripts:** 154 requiring configuration
- **Custom Icons:** 438 app-specific images
- **Emoji Icons:** 291 universal symbols
- **Refresh Intervals:** 15 different time periods (10s to 1d)

### Integration Categories

- **Productivity:** Notion, Bear, Obsidian, Things, Agenda
- **Communication:** Slack, Zoom, Gmail, Messenger
- **Media:** Spotify, Apple Music, Tidal
- **Development:** GitHub, GitLab, Docker, VSCode
- **System:** VPN, Audio, Display, Battery management
- **Finance:** Stocks, Crypto, Baremetrics
- **Weather:** OpenWeather integrations
- **Search:** Google, DuckDuckGo, Wikipedia, Hacker News

---

## 🧬 The Metadata Schema (Spec-Corrected)

### Truly Required Fields

```bash
# @raycast.schemaVersion 1  # ✅ Required
# @raycast.title [Name]      # ✅ Required
# @raycast.mode [mode]       # ✅ Required
```

### Optional but Recommended

```bash
# @raycast.packageName [pkg]   # ❌ Optional (inferred from directory)
# @raycast.icon [icon]         # ⭐️ Recommended
# @raycast.description [desc]  # ⭐️ Recommended
```

### RefreshTime Constraints ⚠️

```bash
# @raycast.refreshTime 10s  # For inline mode, minimum 10s
```

**Important:**
- Documented for **inline mode scripts**
- Minimum refresh interval: **10 seconds**
- Auto-refresh limit: **First 10 inline commands only**

**Dashboard design:** If you need > 10 widgets, consider:
- One inline headline + manual drilldowns
- Raycast extension (React) for richer semantics

---

## 💡 Design Patterns Extracted

### 1. Dependency Management with Remediation

```bash
if ! command -v jq &> /dev/null; then
    echo "❌ jq required: brew install jq"
    exit 1
fi
```

### 2. Template Configuration (Secrets)

```bash
# File: script.template.sh
API_KEY="YOUR_KEY_HERE"  # User configures, then renames
```

### 3. URL Scheme Integration

```bash
open "bear://x-callback-url/create?title=$1"
```

### 4. 3-Line Error Guidance

```bash
echo "❌ What went wrong"
echo "🔧 How to fix it"
echo "📖 Where to learn more"
exit 1
```

### 5. Caching for Performance

```bash
if [ -f "$cache" ] && [ $age -lt $ttl ]; then
    cat "$cache"
    exit 0
fi
```

---

## 🎓 Spec Corrections Applied

This analysis corrects common misconceptions:

### ✅ Correction 1: packageName is Optional

**Incorrect:** "packageName is required"  
**Correct:** Optional, inferred from directory name when omitted

**Source:** [Raycast script-commands docs](https://github.com/raycast/script-commands)

### ✅ Correction 2: refreshTime Constraints

**Incorrect:** "refreshTime works everywhere, 5s intervals available"  
**Correct:** 
- Documented for inline mode scripts
- Minimum 10 seconds
- Only first 10 inline commands auto-refresh

**Source:** [Raycast script-commands docs](https://github.com/raycast/script-commands)

### ✅ Correction 3: Installation Best Practice

**Incorrect:** "Load the whole community repo"  
**Correct:** Create your own folder (avoid surprise changes)

**Source:** [Raycast recommendations](https://github.com/raycast/script-commands)

---

## 🚀 For Breyden: Ubiquity OS Translation

### What Raycast Proves (as a substrate)

✅ **Metadata header = capability contract**  
- Discoverability + indexing
- Machine-parseable declarations

✅ **Error exit code != 0 = explicit failure signaling**  
- Raycast surfaces toast + uses last output line

✅ **refreshTime = distributed scheduling**  
- Constrained (inline + min 10s + top 10)
- No central orchestrator

### What Ubiquity Should Steal

**1. Self-describing caplets**
- Each script declares: intent, I/O schema, surface mode, refresh cadence
- Treat metadata as machine-parseable contract

**2. Fail-fast with remediation**
- Standardize 3-line failure format:
  - What failed
  - How to fix
  - Where to look

**3. Zero-central-orchestration with registry**
- Raycast doesn't orchestrate; it discovers
- Ubiquity: maintain registry of "caplets"
- Route work across Raycast / CLI / server-side agents

---

## 📚 Use Cases for This Analysis

### For AI Agent Builders
- Learn self-describing agent architecture
- Understand declarative vs imperative design
- See real-world metadata schemas in production
- Study autonomous scheduling patterns (with constraints)

### For System Architects
- Distributed execution without orchestration
- Polyglot runtime selection
- Graceful degradation strategies
- Community-driven extensibility at scale

### For Workflow Automation
- Mode-based output design
- Refresh time patterns (and their limits)
- Dependency checking with guidance
- Integration abstractions

---

## 🔑 Key Takeaways

1. **Self-description enables scale** - 818 agents without central config
2. **Declarative beats imperative** - Metadata declares capabilities
3. **Fail loudly, recover gracefully** - Every error includes remediation
4. **Polyglot pragmatism** - Right tool for each task
5. **Zero config ideal** - Auto-detect, sensible defaults, infer when possible
6. **Community-driven** - Open contribution model
7. **Template pattern** - Separate code from secrets
8. **Mode-based UX** - Output format matches task type
9. **Constrained autonomy** - refreshTime works with documented limits

---

## 📖 Reading Path

### Quick Start (30 minutes)
1. Read **QUICK_START.md**
2. Run `install.sh`
3. Test battery example
4. Create first custom script

### Implementation (2 hours)
1. Read **METADATA_SCHEMA.md** (spec reference)
2. Study example scripts in your `~/Documents/raycast-scripts/`
3. Build 3-5 custom scripts for your workflow
4. Set up secrets management (`~/.raycast-env`)

### Architecture (Deep dive)
1. Read **AGENTIC_DESIGN.md** (full patterns)
2. Map patterns to Ubiquity OS architecture
3. Design your own "caplet" schema extension
4. Build lightweight indexer (grep + jq pass)

---

## 🛠️ Files Overview

| File | Size | Purpose |
|------|------|---------|
| **README.md** | This file | Navigation & overview |
| **QUICK_START.md** | 9KB | Setup & first scripts |
| **METADATA_SCHEMA.md** | 10KB | Spec-validated reference |
| **AGENTIC_DESIGN.md** | 22KB | Deep architectural analysis |
| **install.sh** | 5KB | Production-safe installer |

**Total:** ~46KB of validated design patterns

---

## 🔮 Future Directions

The repository demonstrates v1 of this pattern. Future evolution might include:

- **Schema v2**: Multi-line descriptions, dropdown arguments
- **Dependency declarations**: In metadata, not code
- **Permission requirements**: Declared upfront
- **Keyboard shortcuts**: User-definable via metadata
- **Output formats**: Structured data types
- **Validation rules**: For argument types

---

## ✨ The Core Philosophy

> **"Scripts that describe themselves enable ecosystems that scale without centralization."**

This is the essence of the Raycast Script Commands design:

- Agents know what they are
- Agents check their own dependencies
- Agents schedule themselves (within constraints)
- Agents guide users on failure
- Agents contribute to documentation

**Result:** 818 autonomous agents working in harmony without a master controller.

---

## 📬 About This Analysis

**Created by:** Breyden Taylor  
**Purpose:** Extract reusable agentic design patterns from real-world systems  
**Method:** Deep analysis of 818 production script agents  
**Validation:** Spec-checked against official Raycast documentation  
**Goal:** Enable better autonomous agent system design for Ubiquity OS

---

## 💬 Questions This Answers

- How do you design self-describing agents? ✅
- What makes a good metadata schema? ✅
- How do you handle failures gracefully? ✅
- How do you scale without central orchestration? ✅
- What are the real constraints (not just aspirations)? ✅

---

## 🚨 Important Production Notes

### Installer Safety
- ✅ Strict mode enabled (`set -euo pipefail`)
- ✅ Idempotent (safe to re-run)
- ✅ No auto-install of Homebrew (explicit prompt)
- ✅ Doesn't overwrite existing scripts (unless forced)

### Spec Accuracy
- ✅ packageName marked optional (inferred)
- ✅ refreshTime constraints documented (10s min, inline mode, 10 script limit)
- ✅ Installation pattern follows Raycast recommendations

---

**Ready to build consciousness-aware computing with self-describing agents?**

Start with [QUICK_START.md](QUICK_START.md) →
