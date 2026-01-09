# WASM Classifier Crate

The wasm_classifier crate provides a lightweight WebAssembly module for client-side text classification. It enables edge deployment scenarios where running full models is impractical, offering fast heuristic-based classification in the browser or edge workers.

## Overview

This crate compiles to WebAssembly to provide:
- Client-side text classification without server calls
- Heuristic-based complexity detection
- Language-agnostic pattern matching
- Minimal bundle size (~100KB)
- Zero-latency classification

## Architecture

```
┌─────────────────────────────────────────────┐
│          JavaScript Interface               │
│  • TypeScript definitions                   │
│  • Promise-based API                        │
│  • Error handling                           │
├─────────────────────────────────────────────┤
│         WASM Binding Layer                  │
│  • wasm-bindgen integration                 │
│  • Memory management                        │
│  • Type conversion                          │
├─────────────────────────────────────────────┤
│       Classification Engine                 │
│  • Pattern matching                         │
│  • Heuristic scoring                        │
│  • Category detection                       │
└─────────────────────────────────────────────┘
```

## Core Components

### WasmClassifier

The main classifier exposed to JavaScript:

```rust
#[wasm_bindgen]
pub struct WasmClassifier {
    patterns: HashMap<String, Vec<Pattern>>,
    config: ClassifierConfig,
}

#[wasm_bindgen]
impl WasmClassifier {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self::default()
    }
    
    pub fn classify(&self, text: &str) -> Classification {
        // Heuristic classification logic
    }
}
```

### Classification Result

```rust
#[wasm_bindgen]
#[derive(Serialize, Deserialize)]
pub struct Classification {
    pub category: String,
    pub complexity: String,
    pub confidence: f32,
}
```

## Classification Algorithm

### Category Detection

Categories are determined by keyword patterns:

```rust
const CATEGORY_PATTERNS: &[(&str, &[&str])] = &[
    ("code", &["function", "class", "impl", "def", "const", "let", "var"]),
    ("reasoning", &["why", "how", "explain", "analyze", "compare"]),
    ("creative", &["write", "create", "design", "imagine", "story"]),
    ("extraction", &["extract", "find", "locate", "identify", "list"]),
    ("summary", &["summarize", "tldr", "brief", "overview", "recap"]),
];
```

### Complexity Scoring

Complexity is scored based on multiple factors:

1. **Text length**: Longer requests typically more complex
2. **Sentence structure**: Nested clauses increase complexity
3. **Technical terms**: Domain-specific vocabulary
4. **Task indicators**: Multi-step instructions

```rust
fn calculate_complexity(text: &str) -> f32 {
    let mut score = 0.0;
    
    // Length factor
    score += (text.len() as f32 / 1000.0).min(0.3);
    
    // Sentence complexity
    let sentences = text.split('.').count();
    let avg_sentence_length = text.len() / sentences.max(1);
    score += (avg_sentence_length as f32 / 100.0).min(0.3);
    
    // Technical indicators
    if has_code_blocks(text) { score += 0.2; }
    if has_multiple_steps(text) { score += 0.2; }
    
    score.min(1.0)
}
```

## Building

### Prerequisites

```bash
# Install wasm-pack
curl https://rustwasm.github.io/wasm-pack/installer/init.sh -sSf | sh

# Install Node.js for testing
# https://nodejs.org/
```

### Build Commands

```bash
# Development build
wasm-pack build --dev

# Production build (optimized)
wasm-pack build --release

# Build for specific target
wasm-pack build --target web      # ES modules
wasm-pack build --target nodejs   # CommonJS
wasm-pack build --target bundler  # Webpack/Rollup
```

### Output Structure

```
pkg/
├── package.json
├── wasm_classifier.d.ts      # TypeScript definitions
├── wasm_classifier.js        # JavaScript glue code
├── wasm_classifier_bg.wasm   # WASM binary
└── wasm_classifier_bg.wasm.d.ts
```

## Usage

### Browser (ES Modules)

```html
<script type="module">
import init, { WasmClassifier } from './pkg/wasm_classifier.js';

async function run() {
    // Initialize WASM module
    await init();
    
    // Create classifier instance
    const classifier = new WasmClassifier();
    
    // Classify text
    const result = classifier.classify("Explain quantum computing");
    console.log(result);
    // { category: "reasoning", complexity: "complex", confidence: 0.85 }
}

run();
</script>
```

### Node.js

```javascript
const { WasmClassifier } = require('./pkg/wasm_classifier.js');

const classifier = new WasmClassifier();

const texts = [
    "Hello world",
    "Write a sorting algorithm",
    "Why does gravity affect time?"
];

texts.forEach(text => {
    const result = classifier.classify(text);
    console.log(`"${text}" -> ${result.category} (${result.complexity})`);
});
```

### React/Next.js

```typescript
import { useEffect, useState } from 'react';
import init, { WasmClassifier } from '@/wasm/wasm_classifier';

export function useClassifier() {
    const [classifier, setClassifier] = useState<WasmClassifier | null>(null);
    
    useEffect(() => {
        init().then(() => {
            setClassifier(new WasmClassifier());
        });
    }, []);
    
    const classify = (text: string) => {
        if (!classifier) return null;
        return classifier.classify(text);
    };
    
    return { classify, ready: classifier !== null };
}
```

### Web Worker

```javascript
// worker.js
import init, { WasmClassifier } from './pkg/wasm_classifier.js';

let classifier;

self.addEventListener('message', async (e) => {
    if (e.data.type === 'init') {
        await init();
        classifier = new WasmClassifier();
        self.postMessage({ type: 'ready' });
    } else if (e.data.type === 'classify') {
        const result = classifier.classify(e.data.text);
        self.postMessage({ type: 'result', result });
    }
});
```

