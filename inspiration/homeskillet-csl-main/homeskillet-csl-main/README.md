# Unified Orchestrator: MLX + Harpoon

A unified AI orchestration system combining MLX model routing with Harpoon's multi-agent coordination. Deploy natively or leverage HostedAI's GPUaaS infrastructure.

## Features

### MLX Orchestration
- **Two-tier routing**: Gemma-270M (light) → Qwen-30B (heavy)
- **Intelligent task routing** based on complexity assessment
- **Python MLX integration** via PyO3
- **WASM support** for edge deployment

### Harpoon Integration
- **Covenant system**: Define reality → target state transformations
- **Strike operations**: Automated PR creation across repositories
- **Fusion processing**: Fragment hygiene scoring with Rust performance
- **Cable system**: Repository relationship management

### Dual Deployment
- **Native**: Run on local hardware with MLX
- **HostedAI**: Leverage GPUaaS for scalable deployment

## Quick Start

### Native Deployment

1. **Prerequisites**
   ```bash
   # macOS with Apple Silicon
   pip install mlx mlx-lm
   ```

2. **Build & Run**
   ```bash
   make init
   make run
   ```

3. **Test endpoints**
   ```bash
   # Legacy MLX endpoints
   curl -X POST http://localhost:8080/classify \
     -H "Content-Type: application/json" \
     -d '{"text": "Explain quantum computing"}'

   # Unified processing
   curl -X POST http://localhost:8080/v2/process \
     -H "Content-Type: application/json" \
     -d '{
       "text": "Analyze this code",
       "deployment": "native"
     }'
   ```

### HostedAI Deployment

1. **Configure** `~/.orchestrator/config.yaml`:
   ```yaml
   hosted_ai:
     base_url: "https://api.hosted.ai"
     api_key: "YOUR_API_KEY"
     pool: "your-pool-id"
     overcommit: true
   ```

2. **Run with HostedAI**
   ```bash
   ORCHESTRATOR__DEPLOYMENT=hosted_ai make run
   ```

3. **Use HostedAI in requests**
   ```json
   {
     "text": "Process this with GPUaaS",
     "deployment": "hosted_ai"
   }
   ```

## API Endpoints

### Legacy Compatibility
- `POST /classify` - Text classification (Gemma-270M)
- `POST /run` - Inference routing (Gemma → Qwen)

### Unified v2 API
- `GET /health` - Service health and capabilities
- `POST /v2/process` - Unified processing with deployment choice
- `POST /v2/covenant` - Create work covenant
- `POST /v2/strike` - Execute repository strikes

## Configuration

Copy `config.example.yaml` to `~/.orchestrator/config.yaml`:

```yaml
# Model settings
models:
  gemma:
    repo: "mlx-community/gemma-3-270m-5bit"
    context_limit: 2048
  qwen:
    repo: "lmstudio-community/Qwen3-30B-A3B-MLX-4bit"
    context_limit: 4096

# HostedAI (optional)
hosted_ai:
  base_url: "https://api.hosted.ai"
  api_key: "YOUR_KEY"
  pool: "default"

# Harpoon settings
harpoon:
  hygiene_threshold: 0.7
  thread_count: null  # auto-detect
```

## Architecture

```
┌─────────────────────┐
│   Unified API       │
├─────────────────────┤
│  Harpoon Bridge     │
├──────────┬──────────┤
│   MLX    │  Fusion  │
│  Router  │  Engine  │
├──────────┴──────────┤
│  Deployment Layer   │
├──────────┬──────────┤
│  Native  │ HostedAI │
│   MLX    │  GPUaaS  │
└──────────┴──────────┘
```

## Development

### Build Components
```bash
# Rust service
cargo build --release

# Python wheel
make wheel

# WASM module
make build-wasm

# Everything
make build
```

### Run Tests
```bash
cargo test --workspace
```

## HostedAI Integration

When HostedAI is configured, the system:
1. Allocates vGPU resources from pools
2. Routes inference through GPUaaS
3. Monitors utilization and costs
4. Supports overcommit for efficiency

## Covenant & Strike System

1. **Create Covenant** defining work objectives
2. **Harmony Review** selects optimal repositories
3. **Execute Strike** creates coordinated PRs
4. **Monitor Progress** through cable states

## License

Apache-2.0