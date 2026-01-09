"use client";
import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';

interface McpMessage {
  id?: string;
  method?: string;
  params?: any;
  result?: any;
  error?: any;
  timestamp: Date;
  direction: 'sent' | 'received';
}

interface McpTool {
  name: string;
  description: string;
  inputSchema?: any;
}

interface McpContextType {
  connected: boolean;
  connecting: boolean;
  messages: McpMessage[];
  tools: McpTool[];
  connect: (url: string) => Promise<void>;
  disconnect: () => void;
  callTool: (name: string, args: any) => Promise<any>;
}

const McpContext = createContext<McpContextType | null>(null);

export function McpClientProvider({ children }: { children: ReactNode }) {
  const [ws, setWs] = useState<WebSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [messages, setMessages] = useState<McpMessage[]>([]);
  const [tools, setTools] = useState<McpTool[]>([]);
  const [requestCallbacks] = useState(new Map<string, (result: any) => void>());
  
  const addMessage = useCallback((msg: McpMessage) => {
    setMessages(prev => [...prev.slice(-99), msg]);
  }, []);
  
  const connect = useCallback(async (url: string) => {
    if (ws) ws.close();
    setConnecting(true);
    
    const socket = new WebSocket(url);
    
    socket.onopen = async () => {
      setWs(socket);
      setConnected(true);
      setConnecting(false);
      
      // Initialize connection
      const initMsg = {
        jsonrpc: "2.0",
        id: crypto.randomUUID(),
        method: "initialize",
        params: {
          protocolVersion: "2025-03-26",
          capabilities: ["tools", "resources"],
          clientInfo: { name: "web-ui", version: "1.0.0" }
        }
      };
      
      socket.send(JSON.stringify(initMsg));
      addMessage({ ...initMsg, timestamp: new Date(), direction: 'sent' });
      
      // List tools after init
      const toolsMsg = {
        jsonrpc: "2.0",
        id: crypto.randomUUID(),
        method: "tools/list"
      };
      socket.send(JSON.stringify(toolsMsg));
      addMessage({ ...toolsMsg, timestamp: new Date(), direction: 'sent' });
    };
    
    socket.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      addMessage({ ...msg, timestamp: new Date(), direction: 'received' });
      
      if (msg.id && requestCallbacks.has(msg.id)) {
        const callback = requestCallbacks.get(msg.id)!;
        requestCallbacks.delete(msg.id);
        callback(msg);
      }
      
      // Handle tools list response
      if (msg.result?.tools) {
        setTools(msg.result.tools);
      }
    };
    
    socket.onerror = (error) => {
      console.error('WebSocket error:', error);
      setConnected(false);
      setConnecting(false);
    };
    
    socket.onclose = () => {
      setConnected(false);
      setWs(null);
    };
  }, [ws, addMessage, requestCallbacks]);
  
  const disconnect = useCallback(() => {
    if (ws) {
      ws.close();
      setWs(null);
      setConnected(false);
      setMessages([]);
      setTools([]);
    }
  }, [ws]);
  
  const callTool = useCallback(async (name: string, args: any) => {
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      throw new Error('Not connected');
    }
    
    const id = crypto.randomUUID();
    const msg = {
      jsonrpc: "2.0",
      id,
      method: "tools/call",
      params: { name, arguments: args }
    };
    
    return new Promise((resolve, reject) => {
      requestCallbacks.set(id, (response) => {
        if (response.error) {
          reject(new Error(response.error.message));
        } else {
          resolve(response.result);
        }
      });
      
      ws.send(JSON.stringify(msg));
      addMessage({ ...msg, timestamp: new Date(), direction: 'sent' });
    });
  }, [ws, addMessage, requestCallbacks]);
  
  const value: McpContextType = {
    connected,
    connecting,
    messages,
    tools,
    connect,
    disconnect,
    callTool,
  };
  
  return <McpContext.Provider value={value}>{children}</McpContext.Provider>;
}

export function useMcp() {
  const context = useContext(McpContext);
  if (!context) {
    throw new Error('useMcp must be used within McpClientProvider');
  }
  return context;
}