import { headers } from 'next/headers';

export function requireOrigin() {
  const allowed = process.env.ALLOWED_ORIGINS?.split(',').map(s=>s.trim());
  if (!allowed || allowed.length === 0) return;
  const h = headers();
  const origin = h.get('origin') || '';
  if (origin && !allowed.includes(origin)) {
    throw new Error('Origin not allowed');
  }
}
