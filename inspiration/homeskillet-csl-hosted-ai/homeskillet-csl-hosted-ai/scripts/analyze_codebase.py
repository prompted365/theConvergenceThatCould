#!/usr/bin/env python3
"""
Codebase Analysis Script
Generates:
1. File tree (excluding dependencies)
2. Function/export inventory
3. Data flow network graph
"""

import os
import re
import json
import subprocess
from pathlib import Path
from collections import defaultdict
from typing import Dict, List, Set, Tuple
import networkx as nx
from datetime import datetime

# Directories to exclude
EXCLUDE_DIRS = {
    'target', 'node_modules', '.git', '__pycache__', '.pytest_cache',
    'dist', 'build', 'pkg', '.cargo'
}

# File extensions to analyze
ANALYZE_EXTENSIONS = {'.rs', '.py', '.js', '.ts', '.jsx', '.tsx', '.toml', '.yaml', '.yml'}

class CodebaseAnalyzer:
    def __init__(self, root_path: str):
        self.root = Path(root_path)
        self.functions = defaultdict(list)
        self.exports = defaultdict(list)
        self.imports = defaultdict(list)
        self.call_graph = nx.DiGraph()
        
    def analyze(self):
        """Run complete analysis"""
        print("🔍 Analyzing codebase...")
        
        # 1. Generate file tree
        tree = self.generate_tree()
        
        # 2. Extract functions and exports
        self.extract_code_elements()
        
        # 3. Build call graph
        self.build_call_graph()
        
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
            elif item.suffix in ANALYZE_EXTENSIONS:
                tree["children"].append({"name": item.name, "type": "file"})
                
        return tree
        
    def _process_directory(self, path: Path) -> Dict:
        """Recursively process directory"""
        node = {"name": path.name, "type": "directory", "children": []}
        
        for item in sorted(path.iterdir()):
            if item.name.startswith('.'):
                continue
            if item.name in EXCLUDE_DIRS:
                continue
                
            if item.is_dir():
                subtree = self._process_directory(item)
                if subtree["children"]:
                    node["children"].append(subtree)
            elif item.suffix in ANALYZE_EXTENSIONS:
                node["children"].append({"name": item.name, "type": "file"})
                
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
        # Functions
        fn_pattern = r'(?:pub\s+)?(?:async\s+)?fn\s+(\w+)\s*(?:<[^>]+>)?\s*\('
        for match in re.finditer(fn_pattern, content):
            self.functions[file_path].append({
                'name': match.group(1),
                'type': 'function',
                'async': 'async' in match.group(0),
                'public': 'pub' in match.group(0)
            })
            
        # Structs and Enums
        struct_pattern = r'(?:pub\s+)?struct\s+(\w+)'
        for match in re.finditer(struct_pattern, content):
            self.exports[file_path].append({
                'name': match.group(1),
                'type': 'struct',
                'public': 'pub' in match.group(0)
            })
            
        enum_pattern = r'(?:pub\s+)?enum\s+(\w+)'
        for match in re.finditer(enum_pattern, content):
            self.exports[file_path].append({
                'name': match.group(1),
                'type': 'enum',
                'public': 'pub' in match.group(0)
            })
            
        # Traits
        trait_pattern = r'(?:pub\s+)?trait\s+(\w+)'
        for match in re.finditer(trait_pattern, content):
            self.exports[file_path].append({
                'name': match.group(1),
                'type': 'trait',
                'public': 'pub' in match.group(0)
            })
            
        # Use statements
        use_pattern = r'use\s+([\w:]+)(?:::\{([^}]+)\})?'
        for match in re.finditer(use_pattern, content):
            base = match.group(1)
            if match.group(2):
                for item in match.group(2).split(','):
                    self.imports[file_path].append(f"{base}::{item.strip()}")
            else:
                self.imports[file_path].append(base)
                
    def _analyze_python(self, file_path: str, content: str):
        """Analyze Python file"""
        # Functions and classes
        fn_pattern = r'(?:async\s+)?def\s+(\w+)\s*\('
        for match in re.finditer(fn_pattern, content):
            self.functions[file_path].append({
                'name': match.group(1),
                'type': 'function',
                'async': 'async' in match.group(0)
            })
            
        class_pattern = r'class\s+(\w+)(?:\([^)]*\))?:'
        for match in re.finditer(class_pattern, content):
            self.exports[file_path].append({
                'name': match.group(1),
                'type': 'class'
            })
            
        # Imports
        import_pattern = r'(?:from\s+([\w.]+)\s+)?import\s+([^#\n]+)'
        for match in re.finditer(import_pattern, content):
            if match.group(1):
                self.imports[file_path].append(f"{match.group(1)}.{match.group(2).strip()}")
            else:
                self.imports[file_path].append(match.group(2).strip())
                
    def _analyze_javascript(self, file_path: str, content: str):
        """Analyze JavaScript/TypeScript file"""
        # Functions
        fn_pattern = r'(?:export\s+)?(?:async\s+)?function\s+(\w+)\s*\('
        for match in re.finditer(fn_pattern, content):
            self.functions[file_path].append({
                'name': match.group(1),
                'type': 'function',
                'async': 'async' in match.group(0),
                'exported': 'export' in match.group(0)
            })
            
        # Arrow functions
        arrow_pattern = r'(?:export\s+)?const\s+(\w+)\s*=\s*(?:async\s+)?\([^)]*\)\s*=>'
        for match in re.finditer(arrow_pattern, content):
            self.functions[file_path].append({
                'name': match.group(1),
                'type': 'arrow',
                'async': 'async' in match.group(0),
                'exported': 'export' in match.group(0)
            })
            
        # Classes
        class_pattern = r'(?:export\s+)?class\s+(\w+)'
        for match in re.finditer(class_pattern, content):
            self.exports[file_path].append({
                'name': match.group(1),
                'type': 'class',
                'exported': 'export' in match.group(0)
            })
            
        # Imports
        import_pattern = r'import\s+(?:{([^}]+)}|(\w+))\s+from\s+[\'"]([^\'"]+)[\'"]'
        for match in re.finditer(import_pattern, content):
            source = match.group(3)
            if match.group(1):
                for item in match.group(1).split(','):
                    self.imports[file_path].append(f"{source}::{item.strip()}")
            else:
                self.imports[file_path].append(f"{source}::{match.group(2)}")
                
    def build_call_graph(self):
        """Build function call graph"""
        # Add nodes
        for file_path, funcs in self.functions.items():
            for func in funcs:
                node_id = f"{file_path}::{func['name']}"
                self.call_graph.add_node(node_id, **func, file=file_path)
                
        # Analyze calls (simplified - looks for function calls)
        for file_path in self.functions:
            try:
                content = (self.root / file_path).read_text(encoding='utf-8')
                
                for func in self.functions[file_path]:
                    # Find function body and analyze calls
                    func_pattern = rf'fn\s+{func["name"]}\s*(?:<[^>]+>)?\s*\([^)]*\)\s*(?:->[^{{]+)?{{'
                    match = re.search(func_pattern, content)
                    if match:
                        # Extract function body (simplified)
                        start = match.end()
                        brace_count = 1
                        end = start
                        
                        while brace_count > 0 and end < len(content):
                            if content[end] == '{':
                                brace_count += 1
                            elif content[end] == '}':
                                brace_count -= 1
                            end += 1
                            
                        body = content[start:end]
                        
                        # Look for function calls
                        for other_file, other_funcs in self.functions.items():
                            for other_func in other_funcs:
                                if re.search(rf'\b{other_func["name"]}\s*\(', body):
                                    self.call_graph.add_edge(
                                        f"{file_path}::{func['name']}",
                                        f"{other_file}::{other_func['name']}",
                                        call_type='direct'
                                    )
                                    
            except Exception as e:
                print(f"⚠️  Error analyzing calls in {file_path}: {e}")
                
    def generate_output(self, tree: Dict) -> Dict:
        """Generate final output structure"""
        # Convert networkx graph to serializable format
        graph_data = {
            'nodes': [],
            'edges': []
        }
        
        for node, data in self.call_graph.nodes(data=True):
            graph_data['nodes'].append({
                'id': node,
                'label': data.get('name', node),
                'file': data.get('file', ''),
                'type': data.get('type', 'function'),
                'async': data.get('async', False)
            })
            
        for source, target, data in self.call_graph.edges(data=True):
            graph_data['edges'].append({
                'source': source,
                'target': target,
                'type': data.get('call_type', 'direct')
            })
            
        return {
            'metadata': {
                'generated_at': datetime.now().isoformat(),
                'root_path': str(self.root),
                'total_files': len(self.functions),
                'total_functions': sum(len(funcs) for funcs in self.functions.values()),
                'total_exports': sum(len(exps) for exps in self.exports.values())
            },
            'file_tree': tree,
            'functions': dict(self.functions),
            'exports': dict(self.exports),
            'imports': dict(self.imports),
            'call_graph': graph_data
        }
        
    def save_results(self, output: Dict):
        """Save analysis results"""
        output_dir = self.root / 'analysis'
        output_dir.mkdir(exist_ok=True)
        
        # Save JSON
        with open(output_dir / 'codebase_analysis.json', 'w') as f:
            json.dump(output, f, indent=2)
            
        # Save human-readable report
        with open(output_dir / 'codebase_report.md', 'w') as f:
            f.write(self.generate_markdown_report(output))
            
        # Save graph in DOT format
        with open(output_dir / 'call_graph.dot', 'w') as f:
            f.write(self.generate_dot_graph(output['call_graph']))
            
        print(f"📊 Results saved to {output_dir}/")
        
    def generate_markdown_report(self, output: Dict) -> str:
        """Generate human-readable markdown report"""
        report = f"""# Codebase Analysis Report

Generated: {output['metadata']['generated_at']}

## Summary
- Total files analyzed: {output['metadata']['total_files']}
- Total functions: {output['metadata']['total_functions']}
- Total exports: {output['metadata']['total_exports']}

## File Tree
```
{self._format_tree(output['file_tree'])}
```

## Functions by File

"""
        
        for file_path, funcs in sorted(output['functions'].items()):
            if funcs:
                report += f"### {file_path}\n"
                for func in funcs:
                    prefix = "🔄 " if func.get('async') else "📦 "
                    visibility = "pub " if func.get('public') else ""
                    report += f"- {prefix}{visibility}`{func['name']}()` ({func['type']})\n"
                report += "\n"
                
        report += "## Exports by File\n\n"
        
        for file_path, exports in sorted(output['exports'].items()):
            if exports:
                report += f"### {file_path}\n"
                for exp in exports:
                    visibility = "pub " if exp.get('public') else ""
                    report += f"- {visibility}`{exp['name']}` ({exp['type']})\n"
                report += "\n"
                
        return report
        
    def _format_tree(self, node: Dict, prefix: str = "", is_last: bool = True) -> str:
        """Format tree structure"""
        result = ""
        
        if prefix:  # Not root
            result += prefix
            result += "└── " if is_last else "├── "
            result += node['name']
            result += "/" if node['type'] == 'directory' else ""
            result += "\n"
            
        if node['type'] == 'directory' and 'children' in node:
            for i, child in enumerate(node['children']):
                is_last_child = i == len(node['children']) - 1
                child_prefix = prefix + ("    " if is_last else "│   ")
                result += self._format_tree(child, child_prefix, is_last_child)
                
        return result
        
    def generate_dot_graph(self, graph_data: Dict) -> str:
        """Generate DOT format graph"""
        dot = "digraph CallGraph {\n"
        dot += '    rankdir=LR;\n'
        dot += '    node [shape=box];\n\n'
        
        # Group nodes by file
        files = defaultdict(list)
        for node in graph_data['nodes']:
            files[node['file']].append(node)
            
        # Create subgraphs for files
        for i, (file_path, nodes) in enumerate(files.items()):
            dot += f'    subgraph cluster_{i} {{\n'
            dot += f'        label="{file_path}";\n'
            dot += '        style=filled;\n'
            dot += '        color=lightgrey;\n'
            
            for node in nodes:
                shape = "ellipse" if node['async'] else "box"
                dot += f'        "{node["id"]}" [label="{node["label"]}", shape={shape}];\n'
                
            dot += '    }\n\n'
            
        # Add edges
        for edge in graph_data['edges']:
            dot += f'    "{edge["source"]}" -> "{edge["target"]}";\n'
            
        dot += "}\n"
        return dot


def setup_git_hook():
    """Setup git post-commit hook"""
    hook_path = Path('.git/hooks/post-commit')
    
    hook_content = """#!/bin/bash
# Post-commit hook to update app state analysis

echo "🔄 Commit detected. Would you like to update the codebase analysis? (y/n)"
read -r response

if [[ "$response" == "y" || "$response" == "Y" ]]; then
    echo "📊 Updating codebase analysis..."
    python scripts/analyze_codebase.py
    
    if [ -d "analysis" ]; then
        git add analysis/
        git commit -m "chore: update codebase analysis [auto-generated]" --no-verify
        echo "✅ Analysis updated and committed!"
    fi
else
    echo "⏭️  Skipping analysis update"
fi
"""
    
    # Create hooks directory if it doesn't exist
    hook_path.parent.mkdir(exist_ok=True)
    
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
        return
        
    # Run analysis
    analyzer = CodebaseAnalyzer(Path.cwd())
    analyzer.analyze()
    
    # Setup git hook
    setup_git_hook()
    
    print("\n✨ Setup complete! The analysis will be updated on each commit.")
    print("📝 You can also run this script manually: python scripts/analyze_codebase.py")


if __name__ == "__main__":
    main()