# PyFFI (Python Foreign Function Interface) Crate

The pyffi crate provides Python bindings for the Homeskillet platform, enabling Python developers to access the full orchestration capabilities through a native Python API. Built with PyO3 and maturin, it offers seamless integration with Python workflows.

## Overview

PyFFI exposes:
- Model orchestration and routing
- Text classification and generation
- Covenant management
- Strike operations
- Fragment fusion processing
- Both synchronous and asynchronous APIs

## Architecture

```
┌──────────────────────────────────────────┐
│          Python API Layer                 │
│  • Type hints and docstrings             │
│  • Pythonic interfaces                   │
│  • Async/await support                   │
├──────────────────────────────────────────┤
│         PyO3 Binding Layer               │
│  • Type conversion                       │
│  • GIL management                        │
│  • Exception mapping                     │
├──────────────────────────────────────────┤
│      Rust Implementation                 │
│  • UnifiedOrchestrator                   │
│  • Thread-safe operations                │
│  • Resource management                   │
└──────────────────────────────────────────┘
```

## Installation

### From PyPI (when published)
```bash
pip install homeskillet
```

### From Source
```bash
# Install maturin
pip install maturin

# Build and install
cd crates/pyffi
maturin develop --release
```

### Development Mode
```bash
# Build in debug mode with live reload
maturin develop

# Run tests
pytest tests/
```

## Core API

### Initialization

```python
import homeskillet

# Initialize with default configuration
hs = homeskillet.init()

# Initialize with custom config
hs = homeskillet.init(
    config_path="~/.orchestrator/config.yaml",
    log_level="debug"
)

# Initialize with inline config
hs = homeskillet.init(
    config={
        "models": {
            "gemma": {
                "repo": "google/gemma-270m",
                "temperature": 0.7
            },
            "qwen": {
                "repo": "Qwen/Qwen-30B",
                "temperature": 0.8
            }
        }
    }
)
```

### Classification

```python
# Classify text complexity
result = hs.classify("Explain quantum entanglement")
print(f"Category: {result['category']}")
print(f"Complexity: {result['complexity']}")
print(f"Confidence: {result['confidence']}")

# Output:
# Category: reasoning
# Complexity: complex
# Confidence: 0.85
```

### Text Generation

```python
# Automatic model routing
response = hs.run("Write a Python function for binary search")
print(response['output'])

# Force specific model
response = hs.run(
    "Explain this briefly", 
    model="gemma-270m",
    max_tokens=100
)

# With generation options
response = hs.run(
    "Create a detailed plan",
    temperature=0.8,
    top_p=0.95,
    max_tokens=1000
)
```

### Unified Processing

```python
# Process with full pipeline
result = hs.process({
    "text": "Refactor this authentication module",
    "fragment_context": {
        "path": "auth.py",
        "lines": "10-50",
        "body": "def authenticate(user, pass):..."
    },
    "deployment": "native"  # or "hosted_ai"
})

# Access all results
classification = result['classification']
inference = result['inference_result']
fusion = result['fusion_result']
```

## Covenant Management

### Creating Covenants

```python
# Create a work covenant
covenant_id = hs.create_covenant({
    "title": "Migrate Database to PostgreSQL",
    "description": "Migrate from SQLite to PostgreSQL for production",
    "reality_state": {
        "description": "Currently using SQLite",
        "key_aspects": ["single file", "limited concurrency", "no replication"]
    },
    "target_state": {
        "description": "PostgreSQL with replication",
        "success_criteria": ["high concurrency", "automated backups", "read replicas"]
    }
})

print(f"Created covenant: {covenant_id}")
```

### Covenant Builder

```python
# Interactive covenant creation
builder = hs.covenant_builder()
builder.title("Implement OAuth2")
builder.describe("Add OAuth2 authentication to the API")

# Build incrementally
builder.reality_state(
    description="Basic auth with passwords",
    aspects=["insecure", "no SSO"]
)

builder.target_state(
    description="OAuth2 with multiple providers",
    criteria=["Google OAuth", "GitHub OAuth", "Refresh tokens"]
)

# Create when ready
covenant = builder.build()
```

