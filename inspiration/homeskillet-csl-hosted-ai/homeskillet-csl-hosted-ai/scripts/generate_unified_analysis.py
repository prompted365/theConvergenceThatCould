#!/usr/bin/env python3
"""
Unified codebase analysis generator that combines QoQ manifest, code analysis,
and smart feature detection to create a comprehensive view of the codebase.

This is eating our own dogfood - using the analysis tools we've built
to provide context about our own codebase.
"""

import json
import ast
import re
from pathlib import Path
from collections import defaultdict, Counter
from typing import Dict, List, Set, Tuple, Any
import subprocess
import sys

# Feature detection patterns - comprehensive smart labeling
FEATURE_PATTERNS = {
    # Core Infrastructure
    'orchestration': ['orchestrat', 'homeskillet', 'router', 'routing', 'dispatch'],
    'mcp_protocol': ['mcp', 'model.context', 'protocol', 'handler'],
    'inference': ['inference', 'llm', 'model', 'generate', 'completion'],
    'fusion': ['fusion', 'harpoon', 'fragment', 'envelope'],
    
    # Integration Features
    'websocket': ['websocket', 'ws', 'socket', 'realtime', 'transport'],
    'oauth': ['oauth', 'auth', 'github', 'device.flow', 'token'],
    'hosted_ai': ['hosted', 'gpu', 'allocation', 'vgpu', 'pool'],
    'wasm': ['wasm', 'webassembly', 'classifier', 'browser'],
    
    # Analysis & Tooling
    'qoq': ['qoq', 'manifest', 'analysis', 'emit'],
    'visualization': ['graph', 'network', 'visual', 'diagram', 'plot'],
    'testing': ['test', 'mock', 'spec', 'assert', 'expect'],
    'cli': ['cli', 'command', 'terminal', 'prompt'],
    
    # Core Concepts
    'covenant': ['covenant', 'contract', 'agreement', 'transformation'],
    'strike': ['strike', 'operation', 'execute', 'deployment'],
    'cable': ['cable', 'connection', 'link', 'relationship'],
    'anchor': ['anchor', 'reference', 'stable', 'fixed'],
    
    # Development Patterns
    'async': ['async', 'await', 'future', 'stream', 'concurrent'],
    'error_handling': ['error', 'result', 'anyhow', 'thiserror', 'bail'],
    'serialization': ['serde', 'serialize', 'deserialize', 'json', 'toml'],
    'configuration': ['config', 'settings', 'env', 'dotenv'],
    
    # External Integrations
    'python_bridge': ['pyo3', 'python', 'ffi', 'binding'],
    'http_service': ['axum', 'http', 'rest', 'api', 'endpoint'],
    'database': ['redis', 'cache', 'store', 'persist'],
    'monitoring': ['tracing', 'logging', 'metrics', 'telemetry'],
}

# Exclusion patterns for reducing clutter
EXCLUDE_LABELS = {
    'common_functions': ['new', 'build', 'run', 'create', 'init', 'default', 'from', 'into'],
    'utility': ['fmt', 'clone', 'drop', 'deref', 'as_ref', 'as_mut'],
    'generic': ['lib', 'mod', 'main', 'tests', 'benches'],
}

