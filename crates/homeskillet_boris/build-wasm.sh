#!/bin/bash

# Build script for HomeSkilletBoris WASM
# This script compiles the Rust crate to WebAssembly and generates TypeScript bindings

set -e

echo "🍳 Building HomeSkilletBoris WASM..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if wasm-pack is installed
if ! command -v wasm-pack &> /dev/null; then
    echo -e "${RED}Error: wasm-pack is not installed${NC}"
    echo "Install it with: curl https://rustwasm.github.io/wasm-pack/installer/init.sh -sSf | sh"
    exit 1
fi

# Clean previous build
echo "Cleaning previous build..."
rm -rf pkg/

# Build for different targets
echo -e "\n${YELLOW}Building for web (browser)...${NC}"
wasm-pack build --target web --out-dir pkg/web --features wasm

echo -e "\n${YELLOW}Building for bundler (webpack/rollup)...${NC}"
wasm-pack build --target bundler --out-dir pkg/bundler --features wasm

echo -e "\n${YELLOW}Building for Node.js...${NC}"
wasm-pack build --target nodejs --out-dir pkg/node --features wasm

echo -e "\n${YELLOW}Building universal module (no-modules)...${NC}"
wasm-pack build --target no-modules --out-dir pkg/universal --features wasm

# Create a unified package.json
echo -e "\n${YELLOW}Creating unified package.json...${NC}"
cat > pkg/package.json << 'EOF'
{
  "name": "homeskillet-boris-wasm",
  "version": "1.0.0",
  "description": "WASM bindings for HomeSkilletBoris - Anchored orchestration layer",
  "author": "Prompted LLC <breyden@prompted.com>",
  "license": "MIT",
  "repository": {
    "type": "git",
    "url": "https://github.com/prompted365/theConvergenceThatCould"
  },
  "files": [
    "web/",
    "bundler/",
    "node/",
    "universal/",
    "README.md"
  ],
  "exports": {
    ".": {
      "browser": "./web/homeskillet_boris.js",
      "node": "./node/homeskillet_boris.js",
      "default": "./bundler/homeskillet_boris.js"
    },
    "./web": "./web/homeskillet_boris.js",
    "./node": "./node/homeskillet_boris.js",
    "./bundler": "./bundler/homeskillet_boris.js",
    "./universal": "./universal/homeskillet_boris.js"
  },
  "keywords": [
    "wasm",
    "webassembly",
    "orchestration",
    "boris",
    "covenant",
    "fusion",
    "strike"
  ]
}
EOF

# Create README for the package
echo -e "\n${YELLOW}Creating README...${NC}"
cat > pkg/README.md << 'EOF'
# HomeSkilletBoris WASM

WebAssembly bindings for HomeSkilletBoris - Anchored orchestration layer bringing together Covenant/Fusion/Strike patterns for autonomous operations.

## Installation

```bash
npm install homeskillet-boris-wasm
```

## Usage

### Browser (ES Modules)

```javascript
import init, { BorisWASM, ConfigFactory, MissionFactory } from 'homeskillet-boris-wasm/web';

async function run() {
  // Initialize WASM module
  await init();

  // Create configuration
  const config = ConfigFactory.constructor(true, 120); // Constructor mode with cadence

  // Create Boris instance
  const boris = new BorisWASM(config);

  // Create mission
  const mission = MissionFactory.building('Build API', 'REST API with auth');

  // Execute mission
  const result = await boris.execute_mission(mission);
  console.log('Mission completed:', result);
}

run();
```

### Node.js

```javascript
const { BorisWASM, ConfigFactory, MissionFactory } = require('homeskillet-boris-wasm/node');

async function run() {
  // Create Boris with default config
  const boris = BorisWASM.default();

  // Create complex mission
  const mission = MissionFactory.complex(
    'Full Stack App',
    'Build complete application',
    true,  // requires_building
    true,  // requires_processing
    true   // requires_governance
  );

  // Execute and get results
  const result = await boris.execute_mission(mission);

  // Get metrics
  const metrics = boris.get_metrics();
  console.log('Success rate:', boris.get_success_rate());
}

run().catch(console.error);
```

### Webpack/Bundler

```javascript
import { BorisWASM, ConfigFactory, MissionFactory, Utils } from 'homeskillet-boris-wasm/bundler';

// Create Boris instance
const boris = new BorisWASM(ConfigFactory.hybrid(true, 120));

// Generate UUID
const missionId = Utils.new_uuid();

// Execute mission and parse result
const result = await boris.execute_mission(mission);
console.log(Utils.parse_result(result));
```

## API Reference

### BorisWASM

- `constructor(config)` - Create new Boris instance
- `default()` - Create with default configuration
- `execute_mission(mission)` - Execute a mission asynchronously
- `get_mode()` - Get current mode
- `get_id()` - Get Boris instance ID
- `get_state()` - Get current state as JSON
- `get_metrics()` - Get state metrics
- `get_success_rate()` - Get success rate percentage

### ConfigFactory

- `governor(cadence_enabled, tempo_bpm)` - Governor mode config
- `constructor(cadence_enabled, tempo_bpm)` - Constructor mode config
- `infrastructure(cadence_enabled, tempo_bpm)` - Infrastructure mode config
- `hybrid(cadence_enabled, tempo_bpm)` - Hybrid mode config

### MissionFactory

- `simple(title, description, requires_building, requires_processing, requires_governance)`
- `complex(title, description, requires_building, requires_processing, requires_governance)`
- `building(title, description)` - Building-only mission
- `processing(title, description)` - Processing-only mission
- `governance(title, description)` - Governance-only mission

### Utils

- `new_uuid()` - Generate UUID v4
- `timestamp_ms()` - Get current timestamp in milliseconds
- `parse_result(result)` - Parse mission result to string

## License

MIT © Prompted LLC
EOF

echo -e "\n${GREEN}✅ WASM build complete!${NC}"
echo "Generated packages in ./pkg/"
echo "  - web/       : For browsers with ES modules"
echo "  - bundler/   : For webpack/rollup/parcel"
echo "  - node/      : For Node.js"
echo "  - universal/ : For legacy browsers"