'use client';
import React from 'react';
export default function QoQPage(){
  const [data, setData] = React.useState<any>(null);
  const [url, setUrl] = React.useState(process.env.NEXT_PUBLIC_MCP_WS_URL || 'ws://localhost:3002/mcp');
  React.useEffect(()=>{
    const ws = new WebSocket(url);
    ws.onopen = () => {
      ws.send(JSON.stringify({ jsonrpc:'2.0', id:1, method:'initialize', params:{protocol:'mcp', version:'1.0'} }));
      ws.send(JSON.stringify({ jsonrpc:'2.0', id:2, method:'tools/call', params:{ name:'qoq.index', arguments:{} } }));
    };
    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data);
        if (msg.id === 2 && msg.result) setData(msg.result);
      } catch {}
    };
    return () => ws.close();
  }, [url]);
  return (
    <main className="max-w-5xl mx-auto p-6 space-y-4">
      <h1 className="text-2xl font-semibold">QoQ Manifest</h1>
      <div className="flex gap-2">
        <input className="flex-1 px-3 py-2 rounded bg-neutral-900 border border-neutral-800" value={url} onChange={e=>setUrl(e.target.value)} />
      </div>
      <pre className="text-xs bg-neutral-900 p-3 rounded overflow-auto" style={{height:'60vh'}}>
        {data ? JSON.stringify(data, null, 2) : 'Loading…'}
      </pre>
    </main>
  );
}