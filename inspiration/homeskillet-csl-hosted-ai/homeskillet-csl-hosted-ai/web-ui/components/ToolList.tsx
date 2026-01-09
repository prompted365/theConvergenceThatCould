"use client";
import React, { useState } from 'react';
import { useMcp } from './McpClientProvider';

export function ToolList() {
  const { tools, connected, callTool } = useMcp();
  const [selectedTool, setSelectedTool] = useState<string | null>(null);
  const [args, setArgs] = useState('{}');
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  
  const handleCallTool = async () => {
    if (!selectedTool) return;
    
    setLoading(true);
    setResult(null);
    try {
      const parsedArgs = JSON.parse(args);
      const res = await callTool(selectedTool, parsedArgs);
      setResult(res);
    } catch (error: any) {
      setResult({ error: error.message });
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <section className="p-6 rounded-xl bg-neutral-800/50 border border-neutral-700">
      <h2 className="text-lg font-semibold mb-4">Available Tools</h2>
      {!connected ? (
        <p className="text-neutral-400">Connect to see available tools</p>
      ) : tools.length === 0 ? (
        <p className="text-neutral-400">No tools available</p>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-2">
            {tools.map((tool) => (
              <button
                key={tool.name}
                onClick={() => setSelectedTool(tool.name)}
                className={`p-3 rounded-lg border text-left transition-colors ${
                  selectedTool === tool.name
                    ? 'border-blue-500 bg-blue-500/10'
                    : 'border-neutral-700 hover:border-neutral-600'
                }`}
              >
                <div className="font-mono text-sm text-blue-400">{tool.name}</div>
                <div className="text-sm text-neutral-400 mt-1">{tool.description}</div>
              </button>
            ))}
          </div>
          
          {selectedTool && (
            <div className="pt-4 border-t border-neutral-700 space-y-3">
              <div>
                <label className="block text-sm font-medium mb-2">Arguments (JSON)</label>
                <textarea
                  value={args}
                  onChange={(e) => setArgs(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-neutral-900 border border-neutral-700 font-mono text-sm"
                  rows={4}
                />
              </div>
              
              <button
                onClick={handleCallTool}
                disabled={loading}
                className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 disabled:bg-purple-800 transition-colors"
              >
                {loading ? 'Calling...' : 'Call Tool'}
              </button>
              
              {result && (
                <div className="mt-4">
                  <h3 className="text-sm font-medium mb-2">Result:</h3>
                  <pre className="p-3 rounded-lg bg-neutral-900 text-sm overflow-x-auto">
                    {JSON.stringify(result, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}