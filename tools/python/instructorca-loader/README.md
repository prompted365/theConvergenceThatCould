# InstructOrca Winch System

**Harpoon-based data loader for Microsoft Orca AgentInstruct 1M dataset**

## Overview

The InstructOrca Winch System provides high-performance access to the 1.05M instruction dataset stored on T7 Shield external drive.

**Harpoon Manifest**: [INSTRUCTORCA_HARPOON_MANIFEST.md](../../../docs/reference-docs/INSTRUCTORCA_HARPOON_MANIFEST.md)

---

## Quick Start

### Installation

```bash
pip install datasets pandas pyarrow
```

### Basic Usage

```python
from instructorca_winch import OrcaWinch

# Initialize winch
winch = OrcaWinch()

# Pull single category
creative = winch.pull('creative_content')
print(f"Loaded {len(creative)} creative examples")

# Pull multiple categories
code_data = winch.pull_multi(['code_', 'tool_use'], concat=True)
print(f"Loaded {len(code_data)} code + tool examples")

# Pull strike profile (predefined combinations)
reasoning_data = winch.pull_profile('reasoning')
print(f"Loaded {len(reasoning_data)} reasoning examples")

# Pull balanced samples across all 17 categories
balanced = winch.pull_balanced(samples_per_category=1000)
print(f"Loaded {len(balanced)} balanced examples")
```

---

## Available Categories (17 Winch Targets)

| Category | Examples | Description |
|----------|----------|-------------|
| `follow_up` | 99,054 | Multi-turn conversations |
| `rag` | 50,000 | Retrieval-augmented generation |
| `open_domain_qa` | 272,370 | Open-domain Q&A |
| `text_modification` | 50,000 | Text editing tasks |
| `text_extraction` | 50,000 | Information extraction |
| `rc` | 50,000 | Reading comprehension |
| `creative_content` | 50,000 | Creative writing |
| `code_` | 100,000 | Code generation |
| `tool_use` | ~50,000 | Tool/API usage |
| `struct2text_flow` | 50,000 | Structured → text |
| `mcq` | 99,986 | Multiple choice questions |
| `text_classification` | 50,000 | Classification tasks |
| `brain_teaser` | 50,000 | Logic puzzles |
| `webagent_flow` | ~50,000 | Web agent workflows |
| `fs_cot_flow` | 25,000 | Few-shot chain-of-thought |
| `analytical_reasoning` | 25,000 | Analytical problem solving |
| `fermi` | 25,000 | Fermi estimation problems |

**Total**: 1,050,040 instruction pairs

---

## Strike Profiles (Predefined Combinations)

```python
STRIKE_PROFILES = {
    "code": ["code_", "tool_use"],                     # ~150K examples
    "reasoning": ["fs_cot_flow", "analytical_reasoning",
                  "fermi", "brain_teaser"],             # ~175K examples
    "knowledge": ["rag", "open_domain_qa", "rc"],      # ~372K examples
    "conversation": ["follow_up"],                      # ~99K examples
    "creativity": ["creative_content"],                 # 50K examples
    "text_processing": ["text_modification",
                        "text_extraction",
                        "text_classification"],         # 150K examples
    "structured": ["struct2text_flow", "mcq"],         # ~150K examples
    "agent": ["tool_use", "webagent_flow"],            # ~100K examples
}
```

**Usage**:
```python
reasoning_data = winch.pull_profile('reasoning')
```

---

## Advanced Usage

### Parse Message Format

```python
# Parse OpenAI conversation format
example = creative[0]
parsed = winch.parse_messages(example)

print(parsed['system'])      # System prompt
print(parsed['user'])        # List of user messages
print(parsed['assistant'])   # List of assistant responses
```

### Format for Training

```python
# Convert to instruction-response format
formatted = winch.format_for_training(creative, format_type='instruction')

print(formatted[0]['instruction'])  # User query
print(formatted[0]['response'])     # Assistant response
```

### Filter by Length

```python
# Get medium-length examples (100-1000 tokens)
medium_creative = winch.filter_by_length(creative, min_tokens=100, max_tokens=1000)
```

### Analyze Category

```python
stats = winch.analyze_category('creative_content')
print(stats)
# {
#   'category': 'creative_content',
#   'example_count': 50000,
#   'has_system_prompt': True,
#   'user_turns': 1,
#   'assistant_turns': 1
# }
```

