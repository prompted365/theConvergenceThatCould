import type { NextRequest } from 'next/server';
export const runtime = 'nodejs';

export async function GET(_req: NextRequest) {
  return new Response('WebSocket proxy not implemented in this demo. Use NEXT_PUBLIC_MCP_WS_URL.', { status: 501 });
}
