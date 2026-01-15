# Operation Torque - MeetGeek MCP Setup

## ✅ Installation Complete

Your MeetGeek MCP server has been successfully installed in:
```
/Users/breydentaylor/meetgeek-mcp-torque
```

## 🎯 Next Steps

### 1. Get Your MeetGeek API Key

1. Log in to [MeetGeek](https://meetgeek.ai/)
2. Navigate to **Settings** → **Integrations**
3. Find **Public API** integration
4. Generate/copy your API key

### 2. Configure Warp MCP Server

Add this configuration to Warp:

1. Open Warp
2. Go to `Warp Drive` → `Personal` → `MCP Servers`
3. Click `+ Add`
4. Paste this configuration:

```json
{
  "meetgeek": {
    "command": "node",
    "args": ["/Users/breydentaylor/meetgeek-mcp-torque/dist/index.js"],
    "env": {
      "MEETGEEK_API_KEY": "{{YOUR_API_KEY_HERE}}",
      "MEETGEEK_BASE_URL": "https://api.meetgeek.ai"
    }
  }
}
```

**IMPORTANT:** Replace `{{YOUR_API_KEY_HERE}}` with your actual MeetGeek API key.

### 3. Start the MCP Server

In Warp's MCP Servers page:
- Find "meetgeek" in the list
- Click **Start**

## 🚀 Available Capabilities

Once configured, you can use MeetGeek through Warp Agent with commands like:

- "Show me my recent meetings from MeetGeek"
- "Get the transcript for meeting ID [abc123]"
- "What were the key highlights from yesterday's team meeting?"
- "Summarize the main action items from our project meeting"
- "List all my team meetings from this week"

## 🔧 Available Tools

The MCP server provides these tools:

| Tool | Description |
|------|-------------|
| `list_meetings` | List all meetings with pagination |
| `get_meeting` | Get detailed meeting metadata |
| `get_transcript` | Retrieve full meeting transcript |
| `get_summary` | Get AI-powered meeting summary |
| `list_action_items` | List action items from meetings |
| `list_highlights` | Get AI-generated highlights |

## 📋 Testing the Setup

After starting the server in Warp, test it:

1. Open Warp terminal
2. Start Agent Mode
3. Ask: "List my recent MeetGeek meetings"

## 🔍 Troubleshooting

### Server Not Connecting
- Verify the path in configuration is correct: `/Users/breydentaylor/meetgeek-mcp-torque/dist/index.js`
- Check that `dist/index.js` exists (it should after `npm install`)

### API Key Errors
- Verify your API key is valid
- Check it has proper permissions in MeetGeek settings
- Ensure no extra spaces in the configuration

### View Logs
In Warp's MCP Servers page:
- Click on "meetgeek" server
- Click **View Logs** to see detailed error messages

## 🎓 Integration Strategy

This is the **first internal engine** for centralizing governance across:
- Prompted LLC operations
- Ubiquity platform
- Joint ventures
- Client projects

MeetGeek provides the **meeting intelligence substrate** that can be:
- Queried for action items and decisions
- Integrated into workflow automation
- Used for compliance and documentation
- Analyzed for strategic insights

## 📚 Resources

- [MeetGeek API Docs](https://docs.meetgeek.ai/)
- [MCP Protocol Docs](https://modelcontextprotocol.io/)
- [Warp MCP Guide](https://www.warp.dev/university/mcp)

## 🎯 Operation Torque Vision

This MCP server is your foundation for:

1. **Centralized Meeting Intelligence** - All meeting data accessible through standard interface
2. **Cross-Platform Governance** - Same core capabilities across all channels
3. **Automated Workflows** - Meeting insights trigger actions in other systems
4. **Strategic Analysis** - AI-powered insights from all organizational conversations

---

**Status:** ✅ Built and ready to configure
**Next:** Add your API key and start the server in Warp
