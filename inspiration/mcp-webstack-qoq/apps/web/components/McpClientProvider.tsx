"use client";
import React from 'react';
import { v4 as uuid } from 'uuid';

type Msg = { type?: string; jsonrpc?: string; id?: any; method?: string; params?: any; [k: string]: any };

type State = {
  status: 'disconnected' | 'connecting' | 'connected' | 'error';
  log: string[];
  tools: { name: string; description?: string }[];
  send: (m: Msg) => void;
  connect: (url: string) => void;
};

const Ctx = React.createContext<State | null>(null);

export function McpClientProvider({ children }: { children: React.ReactNode }) {
  const wsRef = React.useRef<WebSocket | null>(null);
  const [status, setStatus] = React.useState<State['status']>('disconnected');
  const [tools, setTools] = React.useState<State['tools']>([]);
  const [log, setLog] = React.useState<string[]>([]);

  const append = (line: string) => setLog(l => [...l, line].slice(-500));

  const send = (m: Msg) => {
    if (!wsRef.current || wsRef.current.readyState !== 1) return;
    wsRef.current.send(JSON.stringify(m));
  };

  const connect = (url: string) => {
    if (wsRef.current) wsRef.current.close();
    setStatus('connecting');
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      setStatus('connected');
      append('connected');
      const initId = uuid();
      ws.send(JSON.stringify({ jsonrpc: '2.0', id: initId, method: 'initialize', params: { protocol: 'mcp', version: '1.0' } }));
    };

    ws.onmessage = (ev) => {
      append(ev.data);
      try {
        const msg = JSON.parse(ev.data);
        if (msg.result && msg.result.tools) {
          setTools(msg.result.tools.map((t: any) => ({ name: t.name, description: t.description })));
        }
      } catch {}
    };

    ws.onerror = () => {
      setStatus('error');
    };

    ws.onclose = () => {
      setStatus('disconnected');
    };
  };

  return (
    <Ctx.Provider value={{ status, log, tools, send, connect }}>
      {children}
    </Ctx.Provider>
  );
}

export function useMcp() {
  const ctx = React.useContext(Ctx);
  if (!ctx) throw new Error('useMcp must be used within McpClientProvider');
  return ctx;
}
