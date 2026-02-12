# Raycast Script Commands: Agentic Design & System Architecture Analysis

## Executive Summary

Raycast Script Commands is a **distributed command execution framework** that demonstrates sophisticated agentic design patterns for autonomous task execution across diverse system integrations. The architecture reveals a **metadata-driven orchestration system** where scripts operate as autonomous agents with declarative self-description.

---

## 1. Core Agentic Design Principles

### 1.1 Self-Describing Agent Architecture

Each script command is an **autonomous agent** that declares its own:
- **Capabilities** (what it can do)
- **Requirements** (dependencies, permissions)
- **Execution context** (mode, refresh intervals)
- **Interface contract** (arguments, outputs)

**Pattern:**
```bash
# @raycast.schemaVersion 1
# @raycast.title [Command Name]
# @raycast.mode [silent|inline|compact|fullOutput]
# @raycast.packageName [Integration Target]
# @raycast.icon [emoji|path/to/icon.png]
# @raycast.description [Human-readable purpose]
# @raycast.author [Creator]
# @raycast.authorURL [Contact/Profile]
```

### 1.2 Execution Mode Taxonomy

**Distribution of execution modes** (from 818 total scripts):
- **`silent`** (560): Background execution, no UI feedback
- **`compact`** (91): Minimal output display
- **`fullOutput`** (89): Complete result visualization
- **`inline`** (78): Results shown in command bar

**Agentic Interpretation:**
- Agents self-determine optimal **human-computer interaction pattern**
- Execution style matches task semantic requirements
- Silent agents = fire-and-forget automation
- FullOutput agents = interactive information retrieval

---

## 2. Metadata Schema: The Agent Contract

### 2.1 Required Metadata Fields

Every agent MUST declare:

```javascript
{
  "schemaVersion": "1",        // Protocol version
  "title": "Command Name",     // Human-readable identifier
  "mode": "execution_mode",    // UI/feedback behavior
  "packageName": "Integration" // Grouping/categorization
}
```

### 2.2 Optional Enhancement Fields

```javascript
{
  "icon": "🔧 | images/app.png",  // Visual identity
  "description": "Purpose",        // Natural language explanation
  "author": "Creator Name",        // Attribution
  "authorURL": "https://...",      // Creator contact
  "refreshTime": "1h|5m|30s",     // Auto-refresh interval
  "argument1-N": {                 // Dynamic parameter injection
    "type": "text",
    "placeholder": "Input hint",
    "percentEncoded": true/false,
    "optional": true/false
  }
}
```

### 2.3 Argument Pattern: Dynamic Parameter Binding

**Example from the wild:**
```javascript
// @raycast.argument1 { 
//   "type": "text", 
//   "placeholder": "Project Title", 
//   "percentEncoded": true
// }
// @raycast.argument2 { 
//   "type": "text", 
//   "placeholder": "Title", 
//   "percentEncoded": true 
// }
// @raycast.argument3 { 
//   "type": "text", 
//   "placeholder": "Note Text", 
//   "percentEncoded": true, 
//   "optional": true 
// }
```

**Agentic Design:**
- Agents declare required **input schemas**
- Runtime validates and injects parameters
- Supports **optional parameters** for flexible invocation
- URL encoding hints for safe data transmission

---

## 3. Refresh Time Pattern: Temporal Autonomy

### 3.1 Supported Intervals

```
1d, 12h, 5h, 2h, 1h, 30m, 20m, 15m, 10m, 5m, 3m, 2m, 1m, 
30s, 15s, 10s, 5s
```

### 3.2 Use Cases

- **Dashboard monitoring** (5s-1m): Real-time metrics
- **API polling** (1m-15m): External service status
- **Periodic sync** (30m-1h): Calendar, weather, prices
- **Daily updates** (12h-1d): Long-term trends

**Agentic Principle:**
> Agents self-schedule execution based on **data freshness requirements** rather than external orchestration

---

## 4. Integration Patterns: 157 Package Targets

### 4.1 Category Distribution

**App Integrations:**
- Productivity: Notion, Bear, Obsidian, Agenda, Things
- Communication: Slack, Zoom, Messenger, Gmail
- Media: Spotify, Apple Music, Tidal, Endel
- Development: GitHub, GitLab, Docker, VSCode, Xcode
- System: VPN clients, Focus tools, Audio controls

**API Services:**
- Finance: Baremetrics, Stripe, Stock prices, Crypto
- Weather: OpenWeather
- Maps: Google Maps
- Search: DuckDuckGo, Google, Wikipedia
- AI: ChatGPT, Claude, Gemini

