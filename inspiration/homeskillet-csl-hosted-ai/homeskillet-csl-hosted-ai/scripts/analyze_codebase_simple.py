#!/usr/bin/env python3
"""
Simplified Codebase Analysis Script (no external dependencies)
Generates:
1. File tree (excluding dependencies)
2. Function/export inventory
3. Data flow relationships
"""

import os
import re
import json
import subprocess
from pathlib import Path
from collections import defaultdict
from datetime import datetime
from typing import Dict, List, Set, Tuple

# Directories to exclude
EXCLUDE_DIRS = {
    'target', 'node_modules', '.git', '__pycache__', '.pytest_cache',
    'dist', 'build', 'pkg', '.cargo', 'ubiquity-harpoon', 'venv', '.venv'
}

# File extensions to analyze
ANALYZE_EXTENSIONS = {'.rs', '.py', '.js', '.ts', '.jsx', '.tsx'}

class SimpleCodebaseAnalyzer:
    def __init__(self, root_path: str):
        self.root = Path(root_path)
        self.functions = defaultdict(list)
        self.exports = defaultdict(list)
        self.imports = defaultdict(list)
        self.calls = defaultdict(set)  # Simple call tracking
        
    def analyze(self):
        """Run complete analysis"""
        print("🔍 Analyzing codebase...")
        
        # 1. Generate file tree
        tree = self.generate_tree()
        
        # 2. Extract functions and exports
        self.extract_code_elements()
        
        # 3. Analyze call relationships
        self.analyze_calls()
        
        # 4. Generate output
        output = self.generate_output(tree)
        
        # 5. Save results
        self.save_results(output)
        
        print("✅ Analysis complete!")
        
    def generate_tree(self) -> Dict:
        """Generate file tree structure"""
        tree = {"name": self.root.name, "type": "directory", "children": []}
        
        for item in sorted(self.root.iterdir()):
            if item.name.startswith('.') and item.name not in {'.cargo', '.env.example'}:
                continue
            if item.name in EXCLUDE_DIRS:
                continue
                
            if item.is_dir():
                subtree = self._process_directory(item)
                if subtree["children"]:  # Only add non-empty directories
                    tree["children"].append(subtree)
            elif item.suffix in ANALYZE_EXTENSIONS or item.name in {'Cargo.toml', 'package.json', 'Makefile', 'Dockerfile'}:
                tree["children"].append({
                    "name": item.name, 
                    "type": "file",
                    "size": item.stat().st_size
                })
                
        return tree
        
    def _process_directory(self, path: Path) -> Dict:
        """Recursively process directory"""
        node = {"name": path.name, "type": "directory", "children": []}
        
        try:
            for item in sorted(path.iterdir()):
                if item.name.startswith('.'):
                    continue
                if item.name in EXCLUDE_DIRS:
                    continue
                    
                if item.is_dir():
                    subtree = self._process_directory(item)
                    if subtree["children"]:
                        node["children"].append(subtree)
                elif item.suffix in ANALYZE_EXTENSIONS or item.name in {'Cargo.toml', 'package.json'}:
                    node["children"].append({
                        "name": item.name, 
                        "type": "file",
                        "size": item.stat().st_size
                    })
        except PermissionError:
            pass  # Skip directories we can't read
                
        return node
        
    def extract_code_elements(self):
        """Extract functions, exports, and imports from all files"""
        for path in self.root.rglob('*'):
            if path.is_file() and path.suffix in ANALYZE_EXTENSIONS:
                relative_path = path.relative_to(self.root)
                
                # Skip excluded directories
                if any(part in EXCLUDE_DIRS for part in relative_path.parts):
                    continue
                    
                try:
                    content = path.read_text(encoding='utf-8')
                    
                    if path.suffix == '.rs':
                        self._analyze_rust(str(relative_path), content)
                    elif path.suffix == '.py':
                        self._analyze_python(str(relative_path), content)
                    elif path.suffix in {'.js', '.ts', '.jsx', '.tsx'}:
                        self._analyze_javascript(str(relative_path), content)
                        
                except Exception as e:
                    print(f"⚠️  Error analyzing {relative_path}: {e}")
                    
    def _analyze_rust(self, file_path: str, content: str):
        """Analyze Rust file"""
        # Public functions
        pub_fn_pattern = r'pub\s+(?:async\s+)?fn\s+(\w+)\s*(?:<[^>]+>)?\s*\([^)]*\)'
        for match in re.finditer(pub_fn_pattern, content):
            self.functions[file_path].append({
                'name': match.group(1),
                'type': 'function',
                'visibility': 'public',
                'async': 'async' in match.group(0)
            })
            
        # Private functions
        priv_fn_pattern = r'(?<!pub\s)fn\s+(\w+)\s*(?:<[^>]+>)?\s*\([^)]*\)'
        for match in re.finditer(priv_fn_pattern, content):
            if not match.group(1).startswith('test_'):  # Skip test functions
                self.functions[file_path].append({
                    'name': match.group(1),
                    'type': 'function',
                    'visibility': 'private',
                    'async': False
                })
            
        # Structs
        struct_pattern = r'(pub\s+)?struct\s+(\w+)'
        for match in re.finditer(struct_pattern, content):
            self.exports[file_path].append({
                'name': match.group(2),
                'type': 'struct',
                'visibility': 'public' if match.group(1) else 'private'
            })
            
        # Enums
        enum_pattern = r'(pub\s+)?enum\s+(\w+)'
        for match in re.finditer(enum_pattern, content):
            self.exports[file_path].append({
                'name': match.group(2),
                'type': 'enum',
                'visibility': 'public' if match.group(1) else 'private'
            })
            
        # Traits
        trait_pattern = r'(pub\s+)?trait\s+(\w+)'
        for match in re.finditer(trait_pattern, content):
            self.exports[file_path].append({
                'name': match.group(2),
                'type': 'trait',
                'visibility': 'public' if match.group(1) else 'private'
            })
            
        # Use statements
        use_pattern = r'use\s+([\w:]+)'
        for match in re.finditer(use_pattern, content):
            self.imports[file_path].append(match.group(1))
                
    def _analyze_python(self, file_path: str, content: str):
        """Analyze Python file"""
        # Functions
        fn_pattern = r'^(?:async\s+)?def\s+(\w+)\s*\([^)]*\):'
        for match in re.finditer(fn_pattern, content, re.MULTILINE):
            if not match.group(1).startswith('_'):
                self.functions[file_path].append({
                    'name': match.group(1),
                    'type': 'function',
                    'visibility': 'public',
                    'async': match.group(0).startswith('async')
                })
            
        # Classes
        class_pattern = r'^class\s+(\w+)(?:\([^)]*\))?:'
        for match in re.finditer(class_pattern, content, re.MULTILINE):
            self.exports[file_path].append({
                'name': match.group(1),
                'type': 'class',
                'visibility': 'public'
            })
            
        # Import statements
        import_pattern = r'^(?:from\s+([\w.]+)\s+)?import\s+([^#\n]+)'
        for match in re.finditer(import_pattern, content, re.MULTILINE):
            if match.group(1):
                self.imports[file_path].append(match.group(1))
            else:
                for item in match.group(2).split(','):
                    self.imports[file_path].append(item.strip().split()[0])
                
    def _analyze_javascript(self, file_path: str, content: str):
        """Analyze JavaScript/TypeScript file"""
        # Exported functions
        fn_pattern = r'export\s+(?:async\s+)?function\s+(\w+)\s*\([^)]*\)'
        for match in re.finditer(fn_pattern, content):
            self.functions[file_path].append({
                'name': match.group(1),
                'type': 'function',
                'visibility': 'public',
                'async': 'async' in match.group(0)
            })
            
        # Exported arrow functions
        arrow_pattern = r'export\s+const\s+(\w+)\s*=\s*(?:async\s+)?\([^)]*\)\s*=>'
        for match in re.finditer(arrow_pattern, content):
            self.functions[file_path].append({
                'name': match.group(1),
                'type': 'arrow',
                'visibility': 'public',
                'async': 'async' in match.group(0)
            })
            
        # Classes
        class_pattern = r'(?:export\s+)?class\s+(\w+)'
        for match in re.finditer(class_pattern, content):
            self.exports[file_path].append({
                'name': match.group(1),
                'type': 'class',
                'visibility': 'public' if 'export' in match.group(0) else 'private'
            })
            
        # Import statements
        import_pattern = r'import\s+.*?\s+from\s+[\'"]([^\'"]+)[\'"]'
        for match in re.finditer(import_pattern, content):
            self.imports[file_path].append(match.group(1))
                
    def analyze_calls(self):
        """Simple call analysis - track which files reference which functions"""
        for file_path in self.functions:
            try:
                content = (self.root / file_path).read_text(encoding='utf-8')
                
                # Look for function calls to other files' functions
                for other_file, funcs in self.functions.items():
                    if other_file != file_path:
                        for func in funcs:
                            # Simple pattern matching for function calls
                            if re.search(rf'\b{func["name"]}\s*\(', content):
                                self.calls[file_path].add(f"{other_file}::{func['name']}")
                                
            except Exception:
                pass  # Skip files we can't read
                
    def generate_output(self, tree: Dict) -> Dict:
        """Generate final output structure"""
        # Count statistics
        total_loc = 0
        file_count = defaultdict(int)
        
        for path in self.root.rglob('*'):
            if path.is_file() and path.suffix in ANALYZE_EXTENSIONS:
                if not any(part in EXCLUDE_DIRS for part in path.relative_to(self.root).parts):
                    try:
                        total_loc += len(path.read_text().splitlines())
                        file_count[path.suffix] += 1
                    except:
                        pass
                        
        # Build call graph data
        call_graph = {
            'nodes': [],
            'edges': []
        }
        
        # Add function nodes
        for file_path, funcs in self.functions.items():
            for func in funcs:
                call_graph['nodes'].append({
                    'id': f"{file_path}::{func['name']}",
                    'file': file_path,
                    'function': func['name'],
                    'type': func['type'],
                    'visibility': func.get('visibility', 'public'),
                    'async': func.get('async', False)
                })
                
        # Add call edges
        for source_file, targets in self.calls.items():
            for target in targets:
                # Find source functions that might make the call
                for func in self.functions.get(source_file, []):
                    call_graph['edges'].append({
                        'from': f"{source_file}::{func['name']}",
                        'to': target,
                        'type': 'calls'
                    })
                    
        return {
            'metadata': {
                'generated_at': datetime.now().isoformat(),
                'root_path': str(self.root),
                'total_files': len(self.functions),
                'total_functions': sum(len(funcs) for funcs in self.functions.values()),
                'total_exports': sum(len(exps) for exps in self.exports.values()),
                'total_lines': total_loc,
                'file_types': dict(file_count)
            },
            'file_tree': tree,
            'functions': dict(self.functions),
            'exports': dict(self.exports),
            'imports': dict(self.imports),
            'call_graph': call_graph
        }
        
    def save_results(self, output: Dict):
        """Save analysis results"""
        output_dir = self.root / 'docs' / 'analysis'
        output_dir.mkdir(parents=True, exist_ok=True)
        
        # Save JSON
        with open(output_dir / 'codebase_analysis.json', 'w') as f:
            json.dump(output, f, indent=2)
            
        # Save human-readable report
        with open(output_dir / 'README.md', 'w') as f:
            f.write(self.generate_markdown_report(output))
            
        # Save network graph format
        with open(output_dir / 'call_graph.md', 'w') as f:
            f.write(self.generate_graph_markdown(output['call_graph']))
            
        print(f"📊 Results saved to {output_dir}/")
        
    def generate_markdown_report(self, output: Dict) -> str:
        """Generate human-readable markdown report"""
        report = f"""# Codebase Analysis Report

Generated: {output['metadata']['generated_at']}

## Summary
- **Total files analyzed**: {output['metadata']['total_files']}
- **Total functions**: {output['metadata']['total_functions']}
- **Total exports**: {output['metadata']['total_exports']}
- **Total lines of code**: {output['metadata']['total_lines']:,}

### File Type Distribution
"""
        
        for ext, count in sorted(output['metadata']['file_types'].items()):
            report += f"- `{ext}`: {count} files\n"
            
        report += f"\n## File Tree\n```\n{self._format_tree(output['file_tree'])}```\n\n"
        
        report += "## Functions by File\n\n"
        
        for file_path, funcs in sorted(output['functions'].items()):
            if funcs:
                report += f"### `{file_path}`\n"
                for func in funcs:
                    icon = "🔓" if func.get('visibility') == 'public' else "🔒"
                    async_badge = " `async`" if func.get('async') else ""
                    report += f"- {icon} **{func['name']}**{async_badge}\n"
                report += "\n"
                
        report += "## Exports by File\n\n"
        
        for file_path, exports in sorted(output['exports'].items()):
            if exports:
                report += f"### `{file_path}`\n"
                for exp in exports:
                    icon = "📦" if exp.get('visibility') == 'public' else "📦"
                    report += f"- {icon} **{exp['name']}** ({exp['type']})\n"
                report += "\n"
                
        report += "## Import Dependencies\n\n"
        
        # Group imports by source
        import_graph = defaultdict(set)
        for file_path, imports in output['imports'].items():
            for imp in imports:
                if '::' in imp or '/' not in imp:
                    # Internal or crate import
                    base = imp.split('::')[0].split('/')[0]
                    import_graph[base].add(file_path)
                    
        for module, files in sorted(import_graph.items()):
            if len(files) > 1:  # Only show modules used by multiple files
                report += f"### `{module}`\n"
                report += f"Used by {len(files)} files:\n"
                for f in sorted(list(files)[:5]):  # Show first 5
                    report += f"- {f}\n"
                if len(files) > 5:
                    report += f"- ... and {len(files) - 5} more\n"
                report += "\n"
                
        return report
        
    def _format_tree(self, node: Dict, prefix: str = "", is_last: bool = True) -> str:
        """Format tree structure"""
        result = ""
        
        if prefix:  # Not root
            result += prefix
            result += "└── " if is_last else "├── "
            result += node['name']
            if node['type'] == 'directory':
                result += "/"
            elif 'size' in node:
                size = node['size']
                if size < 1024:
                    result += f" ({size}B)"
                elif size < 1024 * 1024:
                    result += f" ({size/1024:.1f}KB)"
                else:
                    result += f" ({size/1024/1024:.1f}MB)"
            result += "\n"
            
        if node['type'] == 'directory' and 'children' in node:
            for i, child in enumerate(node.get('children', [])):
                is_last_child = i == len(node['children']) - 1
                child_prefix = prefix + ("    " if is_last else "│   ")
                result += self._format_tree(child, child_prefix, is_last_child)
                
        return result
        
    def generate_graph_markdown(self, graph_data: Dict) -> str:
        """Generate markdown representation of call graph"""
        md = """# Call Graph

## Network Structure

This represents the function call relationships in the codebase.

### Node Format
`file_path::function_name`

### Edge Format
`source -> target` (indicates source calls target)

## Nodes

| File | Function | Type | Visibility | Async |
|------|----------|------|------------|-------|
"""
        
        for node in sorted(graph_data['nodes'], key=lambda x: x['id']):
            md += f"| `{node['file']}` | **{node['function']}** | {node['type']} | {node['visibility']} | {'Yes' if node['async'] else 'No'} |\n"
            
        md += "\n## Call Relationships\n\n```mermaid\ngraph LR\n"
        
        # Group edges by source file for better visualization
        edges_by_file = defaultdict(list)
        for edge in graph_data['edges']:
            source_file = edge['from'].split('::')[0]
            edges_by_file[source_file].append(edge)
            
        for file_path, edges in sorted(edges_by_file.items()):
            md += f"    %% Calls from {file_path}\n"
            for edge in edges:
                source = edge['from'].replace('::', '_')
                target = edge['to'].replace('::', '_')
                md += f"    {source} --> {target}\n"
                
        md += "```\n"
        
        return md


