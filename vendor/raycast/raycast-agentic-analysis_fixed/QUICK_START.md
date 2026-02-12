# 🚀 Quick Start: Raycast Script Commands

**For:** Breyden Taylor  
**Goal:** Production-safe setup in 5 minutes  
**Status:** Spec-validated against [raycast/script-commands](https://github.com/raycast/script-commands)

---

## ⚡️ Installation (One Command)

```bash
# Download and run the hardened installer
chmod +x ./install.sh
./install.sh
```

**Or manual:**

```bash
# If you downloaded this package locally:
chmod +x install.sh
./install.sh
```

---

## 📦 What Gets Installed

✅ **Checks:**
- Raycast installed (`/Applications/Raycast.app`)
- Homebrew available
- Command-line tools present

✅ **Installs:**
- Required: `jq`, `curl`, `wget`
- Optional: `gh`, `shellcheck`, `tree`

✅ **Creates:**
- `~/Documents/raycast-scripts/` (organized structure)
- 3 example scripts (battery, note, folder opener)
- `~/.raycast-env.template` (secrets template)

✅ **Does NOT:**
- Auto-install Homebrew (you must install separately if missing)
- Auto-install Xcode CLI tools (brew will prompt if needed)
- Overwrite existing scripts (unless `FORCE_OVERWRITE=1`)
- Automatically configure Raycast (you must add directory manually)

---

## 🎯 Required: Configure Raycast

**After installation, you MUST:**

1. Open Raycast: `⌘ + Space`
2. Type: **"Extensions"**
3. Click: **"Script Commands"**
4. Click: **"+"** button
5. Select: **`~/Documents/raycast-scripts`**
6. Click: **"Open"**

**Without this step, scripts will not appear in Raycast.**

---

## ✅ Test Your Setup

```bash
# 1. In Raycast
⌘ + Space → "Battery Status" → See your battery percentage

# 2. Create a quick note
⌘ + Space → "Quick Note" → Type "Test" → Enter

# 3. Open scripts folder
⌘ + Space → "Open Scripts Folder" → Enter
```

---

## 📝 Create Your First Script

### Minimal Valid Script

```bash
#!/bin/bash

# Only 3 fields are truly required:
# @raycast.schemaVersion 1
# @raycast.title My First Script
# @raycast.mode inline

echo "✅ It works!"
```

**Save as:** `~/Documents/raycast-scripts/personal/test.sh`

```bash
# Make executable
chmod +x ~/Documents/raycast-scripts/personal/test.sh

# Reload in Raycast
⌘ + Space → "Reload Script Commands"

# Test
⌘ + Space → "My First Script"
```

---

## 🎓 Metadata: Required vs Optional

### Actually Required (per Raycast spec)

```bash
# @raycast.schemaVersion 1    # ✅ Required
# @raycast.title [Name]        # ✅ Required
# @raycast.mode [mode]         # ✅ Required
```

### Optional (but recommended)

```bash
# @raycast.packageName [pkg]   # ❌ Optional (inferred from directory)
# @raycast.icon [icon]         # ⭐️ Recommended
# @raycast.description [desc]  # ⭐️ Recommended
```

**Key correction:** `packageName` is optional and inferred from directory name when omitted.

---

## ⚠️ RefreshTime: Important Constraints

**Documented use case:** For **inline mode scripts**

```bash
# @raycast.mode inline
# @raycast.refreshTime 10s  # Minimum 10 seconds
```

**Constraints:**
- ✅ Minimum refresh interval: **10 seconds**
- ✅ Auto-refresh limit: **Only first 10 inline commands**
- ❌ Don't use: `5s`, `8s` (below minimum)

**For dashboards with > 10 widgets:**
- Option 1: One inline headline + manual drilldowns
- Option 2: Build Raycast extension (React) for richer semantics

---

## 🔥 Example Scripts

### Battery Status (Inline)

```bash
#!/bin/bash

# @raycast.schemaVersion 1
# @raycast.title Battery Status
# @raycast.mode inline
# @raycast.icon 🔋

battery=$(pmset -g batt | grep -o '[0-9]*%' | head -n1)
echo "🔋 $battery"
```

### Quick Note (Silent with Arguments)

```bash
#!/bin/bash

# @raycast.schemaVersion 1
# @raycast.title Quick Note
# @raycast.mode silent
# @raycast.icon 📝
# @raycast.argument1 { "type": "text", "placeholder": "Note title" }

title="$1"
file="$HOME/Documents/Notes/$(date +%Y-%m-%d)_${title// /_}.md"
mkdir -p "$HOME/Documents/Notes"
echo "# $title" > "$file"
echo "" >> "$file"
echo "Created: $(date)" >> "$file"
open "$file"
```

### GitHub Notifications (Inline with Refresh)

```bash
#!/bin/bash

# @raycast.schemaVersion 1
# @raycast.title GitHub Notifications
# @raycast.mode inline
# @raycast.icon 📬
# @raycast.refreshTime 10s  # Minimum 10s

# Load secrets
[ -f ~/.raycast-env ] && source ~/.raycast-env

if [[ -z "$GITHUB_TOKEN" ]]; then
  echo "❌ Configure GITHUB_TOKEN in ~/.raycast-env"
  exit 1
fi

if ! command -v jq &> /dev/null; then
  echo "❌ Install: brew install jq"
  exit 1
fi

count=$(curl -s -H "Authorization: token $GITHUB_TOKEN" \
    https://api.github.com/notifications | jq 'length')

echo "📬 $count notifications"
```

**Get GitHub token:** https://github.com/settings/tokens

---

## 🔐 Managing Secrets (Production-Safe)

### Step 1: Create secrets file

```bash
cp ~/.raycast-env.template ~/.raycast-env
chmod 600 ~/.raycast-env
```

### Step 2: Edit with your values

```bash
# ~/.raycast-env
export GITHUB_TOKEN="ghp_your_token_here"
export UBIQUITY_ENDPOINT="http://localhost:3000"
export UBIQUITY_API_KEY="your_key_here"
```

### Step 3: Source in scripts

```bash
#!/bin/bash
# Load environment
[ -f ~/.raycast-env ] && source ~/.raycast-env

# Use variables
curl -H "Authorization: Bearer $GITHUB_TOKEN" ...
```

---

## 🐛 Troubleshooting

### Script not appearing?

```bash
# 1. Check executable permission
ls -la ~/Documents/raycast-scripts/**/*.sh

# 2. Verify metadata syntax
cat ~/Documents/raycast-scripts/your-script.sh | grep "@raycast"

# 3. Reload in Raycast
⌘ + Space → "Reload Script Commands"

# 4. Check directory is added
# Raycast → Extensions → Script Commands → Settings
```

### Script fails to run?

```bash
# Test in terminal first
bash ~/Documents/raycast-scripts/your-script.sh

# Check for errors
bash -n ~/Documents/raycast-scripts/your-script.sh

# Enable debug mode
set -x  # Add to top of script
```

### Dependencies missing?

```bash
# Install common tools
brew install jq curl wget gh

# Check what's available
which jq curl wget gh
```

---

## 🌟 Pro Tips

1. **Reload shortcut:** `⌘ + Space` → "Reload Script Commands" (after editing)

2. **Edit quickly:** Type script name → `⌘ + K` → "Open Script"

3. **Test first:** Always `./script.sh` in terminal before Raycast

4. **Fail-fast pattern:**
   ```bash
   if ! command -v jq &> /dev/null; then
       echo "❌ jq required: brew install jq"
       exit 1
   fi
   ```

5. **Idempotent installs:** Installer won't overwrite existing scripts (safe to re-run)

---

## 📚 Full Documentation

| Document | Purpose | When to Read |
|----------|---------|--------------|
| **README.md** | Overview & philosophy | Start here |
| **QUICK_START.md** | This file | Setup & basics |
| **IMPLEMENTATION_GUIDE.md** | Deep implementation | Building complex scripts |
| **METADATA_SCHEMA.md** | Spec reference | Writing scripts |
| **AGENTIC_DESIGN.md** | Architecture patterns | System design |

---

## 🎯 Success Criteria

### 5-minute "works now"
✅ Raycast installed  
✅ Scripts folder created  
✅ At least 1 script runs successfully

### 30-minute "useful"
✅ 3 custom scripts created  
✅ Secrets handled via `~/.raycast-env` (chmod 600)  
✅ Dependency checks present and actionable

### 2-hour "architecture usable"
✅ Internal schema extension defined  
✅ Lightweight indexer built (grep + jq)  
✅ Ubiquity OS integration mapped

---

## 🚀 Next Steps

### Beginner (Today)
- ✅ Run installer
- ✅ Test battery example
- ✅ Create quick note script
- ✅ Configure secrets

### Intermediate (This Week)
- 📝 Build 3-5 workflow scripts
- 🔗 Integrate GitHub/Slack APIs
- 📊 Create inline dashboard (remember: 10s min refresh)
- 🎨 Add custom icons

### Advanced (This Month)
- 🌐 Ubiquity OS integration
- 🤖 Consciousness state monitors
- 📈 Capability framework dashboards
- 🧬 Self-describing agent patterns

---

## 💡 Ubiquity OS Translation

**What Raycast proves:**
- ✅ Metadata header = "capability contract"
- ✅ Error exit code != 0 = explicit failure signaling
- ✅ refreshTime = distributed scheduling (with constraints)

**What Ubiquity should steal:**
1. **Self-describing caplets:** Each declares intent, I/O schema, surface mode, refresh cadence
2. **Fail-fast with remediation:** 3-line format (what failed / how to fix / where to look)
3. **Zero-central-orchestration:** Discovery-based, not scheduled

---

## ✨ Remember

> "Scripts that describe themselves enable ecosystems that scale without centralization."

Your script's metadata IS its interface contract. Master that, and you can build anything.

---

**Start here:**
```bash
⌘ + Space → "Battery Status" → See it work → Build from there
```

**Get help:**
- Official: https://github.com/raycast/script-commands
- Community: https://raycast.com/community