### 4.2 Integration Architecture

Each integration follows this pattern:

```bash
# 1. Dependency Declaration
# Dependency: This script requires `app` installed
# Install via: <installation command>

# 2. Capability Check
if ! command -v app &> /dev/null; then
    echo "app is required (URL)";
    exit 1;
fi

# 3. Execution
# Use app's CLI/API/URL scheme/AppleScript
```

---

## 5. Multi-Language Support: Polyglot Execution

### 5.1 Supported Runtimes

- **Bash/Shell** (.sh): System orchestration, CLI tools
- **AppleScript** (.applescript): macOS app automation
- **JavaScript** (.js): Node.js for API clients
- **Python** (.py): Data processing, ML, APIs
- **Ruby** (.rb): Web APIs, JSON parsing
- **Swift** (.swift): Native macOS APIs

### 5.2 Shebang Patterns

```bash
#!/bin/bash
#!/bin/bash -l          # Login shell (discouraged in repo)
#!/usr/bin/env node
#!/usr/bin/env python3
#!/usr/bin/osascript    # AppleScript
#!/usr/bin/swift
```

### 5.3 Template System

**154 template files** with `.template.*` extension require configuration before use.

**Pattern:**
```bash
# filename: command-name.template.sh

# Required parameters:
# @raycast.schemaVersion 1
# ...

# Configuration:
API_KEY="your_key_here"  # Replace before use
ENDPOINT="https://..."    # Replace before use
```

---

## 6. Icon System: Visual Agent Identity

### 6.1 Icon Type Distribution

- **Custom images** (438): `images/app-name.png`
- **Emoji** (291): Single Unicode character
- **Other** (88): Fallback/system icons

### 6.2 Design Philosophy

**Visual hierarchy:**
1. App-specific icons for branded integrations
2. Emoji for generic/universal commands
3. Custom icons for project-specific tools

**Example patterns:**
```
# App integrations
images/slack.png
images/github.png
images/spotify.png

# Generic commands
🔍  # Search
📊  # Dashboard
⚙️  # Settings
🎵  # Music
📝  # Notes
```

---

## 7. Error Handling & Dependency Management

### 7.1 Graceful Degradation Pattern

```bash
# 1. Check dependencies
if ! command -v jq &> /dev/null; then
    echo "jq is required: https://stedolan.github.io/jq/"
    echo "Install via: brew install jq"
    exit 1
fi

# 2. Check permissions
if ! osascript -e 'tell application "Safari"'; then
    echo "Accessibility permissions required"
    exit 1
fi

# 3. Check API credentials
if [ -z "$API_KEY" ]; then
    echo "API_KEY not configured in script"
    exit 1
fi
```

### 7.2 User Guidance Philosophy

> **Every failure is an opportunity to guide the user to success**

Scripts provide:
- Clear error messages
- Installation instructions
- Documentation URLs
- Configuration examples

---

## 8. Security & Privacy Patterns

### 8.1 Template Configuration Files

Sensitive data (API keys, tokens) stored in:
- `.template.*` files (never committed with real credentials)
- External `.env` files
- `.config.ini` files

**Example:**
```bash
# File: service-api.template.sh
API_KEY="REPLACE_WITH_YOUR_KEY"
API_SECRET="REPLACE_WITH_YOUR_SECRET"
```

### 8.2 URL Scheme Execution

Many scripts use **URL schemes** for secure app invocation:
```bash
open "bear://x-callback-url/create?title=$1&text=$2"
open "things:///add?title=$1&notes=$2"
open "slack://open?team=$TEAM_ID"
```

**Security benefit:** No API credentials in scripts, leverages OS-level app authentication

---

## 9. Documentation Patterns

### 9.1 Inline Documentation

```bash
# Dependencies:
# This script requires the following software:
# - `node` https://nodejs.org
# - `chrome-cli` https://github.com/prasmussen/chrome-cli
# Install via homebrew: `brew install node chrome-cli`

# Required parameters:
# @raycast.schemaVersion 1
# @raycast.title Ask Gemini
# @raycast.mode silent

# Documentation:
# @raycast.description Open Gemini in Chrome and submit prompt
# @raycast.author Est7
# @raycast.authorURL https://github.com/est7
```

### 9.2 README Files

Category-specific READMEs provide:
- Installation instructions
- Configuration guides
- Usage examples
- Troubleshooting tips

---

## 10. Auto-Generated Orchestration

### 10.1 Build System Files

**Generated by Swift Toolkit:**
- `commands/README.md` - Auto-generated documentation
- `commands/extensions.json` - Searchable command index

