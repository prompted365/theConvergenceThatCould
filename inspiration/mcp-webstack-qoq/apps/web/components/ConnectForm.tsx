"use client";
import React from 'react';
import { useMcp } from './McpClientProvider';

export function ConnectForm() {
  const { status, connect } = useMcp();
  const [url, setUrl] = React.useState(
    process.env.NEXT_PUBLIC_MCP_MODE === 'proxy' ? '/api/mcp/proxy' : (process.env.NEXT_PUBLIC_MCP_WS_URL || 'ws://localhost:3002/mcp')
  );
  return (
    <section className="p-4 rounded-xl border border-neutral-800 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-medium">Connection</h2>
        <span className="text-xs px-2 py-1 rounded bg-neutral-800">{status}</span>
      </div>
      <div className="flex gap-2">
        <input className="flex-1 px-3 py-2 rounded-lg bg-neutral-900 border border-neutral-800" value={url} onChange={e=>setUrl(e.target.value)} placeholder="wss://host/mcp" />
        <button onClick={()=>connect(url)} className="px-3 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700">Connect</button>
      </div>
    </section>
  );
}