## Strike Operations

### Execute Strike

```python
# Execute a strike across repositories
result = hs.execute_strike(
    covenant_id="cov-abc123",
    repositories=[
        "org/backend-api",
        "org/frontend-app",
        "org/mobile-app"
    ],
    options={
        "dry_run": False,
        "auto_merge": False,
        "priority": "high"
    }
)

# Monitor progress
print(f"Strike ID: {result['run_id']}")
print(f"PRs created: {len(result['pr_links'])}")

for repo, state in result['cable_states'].items():
    print(f"  {repo}: {state}")
```

### Strike Planning

```python
# Plan without executing
plan = hs.plan_strike(
    covenant_id="cov-abc123",
    repositories=["org/service-a", "org/service-b"]
)

print("Harmony Review:")
for target in plan['targets']:
    print(f"  {target['repo']}: {target['role']} - {target['changes']}")
```

## Fragment Processing

### Fusion Analysis

```python
# Analyze code fragments
fragments = [
    {
        "path": "main.py",
        "idx": 0,
        "lines": "1-50",
        "body": '''
def process_data(input_data):
    """Process input data with validation."""
    if not isinstance(input_data, dict):
        raise ValueError("Input must be a dictionary")
    
    # Processing logic here
    result = transform(input_data)
    return result
'''
    }
]

# Run fusion analysis
fusion_result = hs.analyze_fragments(
    fragments,
    hygiene_threshold=0.8
)

print(f"Average hygiene score: {fusion_result['hygiene_score']:.2f}")
print(f"Processed: {fusion_result['absorbed_count']} fragments")
```

## Async API

### Async Context Manager

```python
import asyncio

async def main():
    async with homeskillet.async_init() as hs:
        # Concurrent classification
        tasks = [
            hs.classify_async("Task 1"),
            hs.classify_async("Task 2"),
            hs.classify_async("Task 3")
        ]
        
        results = await asyncio.gather(*tasks)
        for r in results:
            print(r)

asyncio.run(main())
```

### Streaming Generation

```python
async def stream_example():
    async with homeskillet.async_init() as hs:
        # Stream tokens as they're generated
        async for token in hs.stream(
            "Write a story about space", 
            max_tokens=500
        ):
            print(token, end='', flush=True)
```

## Advanced Features

### Configuration Management

```python
# Get current configuration
config = hs.get_config()
print(json.dumps(config, indent=2))

# Update configuration
hs.update_config({
    "models": {
        "gemma": {
            "temperature": 0.5  # Lower temperature
        }
    }
})

# Reload models
hs.reload_models()
```

### Resource Monitoring

```python
# Get system stats
stats = hs.get_stats()
print(f"Requests processed: {stats['total_requests']}")
print(f"Average latency: {stats['avg_latency_ms']}ms")
print(f"Memory usage: {stats['memory_mb']}MB")

# Get model info
models = hs.list_models()
for model in models:
    print(f"{model['name']}: {model['status']}")
```

### Batch Processing

```python
# Batch classification
texts = ["Text 1", "Text 2", "Text 3", ...]
results = hs.classify_batch(texts, batch_size=10)

# Batch generation with progress
from tqdm import tqdm

prompts = ["Prompt 1", "Prompt 2", ...]
responses = []

for batch in tqdm(hs.generate_batch(prompts, batch_size=5)):
    responses.extend(batch)
```

## Integration Examples

### Flask Application

```python
from flask import Flask, request, jsonify
import homeskillet

app = Flask(__name__)
hs = homeskillet.init()

@app.route('/classify', methods=['POST'])
def classify():
    text = request.json.get('text', '')
    result = hs.classify(text)
    return jsonify(result)

@app.route('/generate', methods=['POST'])
def generate():
    data = request.json
    response = hs.run(
        data.get('prompt'),
        **data.get('options', {})
    )
    return jsonify(response)

if __name__ == '__main__':
    app.run(port=5000)
```

