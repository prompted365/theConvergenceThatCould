# ⚡ Operation Torque - Quick Start

Get your MCP mission control up and running in 3 minutes.

## Prerequisites

- Node.js 18+ (you have v22.21.1 ✓)
- Claude Code CLI installed locally

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Build and configure MCPs
npm run setup:mcp

# 3. Launch Mission Control TUI
npm run torque
```

## What You Get

### 🎮 Mission Control TUI

A three-panel terminal dashboard showing:
- **Arsenal**: Available MCP servers
- **Context**: Current environment (git, node, directory)
- **Loadout**: Active MCPs and their tools

### 🔧 Configured MCP Servers

- **meetgeek-torque**: Meeting intelligence (MeetGeek API)
- **torque-gate**: Consciousness-aware gate control (disabled by default)

### 📦 Command Arsenal

```bash
# TUI
npm run torque              # Launch mission control
npm run torque:dev          # Development mode with hot reload

# MCP Management
npm run setup:mcp           # Configure all MCPs with Claude Code
claude mcp list             # List configured servers
claude mcp remove <name>    # Remove a server

# Use with Claude
claude "summarize my meetings"
claude --mcp-config ./mcp-servers.json "your prompt"
```

## Configuration Files

### `mcp-servers.json`
Main configuration for all MCP servers. Edit this to add/remove/configure MCPs.

### `.env` (create this)
```bash
MEETGEEK_API_KEY=your_key_here
```

### `warp-mcp-config.json`
Legacy Warp terminal configuration (kept for backwards compatibility).

## Next Steps

1. **Add your MeetGeek API key** to `.env`
2. **Build the Rust MCP** (optional):
   ```bash
   cd vendor/ruvector/crates/mcp-gate
   cargo build --release
   ```
   Then enable it in `mcp-servers.json` by setting `disabled: false`

3. **Launch TUI** and explore:
   ```bash
   npm run torque
   ```
   - Press `?` for help
   - Press `Enter` on items for details
   - Press `Tab` to navigate panels

4. **Use with Claude**:
   ```bash
   claude "list my recent meetings"
   ```

## Troubleshooting

### Claude Code not found
```bash
curl -fsSL https://claude.ai/install.sh | sh
# Then restart your shell
```

### TypeScript build errors
```bash
npm install
npm run build
```

### MCP servers not showing in TUI
```bash
npm run setup:mcp
```

## Architecture

```
operationTorque/
├── src/
│   ├── tui/              # Mission Control TUI
│   │   ├── index.ts      # Main entry
│   │   ├── arsenal.ts    # MCP arsenal panel
│   │   ├── context.ts    # Environment context
│   │   ├── loadout.ts    # Active loadout
│   │   └── statusbar.ts  # Status bar
│   ├── server.ts         # MCP server base
│   ├── tools/            # MCP tools
│   └── services/         # API services
├── mcp-servers.json      # MCP configuration
├── scripts/
│   └── setup-mcp.js      # Setup automation
└── vendor/ruvector/      # Rust MCP implementations
```

## Learn More

- [Full TUI Documentation](./src/tui/README.md)
- [Claude Code MCP Docs](https://docs.anthropic.com/claude/docs/model-context-protocol)
- [MCP Specification](https://modelcontextprotocol.io/)

---

⚡ Ready to deploy? Run `npm run torque` and hack the planet! 🌍
