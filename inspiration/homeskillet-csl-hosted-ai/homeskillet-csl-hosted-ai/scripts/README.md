# Homeskillet Scripts

This directory contains utility scripts for the Homeskillet platform.

## Scripts Overview

### analyze_codebase_simple.py
A lightweight codebase analysis tool that generates comprehensive documentation about the project structure, functions, and call relationships without external dependencies.

**Features:**
- 📁 File tree generation (excludes dependencies)
- 🔍 Function and export extraction
- 🔗 Call graph analysis
- 📊 Statistics and metrics
- 🪝 Git hook integration

**Usage:**
```bash
python scripts/analyze_codebase_simple.py
```

**Output:**
- `docs/analysis/README.md` - Human-readable report
- `docs/analysis/codebase_analysis.json` - Machine-readable data
- `docs/analysis/call_graph.md` - Function call relationships

### analyze_codebase.py
Advanced version with network graph visualization (requires `networkx`).

**Additional Features:**
- 🕸️ NetworkX-based call graph
- 📈 DOT format export
- 🎨 Advanced visualizations

**Requirements:**
```bash
pip install networkx
```

### launch.sh
Main launch script for starting the Homeskillet service.

**Modes:**
- `--mode native` - Run with local MLX models
- `--mode hosted` - Run with HostedAI backend
- `--mode docker` - Run in container

**Example:**
```bash
./scripts/launch.sh --mode native --port 8080
```

### test.sh
Comprehensive test suite for all API endpoints.

**Features:**
- ✅ Health checks
- 🔍 Classification tests
- 🚀 Inference tests
- 📦 Covenant operations
- 🎯 Strike operations

**Usage:**
```bash
./scripts/test.sh
```

### deploy-hosted.sh
Deployment script for HostedAI production environment.

**Features:**
- 🐳 Docker image building
- ☁️ Cloud deployment
- 🔧 Configuration management

### run_tests.sh
Run the full test suite including unit and integration tests.

**Usage:**
```bash
./scripts/run_tests.sh
```

## Git Hook Integration

The analysis scripts automatically install a post-commit hook that prompts you to update the codebase analysis after each commit.

**Hook Location:** `.git/hooks/post-commit`

**Behavior:**
1. After each commit, you'll be prompted
2. Type 'y' to regenerate analysis
3. Analysis is automatically committed
4. Type 'n' to skip

**Manual Disable:**
```bash
rm .git/hooks/post-commit
```

## Analysis Report Structure

The generated analysis includes:

### 1. File Tree
Complete project structure excluding:
- `target/` - Rust build artifacts
- `node_modules/` - JavaScript dependencies
- `.git/` - Git metadata
- `__pycache__/` - Python cache
- `ubiquity-harpoon/` - Submodule

### 2. Function Inventory
For each source file:
- Function names and types
- Visibility (public/private)
- Async status
- Parameter information

### 3. Export Registry
- Structs, enums, traits (Rust)
- Classes and functions (Python)
- Exports (JavaScript)

### 4. Call Graph
Function-to-function relationships:
- Direct calls
- Cross-file dependencies
- Module interactions

### 5. Statistics
- Total lines of code
- File count by type
- Function count
- Export count

## Customization

### Adding File Types
Edit `ANALYZE_EXTENSIONS` in the script:
```python
ANALYZE_EXTENSIONS = {'.rs', '.py', '.js', '.ts', '.jsx', '.tsx', '.your_extension'}
```

### Excluding Directories
Edit `EXCLUDE_DIRS`:
```python
EXCLUDE_DIRS = {
    'target', 'node_modules', '.git', 
    'your_directory'
}
```

### Custom Patterns
Add patterns for your language in the appropriate `_analyze_*` method.

## Troubleshooting

### Permission Errors
```bash
chmod +x scripts/*.py scripts/*.sh
```

### Python Not Found
Ensure Python 3.6+ is installed:
```bash
python3 --version
```

### Git Hook Not Working
Check hook permissions:
```bash
ls -la .git/hooks/post-commit
chmod +x .git/hooks/post-commit
```

### Large Repositories
For very large codebases, consider:
- Increasing exclusion patterns
- Running analysis in parallel
- Using the simpler version without graph visualization

## Integration with CI/CD

Add to your CI pipeline:
```yaml
- name: Generate Codebase Analysis
  run: |
    python scripts/analyze_codebase_simple.py
    # Upload artifacts or commit results
```

## Future Enhancements

Planned improvements:
- 🎯 Type inference for dynamic languages
- 📊 Complexity metrics (cyclomatic, cognitive)
- 🔍 Dead code detection
- 📈 Trend analysis over time
- 🌐 Interactive web visualization
- 🤖 AI-powered insights