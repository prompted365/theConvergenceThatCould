import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const body = await req.json();
  const device_code = body.device_code as string;
  if (!device_code) return NextResponse.json({ status: 'error', error: 'no_device_code' }, { status: 400 });
  const client_id = process.env.GITHUB_CLIENT_ID!;
  const r = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json' },
    body: new URLSearchParams({ client_id, device_code, grant_type: 'urn:ietf:params:oauth:grant-type:device_code' })
  });
  const j = await r.json();
  if (j.error === 'authorization_pending') {
    return NextResponse.json({ status: 'pending' });
  }
  if (j.error) {
    return NextResponse.json({ status: 'error', error: j.error_description || j.error }, { status: 400 });
  }
  // Store token in memory (replace in prod)
  // @ts-ignore
  globalThis.__ghToken = j.access_token;
  return NextResponse.json({ status: 'ok' });
}
