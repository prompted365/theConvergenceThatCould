import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

// In-memory storage for demo (use Redis/DB in production)
const deviceFlows = new Map<string, any>();

export async function POST() {
  const clientId = process.env.GITHUB_CLIENT_ID;
  
  if (!clientId) {
    return NextResponse.json(
      { error: 'GitHub client ID not configured' },
      { status: 500 }
    );
  }
  
  try {
    const response = await fetch('https://github.com/login/device/code', {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: clientId,
        scope: 'repo read:user user:email',
      }),
    });
    
    if (!response.ok) {
      throw new Error(`GitHub API error: ${response.status}`);
    }
    
    const data = await response.json();
    
    // Store device flow info
    deviceFlows.set(data.device_code, {
      ...data,
      status: 'pending',
      createdAt: new Date(),
    });
    
    // Clean up old flows after expiry
    setTimeout(() => {
      deviceFlows.delete(data.device_code);
    }, data.expires_in * 1000);
    
    return NextResponse.json(data);
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }
}

// Export for use in other routes
export { deviceFlows };