## Advanced Features

### Custom Configuration

```rust
#[wasm_bindgen]
impl WasmClassifier {
    pub fn with_config(config: JsValue) -> Result<WasmClassifier, JsValue> {
        let config: ClassifierConfig = config.into_serde()
            .map_err(|e| JsValue::from_str(&e.to_string()))?;
        
        Ok(WasmClassifier {
            config,
            ..Default::default()
        })
    }
}
```

JavaScript usage:
```javascript
const classifier = WasmClassifier.with_config({
    complexity_threshold: 0.7,
    min_confidence: 0.5,
    enable_caching: true
});
```

### Batch Classification

```rust
#[wasm_bindgen]
impl WasmClassifier {
    pub fn classify_batch(&self, texts: Vec<JsValue>) -> Vec<JsValue> {
        texts.into_iter()
            .map(|text| {
                let text_str = text.as_string().unwrap_or_default();
                let result = self.classify(&text_str);
                JsValue::from_serde(&result).unwrap()
            })
            .collect()
    }
}
```

### Performance Monitoring

```rust
#[wasm_bindgen]
impl WasmClassifier {
    pub fn classify_with_timing(&self, text: &str) -> ClassificationWithStats {
        let start = performance.now();
        let result = self.classify(text);
        let duration = performance.now() - start;
        
        ClassificationWithStats {
            result,
            duration_ms: duration,
            text_length: text.len() as u32,
        }
    }
}
```

## Performance

### Bundle Size
- Development: ~200KB
- Production: ~100KB (with wasm-opt)
- Gzipped: ~40KB

### Classification Speed
- Short text (<100 chars): <1ms
- Medium text (100-1000 chars): ~1-2ms
- Long text (>1000 chars): ~2-5ms

### Memory Usage
- Initial: ~1MB
- Per classification: ~O(n) where n = text length
- No memory leaks (automatic cleanup)

## Optimization

### Size Optimization

```toml
# Cargo.toml
[profile.release]
opt-level = "z"     # Optimize for size
lto = true          # Link-time optimization
codegen-units = 1   # Single codegen unit

[dependencies.wasm-bindgen]
version = "0.2"
features = ["serde-serialize"]

# Remove unused features
[package.metadata.wasm-pack]
"wasm-opt" = ["-Oz", "--enable-simd"]
```

### Performance Optimization

1. **Precompiled Patterns**: Compile regex patterns at build time
2. **SIMD Support**: Enable SIMD for faster string operations
3. **Caching**: Cache recent classifications
4. **Lazy Initialization**: Delay heavy initialization until needed

## Testing

### Rust Tests

```bash
# Run native tests
cargo test

# Run WASM tests
wasm-pack test --headless --firefox
wasm-pack test --headless --chrome
```

### JavaScript Tests

```javascript
// test.js
import test from 'ava';
import init, { WasmClassifier } from '../pkg/wasm_classifier.js';

test.before(async () => {
    await init();
});

test('classifies simple text', t => {
    const classifier = new WasmClassifier();
    const result = classifier.classify('Hello world');
    
    t.is(result.category, 'simple');
    t.is(result.complexity, 'simple');
    t.true(result.confidence > 0.5);
});
```

## Integration Examples

### With Service Worker

```javascript
// sw.js
import init, { WasmClassifier } from './wasm_classifier.js';

let classifier;

self.addEventListener('install', async (event) => {
    event.waitUntil(
        init().then(() => {
            classifier = new WasmClassifier();
        })
    );
});

self.addEventListener('fetch', (event) => {
    if (event.request.url.includes('/classify')) {
        event.respondWith(handleClassify(event.request));
    }
});

async function handleClassify(request) {
    const data = await request.json();
    const result = classifier.classify(data.text);
    
    return new Response(JSON.stringify(result), {
        headers: { 'Content-Type': 'application/json' }
    });
}
```

### With Cloudflare Workers

```javascript
import { WasmClassifier } from './wasm_classifier';

// Initialize outside handler
const classifier = new WasmClassifier();

export default {
    async fetch(request, env) {
        const url = new URL(request.url);
        
        if (url.pathname === '/classify') {
            const { text } = await request.json();
            const result = classifier.classify(text);
            
            return Response.json(result);
        }
        
        return new Response('Not found', { status: 404 });
    }
};
```

## Error Handling

All methods handle errors gracefully:

```javascript
try {
    const result = classifier.classify(null);
} catch (e) {
    console.error('Classification failed:', e);
    // Falls back to default classification
}
```

## Security

### Input Validation
- Text length limits (max 10KB)
- UTF-8 validation
- XSS prevention (no HTML parsing)

### Memory Safety
- Rust's ownership system prevents buffer overflows
- Automatic memory cleanup
- No direct memory access from JavaScript

## Browser Support

| Browser | Version | Support |
|---------|---------|---------|
| Chrome | 57+ | ✅ Full |
| Firefox | 52+ | ✅ Full |
| Safari | 11+ | ✅ Full |
| Edge | 79+ | ✅ Full |
| IE | - | ❌ None |

## Contributing

When contributing:
1. Keep bundle size minimal
2. Maintain browser compatibility
3. Add comprehensive tests
4. Document JavaScript API
5. Profile performance impact

## Future Enhancements

Planned features:
1. **Streaming classification** for real-time typing
2. **Language detection** for multilingual support
3. **Custom pattern registration** from JavaScript
4. **WebGPU acceleration** for batch processing
5. **Compression** for smaller bundle size