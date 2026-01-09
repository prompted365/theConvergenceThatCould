"use client";
import React, { useState, useEffect } from 'react';
import { useMcp } from './McpClientProvider';

export function QoQViewer() {
  const { connected, callTool } = useMcp();
  const [manifest, setManifest] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);
  
  const loadManifest = async (refresh = false) => {
    if (!connected) return;
    
    setLoading(true);
    try {
      const result = await callTool('qoq.index', { refresh });
      setManifest(result);
    } catch (error) {
      console.error('Failed to load manifest:', error);
    } finally {
      setLoading(false);
    }
  };
  
  useEffect(() => {
    if (connected) {
      loadManifest();
    }
  }, [connected]);
  
  useEffect(() => {
    if (!autoRefresh) return;
    
    const interval = setInterval(() => {
      loadManifest(true);
    }, 30000); // Refresh every 30 seconds
    
    return () => clearInterval(interval);
  }, [autoRefresh, connected]);
  
  return (
    <section className="p-6 rounded-xl bg-neutral-800/50 border border-neutral-700">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold">QoQ Manifest</h2>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="rounded"
            />
            Auto-refresh
          </label>
          <button
            onClick={() => loadManifest(true)}
            disabled={!connected || loading}
            className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 disabled:bg-purple-800 transition-colors text-sm"
          >
            {loading ? 'Loading...' : 'Refresh'}
          </button>
        </div>
      </div>
      
      {!connected ? (
        <p className="text-neutral-400">Connect to view manifest</p>
      ) : !manifest ? (
        <p className="text-neutral-400">Loading manifest...</p>
      ) : (
        <div className="space-y-4 text-sm">
          <div className="grid grid-cols-3 gap-4">
            <div className="p-3 rounded-lg bg-neutral-900">
              <div className="text-neutral-400 mb-1">Files</div>
              <div className="text-2xl font-bold text-blue-400">
                {manifest.tree?.filter((n: any) => n.kind === 'file').length || 0}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-neutral-900">
              <div className="text-neutral-400 mb-1">Symbols</div>
              <div className="text-2xl font-bold text-green-400">
                {manifest.symbols?.length || 0}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-neutral-900">
              <div className="text-neutral-400 mb-1">Flows</div>
              <div className="text-2xl font-bold text-purple-400">
                {manifest.flows?.length || 0}
              </div>
            </div>
          </div>
          
          <div className="pt-4 border-t border-neutral-700">
            <div className="text-neutral-400 mb-2">Repository</div>
            <div className="font-mono text-xs">
              {manifest.repo?.hash || 'unknown'}
            </div>
          </div>
          
          {manifest.status?.generatedAt && (
            <div className="text-xs text-neutral-400">
              Last updated: {new Date(manifest.status.generatedAt).toLocaleString()}
            </div>
          )}
        </div>
      )}
    </section>
  );
}