### Local Mode (Faster Direct Access)

```python
# Use local parquet files directly (no HuggingFace)
winch_local = OrcaWinch(use_local=True)
df = winch_local.pull('creative_content')  # Returns Pandas DataFrame
```

---

## CLI Usage

```bash
# Pull single category
python instructorca_winch.py pull --category creative_content --output creative.parquet

# Pull strike profile
python instructorca_winch.py profile --profile reasoning --output reasoning.parquet

# Pull balanced dataset
python instructorca_winch.py balanced --samples 1000 --output balanced.parquet

# Show statistics
python instructorca_winch.py stats

# List available categories and profiles
python instructorca_winch.py list
```

---

## Integration Examples

### Example 1: Fine-Tuning Data Preparation

```python
from instructorca_winch import OrcaWinch
from transformers import AutoTokenizer

winch = OrcaWinch()

# Load code generation data
code_data = winch.pull_profile('code')

# Format for training
formatted = winch.format_for_training(code_data, format_type='instruction')

# Tokenize
tokenizer = AutoTokenizer.from_pretrained("mistralai/Mistral-7B-v0.1")

def tokenize_function(examples):
    return tokenizer(
        examples['instruction'],
        examples['response'],
        truncation=True,
        max_length=2048
    )

tokenized_dataset = formatted.map(tokenize_function, batched=True)
```

### Example 2: Category Mixing

```python
from instructorca_winch import OrcaWinch

winch = OrcaWinch()

# Mix categories with custom weights
categories = {
    'code_': 0.4,           # 40% code
    'creative_content': 0.3, # 30% creative
    'reasoning': 0.3         # 30% reasoning (profile)
}

# Implementation
code = winch.pull('code_').shuffle(seed=42).select(range(int(100000 * 0.4)))
creative = winch.pull('creative_content').shuffle(seed=42).select(range(int(50000 * 0.3)))
reasoning = winch.pull_profile('reasoning').shuffle(seed=42).select(range(int(175000 * 0.3)))

from datasets import concatenate_datasets
mixed = concatenate_datasets([code, creative, reasoning]).shuffle(seed=42)
```

### Example 3: Streaming Large-Scale Processing

```python
from instructorca_winch import OrcaWinch

winch = OrcaWinch()

# Stream without loading full dataset
dataset = winch.pull('open_domain_qa', streaming=True)

batch = []
batch_size = 100

for example in dataset:
    parsed = winch.parse_messages(example)
    batch.append(parsed)

    if len(batch) >= batch_size:
        # Process batch
        process_batch(batch)
        batch = []
```

---

## Performance

### Loading Speed (M1 Max, 64GB RAM)

| Method | Category | Time | Throughput |
|--------|----------|------|------------|
| HuggingFace Datasets | creative_content | ~1.8s | ~27,700 ex/s |
| Local Parquet | creative_content | ~2.1s | ~23,800 ex/s |
| Streaming | creative_content | ~0.01s (first) | N/A |

### Memory Footprint

| Category | HuggingFace | Local Parquet |
|----------|-------------|---------------|
| creative_content | ~380 MB | ~450 MB |
| code_ (both parts) | ~690 MB | ~820 MB |
| open_domain_qa | ~850 MB | ~980 MB |

---

## Troubleshooting

### Error: "Anchor not found"

**Solution**: Verify T7 Shield is mounted
```bash
ls "/Volumes/T7 Shield/instructOrcaWorkBench/orca-agentinstruct-1M-v1"
```

### Error: "No module named 'datasets'"

**Solution**: Install dependencies
```bash
pip install datasets pandas pyarrow
```

### Slow loading times

**Solution**: Use local mode
```python
winch = OrcaWinch(use_local=True)
```

---

## Related Documentation

- [Harpoon Manifest](../../../docs/reference-docs/INSTRUCTORCA_HARPOON_MANIFEST.md) - Complete anchor and winch system
- [AgentInstruct Paper](https://arxiv.org/abs/2407.03502) - Original research
- [HuggingFace Dataset](https://huggingface.co/datasets/microsoft/orca-agentinstruct-1M-v1) - Online version

---

## License

This tool is part of operationTorque. The underlying dataset (Microsoft Orca AgentInstruct 1M) is licensed under CDLA Permissive 2.0.

---

**Status**: ⚓ Anchored & Production Ready
**Last Updated**: 2026-01-18
