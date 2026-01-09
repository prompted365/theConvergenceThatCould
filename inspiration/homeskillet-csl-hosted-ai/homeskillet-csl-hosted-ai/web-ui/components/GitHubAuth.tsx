"use client";
import React, { useState } from 'react';

export function GitHubAuth() {
  const [me, setMe] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [deviceFlow, setDeviceFlow] = useState<any>(null);
  
  const startDevice = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/github/device/start', { method: 'POST' });
      const data = await response.json();
      setDeviceFlow(data);
      
      // Open verification URL in new tab
      window.open(data.verification_uri, '_blank');
      
      // Start polling
      pollForToken(data.device_code);
    } catch (error) {
      console.error('Failed to start device flow:', error);
    } finally {
      setLoading(false);
    }
  };
  
  const pollForToken = async (deviceCode: string) => {
    const interval = setInterval(async () => {
      try {
        const response = await fetch('/api/github/device/poll', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ device_code: deviceCode }),
        });
        
        const data = await response.json();
        
        if (data.status === 'ok') {
          clearInterval(interval);
          setDeviceFlow(null);
          // Get user info
          const meResponse = await fetch('/api/github/me');
          const userData = await meResponse.json();
          setMe(userData);
        } else if (data.status === 'error') {
          clearInterval(interval);
          console.error('Auth error:', data.error);
        }
      } catch (error) {
        clearInterval(interval);
        console.error('Poll error:', error);
      }
    }, 5000);
    
    // Clear interval after 15 minutes
    setTimeout(() => clearInterval(interval), 15 * 60 * 1000);
  };
  
  return (
    <section className="p-6 rounded-xl bg-neutral-800/50 border border-neutral-700">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold">GitHub Integration</h2>
        {!me && (
          <button
            onClick={startDevice}
            disabled={loading || !!deviceFlow}
            className="px-4 py-2 rounded-lg bg-green-600 hover:bg-green-700 disabled:bg-green-800 transition-colors text-sm"
          >
            {loading ? 'Starting...' : deviceFlow ? 'Waiting...' : 'Authenticate'}
          </button>
        )}
      </div>
      
      {deviceFlow && (
        <div className="mb-4 p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/20">
          <p className="text-sm mb-2">Enter this code on GitHub:</p>
          <p className="font-mono text-2xl font-bold text-yellow-400">{deviceFlow.user_code}</p>
        </div>
      )}
      
      {me && (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            {me.avatar_url && (
              <img src={me.avatar_url} alt={me.login} className="w-10 h-10 rounded-full" />
            )}
            <div>
              <div className="font-medium">{me.name || me.login}</div>
              <div className="text-sm text-neutral-400">@{me.login}</div>
            </div>
          </div>
          {me.email && (
            <div className="text-sm text-neutral-400">{me.email}</div>
          )}
        </div>
      )}
    </section>
  );
}