def setup_git_hook():
    """Setup git post-commit hook"""
    hook_path = Path('.git/hooks/post-commit')
    
    hook_content = """#!/bin/bash
# Post-commit hook to update app state analysis

echo "🔄 Commit detected. Would you like to update the codebase analysis? (y/n)"
read -r response < /dev/tty

if [[ "$response" == "y" || "$response" == "Y" ]]; then
    echo "📊 Updating codebase analysis..."
    python scripts/analyze_codebase_simple.py
    
    if [ -d "docs/analysis" ]; then
        git add docs/analysis/
        git commit -m "docs: update codebase analysis [auto-generated]" --no-verify
        echo "✅ Analysis updated and committed!"
    fi
else
    echo "⏭️  Skipping analysis update"
fi
"""
    
    # Create hooks directory if it doesn't exist
    hook_path.parent.mkdir(exist_ok=True, parents=True)
    
    # Write hook file
    with open(hook_path, 'w') as f:
        f.write(hook_content)
        
    # Make executable
    hook_path.chmod(0o755)
    
    print("🪝 Git hook installed at .git/hooks/post-commit")


def main():
    """Main entry point"""
    # Check if we're in a git repository
    if not Path('.git').exists():
        print("❌ Not in a git repository!")
        print("Please run this from your repository root.")
        return
        
    # Run analysis
    analyzer = SimpleCodebaseAnalyzer(Path.cwd())
    analyzer.analyze()
    
    # Setup git hook if not already present
    hook_path = Path('.git/hooks/post-commit')
    if not hook_path.exists():
        setup_git_hook()
    else:
        print("ℹ️  Git hook already exists. Skipping installation.")
    
    print("\n✨ Analysis complete!")
    print("📝 View the report at: docs/analysis/README.md")
    print("💡 The analysis will be updated on each commit (you'll be prompted).")


if __name__ == "__main__":
    main()