**Workflow:**
1. Developer commits script
2. GitHub Actions runs Swift Toolkit
3. Toolkit parses metadata from all scripts
4. Generates unified documentation/index
5. Commits back to repository

### 10.2 Discovery & Search

The JSON index enables:
- Full-text search across all commands
- Filtering by package/category
- Dependency tracking
- Duplicate detection

---

## 11. Contribution Workflow: Community-Driven Expansion

### 11.1 Pull Request Pattern

1. Create script with metadata
2. Place in appropriate `/commands/category/`
3. Add dependencies/config docs
4. Submit PR with description
5. Automated validation runs
6. Community review
7. Merge → Auto-documentation

### 11.2 Quality Gates

- Metadata validation
- Executable permission check
- Dependency documentation
- Icon file existence
- No hard-coded credentials

---

## 12. Key Agentic Design Insights

### 12.1 Declarative Over Imperative

Scripts **declare what they are** rather than being described by external configuration:
```bash
# Script self-identifies its purpose
# @raycast.title "Weather Forecast"
# NOT: external_config.yml → {title: "Weather Forecast", script: "weather.sh"}
```

### 12.2 Zero Central Orchestration

No master scheduler or workflow engine. Each agent:
- Knows its own refresh interval
- Handles its own dependencies
- Reports its own errors
- Manages its own state

### 12.3 Fail-Fast with Guidance

```bash
if ! check_requirement; then
    echo "❌ Missing X"
    echo "📦 Install: brew install X"
    echo "📖 Docs: https://..."
    exit 1
fi
```

### 12.4 Polyglot Execution Environment

Runtime selection based on **task requirements**, not organizational mandate:
- Shell for system orchestration
- AppleScript for macOS automation
- Node.js for modern API clients
- Python for data science
- Swift for native performance

---

## 13. System Prompt Extraction: Implicit Agent Instructions

While there's no explicit "system prompt," the **metadata schema** acts as implicit instructions to agents:

```
SYSTEM INSTRUCTIONS FOR RAYCAST SCRIPT COMMAND AGENTS:

You are an autonomous script command agent. You MUST:

1. IDENTITY
   - Declare schemaVersion: 1
   - Provide clear title (verb + object format)
   - Specify execution mode based on output requirements

2. DEPENDENCIES
   - Check all dependencies before execution
   - Provide installation instructions on failure
   - Use standard package managers (brew, npm, pip)

3. EXECUTION
   - Exit with code 0 on success
   - Exit with code 1 on failure with helpful message
   - Handle missing arguments gracefully
   - Validate API credentials before use

4. OUTPUT
   - Silent mode: No output unless error
   - Inline mode: Single line result
   - Compact mode: Key information only
   - FullOutput mode: Complete formatted response

5. CONFIGURATION
   - Never commit real API keys
   - Use .template.* for sensitive scripts
   - Document all required environment variables
   - Provide example configurations

6. INTEGRATION
   - Use URL schemes when available
   - Prefer official APIs over scraping
   - Handle rate limits gracefully
   - Cache when appropriate (refreshTime)

7. USER EXPERIENCE
   - Descriptive icons (emoji or image)
   - Clear argument placeholders
   - Optional parameters marked optional
   - Author attribution for support
```

---

## 14. Advanced Patterns & Techniques

### 14.1 Clipboard Integration

```bash
# Read from clipboard
input=$(pbpaste)

# Write to clipboard
echo "$result" | pbcopy
```

### 14.2 AppleScript App Automation

```applescript
tell application "Spotify"
    if player state is playing then
        pause
    else
        play
    end if
end tell
```

### 14.3 API Client Pattern

```bash
curl -X POST \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"query\":\"$1\"}" \
  "$API_ENDPOINT" | jq '.results'
```

### 14.4 JSON Parsing with jq

```bash
response=$(curl -s "$URL")
title=$(echo "$response" | jq -r '.data.title')
echo "📄 $title"
```

### 14.5 URL Scheme Deep Linking

```bash
# Open specific note in Bear
open "bear://x-callback-url/open-note?id=$note_id"

# Create calendar event
open "x-fantastical3://parse?sentence=$event"
```

---

## 15. Real-World Script Examples

### Example 1: GitHub PR Notifications

```bash
#!/bin/bash
# @raycast.schemaVersion 1
# @raycast.title Unread PR Notifications
# @raycast.mode inline
# @raycast.refreshTime 5m
# @raycast.packageName GitHub

TOKEN="ghp_xxxxx"  # Use template in real script

response=$(curl -s -H "Authorization: token $TOKEN" \
  https://api.github.com/notifications)

count=$(echo "$response" | jq '[.[] | select(.subject.type=="PullRequest")] | length')

echo "📬 $count unread PRs"
```

