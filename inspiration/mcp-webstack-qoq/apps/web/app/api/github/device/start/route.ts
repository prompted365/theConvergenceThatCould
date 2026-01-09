import { NextResponse } from 'next/server';
import { requireOrigin } from '@/lib/github';

export const runtime = 'nodejs';

export async function POST() {
  requireOrigin();
  const client_id = process.env.GITHUB_CLIENT_ID!;
  const r = await fetch('https://github.com/login/device/code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id, scope: 'repo read:user user:email' })
  });
  const j = await r.json();
  // Store device_code in memory keyed by j.device_code (demo only)
  // @ts-ignore
  globalThis.__deviceCodes = globalThis.__deviceCodes || new Map();
  // @ts-ignore
  (globalThis.__deviceCodes as Map<string, any>).set(j.device_code, { status: 'pending' });
  return NextResponse.json(j);
}
