"use client";
import React from 'react';
import { useMcp } from './McpClientProvider';

export function ToolList() {
  const { tools, send } = useMcp();
  const [selected, setSelected] = React.useState<string>('');
  const [args, setArgs] = React.useState<string>('{}');
  const run = () => {
    try {
      const parsed = JSON.parse(args || '{}');
      const payload = { jsonrpc: '2.0', id: Date.now(), method: 'tools/call', params: { name: selected, arguments: parsed } };
      send(payload);
    } catch (e) { alert('Invalid JSON args'); }
  };
  return (
    <section className="p-4 rounded-xl border border-neutral-800 space-y-3">
      <h2 className="font-medium">Tools</h2>
      <div className="space-y-2 max-h-64 overflow-auto">
        {tools.map(t => (
          <button key={t.name} onClick={() => setSelected(t.name)} className={`block w-full text-left px-3 py-2 rounded-lg border ${selected===t.name?'border-neutral-200 bg-neutral-800':'border-neutral-800 bg-neutral-900'}`}>
            <div className="text-sm font-mono">{t.name}</div>
            {t.description && <div className="text-xs text-neutral-400">{t.description}</div>}
          </button>
        ))}
        {tools.length === 0 && <div className="text-sm text-neutral-400">No tools yet. Connect to an MCP server.</div>}
      </div>
      <div className="space-y-2">
        <label className="text-xs text-neutral-400">Arguments (JSON)</label>
        <textarea className="w-full h-28 px-3 py-2 rounded-lg bg-neutral-900 border border-neutral-800 font-mono text-xs" value={args} onChange={e=>setArgs(e.target.value)} />
        <button onClick={run} className="px-3 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700">Run Tool</button>
      </div>
    </section>
  );
}
