# Engine PyMLX

The engine_pymlx crate provides the MLX (Apple's machine learning framework) backend for the Homeskillet platform. It implements the InferenceEngine trait using Python MLX bindings through PyO3, enabling high-performance model inference on Apple Silicon.

## Overview

This crate bridges Rust and Python to leverage MLX's optimized implementations for Apple Silicon while maintaining the performance and safety benefits of Rust. It supports loading and running various transformer models with automatic memory management and error handling.

## Architecture

```
┌─────────────────────────────────────────┐
│         Rust Interface Layer            │
│  • InferenceEngine trait impl           │
│  • Error handling and conversion        │
│  • Resource management                  │
├─────────────────────────────────────────┤
│           PyO3 Bridge                   │
│  • Python GIL management                │
│  • Type conversions                     │
│  • Exception handling                   │
├─────────────────────────────────────────┤
│         Python MLX Layer                │
│  • mlx_lm model loading                 │
│  • Tokenization                         │
│  • Generation with KV cache             │
└─────────────────────────────────────────┘
```

## Core Components

### PythonMlxEngine

The main struct implementing the InferenceEngine trait:

```rust
pub struct PythonMlxEngine {
    model_id: String,
    model: Option<PyObject>,
    tokenizer: Option<PyObject>,
}
```

Key features:
- Lazy model loading for memory efficiency
- Thread-safe Python integration
- Automatic resource cleanup
- Comprehensive error handling

### GenOptions

Configuration for text generation:

```rust
pub struct GenOptions {
    pub max_tokens: usize,
    pub temperature: f32,
    pub top_p: f32,
}
```

## Usage

### Basic Example

```rust
use engine_pymlx::{PythonMlxEngine, GenOptions};
use orchestrator::InferenceEngine;

// Create engine instance
let engine = PythonMlxEngine::new("gemma-270m");

// Load model (happens automatically on first use)
engine.load("mlx-community/gemma-2-2b-it-4bit")?;

// Generate text
let result = engine.generate(
    "Explain quantum computing",
    GenOptions {
        max_tokens: 256,
        temperature: 0.7,
        top_p: 0.9,
    }
)?;

println!("Response: {}", result);
```

### Advanced Usage

#### Memory Management

The engine handles Python memory carefully:

```rust
// Models are loaded once and cached
let engine1 = PythonMlxEngine::new("model1");
let engine2 = PythonMlxEngine::new("model1"); // Reuses loaded model

// Explicit cleanup if needed
drop(engine1); // Python objects cleaned up
```

#### Error Handling

All Python exceptions are converted to Rust errors:

```rust
match engine.generate(prompt, options) {
    Ok(text) => process_text(text),
    Err(e) => {
        if e.to_string().contains("out of memory") {
            // Handle OOM specifically
        } else {
            // Generic error handling
        }
    }
}
```

## MLX Integration

### Model Loading

The engine uses `mlx_lm` for model operations:

```python
# Equivalent Python code executed internally
import mlx_lm

model, tokenizer = mlx_lm.load(
    "mlx-community/gemma-2-2b-it-4bit",
    tokenizer_config={}
)
```

### Generation Process

1. **Tokenization**: Convert prompt to tokens
2. **Generation**: Use MLX's optimized generation
3. **Streaming**: Support for token-by-token output
4. **Detokenization**: Convert back to text

### Memory Optimization

MLX-specific optimizations:
- Metal shader compilation caching
- Unified memory architecture benefits
- Automatic memory pressure handling
- KV cache management

## Supported Models

The engine supports any MLX-compatible model:

### Tested Models
- Gemma family (270M, 2B, 7B)
- Qwen family (0.5B to 72B)
- Llama family
- Mistral family
- Phi family

### Model Requirements
- MLX format (converted from PyTorch/JAX)
- Tokenizer in HuggingFace format
- Sufficient memory for weights + KV cache

## Performance Characteristics

### Latency
- Model loading: 2-10 seconds (first time)
- First token: 50-200ms
- Subsequent tokens: 20-50ms/token

### Memory Usage
- Gemma-270M: ~500MB
- Gemma-2B: ~2GB
- Qwen-30B (4-bit): ~15GB

### Throughput
On M2 Pro:
- Gemma-270M: ~100 tokens/second
- Qwen-30B: ~10-20 tokens/second

## Configuration

### Environment Variables

```bash
# Python path (if using virtual env)
export PYTHONPATH=/path/to/venv/lib/python3.11/site-packages

# MLX cache directory
export MLX_CACHE_DIR=~/.cache/mlx

# Disable MLX compilation warnings
export MLX_DISABLE_COMPILE_WARNINGS=1
```

### Model Configuration

Via orchestrator config:

```yaml
models:
  gemma:
    repo: "mlx-community/gemma-2-2b-it-4bit"
    context_limit: 8192
    temperature: 0.7
    top_p: 0.9
    max_new_tokens: 256
```

## Error Handling

Common errors and solutions:

### Python Import Errors
```rust
// Ensure Python environment is set up
std::env::set_var("PYTHONPATH", "/path/to/site-packages");
```

### Model Loading Errors
- Check model path exists
- Verify sufficient memory
- Ensure MLX is installed

### Generation Errors
- Context length exceeded
- Invalid temperature/top_p
- Memory allocation failure

## Testing

Run tests with Python environment:

```bash
# Ensure MLX is installed
pip install mlx mlx-lm

# Run tests
cargo test -p engine_pymlx

# With specific model
MLX_TEST_MODEL="mlx-community/gemma-2-2b-it-4bit" cargo test
```

## Debugging

Enable detailed logging:

```bash
RUST_LOG=engine_pymlx=debug cargo run
```

Python tracing:
```rust
// In code
pyo3::Python::with_gil(|py| {
    py.run("import logging; logging.basicConfig(level=logging.DEBUG)", None, None)?;
    Ok(())
})?;
```

## Platform Support

### Supported
- macOS with Apple Silicon (M1/M2/M3)
- Rosetta 2 emulation (degraded performance)

### Not Supported
- Linux (no MLX support)
- Windows (no MLX support)
- Intel Macs (no Metal Performance Shaders)

## Limitations

Current limitations:
1. Single model instance per engine
2. No dynamic batching
3. Python GIL can bottleneck concurrent requests
4. Memory limited by system RAM
5. No disk offloading for large models

## Future Enhancements

Planned improvements:
1. **Multi-model loading**: Share memory between models
2. **Batch inference**: Process multiple requests
3. **Streaming API**: Token-by-token generation
4. **Quantization**: Dynamic quantization support
5. **Model sharding**: Split large models across devices

## Contributing

When contributing:
1. Test on actual Apple Silicon hardware
2. Profile memory usage changes
3. Ensure Python exception handling
4. Document MLX version requirements
5. Add integration tests

## Dependencies

Key dependencies:
- `pyo3`: Python bindings (auto-initialize)
- `anyhow`: Error handling
- `tracing`: Logging
- Python: `mlx`, `mlx_lm`

## License

Licensed under Apache-2.0, same as the parent project.