"use client";
import React from 'react';
import { useMcp } from './McpClientProvider';

export function SessionLog() {
  const { log } = useMcp();
  return (
    <section className="p-4 rounded-xl border border-neutral-800 space-y-3">
      <h2 className="font-medium">Session</h2>
      <div className="h-80 overflow-auto bg-neutral-900 rounded-lg p-2 text-xs font-mono">
        {log.map((l,i)=> <div key={i} className="whitespace-pre-wrap">{l}</div>)}
      </div>
    </section>
  );
}
