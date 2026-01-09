import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

// In-memory token storage (use secure storage in production)
const tokens = new Map<string, string>();

export async function POST(req: NextRequest) {
  const body = await req.json();
  const deviceCode = body.device_code as string;
  
  if (!deviceCode) {
    return NextResponse.json(
      { status: 'error', error: 'no_device_code' },
      { status: 400 }
    );
  }
  
  const clientId = process.env.GITHUB_CLIENT_ID;
  
  if (!clientId) {
    return NextResponse.json(
      { status: 'error', error: 'not_configured' },
      { status: 500 }
    );
  }
  
  try {
    const response = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: clientId,
        device_code: deviceCode,
        grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
      }),
    });
    
    const data = await response.json();
    
    if (data.error === 'authorization_pending') {
      return NextResponse.json({ status: 'pending' });
    }
    
    if (data.error) {
      return NextResponse.json({
        status: 'error',
        error: data.error_description || data.error,
      });
    }
    
    // Store token (use secure session storage in production)
    const sessionId = crypto.randomUUID();
    tokens.set(sessionId, data.access_token);
    
    // Set session cookie
    const res = NextResponse.json({ status: 'ok' });
    res.cookies.set('gh_session', sessionId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24, // 1 day
    });
    
    return res;
  } catch (error: any) {
    return NextResponse.json(
      { status: 'error', error: error.message },
      { status: 500 }
    );
  }
}

// Export for use in other routes
export { tokens };