class UnifiedAnalyzer:
    def __init__(self):
        self.analysis = {
            'metadata': {
                'version': '2.0',
                'generator': 'unified_analysis',
                'features': list(FEATURE_PATTERNS.keys()),
            },
            'files': {},
            'symbols': {},
            'functions': {},
            'exports': {},
            'imports': {},
            'call_graph': {'nodes': [], 'edges': []},
            'feature_map': defaultdict(list),
            'importance_scores': {},
            'relationships': defaultdict(list),
            'edge_labels': {},
        }
        
    def load_qoq_manifest(self, path: Path = Path('qoq.manifest.json')):
        """Load and process QoQ manifest"""
        print("📖 Loading QoQ manifest...")
        with open(path, 'r') as f:
            qoq_data = json.load(f)
            
        # Process tree
        for item in qoq_data.get('tree', []):
            if item['id'].startswith('file:'):
                file_path = item['id'][5:]
                self.analysis['files'][file_path] = {
                    'size': item.get('size', 0),
                    'kind': item.get('kind', 'file'),
                    'features': self._detect_features(file_path),
                }
                
        # Process symbols
        for symbol in qoq_data.get('symbols', []):
            sym_id = symbol['id']
            file_path = symbol.get('file', '')
            export = symbol.get('export', '')
            
            features = self._detect_features(f"{file_path} {export}")
            
            self.analysis['symbols'][sym_id] = {
                'file': file_path,
                'export': export,
                'features': features,
                'importance': 0.5,  # Base importance
            }
            
            # Extract symbol type and name
            if export:
                sym_type, sym_name = self._parse_export(export)
                if sym_type and sym_name:
                    # Add to appropriate collection
                    if sym_type == 'function':
                        self.analysis['functions'].setdefault(file_path, []).append({
                            'name': sym_name,
                            'visibility': 'public' if 'pub' in export else 'private',
                            'async': 'async' in export,
                            'features': features,
                        })
                    else:
                        self.analysis['exports'].setdefault(file_path, []).append({
                            'name': sym_name,
                            'type': sym_type,
                            'visibility': 'public' if 'pub' in export else 'private',
                            'features': features,
                        })
                        
        # Process flows
        for flow in qoq_data.get('flows', []):
            from_id = flow.get('from', '')
            to_id = flow.get('to', '')
            
            # Determine edge label based on symbols
            edge_label = self._determine_edge_label(from_id, to_id)
            
            self.analysis['call_graph']['edges'].append({
                'from': from_id,
                'to': to_id,
                'label': edge_label,
                'type': flow.get('type', 'flow'),
            })
            
        print(f"  ✅ Processed {len(self.analysis['files'])} files, {len(self.analysis['symbols'])} symbols")
        
    def analyze_rust_files(self):
        """Deep analysis of Rust source files"""
        print("🔍 Analyzing Rust source files...")
        
        rust_files = list(Path('.').rglob('*.rs'))
        for file_path in rust_files:
            if any(skip in str(file_path) for skip in ['target/', '.git/', 'node_modules/']):
                continue
                
            try:
                with open(file_path, 'r', encoding='utf-8') as f:
                    content = f.read()
                    
                # Extract detailed information
                rel_path = str(file_path.relative_to('.'))
                file_info = self.analysis['files'].get(rel_path, {})
                
                # Detect features
                features = self._detect_features(content)
                file_info['features'] = list(set(file_info.get('features', []) + features))
                
                # Extract imports
                imports = self._extract_imports(content)
                if imports:
                    self.analysis['imports'][rel_path] = imports
                    
                # Extract trait implementations
                trait_impls = self._extract_trait_impls(content)
                if trait_impls:
                    file_info['trait_impls'] = trait_impls
                    
                # Extract macro usage
                macros = self._extract_macros(content)
                if macros:
                    file_info['macros'] = macros
                    
                # Update file info
                self.analysis['files'][rel_path] = file_info
                
            except Exception as e:
                print(f"  ⚠️  Error analyzing {file_path}: {e}")
                
        print(f"  ✅ Analyzed {len(rust_files)} Rust files")
        
    def analyze_relationships(self):
        """Analyze relationships between components"""
        print("🔗 Analyzing component relationships...")
        
        # Build import graph
        for file_path, imports in self.analysis['imports'].items():
            for imp in imports:
                # Try to resolve import to file
                resolved = self._resolve_import(imp, file_path)
                if resolved:
                    self.analysis['relationships']['imports'].append({
                        'from': file_path,
                        'to': resolved,
                        'import': imp,
                    })
                    
        # Analyze crate dependencies
        self._analyze_crate_dependencies()
        
        # Calculate importance scores
        self._calculate_importance_scores()
        
        print(f"  ✅ Found {len(self.analysis['relationships']['imports'])} import relationships")
        
    def _detect_features(self, text: str) -> List[str]:
        """Detect features in text using smart patterns"""
        text_lower = text.lower()
        detected = []
        
        for feature, patterns in FEATURE_PATTERNS.items():
            if any(pattern in text_lower for pattern in patterns):
                detected.append(feature)
                
        return detected
        
    def _parse_export(self, export: str) -> Tuple[str, str]:
        """Parse export string to extract type and name"""
        if 'pub fn' in export:
            name = export.replace('pub fn', '').strip().split('(')[0]
            return ('function', name)
        elif 'pub struct' in export:
            name = export.replace('pub struct', '').strip().split('<')[0].split('{')[0]
            return ('struct', name)
        elif 'pub trait' in export:
            name = export.replace('pub trait', '').strip().split('<')[0].split('{')[0]
            return ('trait', name)
        elif 'pub enum' in export:
            name = export.replace('pub enum', '').strip().split('<')[0].split('{')[0]
            return ('enum', name)
        elif 'pub type' in export:
            name = export.replace('pub type', '').strip().split('=')[0].strip()
            return ('type', name)
        elif 'pub mod' in export:
            name = export.replace('pub mod', '').strip().split(';')[0]
            return ('module', name)
        return (None, None)
        
    def _determine_edge_label(self, from_id: str, to_id: str) -> str:
        """Determine meaningful edge label based on symbols"""
        # Extract function names if available
        from_sym = self.analysis['symbols'].get(from_id, {})
        to_sym = self.analysis['symbols'].get(to_id, {})
        
        from_export = from_sym.get('export', '')
        to_export = to_sym.get('export', '')
        
        # Determine relationship type
        if 'trait' in from_export and 'impl' in to_export:
            return 'implements'
        elif 'new' in from_export and 'struct' in to_export:
            return 'constructs'
        elif 'test' in from_export:
            return 'tests'
        elif 'async' in from_export and 'await' in to_export:
            return 'awaits'
        elif 'error' in to_export:
            return 'may_error'
        elif any(pat in from_export.lower() for pat in ['handle', 'process']):
            return 'handles'
        elif any(pat in to_export.lower() for pat in ['send', 'emit', 'publish']):
            return 'emits_to'
        else:
            # Try to extract verb from function name
            if 'pub fn' in from_export:
                fn_name = from_export.split('pub fn')[1].split('(')[0].strip()
                if '_' in fn_name:
                    verb = fn_name.split('_')[0]
                    if verb not in EXCLUDE_LABELS['common_functions']:
                        return verb
            return 'calls'
            
    def _extract_imports(self, content: str) -> List[str]:
        """Extract use statements from Rust file"""
        imports = []
        use_pattern = re.compile(r'use\s+([^;]+);')
        
        for match in use_pattern.finditer(content):
            import_str = match.group(1).strip()
            # Handle complex imports
            if '{' in import_str:
                base, items = import_str.split('{', 1)
                base = base.strip().rstrip(':')
                items = items.rstrip('}').split(',')
                for item in items:
                    imports.append(f"{base}::{item.strip()}")
            else:
                imports.append(import_str)
                
        return imports
        
    def _extract_trait_impls(self, content: str) -> List[Dict[str, str]]:
        """Extract trait implementations"""
        impls = []
        impl_pattern = re.compile(r'impl(?:<[^>]+>)?\s+(\w+)\s+for\s+(\w+)')
        
        for match in impl_pattern.finditer(content):
            impls.append({
                'trait': match.group(1),
                'for': match.group(2),
            })
            
        return impls
        
    def _extract_macros(self, content: str) -> List[str]:
        """Extract macro usage"""
        macros = []
        macro_pattern = re.compile(r'(\w+)!\s*[(\[{]')
        
        for match in macro_pattern.finditer(content):
            macro_name = match.group(1)
            if macro_name not in ['println', 'format', 'vec']:  # Skip common macros
                macros.append(macro_name)
                
        return list(set(macros))
        
    def _resolve_import(self, import_str: str, from_file: str) -> str:
        """Resolve import to actual file path"""
        # Handle crate imports
        if import_str.startswith('crate::'):
            # Find crate root
            parts = Path(from_file).parts
            if 'src' in parts:
                src_idx = parts.index('src')
                crate_root = Path(*parts[:src_idx+1])
                
                # Convert import to path
                import_parts = import_str.replace('crate::', '').split('::')
                potential_paths = [
                    crate_root / f"{'/'.join(import_parts)}.rs",
                    crate_root / f"{'/'.join(import_parts)}/mod.rs",
                ]
                
                for path in potential_paths:
                    if path.exists():
                        return str(path.relative_to('.'))
                        
        # Handle relative imports
        elif import_str.startswith('super::'):
            parent_dir = Path(from_file).parent
            import_parts = import_str.replace('super::', '').split('::')
            potential_path = parent_dir / f"{'/'.join(import_parts)}.rs"
            if potential_path.exists():
                return str(potential_path.relative_to('.'))
                
        return None
        
    def _analyze_crate_dependencies(self):
        """Analyze dependencies between crates"""
        cargo_files = list(Path('.').rglob('Cargo.toml'))
        
        for cargo_path in cargo_files:
            if 'target' in str(cargo_path):
                continue
                
            try:
                with open(cargo_path, 'r') as f:
                    content = f.read()
                    
                # Extract crate name
                name_match = re.search(r'name\s*=\s*"([^"]+)"', content)
                if not name_match:
                    continue
                    
                crate_name = name_match.group(1)
                crate_dir = str(cargo_path.parent.relative_to('.'))
                
                # Extract dependencies
                deps = []
                dep_section = False
                
                for line in content.split('\n'):
                    if '[dependencies]' in line:
                        dep_section = True
                    elif line.startswith('['):
                        dep_section = False
                    elif dep_section and '=' in line:
                        dep_name = line.split('=')[0].strip()
                        if 'path' in line:
                            # Local dependency
                            path_match = re.search(r'path\s*=\s*"([^"]+)"', line)
                            if path_match:
                                deps.append({
                                    'name': dep_name,
                                    'type': 'local',
                                    'path': path_match.group(1),
                                })
                        else:
                            deps.append({
                                'name': dep_name,
                                'type': 'external',
                            })
                            
                self.analysis['relationships']['crate_deps'].append({
                    'crate': crate_name,
                    'dir': crate_dir,
                    'dependencies': deps,
                })
                
            except Exception as e:
                print(f"  ⚠️  Error analyzing {cargo_path}: {e}")
                
    def _calculate_importance_scores(self):
        """Calculate importance scores for nodes"""
        # Count references
        reference_count = Counter()
        
        # Count from call graph
        for edge in self.analysis['call_graph']['edges']:
            reference_count[edge['to']] += 1
            reference_count[edge['from']] += 0.5  # Calling is less important than being called
            
        # Count from imports
        for imp_rel in self.analysis['relationships']['imports']:
            reference_count[imp_rel['to']] += 2  # Being imported is very important
            
        # Normalize and combine with features
        max_refs = max(reference_count.values()) if reference_count else 1
        
        for sym_id, sym_info in self.analysis['symbols'].items():
            base_score = reference_count.get(sym_id, 0) / max_refs
            
            # Boost score based on features
            feature_boost = len(sym_info.get('features', [])) * 0.1
            
            # Penalize common functions
            export = sym_info.get('export', '')
            if any(exclude in export.lower() for exclude_list in EXCLUDE_LABELS.values() for exclude in exclude_list):
                base_score *= 0.3
                
            self.analysis['importance_scores'][sym_id] = min(1.0, base_score + feature_boost)
            
        # Also calculate for files
        for file_path, file_info in self.analysis['files'].items():
            file_id = f"file::{file_path}"
            base_score = reference_count.get(file_id, 0) / max_refs
            feature_boost = len(file_info.get('features', [])) * 0.15
            
            self.analysis['importance_scores'][file_id] = min(1.0, base_score + feature_boost)
            
    def generate_feature_summary(self):
        """Generate summary of features found"""
        print("\n📊 Feature Summary:")
        
        feature_files = defaultdict(set)
        feature_symbols = defaultdict(set)
        
        # Collect by feature
        for file_path, file_info in self.analysis['files'].items():
            for feature in file_info.get('features', []):
                feature_files[feature].add(file_path)
                
        for sym_id, sym_info in self.analysis['symbols'].items():
            for feature in sym_info.get('features', []):
                feature_symbols[feature].add(sym_id)
                
        # Print summary
        for feature in sorted(FEATURE_PATTERNS.keys()):
            file_count = len(feature_files.get(feature, []))
            symbol_count = len(feature_symbols.get(feature, []))
            
            if file_count > 0 or symbol_count > 0:
                print(f"\n  🔹 {feature.upper()}:")
                print(f"     Files: {file_count}")
                print(f"     Symbols: {symbol_count}")
                
                # Show top files
                if file_count > 0:
                    print("     Key files:")
                    for file_path in sorted(list(feature_files[feature])[:5]):
                        print(f"       - {file_path}")
                        
    def save_analysis(self, output_path: Path = Path('docs/analysis/codebase_analysis.json')):
        """Save unified analysis"""
        output_path.parent.mkdir(parents=True, exist_ok=True)
        
        with open(output_path, 'w') as f:
            json.dump(self.analysis, f, indent=2, sort_keys=True)
            
        print(f"\n💾 Saved unified analysis to {output_path}")
        print(f"   Total files: {len(self.analysis['files'])}")
        print(f"   Total symbols: {len(self.analysis['symbols'])}")
        print(f"   Total edges: {len(self.analysis['call_graph']['edges'])}")
        print(f"   Importance scores: {len(self.analysis['importance_scores'])}")
        

def main():
    print("🚀 Starting unified codebase analysis...")
    print("   (Eating our own dogfood! 🐕)")
    
    analyzer = UnifiedAnalyzer()
    
    # Load QoQ manifest
    analyzer.load_qoq_manifest()
    
    # Deep analysis of Rust files
    analyzer.analyze_rust_files()
    
    # Analyze relationships
    analyzer.analyze_relationships()
    
    # Generate feature summary
    analyzer.generate_feature_summary()
    
    # Save unified analysis
    analyzer.save_analysis()
    
    print("\n✅ Unified analysis complete!")


if __name__ == '__main__':
    main()