### Jupyter Notebook

```python
# In a notebook cell
import homeskillet
hs = homeskillet.init()

# Interactive covenant creation
from IPython.display import display, HTML

def create_covenant_interactive():
    title = input("Covenant title: ")
    description = input("Description: ")
    
    covenant = hs.create_covenant({
        "title": title,
        "description": description,
        # ... gather more inputs
    })
    
    display(HTML(f"<h3>Created: {covenant}</h3>"))

create_covenant_interactive()
```

### CLI Tool

```python
import click
import homeskillet

@click.group()
@click.pass_context
def cli(ctx):
    ctx.obj = homeskillet.init()

@cli.command()
@click.argument('text')
@click.pass_obj
def classify(hs, text):
    result = hs.classify(text)
    click.echo(f"Category: {result['category']}")
    click.echo(f"Complexity: {result['complexity']}")

@cli.command()
@click.argument('prompt')
@click.option('--model', default='auto')
@click.pass_obj
def generate(hs, prompt, model):
    response = hs.run(prompt, model=model)
    click.echo(response['output'])

if __name__ == '__main__':
    cli()
```

## Error Handling

### Exception Types

```python
from homeskillet import (
    HomeskilletError,
    ModelNotFoundError,
    ConfigurationError,
    GenerationError
)

try:
    result = hs.run("Generate text")
except ModelNotFoundError as e:
    print(f"Model error: {e}")
except GenerationError as e:
    print(f"Generation failed: {e}")
except HomeskilletError as e:
    print(f"General error: {e}")
```

### Context Managers

```python
# Automatic cleanup
with homeskillet.init() as hs:
    result = hs.classify("text")
# Resources automatically released

# Async version
async with homeskillet.async_init() as hs:
    result = await hs.classify_async("text")
```

## Performance Tips

### Preloading Models

```python
# Preload models at startup
hs = homeskillet.init(preload_models=["gemma-270m", "qwen-30b"])

# Warm up with dummy requests
hs.warmup()
```

### Caching

```python
# Enable result caching
hs = homeskillet.init(
    cache_config={
        "enable": True,
        "max_size": 1000,
        "ttl_seconds": 300
    }
)

# Clear cache when needed
hs.clear_cache()
```

### Connection Pooling

```python
# For HostedAI mode
hs = homeskillet.init(
    hosted_ai_config={
        "pool_size": 10,
        "pool_timeout": 30.0,
        "max_retries": 3
    }
)
```

## Testing

### Unit Tests

```python
import pytest
import homeskillet

@pytest.fixture
def orchestrator():
    return homeskillet.init(config_path="test_config.yaml")

def test_classification(orchestrator):
    result = orchestrator.classify("Hello world")
    assert result['category'] in ['simple', 'greeting']
    assert 0 <= result['confidence'] <= 1

def test_generation(orchestrator):
    response = orchestrator.run("Say hello", max_tokens=10)
    assert len(response['output']) > 0
    assert response['model_used'] in ['gemma-270m', 'qwen-30b']
```

### Async Tests

```python
import pytest
import asyncio

@pytest.mark.asyncio
async def test_async_classify():
    async with homeskillet.async_init() as hs:
        result = await hs.classify_async("Test text")
        assert result is not None
```

## Troubleshooting

### Common Issues

1. **Import Error**
   ```python
   # Ensure maturin built successfully
   maturin develop
   ```

2. **Model Loading Failed**
   ```python
   # Check model paths in config
   hs = homeskillet.init(log_level="debug")
   ```

3. **Memory Issues**
   ```python
   # Use smaller models or batch processing
   hs = homeskillet.init(
       config={"models": {"gemma": {"repo": "gemma-270m-2bit"}}}
   )
   ```

## API Reference

Complete API documentation available at [docs.homeskillet.ai/python](https://docs.homeskillet.ai/python)

## Contributing

When contributing Python bindings:
1. Maintain type hints
2. Follow PEP 8 style
3. Add comprehensive docstrings
4. Include Python tests
5. Update type stubs