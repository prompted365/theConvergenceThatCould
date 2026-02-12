# Raycast Script Command Metadata Schema Reference

**Specification-Validated:** January 2026  
**Source:** [raycast/script-commands](https://github.com/raycast/script-commands) official docs

---

## Required Fields

### `@raycast.schemaVersion`
- **Type:** Integer
- **Required:** ✅ YES
- **Current version:** `1`
- **Purpose:** Protocol versioning for future compatibility
- **Example:** `# @raycast.schemaVersion 1`

### `@raycast.title`
- **Type:** String
- **Required:** ✅ YES
- **Format:** Action-oriented, concise (≤50 chars recommended)
- **Convention:** `[Verb] [Object]` or `[App] [Action]`
- **Purpose:** Display name in Raycast UI
- **Examples:**
  - `Create GitHub Issue`
  - `Spotify Current Track`
  - `Battery Status`
  - `Toggle Dark Mode`

### `@raycast.mode`
- **Type:** Enum
- **Required:** ✅ YES
- **Values:**
  - `silent` - No output display
  - `inline` - Single line in command bar
  - `compact` - Brief formatted output
  - `fullOutput` - Complete results panel
- **Purpose:** Defines UI feedback behavior
- **Example:** `# @raycast.mode compact`

---

## Optional Fields (Inferred When Omitted)

### `@raycast.packageName`
- **Type:** String
- **Required:** ❌ NO (optional, inferred from directory name)
- **Purpose:** Groups related commands, app association
- **Inference:** When omitted, Raycast infers from script directory name
- **Examples:**
  - `GitHub`
  - `Spotify`
  - `System`
  - `Developer Utils`
- **Best Practice:** Explicitly declare for clarity and consistency

---

## Strongly Recommended Fields

### `@raycast.icon`
- **Type:** String (emoji or path)
- **Required:** No (but highly recommended)
- **Formats:**
  - Single emoji: `🔋`
  - Relative path: `images/github.png`
- **Purpose:** Visual identification in UI
- **Examples:**
  ```
  # @raycast.icon 🎵
  # @raycast.icon images/spotify.png
  # @raycast.icon ⚙️
  ```

### `@raycast.description`
- **Type:** String
- **Required:** No (but strongly recommended)
- **Format:** Brief explanation (≤150 chars)
- **Purpose:** User-facing documentation
- **Examples:**
  - `Display GitHub pull request notifications`
  - `Toggle Spotify playback`
  - `Show current battery percentage`

### `@raycast.author`
- **Type:** String
- **Required:** No
- **Purpose:** Attribution and support contact
- **Example:** `# @raycast.author Breyden Taylor`

### `@raycast.authorURL`
- **Type:** URL String
- **Required:** No
- **Purpose:** Link to author profile or support
- **Example:** `# @raycast.authorURL https://github.com/username`

---

## Optional Enhancement Fields

### `@raycast.refreshTime` ⚠️ IMPORTANT CONSTRAINTS

- **Type:** Duration String
- **Required:** No
- **Documented Use Case:** For **inline mode scripts** (per Raycast official docs)
- **Minimum refresh interval:** 10 seconds
- **Auto-refresh limit:** Only first 10 inline commands refresh automatically
- **Values:** `[1-9]+[smhd]` (seconds, minutes, hours, days)
- **Available intervals:**
  ```
  10s, 15s, 30s
  1m, 2m, 3m, 5m, 10m, 15m, 20m, 30m
  1h, 2h, 5h, 12h
  1d
  ```
- **Purpose:** Auto-refresh for dashboard/monitoring commands
- **Use cases:**
  - `10s-30s`: Real-time monitoring
  - `1m-10m`: Frequent updates (notifications, status)
  - `15m-1h`: Periodic sync (weather, calendar)
  - `2h-1d`: Daily summaries
- **Example:** `# @raycast.refreshTime 10s`

**Important Dashboard Design Note:**
- If building multi-widget dashboards, design around the 10-script refresh limit
- Consider: one inline "headline" script + manual drilldowns, OR
- Build a Raycast extension (React) for richer refresh semantics

### `@raycast.argument1` through `@raycast.argumentN`
- **Type:** JSON Object
- **Required:** No (omit if no arguments needed)
- **Schema:**
  ```json
  {
    "type": "text",           // Currently only "text" supported
    "placeholder": "string",   // Input hint for user
    "optional": boolean,       // Default: false
    "percentEncoded": boolean  // URL encode argument (default: false)
  }
  ```
- **Purpose:** Dynamic parameter injection
- **Examples:**
  ```bash
  # @raycast.argument1 { "type": "text", "placeholder": "GitHub username" }
  # @raycast.argument2 { "type": "text", "placeholder": "Repository", "optional": true }
  # @raycast.argument3 { "type": "text", "placeholder": "Search query", "percentEncoded": true }
  ```

### `@raycast.needsConfirmation`
- **Type:** Boolean
- **Required:** No
- **Default:** `false`
- **Purpose:** Prompt user before executing destructive actions
- **Example:** `# @raycast.needsConfirmation true`

---

## Complete Example

### Minimal Valid Script

```bash
#!/bin/bash

# Truly required fields only
# @raycast.schemaVersion 1
# @raycast.title Hello World
# @raycast.mode inline

# Note: packageName optional (inferred from directory)

echo "👋 Hello from Raycast!"
```

### Fully Annotated Script

```bash
#!/bin/bash

# Required metadata
# @raycast.schemaVersion 1
# @raycast.title Create GitHub Issue
# @raycast.mode fullOutput

# Optional but recommended
# @raycast.packageName GitHub
# @raycast.icon images/github.png
# @raycast.description Create a new issue in a GitHub repository
# @raycast.author Breyden Taylor
# @raycast.authorURL https://github.com/breyden

# Optional arguments
# @raycast.argument1 { "type": "text", "placeholder": "Issue title" }
# @raycast.argument2 { "type": "text", "placeholder": "Issue body", "optional": true }

# Optional confirmation
# @raycast.needsConfirmation true

# Script implementation
title="$1"
body="${2:-No description provided}"

# ... rest of script
```

### Auto-Refreshing Dashboard (Inline Mode)

```bash
#!/bin/bash

# Required metadata
# @raycast.schemaVersion 1
# @raycast.title GitHub Notifications
# @raycast.mode inline

# Dashboard-specific (refreshTime for inline mode)
# @raycast.icon 📬
# @raycast.refreshTime 10s  # minimum 10s
# @raycast.description Display unread GitHub notifications

# Script fetches and displays notifications
# Automatically refreshes every 10 seconds
# Note: Only first 10 inline scripts auto-refresh
```

---

## Metadata Parsing Rules

### Location
- Metadata MUST be in comment lines
- Metadata SHOULD be at the top of file (after shebang)
- Metadata MAY span multiple lines

### Format
```bash
# @raycast.{field} {value}
```

### Case Sensitivity
- Field names are case-sensitive
- Use exact capitalization: `schemaVersion` not `schemaversion`

### Whitespace
- Single space after `#`
- Single space after field name
- Trailing whitespace ignored

### JSON Arguments
- Must be valid JSON
- Single line only
- Double quotes for strings
- No trailing commas

---

## Field Validation Rules

### `title`
- ✅ Valid: `Create Note`, `GitHub PRs`, `Toggle WiFi`
- ❌ Invalid: Empty string, Only whitespace

### `mode`
- ✅ Valid: `silent`, `inline`, `compact`, `fullOutput`
- ❌ Invalid: `quiet`, `full`, `SILENT`, empty

### `refreshTime`
- ✅ Valid: `10s`, `10m`, `2h`, `1d`
- ❌ Invalid: `5s` (below 10s minimum), `5`, `5sec`, `10mins`, `2.5h`, `0s`

### `icon`
- ✅ Valid: `🔥`, `images/app.png`, `⚡️`
- ❌ Invalid: `./images/app.png` (use relative path without `./`)

### `argument*`
- ✅ Valid: `{"type":"text","placeholder":"Name"}`
- ❌ Invalid: `{'type':'text'}`, `{type: "text"}`, multiline JSON

---

## Best Practices

### Field Order (Recommended)

```bash
#!/bin/bash

# 1. Required core (only 3 truly required)
# @raycast.schemaVersion 1
# @raycast.title [Name]
# @raycast.mode [mode]

# 2. Visual identity (optional but recommended)
# @raycast.icon [icon]
# @raycast.packageName [package]  # optional, inferred if omitted

# 3. Documentation (optional but recommended)
# @raycast.description [description]
# @raycast.author [author]
# @raycast.authorURL [url]

# 4. Behavior (optional)
# @raycast.refreshTime [time]  # for inline mode, min 10s
# @raycast.needsConfirmation [bool]

# 5. Arguments (optional)
# @raycast.argument1 [json]
# @raycast.argument2 [json]
# ...
```

### Dashboard Refresh Strategy

**For multi-widget dashboards:**
- Awareness: only 10 inline scripts auto-refresh
- refreshTime minimum is 10 seconds
- refreshTime is documented for inline mode scripts

**Options:**
1. **Simple:** One inline headline + manual drilldowns
2. **Advanced:** Raycast extension (React) for richer semantics

---

## Installation Best Practice

**Raycast's recommendation:** Don't load the entire community repo directly

**Why:** Avoid surprise changes / new scripts appearing unexpectedly

**Instead:** Create your own folder structure (as this kit does)

---

## Quick Reference Table

| Field | Required | Type | Example |
|-------|----------|------|---------|
| `schemaVersion` | ✅ YES | Integer | `1` |
| `title` | ✅ YES | String | `"GitHub PRs"` |
| `mode` | ✅ YES | Enum | `inline` |
| `packageName` | ❌ NO (inferred) | String | `"GitHub"` |
| `icon` | ⭐️ Recommended | String | `🔍` or `images/app.png` |
| `description` | ⭐️ Recommended | String | `"Show pull requests"` |
| `author` | 💡 Optional | String | `"Your Name"` |
| `authorURL` | 💡 Optional | URL | `https://github.com/user` |
| `refreshTime` | 💡 Optional | Duration | `10s` (min), for inline mode |
| `argument1-N` | 💡 Optional | JSON | `{"type":"text",...}` |
| `needsConfirmation` | 💡 Optional | Boolean | `true` |

---

## Summary

The Raycast metadata schema is:

1. **Minimalist** - Only 3 truly required fields (schemaVersion, title, mode)
2. **Self-contained** - All information in script header
3. **Declarative** - Describes what, not how
4. **Inference-friendly** - packageName inferred from directory
5. **Extensible** - Schema version supports evolution
6. **Human & machine readable** - Comments + structured format

This design enables:
- Automatic discovery and indexing
- Runtime validation
- Generated documentation
- User-friendly display
- Future compatibility

**Core philosophy:** Scripts that describe themselves enable ecosystems that scale without centralization.

---

## Spec Corrections Applied

✅ **packageName:** Corrected to optional (inferred from directory)  
✅ **refreshTime:** Clarified as "for inline mode scripts" with 10s minimum  
✅ **refreshTime:** Documented 10-script auto-refresh limit  
✅ **Installation:** Added Raycast's "don't load whole repo" recommendation
