import { NextResponse } from 'next/server';
export const runtime = 'nodejs';
export async function GET() {
  // @ts-ignore
  const token = globalThis.__ghToken;
  if (!token) return NextResponse.json({ error: 'not_authenticated' }, { status: 401 });
  const r = await fetch('https://api.github.com/user', { headers: { Authorization: 'Bearer ' + token, 'Accept': 'application/vnd.github+json' } });
  const j = await r.json();
  return NextResponse.json(j);
}
