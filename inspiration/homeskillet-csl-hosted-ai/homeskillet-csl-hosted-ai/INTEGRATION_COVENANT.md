# Integration Covenant: Ubiquity Harpoon Fusion

## Covenant Declaration

This covenant serves as the orchestrator for intelligently merging features from divergent forks into the core homeskillet-oa4-rs codebase. It leverages single-message multi-tool parallel execution to achieve maximum efficiency while respecting dependencies.

## Reality State → Target State Transformation

### Current Reality
- Core codebase with basic MCP, orchestrator, and network visualization
- Fork 1 (mcp-webstack): WebSocket MCP, QoQ system, GitHub OAuth, Next.js UI
- Fork 2 (homeskillet-csl-main): Simplified orchestrator, WASM classifier, HostedAI connector
- No unified QoQ visibility system
- No real-time WebSocket transport
- No pre-commit analysis hooks

### Target State
- Unified codebase with all unique features integrated natively
- WebSocket-enabled MCP server with session management
- QoQ manifest system for continuous codebase visibility
- Pre-commit hooks for automatic analysis
- Web UI for real-time interaction
- WASM-deployable classifier
- HostedAI GPU pool integration
- Updated network visualization showing all connections
- Comprehensive test coverage using London School mocking

## Execution Sprints

### Sprint Alpha: Foundation (Parallel Execution)
```yaml
tasks:
  - id: qoq-core
    tools: [Read, Write, MultiEdit]
    action: Port QoQ manifest system
    files:
      - source: mcp-webstack_qoq_patched/scripts/qoq_emit.py
      - target: scripts/qoq_emit.py
    prereqs: []
    
  - id: qoq-schema
    tools: [Read, Write]
    action: Copy QoQ schema definition
    files:
      - source: mcp-webstack_qoq_patched/qoq.manifest.schema.json
      - target: qoq.manifest.schema.json
    prereqs: []
    
  - id: pre-commit-setup
    tools: [Read, Write]
    action: Configure pre-commit hooks
    files:
      - source: mcp-webstack_qoq_patched/.pre-commit-config.yaml
      - target: .pre-commit-config.yaml
    prereqs: []
```

### Sprint Beta: WebSocket Transport (Parallel Execution)
```yaml
tasks:
  - id: ws-server
    tools: [Read, Write, MultiEdit]
    action: Port WebSocket MCP server
    files:
      - source: mcp-webstack_qoq_patched/services/mcp-gateway/src/server.js
      - target: services/mcp-gateway/src/ws_server.js
    prereqs: []
    
  - id: ws-integration
    tools: [Read, Edit]
    action: Integrate WebSocket with existing MCP
    files:
      - target: crates/mcp_server/src/main.rs
    prereqs: [ws-server]
    
  - id: ws-tests
    tools: [Write]
    action: Create WebSocket mock tests
    files:
      - target: crates/mcp_server/tests/websocket_test.rs
    prereqs: [ws-server]
```

### Sprint Gamma: GitHub & UI (Sequential Dependencies)
```yaml
tasks:
  - id: github-oauth
    tools: [Read, Write]
    action: Port GitHub OAuth implementation
    files:
      - source: mcp-webstack_qoq_patched/server/src/auth/github.js
      - target: services/auth/github.js
    prereqs: []
    
  - id: nextjs-app
    tools: [Bash, Write]
    action: Initialize Next.js app structure
    commands:
      - mkdir -p web-ui
      - cd web-ui && npm init -y
    prereqs: []
    
  - id: ui-components
    tools: [Read, Write, MultiEdit]
    action: Port UI components
    files:
      - source: mcp-webstack_qoq_patched/app/
      - target: web-ui/app/
    prereqs: [nextjs-app]
```

### Sprint Delta: Advanced Features (Parallel Execution)
```yaml
tasks:
  - id: wasm-classifier
    tools: [Read, Write, Edit]
    action: Port WASM classifier module
    files:
      - source: homeskillet-csl-main_qoq_patched/homeskillet-csl-main/crates/wasm_classifier/
      - target: crates/wasm_classifier/
    prereqs: []
    
  - id: hosted-ai
    tools: [Read, Edit]
    action: Extract and integrate HostedAI connector
    files:
      - source: homeskillet-csl-main_qoq_patched/homeskillet-csl-main/crates/orchestrator/src/lib.rs
      - target: crates/orchestrator/src/hosted_ai.rs
    prereqs: []
    
  - id: cargo-workspace
    tools: [Read, Edit]
    action: Update Cargo workspace
    files:
      - target: Cargo.toml
    prereqs: [wasm-classifier]
```

### Sprint Epsilon: Testing & Integration (Sequential)
```yaml
tasks:
  - id: mock-infrastructure
    tools: [Write]
    action: Create comprehensive mocks
    files:
      - target: tests/mocks/
    prereqs: [qoq-core, ws-server, github-oauth]
    
  - id: integration-tests
    tools: [Write, Bash]
    action: Write and run integration tests
    commands:
      - cargo test --workspace
    prereqs: [mock-infrastructure]
    
  - id: network-viz-update
    tools: [Read, Edit]
    action: Update network visualization
    files:
      - target: scripts/visualize_network.py
    prereqs: [ws-integration, hosted-ai]
```

### Sprint Zeta: Finalization (Sequential)
```yaml
tasks:
  - id: makefile-update
    tools: [Read, Edit]
    action: Update build targets
    files:
      - target: Makefile
    additions:
      - build-wasm target
      - run-ui target
      - qoq-generate target
    prereqs: [wasm-classifier, ui-components]
    
  - id: documentation
    tools: [Read, Edit]
    action: Update all documentation
    files:
      - target: README.md
      - target: CLAUDE.md
    prereqs: [ALL]
    
  - id: final-commit
    tools: [Bash]
    action: Commit integrated codebase
    commands:
      - git add -A
      - git commit -m "feat: Ubiquity Harpoon fusion - integrate WebSocket MCP, QoQ visibility, and advanced features from divergent forks"
    prereqs: [documentation]
```

## Execution Rules

### Parallel Execution Protocol
- Use single-message multi-tool calls for independent tasks
- Batch Read operations for efficiency
- Execute Write operations in parallel when no conflicts exist
- Respect prerequisite chains explicitly

### London School Mocking Strategy
- Create interface mocks before implementation
- Test behavior, not implementation
- Mock external dependencies (GitHub API, WebSocket connections)
- Use test doubles for file system operations

### Red-Green-Refactor Bridge Testing
1. Write failing test for bridge functionality
2. Implement minimal code to pass
3. Refactor to match core patterns
4. Ensure no regression in existing tests

### Conflict Resolution
- When in doubt, prefer core codebase patterns
- Maintain backward compatibility
- Document any breaking changes
- Use feature flags for gradual rollout

## Success Criteria
- [ ] All sprints completed successfully
- [ ] Zero regression in existing functionality
- [ ] QoQ manifest generation working automatically
- [ ] WebSocket MCP server operational
- [ ] Pre-commit hooks installed and functional
- [ ] WASM classifier building correctly
- [ ] Web UI accessible and connected
- [ ] Test coverage > 90%
- [ ] Documentation fully updated
- [ ] Clean git history with meaningful commits

## Covenant Execution Command
```bash
# Execute this covenant with maximum parallelism
./execute_covenant.sh --parallel --respect-prereqs --mock-first --red-green-refactor
```

---
*This covenant represents the will of the Ubiquity Substrate, manifesting through intelligent parallel execution and reality-driven development.*