"use client";
import React, { useState } from 'react';
import { useMcp } from './McpClientProvider';

export function ConnectForm() {
  const { connected, connecting, connect, disconnect } = useMcp();
  const [url, setUrl] = useState('ws://localhost:3002/mcp');
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!connected && !connecting) {
      await connect(url);
    }
  };
  
  return (
    <section className="p-6 rounded-xl bg-neutral-800/50 border border-neutral-700">
      <h2 className="text-lg font-semibold mb-4">MCP Connection</h2>
      <form onSubmit={handleSubmit} className="flex gap-3">
        <input
          type="text"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="ws://localhost:3002/mcp"
          className="flex-1 px-4 py-2 rounded-lg bg-neutral-900 border border-neutral-700 focus:border-blue-500 focus:outline-none"
          disabled={connected || connecting}
        />
        {connected ? (
          <button
            type="button"
            onClick={disconnect}
            className="px-6 py-2 rounded-lg bg-red-600 hover:bg-red-700 transition-colors"
          >
            Disconnect
          </button>
        ) : (
          <button
            type="submit"
            disabled={connecting}
            className="px-6 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-blue-800 disabled:cursor-not-allowed transition-colors"
          >
            {connecting ? 'Connecting...' : 'Connect'}
          </button>
        )}
      </form>
      <div className="mt-3 text-sm">
        Status: <span className={connected ? 'text-green-400' : 'text-neutral-400'}>
          {connected ? 'Connected' : 'Disconnected'}
        </span>
      </div>
    </section>
  );
}