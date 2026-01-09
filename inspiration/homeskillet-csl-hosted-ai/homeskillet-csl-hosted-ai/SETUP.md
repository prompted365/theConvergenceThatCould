# Setup Guide for Homeskillet MLX + Harpoon Unified System

This guide will help you build and run the unified MLX orchestrator with Harpoon multi-agent capabilities.

## Prerequisites

1. **Rust** (latest stable)
   ```bash
   curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
   ```

2. **Python 3.8+** with PyO3 support
   ```bash
   python3 --version  # Should be 3.8 or higher
   ```

3. **MLX** (for Apple Silicon)
   ```bash
   pip install mlx mlx-lm
   ```

## Environment Variables

Create a `.env` file in the project root:

```env
# MLX Model Paths
GEMMA_MODEL_PATH=/path/to/gemma-270m
QWEN_MODEL_PATH=/path/to/qwen-30b

# HostedAI Configuration (optional)
HOSTED_AI_URL=https://api.hostedai.com
HOSTED_AI_API_KEY=your-api-key
HOSTED_AI_POOL=gpu-pool-id

# Service Configuration
SERVICE_PORT=8080
LOG_LEVEL=info
```

## Building the Project

1. **Clone and setup**:
   ```bash
   git clone https://github.com/prompted365/homeskillet-csl.git
   cd homeskillet-csl
   ```

2. **Build all components**:
   ```bash
   cargo build --release
   ```

   If you encounter Python linking errors on macOS, the `.cargo/config.toml` should handle it automatically.

3. **Build specific components**:
   ```bash
   # MLX orchestrator service
   cargo build -p service --release
   
   # MCP server
   cargo build -p mcp_server --release
   
   # Python bindings
   cargo build -p harpoon-core --release
   ```

## Running the System

### 1. Native MLX Service

```bash
# Using cargo
cargo run -p service --release

# Or directly
./target/release/service
```

The service will start on `http://localhost:8080` with these endpoints:
- `POST /classify` - Text classification
- `POST /run` - Model inference
- `POST /v2/unified` - Unified MLX+Harpoon processing
- `POST /v2/covenant` - Create covenants
- `POST /v2/strike` - Execute strikes

### 2. MCP Server (Model Context Protocol)

For stdio transport:
```bash
cargo run -p mcp_server --release
```

For HTTP transport:
```bash
cargo run -p mcp_server --release -- --http --port 3000
```

With HostedAI:
```bash
cargo run -p mcp_server --release -- \
  --hosted-ai \
  --hosted-ai-url https://api.hostedai.com \
  --hosted-ai-key your-key \
  --hosted-ai-pool gpu-pool-1
```

### 3. Python Integration

Build the Python wheel:
```bash
cd crates/harpoon-core
maturin build --release
pip install target/wheels/*.whl
```

Then use in Python:
```python
import harpoon_core

# Create engine
engine = harpoon_core.HarpoonEngine()

# Process fragments
fragments = [
    {
        "path": "src/main.rs",
        "idx": 0,
        "lines": "1-10",
        "body": "fn main() { ... }"
    }
]

cycle = engine.envelope_cycle(fragments, hygiene_threshold=0.8)
print(f"Processed {len(cycle.absorbed)} fragments")
```

## Configuration Files

### 1. `config.toml` (Optional)

```toml
[models.gemma]
repo = "google/gemma-270m"
context_limit = 4096
temperature = 0.7
top_p = 0.9
max_new_tokens = 256

[models.qwen]
repo = "Qwen/Qwen-30B"
context_limit = 8192
temperature = 0.8
top_p = 0.95
max_new_tokens = 1024
enable_thinking = true

[hosted_ai]
base_url = "https://api.hostedai.com"
pool = "gpu-pool-1"
overcommit = true
```

### 2. Model Download

Download models using MLX:
```bash
# Gemma 270M (light tasks)
python -m mlx_lm.download --model google/gemma-270m

# Qwen 30B (heavy tasks)
python -m mlx_lm.download --model Qwen/Qwen-30B
```

## Testing the Installation

1. **Health check**:
   ```bash
   curl http://localhost:8080/health
   ```

2. **Classification test**:
   ```bash
   curl -X POST http://localhost:8080/classify \
     -H "Content-Type: application/json" \
     -d '{"text": "Explain quantum computing"}'
   ```

3. **Unified processing**:
   ```bash
   curl -X POST http://localhost:8080/v2/unified \
     -H "Content-Type: application/json" \
     -d '{
       "text": "Implement a sorting algorithm",
       "deployment": "Native"
     }'
   ```

## Troubleshooting

### Python Linking Errors

If you see `ld: symbol(s) not found` errors:
1. Ensure `.cargo/config.toml` exists with proper rustflags
2. Clean and rebuild: `cargo clean && cargo build`
3. Check Python version: `python3 -c "import sys; print(sys.version)"`

### MLX Import Errors

If MLX modules can't be found:
1. Verify MLX installation: `pip show mlx mlx-lm`
2. Check Python path: `python3 -c "import sys; print(sys.path)"`
3. Reinstall: `pip install --upgrade mlx mlx-lm`

### Model Loading Issues

If models fail to load:
1. Check model paths in environment variables
2. Verify models are downloaded to the correct location
3. Ensure sufficient disk space and memory

## Docker Deployment

Build the Docker image:
```bash
docker build -t homeskillet-unified .
```

Run with Docker:
```bash
docker run -p 8080:8080 \
  -e HOSTED_AI_URL=https://api.hostedai.com \
  -e HOSTED_AI_API_KEY=your-key \
  homeskillet-unified
```

## Next Steps

- Configure covenant templates in `covenants/`
- Set up monitoring with OpenTelemetry
- Integrate with your IDE using MCP
- Deploy to HostedAI for GPU acceleration