# ⚡ Operation Torque - Mission Control TUI

Terminal User Interface for managing your MCP arsenal, active loadout, and runtime context.

## Features

### 📊 Three-Panel Dashboard

1. **⚔️ MCP Arsenal** (Left Panel)
   - Lists all available MCP servers from `mcp-servers.json`
   - Shows enabled/disabled status
   - Tags for quick identification
   - Press `Enter` on a server to view details

2. **🎯 Context** (Center Panel)
   - Current working directory
   - Git branch and status
   - Node.js version
   - Shell information
   - Active MCP count
   - Auto-refreshes every 5 seconds

3. **🔫 Active Loadout** (Right Panel)
   - Running MCP servers
   - Available tools per server
   - Server status indicators
   - Press `Enter` to see tool details

### ⌨️ Keyboard Shortcuts

- `Tab` - Navigate to next panel
- `Shift+Tab` - Navigate to previous panel
- `↑/↓` or `j/k` - Scroll within panels
- `r` - Reload MCP configuration
- `h` or `?` - Show help
- `q` or `Ctrl+C` - Quit

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Build the Project

```bash
npm run build
```

### 3. Setup MCP Servers

```bash
npm run setup:mcp
```

This will:
- Build the TypeScript code
- Configure MCP servers with Claude Code
- Set up environment variables

### 4. Launch Mission Control

```bash
npm run torque
```

Or during development:

```bash
npm run torque:dev
```

## Configuration

### MCP Servers (`mcp-servers.json`)

```json
{
  "mcpServers": {
    "server-name": {
      "command": "node",
      "args": ["/path/to/server.js"],
      "env": {
        "API_KEY": "${API_KEY}"
      },
      "description": "Server description",
      "tags": ["tag1", "tag2"],
      "disabled": false
    }
  }
}
```

#### Server Properties

- `command` - Executable command (e.g., `node`, `python3`, `/path/to/binary`)
- `args` - Array of command arguments
- `env` - Environment variables (supports `${VAR}` substitution)
- `description` - Human-readable description
- `tags` - Array of tags for categorization
- `disabled` - Set to `true` to skip this server

### Environment Variables

Create a `.env` file in the project root:

```bash
MEETGEEK_API_KEY=your_api_key_here
```

Variables in `${VAR}` format in `mcp-servers.json` will be resolved from:
1. `.env` file
2. Shell environment variables

## Usage Examples

### Using Claude with MCPs

Once setup, Claude Code will have access to your MCP servers:

```bash
# Use specific MCP config
claude --mcp-config ./mcp-servers.json "summarize my meetings"

# Use default configured MCPs
claude "check my meeting schedule for today"
```

### Adding a New MCP Server

1. **Add to `mcp-servers.json`:**

```json
{
  "mcpServers": {
    "my-custom-mcp": {
      "command": "node",
      "args": ["/Users/me/my-mcp/dist/index.js"],
      "description": "My custom MCP server",
      "tags": ["custom"]
    }
  }
}
```

2. **Run setup:**

```bash
npm run setup:mcp
```

3. **Verify in TUI:**

```bash
npm run torque
```

### Building Rust MCP Servers

For Rust-based MCPs like `torque-gate`:

```bash
cd vendor/ruvector/crates/mcp-gate
cargo build --release

# Enable in mcp-servers.json (set disabled: false)
# Then run setup
npm run setup:mcp
```

## Troubleshooting

### "Claude Code not found"

Install Claude Code:

```bash
curl -fsSL https://claude.ai/install.sh | sh
```

### "No MCP servers configured"

Run the setup script:

```bash
npm run setup:mcp
```

### "Failed to load mcp-servers.json"

Ensure the file exists and is valid JSON. Check the schema at the top of the file.

### Server shows as "stopped" in Loadout

- Check if the server binary/script exists
- Verify environment variables are set
- Look at Claude Code logs: `claude --debug mcp`

## Architecture

```
src/tui/
├── index.ts       # Main TUI entry point
├── arsenal.ts     # MCP Arsenal panel
├── context.ts     # Context panel
├── loadout.ts     # Active Loadout panel
└── statusbar.ts   # Status bar component

mcp-servers.json   # MCP configuration
scripts/
└── setup-mcp.js   # Setup automation
```

## Integration with Claude Code

The TUI is designed to work alongside Claude Code's MCP system:

1. **Configuration Management**: Edit `mcp-servers.json` visually in the TUI
2. **Real-time Monitoring**: See which MCPs are active during Claude sessions
3. **Quick Setup**: One command to configure all MCPs

## License

See project LICENSE

---

⚡ **Operation Torque** - Mission Control for AI Agent Operations