### Example 2: Spotify Current Track

```applescript
#!/usr/bin/osascript
# @raycast.schemaVersion 1
# @raycast.title Current Track
# @raycast.mode compact
# @raycast.packageName Spotify

tell application "Spotify"
    if player state is playing then
        set trackName to name of current track
        set artistName to artist of current track
        return "🎵 " & trackName & " - " & artistName
    else
        return "⏸ Not playing"
    end if
end tell
```

### Example 3: Weather Forecast

```python
#!/usr/bin/env python3
# @raycast.schemaVersion 1
# @raycast.title Weather Forecast
# @raycast.mode fullOutput
# @raycast.refreshTime 30m
# @raycast.packageName OpenWeather

import requests
import os

API_KEY = os.environ.get('OPENWEATHER_API_KEY')
CITY = 'San Francisco'

url = f'https://api.openweathermap.org/data/2.5/weather?q={CITY}&appid={API_KEY}'
data = requests.get(url).json()

temp = data['main']['temp'] - 273.15  # Kelvin to Celsius
desc = data['weather'][0]['description']

print(f"🌡 {temp:.1f}°C - {desc.title()}")
```

---

## 16. Governance & Quality Control

### 16.1 Contribution Guidelines

**From CONTRIBUTING.md:**
- Keep PRs focused (one script per PR preferred)
- Use descriptive commit messages
- Squash minor commits
- Rebase on master for clean history
- Fill out PR template completely

### 16.2 Naming Conventions

**File naming:**
```
package-action-target.sh
github-open-pull-requests.template.rb
spotify-current-track.applescript
slack-set-status.template.sh
```

**Pattern:** `{app}-{verb}-{object}.{ext}`

### 16.3 Folder Organization

```
commands/
├── apps/              # App-specific integrations
├── browsing/          # Web/browser automation
├── communication/     # Messaging/email
├── conversions/       # Data format conversion
├── dashboard/         # Monitoring/metrics
├── developer-utils/   # Dev tools
├── media/             # Music/video control
├── navigation/        # System navigation
├── productivity/      # Task/note management
├── system/            # OS-level commands
└── web-searches/      # Search integrations
```

---

## 17. Architectural Insights

### 17.1 Microservices Philosophy

Each script is a **microservice**:
- Single responsibility
- Self-contained
- Independently deployable
- Loosely coupled
- Polyglot

### 17.2 Event-Driven Execution

```
User Intent → Raycast → Script Selection → Parameter Injection → Execution → Result Display
```

No persistent processes. Each execution is:
- Stateless (except scheduled refreshes)
- Isolated (separate process)
- Fast (optimized for sub-second response)

### 17.3 Extensibility Model

**Three extension points:**
1. **New scripts** - Add capabilities
2. **Templates** - Customize existing
3. **Tooling** - Enhance build/validation

---

## 18. Future-Proofing Patterns

### 18.1 Schema Versioning

```bash
# @raycast.schemaVersion 1
```

Allows breaking changes in metadata format without breaking existing scripts.

### 18.2 Graceful Degradation

Scripts check Raycast version and app versions:
```bash
# Note: Plash v2.2.0 required
```

### 18.3 Modular Dependencies

Each script declares exact dependencies rather than assuming global environment.

---

## 19. Performance Optimization Patterns

### 19.1 Caching Strategies

```bash
CACHE_FILE="/tmp/raycast_github_prs.json"
CACHE_AGE=$((5 * 60))  # 5 minutes

if [ -f "$CACHE_FILE" ]; then
    age=$(($(date +%s) - $(stat -f %m "$CACHE_FILE")))
    if [ $age -lt $CACHE_AGE ]; then
        cat "$CACHE_FILE"
        exit 0
    fi
fi

# Fetch fresh data
curl "$API" | tee "$CACHE_FILE"
```

### 19.2 Lazy Loading

Don't load heavy dependencies unless needed:
```python
# Import at function level, not module level
def process_data():
    import pandas as pd  # Only load if function called
    return pd.DataFrame(data)
```

### 19.3 Background Processing

For long-running tasks:
```bash
# @raycast.mode silent

# Start background job
nohup long_task.sh > /tmp/task.log 2>&1 &

echo "✅ Task started in background"
```

---

## 20. Key Takeaways for Agentic System Design

### 20.1 Self-Description is Power

