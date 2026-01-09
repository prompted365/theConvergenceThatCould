import './globals.css';
import React from 'react';
export const metadata = { title: 'MCP Web Client', description: 'WebSocket MCP client with GitHub integration' };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-neutral-950 text-neutral-100">{children}</body>
    </html>
  );
}
