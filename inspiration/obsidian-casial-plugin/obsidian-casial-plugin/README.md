# Casial Auto Startup Plugin

This Obsidian plugin automatically starts Casial services when you create or modify notes in your vault.

## Features

- **Automatic Service Startup**: Detects when you create/modify notes and starts Casial if not running
- **Cold Start Queue**: Queues events in Redis during service startup
- **Status Indicator**: Shows service status in the status bar
- **Smart Detection**: Only triggers on markdown files
- **Configurable**: Adjust settings through Obsidian settings tab

## Installation

1. Build the plugin:
   ```bash
   cd /Users/breydentaylor/casial4/obsidian-casial-plugin
   npm install
   npm run build
   ```

2. Copy plugin files to your vault:
   ```bash
   cp -r /Users/breydentaylor/casial4/obsidian-casial-plugin /Users/breydentaylor/Library/Mobile\ Documents/iCloud~md~obsidian/Documents/casial4/casial4/.obsidian/plugins/casial-auto-startup
   ```

3. Enable the plugin in Obsidian settings

## Configuration

Access settings through Obsidian Settings → Community Plugins → Casial Auto Startup

- **Enable auto-start**: Toggle automatic service startup
- **Casial project path**: Path to your Casial 4.0 project
- **Redis host/port**: Redis connection settings
- **Cold start timeout**: How long to wait for services to start
- **Debug mode**: Enable detailed logging

## How It Works

1. **Event Detection**: Listens for file create/modify events in your vault
2. **Service Check**: Checks if Casial services are running
3. **Auto Start**: If not running, starts the system orchestrator
4. **Queue Management**: Events are queued in Redis during startup
5. **Processing**: Once services are ready, queued events are processed

## Service Status

The status bar shows:
- **Running**: All services operational
- **Starting...**: Services are starting up
- **Partial**: Redis running but app services stopped
- **Stopped**: No services running

## Events Flow

```
Obsidian File Event
    ↓
Plugin Detects Event
    ↓
Check Services Status
    ↓
If Not Running:
    → Start System Orchestrator
    → Queue Event in Redis
    ↓
If Running:
    → Push Event to Redis Queue
    ↓
Casial Processes Event
```

## Troubleshooting

- **Services won't start**: Check console for errors, ensure Redis is installed
- **Status shows "Partial"**: App services may have crashed, check logs
- **Events not processing**: Verify Redis connection and queue health

## Development

To modify the plugin:

1. Make changes to `main.ts`
2. Run `npm run dev` for watch mode
3. Run `npm run build` for production
4. Reload Obsidian to test changes