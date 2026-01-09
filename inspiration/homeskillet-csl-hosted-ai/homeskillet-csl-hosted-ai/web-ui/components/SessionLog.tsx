"use client";
import React from 'react';
import { useMcp } from './McpClientProvider';

export function SessionLog() {
  const { messages } = useMcp();
  
  return (
    <section className="p-6 rounded-xl bg-neutral-800/50 border border-neutral-700">
      <h2 className="text-lg font-semibold mb-4">Session Log</h2>
      <div className="space-y-2 max-h-96 overflow-y-auto">
        {messages.length === 0 ? (
          <p className="text-neutral-400">No messages yet</p>
        ) : (
          messages.map((msg, idx) => (
            <div
              key={idx}
              className={`p-3 rounded-lg text-sm ${
                msg.direction === 'sent'
                  ? 'bg-blue-500/10 border border-blue-500/20'
                  : 'bg-green-500/10 border border-green-500/20'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-mono text-xs">
                  {msg.direction === 'sent' ? '→' : '←'} {msg.method || 'response'}
                </span>
                <span className="text-xs text-neutral-400">
                  {msg.timestamp.toLocaleTimeString()}
                </span>
              </div>
              <pre className="text-xs overflow-x-auto">
                {JSON.stringify(msg.params || msg.result || msg.error, null, 2)}
              </pre>
            </div>
          ))
        )}
      </div>
    </section>
  );
}