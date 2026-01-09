"use client";
import React from 'react';
import { McpClientProvider } from '@/components/McpClientProvider';
import { ConnectForm } from '@/components/ConnectForm';
import { ToolList } from '@/components/ToolList';
import { SessionLog } from '@/components/SessionLog';
import { GitHubAuth } from '@/components/GitHubAuth';
import { QoQViewer } from '@/components/QoQViewer';

export default function Page() {
  return (
    <McpClientProvider>
      <main className="max-w-6xl mx-auto p-6 space-y-6">
        <header className="border-b border-neutral-800 pb-6">
          <h1 className="text-3xl font-bold bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">
            Homeskillet MCP Interface
          </h1>
          <p className="text-neutral-400 mt-2">Unified orchestrator with WebSocket MCP and QoQ visibility</p>
        </header>
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <ConnectForm />
            <ToolList />
            <SessionLog />
          </div>
          
          <div className="space-y-6">
            <GitHubAuth />
            <QoQViewer />
          </div>
        </div>
      </main>
    </McpClientProvider>
  );
}