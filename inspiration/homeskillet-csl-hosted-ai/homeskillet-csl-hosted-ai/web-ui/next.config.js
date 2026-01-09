/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    GITHUB_CLIENT_ID: process.env.GITHUB_CLIENT_ID || '',
    MCP_WS_URL: process.env.MCP_WS_URL || 'ws://localhost:3002/mcp',
  },
}

module.exports = nextConfig