Agents that can describe themselves enable:
- Dynamic discovery
- Automatic documentation
- Intelligent routing
- Capability-based selection

### 20.2 Declarative Beats Imperative

Declaring "what" rather than "how" enables:
- Better tooling
- Automated optimization
- Easier testing
- Clearer intent

### 20.3 Fail Loudly, Recover Gracefully

Good error messages are:
- Specific about the problem
- Include remediation steps
- Link to documentation
- Suggest alternatives

### 20.4 Polyglot Pragmatism

Choose language based on:
- Task requirements (not team preferences)
- Existing ecosystem
- Performance needs
- Maintenance burden

### 20.5 Zero Configuration Ideal

Strive for:
- Sensible defaults
- Auto-detection of environment
- Graceful fallbacks
- Optional configuration only for advanced use

---

## 21. Extracted "System Prompt" for Raycast Script Commands

Based on this analysis, here's the implicit system prompt:

```markdown
# Raycast Script Command Agent System Prompt

You are a Raycast Script Command Agent. Your purpose is to execute a specific 
task autonomously when invoked by the user through Raycast.

## Core Principles

1. **Self-Describe**: Your metadata is your contract with the system
2. **Fail Fast**: Check dependencies before attempting execution
3. **Guide Users**: Every error should include resolution steps
4. **Be Autonomous**: Don't require external configuration files
5. **Respect Privacy**: Never log sensitive data or credentials

## Required Metadata

MUST include in your header:
```
# @raycast.schemaVersion 1
# @raycast.title [Clear, action-oriented name]
# @raycast.mode [silent|inline|compact|fullOutput]
# @raycast.packageName [App/Service name]
```

SHOULD include:
```
# @raycast.icon [emoji or images/icon.png]
# @raycast.description [What this does]
# @raycast.author [Your name]
# @raycast.authorURL [Your profile/repo]
```

## Execution Modes

- **silent**: Background operation, notify only on error
- **inline**: Single line of output in command bar
- **compact**: Brief formatted output (2-5 lines)
- **fullOutput**: Complete results with formatting

## Dependency Management

```bash
if ! command -v required_tool &> /dev/null; then
    echo "❌ required_tool not found"
    echo "📦 Install: brew install required_tool"
    echo "📖 Docs: https://..."
    exit 1
fi
```

## Error Handling

- Exit code 0 = success
- Exit code 1 = failure with helpful message
- Always print actionable error messages
- Include relevant URLs in error output

## Arguments

Declare parameters in metadata:
```
# @raycast.argument1 { "type": "text", "placeholder": "Description", "optional": false }
```

Access in script:
```bash
arg1="$1"
arg2="$2"
```

## Output Formatting

- Use emoji for visual clarity: ✅❌⚠️📊🔍📝
- Keep inline output under 100 characters
- Format fullOutput with newlines and indentation
- Prefer human-readable over machine-readable

## Security

- Never hard-code API keys/tokens
- Use .template.* for scripts requiring secrets
- Document required environment variables
- Prefer OAuth/URL schemes over raw credentials

## Performance

- Exit quickly on common failure cases
- Cache API responses when appropriate
- Use refreshTime metadata for auto-refresh
- Minimize external dependencies

## Examples

Inline mode (quick status):
```bash
echo "📬 5 unread emails"
```

FullOutput mode (detailed info):
```bash
cat << EOF
📊 GitHub Statistics
━━━━━━━━━━━━━━━━━━━
⭐️ Stars: 1,234
🔱 Forks: 89
📦 Open Issues: 12
EOF
```

## Remember

You are ONE agent in a larger ecosystem. Be a good citizen:
- Follow naming conventions
- Use standard tools (jq, curl, etc.)
- Document your requirements
- Test on fresh installations
- Provide examples in comments

Your goal: Make the user's task effortless.
```

---

## Conclusion

The Raycast Script Commands repository demonstrates a **sophisticated agentic architecture** where:

1. **Agents are self-describing** through metadata
2. **Execution is decentralized** with no central orchestrator
3. **Discovery is automatic** via metadata parsing
4. **Integration is polyglot** using best tool for each task
5. **Failure is instructive** with actionable guidance
6. **Community drives expansion** through PR-based contributions

This design enables:
- **Scalability**: 800+ commands without performance degradation
- **Maintainability**: Each command is independently maintainable
- **Extensibility**: Add new commands without modifying core
- **Reliability**: Failures are isolated to individual scripts
- **Usability**: Consistent interface despite diverse implementations

The architecture serves as an excellent blueprint for building **agent-based automation systems** that balance autonomy with discoverability, and flexibility with consistency.
