# MCP Web Client (Next.js)

Browser client for a Model Context Protocol server over WebSocket, plus GitHub Device Flow auth.

## Quick Start
```bash
cd apps/web
pnpm i # or npm/yarn
cp .env.example .env.local
# edit NEXT_PUBLIC_MCP_WS_URL and GITHUB_CLIENT_ID
pnpm dev
```
Open http://localhost:3000, authorize GitHub, set your WS URL, connect, and call tools.

## Notes
- Ensure your MCP server allows your web Origin and supports WebSocket upgrade.
- If your MCP requires auth before `initialize`, add it in `McpClientProvider.tsx` after `onopen`.
- The GitHub token storage here is in-memory for demo. Replace with a session store for production.
