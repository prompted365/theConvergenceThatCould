# CLAUDE.md - Overshoot Vision Adapter

**Location**: `src/overshoot-adapter/`
**Stack**: TypeScript, Node.js, Express
**SDK**: `overshoot@2.0.0-alpha.2` (npm)

## What This Does
Real-time AI video analysis + narrative-aware sentiment system.
Server-side adapter wrapping the Overshoot JS SDK's `StreamClient` for Node.js.
Includes a full perception layer: sentiment engine, emotional vector model,
togglable overlay, and AudioX bridge for sonic mood response.

## Architecture

### Vision Layer
- `types.ts` - Type definitions + 10 analysis preset prompts
- `client.ts` - `OvershootVisionClient` wrapping SDK's `StreamClient`

### Sentiment Layer (The Perception Rail)
- `sentiment-engine.ts` - VLM output → zone/motivation mapping, temporal arc tracking
- `emotional-vector.ts` - Geometric VAD model (valence/arousal/dominance + zone affinity), EMA smoothing
- `overlay-controller.ts` - Togglable overlay: 3 modes (radar/veil/hud), 3 purposes (creator/broadcast/governance)
- `audiox-bridge.ts` - Zone transition → AudioX crossfade triggers + continuous modulation

### Infrastructure
- `api-server.ts` - Express REST API (port 3002) with vision + sentiment endpoints
- `index.ts` - Barrel exports

## Data Flow
```
Overshoot VLM Stream → SentimentEngine.processResult()
    → VLMSentimentOutput (structured JSON)
    → EmotionalVector (VAD + zone affinity)
    → OverlayController.ingest() → OverlayState → UI
    → AudioXBridge.handleZoneTransition() → CrossfadeTrigger → AudioX pipeline
```

## Key Concepts
- **EmotionalVector** - Geometric not categorical. Valence/Arousal/Dominance + zone affinity.
- **Zone Mapping** - Emotions map to OPENER/WASTELAND/MODERN_WORLD/RESOLUTION
- **Ethical Guardrails** - SOCIAL and PRESTIGE motivation layers blocked by construction
- **EMA Smoothing** - α=0.3 prevents overlay flicker
- **Overlay Modes** - HUD (metrics), Radar (radial quadrants), Veil (color wash)
- **AudioX Modes** - Passive (off), Reactive (zone transitions), Modulate (continuous)

## CommandPalette Shortcuts
- `Cmd+Shift+E` - Toggle sentiment overlay
- `Cmd+Shift+M` - Cycle overlay mode (HUD → Radar → Veil)

## Commands
- `OVERSHOOT_ADAPTER_PORT=3002 ts-node src/overshoot-adapter/api-server.ts` - Run standalone

## Environment Variables
- `OVERSHOOT_API_KEY` - Required. API key from platform.overshoot.ai
- `OVERSHOOT_API_URL` - Default: https://api.overshoot.ai
- `OVERSHOOT_DEFAULT_MODEL` - Default: Qwen/Qwen3-VL-30B-A3B-Instruct
- `OVERSHOOT_DEFAULT_BACKEND` - Default: overshoot
- `OVERSHOOT_ADAPTER_PORT` - Default: 3002
