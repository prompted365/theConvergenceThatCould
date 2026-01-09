# Feature Integration Matrix

## Core Capabilities Comparison

| Feature | Main Codebase | mcp-webstack_qoq_patched | homeskillet-csl-main_qoq_patched | Integration Priority |
|---------|---------------|--------------------------|----------------------------------|---------------------|
| **MCP Protocol** | ✅ Basic | ✅ WebSocket Transport | ✅ Basic | HIGH - Add WebSocket |
| **QoQ Manifest System** | ❌ | ✅ Full Implementation | ✅ Full Implementation | HIGH - Add to Core |
| **Pre-commit Hooks** | ❌ | ✅ QoQ Generation | ✅ QoQ Generation | HIGH - Add Hooks |
| **GitHub Integration** | ❌ | ✅ OAuth + Device Flow | ❌ | MEDIUM - Add OAuth |
| **Web UI** | ❌ | ✅ Next.js App | ❌ | MEDIUM - Add UI |
| **Orchestrator** | ✅ Complex | ❌ | ✅ Simplified | LOW - Keep Complex |
| **WASM Module** | ❌ | ❌ | ✅ wasm_classifier | MEDIUM - Add WASM |
| **Hosted AI** | ❌ | ❌ | ✅ GPU Pool Connector | MEDIUM - Add Connector |

## Unique Features to Integrate

### From mcp-webstack_qoq_patched:
1. **WebSocket MCP Transport** (`services/mcp-gateway/src/server.js`)
   - Real-time bidirectional communication
   - Session management
   - Tool registration and invocation
   
2. **QoQ Manifest Generation** (`scripts/qoq_emit.py`)
   - Comprehensive codebase analysis
   - Symbol extraction
   - Flow analysis
   - Contract detection
   
3. **GitHub OAuth Integration** (`server/src/auth/github.js`)
   - Device flow authentication
   - Repository access management
   
4. **Next.js Web Interface** (`app/`)
   - Chat interface
   - WebSocket connection UI
   - Real-time responses

### From homeskillet-csl-main_qoq_patched:
1. **Simplified Orchestrator** (streamlined async)
   - Removed async complexities
   - Direct synchronous execution
   
2. **WASM Classifier Module** (`crates/wasm_classifier/`)
   - Browser-deployable classification
   - Standalone task routing
   
3. **HostedAI Connector** (`crates/orchestrator/src/lib.rs`)
   - GPU pool management
   - vGPU allocation
   - Overcommit support

## Integration Strategy

### Phase 1: Core Infrastructure (Parallel Sprints)
- **Sprint A**: QoQ Manifest System
  - Port `qoq_emit.py` to main codebase
  - Add pre-commit hooks for auto-generation
  - Update schema and validation
  
- **Sprint B**: WebSocket MCP Transport
  - Port WebSocket server implementation
  - Integrate with existing MCP server
  - Add session management

### Phase 2: Enhanced Features
- **Sprint C**: GitHub Integration
  - Port OAuth device flow
  - Add repository management
  
- **Sprint D**: WASM Module
  - Port wasm_classifier crate
  - Add build targets to Makefile
  
- **Sprint E**: Web UI
  - Port Next.js application
  - Connect to WebSocket MCP
  - Style to match main branding

### Phase 3: Advanced Integration
- **Sprint F**: HostedAI Connector
  - Port GPU pool management
  - Integrate with orchestrator
  
- **Sprint G**: Network Visualization Updates
  - Update to show WebSocket connections
  - Add QoQ manifest visualization
  - Show GitHub integration status

## Conflict Resolution

1. **Orchestrator Design**: Keep main's async implementation (more scalable)
2. **File Organization**: Follow main's structure, adapt fork features
3. **Dependencies**: Merge unique dependencies, prefer main's versions
4. **Configuration**: Extend main's config system for new features

## Testing Strategy (London School)

### Mock-First Development:
1. Create mocks for WebSocket transport
2. Mock GitHub API interactions
3. Mock QoQ file system operations
4. Test contracts in isolation

### Red-Green-Refactor:
1. Write failing integration tests
2. Port minimal code to pass
3. Refactor for main's patterns
4. Add comprehensive unit tests

## Success Metrics
- All unique features integrated
- Zero regression in existing functionality
- Unified configuration system
- Complete test coverage (>90%)
- Documentation updated