#!/bin/bash
# Operation Torque - MeetGeek MCP Quick Start Script

set -e

echo "🎯 Operation Torque - MeetGeek MCP Server"
echo "=========================================="
echo ""

# Check if we're in the right directory
if [ ! -f "package.json" ]; then
    echo "❌ Error: Must be run from the meetgeek-mcp-torque directory"
    exit 1
fi

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Error: Node.js is not installed"
    echo "Please install Node.js from https://nodejs.org/"
    exit 1
fi

echo "✅ Node.js version: $(node --version)"
echo "✅ npm version: $(npm --version)"
echo ""

# Check if dependencies are installed
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
    echo ""
fi

# Check if built
if [ ! -f "dist/index.js" ]; then
    echo "🔨 Building MCP server..."
    npm run build
    echo ""
fi

echo "✅ MeetGeek MCP Server is ready!"
echo ""
echo "📋 Next steps:"
echo ""
echo "1. Get your MeetGeek API key from:"
echo "   https://meetgeek.ai/ → Settings → Integrations → Public API"
echo ""
echo "2. Configure Warp MCP Server:"
echo "   • Open Warp"
echo "   • Go to: Warp Drive → Personal → MCP Servers"
echo "   • Click: + Add"
echo "   • Paste the configuration from SETUP.md"
echo ""
echo "3. Start the server in Warp and test with:"
echo "   \"List my recent MeetGeek meetings\""
echo ""
echo "📚 Full setup instructions: cat SETUP.md"
echo ""
echo "🎯 Server location: $(pwd)/dist/index.js"
echo ""
