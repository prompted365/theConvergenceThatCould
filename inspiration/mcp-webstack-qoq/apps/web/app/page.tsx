"use client";
import React from 'react';
import { McpClientProvider } from '@/components/McpClientProvider';
import { ConnectForm } from '@/components/ConnectForm';
import { ToolList } from '@/components/ToolList';
import { SessionLog } from '@/components/SessionLog';

export default function Page() {
  return (
    <McpClientProvider>
      <main className="max-w-5xl mx-auto p-6 space-y-6">
        <h1 className="text-2xl font-semibold">MCP Web Client</h1>
        <ConnectForm />
        <GitHubMe />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <ToolList />
          <SessionLog />
        </div>
      </main>
    </McpClientProvider>
  );
}

function GitHubMe() {
  const [me, setMe] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(false);
  const startDevice = async () => {
    setLoading(true);
    const r = await fetch('/api/github/device/start', { method: 'POST' });
    const j = await r.json();
    setLoading(false);
    alert(`Visit ${j.verification_uri} and enter code: ${j.user_code}`);
    const poll = async () => {
      const pr = await fetch('/api/github/device/poll', { method: 'POST', body: JSON.stringify({ device_code: j.device_code }), headers: { 'Content-Type': 'application/json' } });
      const pj = await pr.json();
      if (pj.status === 'ok') {
        const mr = await fetch('/api/github/me');
        const mj = await mr.json();
        setMe(mj);
      } else if (pj.status === 'pending') {
        setTimeout(poll, 1500);
      } else {
        console.error(pj);
      }
    };
    poll();
  };
  return (
    <section className="p-4 rounded-xl border border-neutral-800">
      <div className="flex items-center justify-between">
        <h2 className="font-medium">GitHub</h2>
        <button onClick={startDevice} disabled={loading} className="px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700">{loading ? 'Starting…' : 'Sign in with Device Flow'}</button>
      </div>
      {me && <pre className="mt-3 text-sm whitespace-pre-wrap">{JSON.stringify(me, null, 2)}</pre>}
    </section>
  );
}
