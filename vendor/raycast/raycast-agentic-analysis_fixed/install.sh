#!/bin/bash
set -euo pipefail
IFS=$'\n\t'

SCRIPTS_DIR="${HOME}/Documents/raycast-scripts"
FORCE_OVERWRITE="${FORCE_OVERWRITE:-0}"

log() { printf "%s\n" "$*"; }
need_cmd() { command -v "$1" >/dev/null 2>&1; }

write_file_safe() {
  local path="$1"
  if [[ -f "$path" && "$FORCE_OVERWRITE" != "1" ]]; then
    log "SKIP (exists): $path"
    return 0
  fi
  mkdir -p "$(dirname "$path")"
  cat > "$path"
  chmod +x "$path" || true
  log "WRITE: $path"
}

log "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
log "Raycast Script Commands Setup"
log "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
log "Scripts dir: $SCRIPTS_DIR"
log ""

# Raycast presence check
if [[ ! -d "/Applications/Raycast.app" ]]; then
  log "❌ Raycast not found in /Applications."
  log "Install: brew install --cask raycast"
  log "Or download via: https://www.raycast.com/"
  exit 1
fi

# Homebrew check
if ! need_cmd brew; then
  log "❌ Homebrew not found."
  log ""
  log "This installer requires Homebrew to install dependencies."
  log "Homebrew installation runs a remote installer script."
  log ""
  log "To install Homebrew, visit: https://brew.sh/"
  log "Or run:"
  log '  /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"'
  exit 1
fi

log "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
log "Installing required dependencies..."
deps=(jq curl wget)
for d in "${deps[@]}"; do
  if ! need_cmd "$d"; then
    log "Installing: $d"
    brew install "$d"
  else
    log "✅ $d"
  fi
done

log ""
log "Installing optional tools..."
opt=(gh shellcheck tree)
for t in "${opt[@]}"; do
  if ! need_cmd "$t"; then
    log "Optional install: $t"
    brew install "$t" || log "⚠️  skipped $t"
  else
    log "✅ $t"
  fi
done

log ""
log "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
log "Creating directory structure..."
mkdir -p "$SCRIPTS_DIR"/{personal,work,experiments}/{productivity,development,system,ubiquity}

log ""
log "Creating example scripts..."

write_file_safe "$SCRIPTS_DIR/personal/system/battery-status.sh" <<'EOF'
#!/bin/bash
# @raycast.schemaVersion 1
# @raycast.title Battery Status
# @raycast.mode inline
# @raycast.icon 🔋
# @raycast.description Show current battery percentage

battery_pct=$(pmset -g batt | grep -o '[0-9]*%' | head -n1 | tr -d '%')

if [[ -z "${battery_pct:-}" ]]; then
  echo "Battery: unknown"
  exit 1
fi

icon="🔋"
if (( battery_pct < 20 )); then icon="🪫"; fi

charging=""
if pmset -g batt | grep -q 'AC Power'; then charging="⚡"; fi

echo "$icon ${battery_pct}% $charging"
EOF

write_file_safe "$SCRIPTS_DIR/personal/productivity/quick-note.sh" <<'EOF'
#!/bin/bash
# @raycast.schemaVersion 1
# @raycast.title Quick Note
# @raycast.mode silent
# @raycast.icon 📝
# @raycast.argument1 { "type": "text", "placeholder": "Note title" }
# @raycast.argument2 { "type": "text", "placeholder": "Note content", "optional": true }
# @raycast.description Create a quick note in ~/Documents/Notes

title="${1:-}"
content="${2:-}"

if [[ -z "$title" ]]; then
  echo "❌ Missing note title"
  exit 1
fi

notes_dir="$HOME/Documents/Notes"
mkdir -p "$notes_dir"

timestamp=$(date +"%Y-%m-%d_%H-%M-%S")
filename="${notes_dir}/${timestamp}_${title// /_}.md"

{
  echo "# $title"
  echo ""
  echo "Date: $(date "+%Y-%m-%d %H:%M:%S")"
  echo ""
  [[ -n "$content" ]] && echo "$content"
} > "$filename"

open "$filename"
EOF

write_file_safe "$SCRIPTS_DIR/personal/development/open-scripts-folder.sh" <<'EOF'
#!/bin/bash
# @raycast.schemaVersion 1
# @raycast.title Open Scripts Folder
# @raycast.mode silent
# @raycast.icon 📁
# @raycast.description Open the Raycast scripts directory

open "$HOME/Documents/raycast-scripts"
EOF

log ""
log "Creating env template..."
env_tmpl="$HOME/.raycast-env.template"
if [[ -f "$env_tmpl" && "$FORCE_OVERWRITE" != "1" ]]; then
  log "SKIP (exists): $env_tmpl"
else
  cat > "$env_tmpl" <<'EOF'
# Copy to ~/.raycast-env and chmod 600
# Example:
#   cp ~/.raycast-env.template ~/.raycast-env
#   chmod 600 ~/.raycast-env

export GITHUB_TOKEN=""
export UBIQUITY_ENDPOINT="http://localhost:3000"
export UBIQUITY_API_KEY=""
EOF
  chmod 600 "$env_tmpl" || true
  log "WRITE: $env_tmpl"
fi

log ""
log "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
log "✅ Setup complete."
log ""
log "Required next step:"
log "Raycast → Extensions → Script Commands → Add Directory"
log "Add: $SCRIPTS_DIR"
log ""
log "Then test:"
log "⌘ + Space → Battery Status"
