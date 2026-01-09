#!/usr/bin/env python3
"""
Enhanced network graph visualization combining QoQ manifest and codebase analysis.
Matches the granularity and structure of existing network graphs with integrated features.
"""

import json
import math
from pathlib import Path
from collections import defaultdict
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
import numpy as np
from typing import Dict, List, Tuple, Set
import networkx as nx


class EnhancedNetworkVisualizer:
    def __init__(self, 
                 manifest_path: Path = Path('qoq.manifest.json'),
                 analysis_path: Path = Path('docs/analysis')):
        self.manifest_path = manifest_path
        self.analysis_path = analysis_path
        self.G = nx.DiGraph()
        self.node_sizes = {}
        self.node_colors = {}
        self.edge_weights = {}
        self.labels = {}
        
        # Enhanced color scheme matching original
        self.colors = {
            'crate_root': '#FF6B6B',      # Red for crate roots
            'module': '#4ECDC4',          # Teal for modules
            'public_function': '#45B7D1',  # Blue for public functions
            'private_function': '#96CEB4', # Green for private functions
            'struct': '#DDA0DD',          # Plum for structs
            'trait': '#FFB347',           # Orange for traits
            'enum': '#98D8C8',            # Mint for enums
            'file': '#F7DC6F',            # Yellow for files
            # Special colors for integrated features
            'websocket': '#FF1493',       # Deep pink
            'qoq_tool': '#9370DB',        # Medium purple
            'github_auth': '#8A2BE2',     # Blue violet
            'hosted_ai': '#DC143C',       # Crimson
            'wasm_module': '#FF69B4',     # Hot pink
        }
        
        # Feature keywords for identification
        self.feature_keywords = {
            'websocket': ['websocket', 'ws', 'WebSocket'],
            'oauth': ['oauth', 'github_oauth', 'GitHubDeviceFlow'],
            'hosted_ai': ['hosted_ai', 'HostedAi', 'vgpu', 'gpu_allocation'],
            'qoq': ['qoq', 'manifest', 'qoq_emit'],
            'wasm': ['wasm', 'classifier'],
        }
        
    def load_data(self):
        """Load both QoQ manifest and codebase analysis"""
        # Load QoQ manifest
        with open(self.manifest_path, 'r') as f:
            qoq_data = json.load(f)
            
        # Load codebase analysis if exists
        codebase_data = {}
        analysis_file = self.analysis_path / 'codebase_analysis.json'
        if analysis_file.exists():
            with open(analysis_file, 'r') as f:
                codebase_data = json.load(f)
                
        return qoq_data, codebase_data
    
    def _get_file_node(self, file_path: str) -> str:
        """Get consistent file node identifier"""
        return f"file::{file_path}"
    
    def _add_module_hierarchy(self, file_path: str):
        """Add module hierarchy nodes with emojis"""
        parts = Path(file_path).parts
        
        # Add crate root if it's a crate
        if len(parts) > 1 and parts[0] == 'crates':
            crate_name = parts[1]
            crate_node = f"crate::{crate_name}"
            
            if crate_node not in self.G:
                self.G.add_node(crate_node, type='crate_root', name=crate_name)
                self.labels[crate_node] = f"📦 {crate_name}"
                self.node_colors[crate_node] = self.colors['crate_root']
                self.node_sizes[crate_node] = 1200
                
            # Connect file to crate
            file_node = self._get_file_node(file_path)
            if file_node in self.G and crate_node != file_node:
                self.G.add_edge(crate_node, file_node, type='contains')
    
    def get_feature_type(self, path: str, name: str = '') -> str:
        """Determine if a node belongs to an integrated feature"""
        combined = f"{path} {name}".lower()
        
        # Check for special feature types
        if 'websocket' in combined and 'transport' in combined:
            return 'websocket'
        elif 'qoq' in combined:
            return 'qoq_tool'
        elif 'github' in combined and 'auth' in combined:
            return 'github_auth'
        elif 'hosted' in combined and 'ai' in combined:
            return 'hosted_ai'
        elif 'wasm' in combined and 'classifier' in combined:
            return 'wasm_module'
            
        return None
    
    def build_enhanced_graph(self, qoq_data: dict, codebase_data: dict):
        """Build graph combining both data sources"""
        
        # First, add structure from codebase analysis if available
        if codebase_data:
            self._add_codebase_structure(codebase_data)
        
        # Then enhance with QoQ data
        self._enhance_with_qoq(qoq_data)
        
        # Calculate node importance for sizing
        self._calculate_node_importance()
        
    def _add_codebase_structure(self, data: dict):
        """Add nodes and edges from codebase analysis"""
        # Add file nodes
        for file_path in data.get('functions', {}):
            file_node = self._get_file_node(file_path)
            self.G.add_node(file_node, type='file', path=file_path)
            self.labels[file_node] = Path(file_path).stem
            
            # Determine if it's a feature file
            feature = self.get_feature_type(file_path)
            if feature:
                self.node_colors[file_node] = self.colors.get(feature, self.colors['file'])
                self.labels[file_node] = f"{Path(file_path).stem}\n[{feature.upper()}]"
            else:
                self.node_colors[file_node] = self.colors['file']
                
            # Add module hierarchy
            self._add_module_hierarchy(file_path)
        
        # Add function nodes
        for file_path, functions in data.get('functions', {}).items():
            file_node = self._get_file_node(file_path)
            
            for func in functions:
                func_id = f"{file_path}::{func['name']}"
                func_type = 'public_function' if func.get('visibility') == 'public' else 'private_function'
                
                # Check if it's a feature function
                feature = self.get_feature_type(file_path, func['name'])
                
                self.G.add_node(
                    func_id, 
                    type=func_type,
                    name=func['name'],
                    is_async=func.get('async', False),
                    file=file_path
                )
                
                if feature:
                    self.labels[func_id] = f"{func['name']}\n[{feature.upper()}]"
                    self.node_colors[func_id] = self.colors.get(feature, self.colors[func_type])
                else:
                    self.labels[func_id] = func['name']
                    self.node_colors[func_id] = self.colors[func_type]
                
                # Connect function to its file
                self.G.add_edge(file_node, func_id, type='contains')
        
        # Add export nodes (structs, traits, enums)
        for file_path, exports in data.get('exports', {}).items():
            file_node = self._get_file_node(file_path)
            
            for export in exports:
                export_id = f"{file_path}::{export['name']}"
                export_type = export['type']
                
                # Determine feature type
                feature = self.get_feature_type(file_path, export['name'])
                if feature:
                    export_type = feature
                
                self.G.add_node(
                    export_id,
                    type=export_type,
                    name=export['name'],
                    visibility=export.get('visibility', 'public'),
                    file=file_path
                )
                
                if feature:
                    self.labels[export_id] = f"{export['name']}\n[{feature.upper()}]"
                else:
                    self.labels[export_id] = export['name']
                    
                self.node_colors[export_id] = self.colors.get(export_type, self.colors['struct'])
                
                # Connect export to its file
                self.G.add_edge(file_node, export_id, type='defines')
        
        # Add call edges
        if 'call_graph' in data and 'edges' in data['call_graph']:
            for edge in data['call_graph']['edges']:
                if edge['from'] in self.G.nodes and edge['to'] in self.G.nodes:
                    self.G.add_edge(edge['from'], edge['to'], type='calls')
                    
        # Add import relationships
        for file_path, imports in data.get('imports', {}).items():
            file_node = self._get_file_node(file_path)
            
            for imp in imports:
                # Try to find the imported item
                for node in self.G.nodes:
                    if node.endswith(f"::{imp.split('::')[-1]}"):
                        self.G.add_edge(file_node, node, type='imports')
                        break
    
    def _enhance_with_qoq(self, qoq_data: dict):
        """Enhance graph with QoQ manifest data"""
        # Add any files from QoQ that aren't in codebase analysis
        for item in qoq_data.get('tree', []):
            node_id = item['id']
            if node_id.startswith('file:'):
                path = node_id[5:]
                file_node = self._get_file_node(path)
                
                if file_node not in self.G:
                    self.G.add_node(file_node, type='file', path=path)
                    feature = self.get_feature_type(path)
                    if feature:
                        self.labels[file_node] = f"{Path(path).stem}\n[{feature.upper()}]"
                        self.node_colors[file_node] = self.colors.get(feature, self.colors['file'])
                    else:
                        self.labels[file_node] = Path(path).stem
                        self.node_colors[file_node] = self.colors['file']
                    
                    self._add_module_hierarchy(path)
        
        # Add symbols from QoQ
        for symbol in qoq_data.get('symbols', []):
            sym_id = symbol['id']
            file_path = symbol.get('file', '')
            export = symbol.get('export', '')
            
            if file_path and '#' in sym_id:
                # Parse symbol information
                _, sym_part = sym_id.split('#', 1)
                
                # Create node ID matching codebase analysis format
                if 'pub struct' in sym_part:
                    name = sym_part.replace('pub struct', '').strip()
                    node_id = f"{file_path}::{name}"
                    node_type = 'struct'
                elif 'pub fn' in sym_part:
                    name = sym_part.replace('pub fn', '').strip().split('(')[0]
                    node_id = f"{file_path}::{name}"
                    node_type = 'public_function'
                elif 'pub trait' in sym_part:
                    name = sym_part.replace('pub trait', '').strip()
                    node_id = f"{file_path}::{name}"
                    node_type = 'trait'
                else:
                    continue
                
                # Add node if not exists
                if node_id not in self.G:
                    feature = self.get_feature_type(file_path, name)
                    
                    self.G.add_node(
                        node_id,
                        type=node_type if not feature else feature,
                        name=name,
                        file=file_path
                    )
                    
                    if feature:
                        self.labels[node_id] = f"{name}\n[{feature.upper()}]"
                        self.node_colors[node_id] = self.colors.get(feature, self.colors[node_type])
                    else:
                        self.labels[node_id] = name
                        self.node_colors[node_id] = self.colors.get(node_type, self.colors['struct'])
                    
                    # Connect to file
                    file_node = self._get_file_node(file_path)
                    if file_node in self.G:
                        self.G.add_edge(file_node, node_id, type='defines')
        
        # Add flows from QoQ
        for flow in qoq_data.get('flows', []):
            from_id = flow.get('from')
            to_id = flow.get('to')
            
            # Convert QoQ IDs to our format if needed
            from_node = None
            to_node = None
            
            # Try to find matching nodes
            for node in self.G.nodes:
                if from_id and (node == from_id or node.endswith(from_id.split('#')[-1])):
                    from_node = node
                if to_id and (node == to_id or node.endswith(to_id.split('#')[-1])):
                    to_node = node
                    
            if from_node and to_node and from_node != to_node:
                self.G.add_edge(from_node, to_node, type='flow')
    
    def _calculate_node_importance(self):
        """Calculate node importance for sizing"""
        # Get centrality scores
        try:
            centrality = nx.degree_centrality(self.G)
        except:
            centrality = {n: 1.0 for n in self.G.nodes}
        
        # Calculate sizes based on node type and centrality
        for node in self.G.nodes:
            node_data = self.G.nodes[node]
            node_type = node_data.get('type', 'file')
            
            # Base size by type
            base_sizes = {
                'crate_root': 1200,
                'module': 1000,
                'file': 600,
                'struct': 800,
                'trait': 800,
                'enum': 700,
                'public_function': 700,
                'private_function': 500,
                'websocket': 1000,
                'github_auth': 1000,
                'hosted_ai': 1000,
                'qoq_tool': 900,
                'wasm_module': 900,
            }
            
            base_size = base_sizes.get(node_type, 500)
            
            # Scale by centrality
            importance = centrality.get(node, 0.1)
            self.node_sizes[node] = base_size * (0.5 + importance * 2)
            
            # Default colors if not set
            if node not in self.node_colors:
                self.node_colors[node] = self.colors.get(node_type, '#CCCCCC')
    
    def create_visualization(self, output_path: Path, layout_type: str = 'spring'):
        """Create the network visualization"""
        plt.figure(figsize=(24, 16))
        
        # Choose layout
        if layout_type == 'spring':
            # Hierarchical spring layout
            pos = nx.spring_layout(self.G, k=5, iterations=100, seed=42, weight='weight')
        elif layout_type == 'kamada':
            pos = nx.kamada_kawai_layout(self.G)
        else:
            # Self-organized circular layout with better grouping
            # Group nodes by crate/type
            groups = defaultdict(list)
            crate_groups = defaultdict(list)
            
            for node in self.G.nodes:
                node_data = self.G.nodes[node]
                node_type = node_data.get('type', 'unknown')
                
                # Group by crate if it's part of one
                if '::' in node:
                    parts = node.split('::')
                    if parts[0] == 'crate':
                        crate_groups[parts[1]].append(node)
                    elif parts[0] == 'file' and 'crates/' in parts[1]:
                        crate_name = parts[1].split('/')[1]
                        crate_groups[crate_name].append(node)
                    else:
                        # Try to extract crate from path
                        file_path = node_data.get('file', '')
                        if 'crates/' in file_path:
                            crate_name = file_path.split('/')[1]
                            crate_groups[crate_name].append(node)
                        else:
                            groups[node_type].append(node)
                else:
                    groups[node_type].append(node)
            
            pos = {}
            
            # Position crate groups in a circle
            crate_angle_step = 2 * math.pi / max(1, len(crate_groups))
            main_radius = 12
            
            for i, (crate_name, nodes) in enumerate(crate_groups.items()):
                crate_angle = i * crate_angle_step
                crate_center = (
                    main_radius * math.cos(crate_angle),
                    main_radius * math.sin(crate_angle)
                )
                
                # Position nodes within crate
                if len(nodes) == 1:
                    pos[nodes[0]] = crate_center
                else:
                    # Arrange in concentric circles
                    rings = []
                    ring_size = 8
                    for j in range(0, len(nodes), ring_size):
                        rings.append(nodes[j:j+ring_size])
                    
                    for ring_idx, ring_nodes in enumerate(rings):
                        ring_radius = 2 + ring_idx * 1.5
                        node_angle_step = 2 * math.pi / len(ring_nodes)
                        
                        for node_idx, node in enumerate(ring_nodes):
                            node_angle = crate_angle + node_idx * node_angle_step
                            pos[node] = (
                                crate_center[0] + ring_radius * math.cos(node_angle),
                                crate_center[1] + ring_radius * math.sin(node_angle)
                            )
            
            # Position ungrouped nodes in the center
            center_radius = 3
            if groups:
                angle_step = 2 * math.pi / len(groups)
                for i, (group_type, nodes) in enumerate(groups.items()):
                    group_angle = i * angle_step
                    for j, node in enumerate(nodes):
                        node_radius = center_radius * (1 + 0.3 * (j % 3))
                        pos[node] = (
                            node_radius * math.cos(group_angle + j * 0.1),
                            node_radius * math.sin(group_angle + j * 0.1)
                        )
        
        # Draw edges with varying widths and colors
        edge_types = {
            'contains': {'color': 'gray', 'width': 1.0, 'alpha': 0.3},
            'defines': {'color': 'blue', 'width': 1.5, 'alpha': 0.4},
            'calls': {'color': 'green', 'width': 2.0, 'alpha': 0.5},
            'imports': {'color': 'orange', 'width': 1.5, 'alpha': 0.4},
            'flow': {'color': 'red', 'width': 2.5, 'alpha': 0.6},
        }
        
        for edge_type, style in edge_types.items():
            edges = [(u, v) for u, v, d in self.G.edges(data=True) if d.get('type') == edge_type]
            if edges:
                nx.draw_networkx_edges(
                    self.G, pos, 
                    edgelist=edges,
                    edge_color=style['color'],
                    width=style['width'],
                    alpha=style['alpha'],
                    arrows=True,
                    arrowsize=10,
                    connectionstyle="arc3,rad=0.1"
                )
        
        # Draw nodes
        node_colors_list = [self.node_colors.get(n, '#CCCCCC') for n in self.G.nodes()]
        node_sizes_list = [self.node_sizes.get(n, 500) for n in self.G.nodes()]
        
        nx.draw_networkx_nodes(
            self.G, pos,
            node_color=node_colors_list,
            node_size=node_sizes_list,
            alpha=0.8,
            linewidths=2,
            edgecolors='black'
        )
        
        # Draw labels only for important nodes
        important_labels = {}
        for node in self.G.nodes:
            node_data = self.G.nodes[node]
            node_type = node_data.get('type', '')
            label = self.labels.get(node, '')
            
            # Show labels for:
            # 1. Crate roots
            # 2. Integrated features (with [FEATURE] tag)
            # 3. High centrality nodes
            centrality = nx.degree_centrality(self.G)
            is_important = (
                node_type == 'crate_root' or
                any(f'[{feat}]' in label for feat in ['WEBSOCKET', 'OAUTH', 'HOSTED_AI', 'QOQ', 'WASM']) or
                centrality.get(node, 0) > 0.1 or
                node_type in ['websocket', 'github_auth', 'hosted_ai', 'qoq_tool', 'wasm_module']
            )
            
            if is_important:
                important_labels[node] = label
        
        nx.draw_networkx_labels(
            self.G, pos,
            labels=important_labels,
            font_size=8,
            font_weight='bold',
            bbox=dict(boxstyle="round,pad=0.3", facecolor="white", edgecolor="none", alpha=0.7)
        )
        
        # Create detailed legend
        legend_elements = [
            # Node types
            mpatches.Patch(color=self.colors['crate_root'], label='Crate'),
            mpatches.Patch(color=self.colors['file'], label='File'),
            mpatches.Patch(color=self.colors['struct'], label='Struct'),
            mpatches.Patch(color=self.colors['trait'], label='Trait'),
            mpatches.Patch(color=self.colors['public_function'], label='Public Function'),
            mpatches.Patch(color=self.colors['private_function'], label='Private Function'),
            # Integrated features
            mpatches.Patch(color=self.colors['websocket'], label='WebSocket'),
            mpatches.Patch(color=self.colors['github_auth'], label='GitHub OAuth'),
            mpatches.Patch(color=self.colors['hosted_ai'], label='HostedAI'),
            mpatches.Patch(color=self.colors['qoq_tool'], label='QoQ Tool'),
            mpatches.Patch(color=self.colors['wasm_module'], label='WASM Module'),
        ]
        
        # Add edge type legend
        import matplotlib.lines as mlines
        edge_legend = [
            mlines.Line2D([], [], color='gray', label='Contains', linewidth=1),
            mlines.Line2D([], [], color='blue', label='Defines', linewidth=1.5),
            mlines.Line2D([], [], color='green', label='Calls', linewidth=2),
            mlines.Line2D([], [], color='orange', label='Imports', linewidth=1.5),
            mlines.Line2D([], [], color='red', label='Flow', linewidth=2.5),
        ]
        
        # Position legends
        node_legend = plt.legend(handles=legend_elements, loc='upper left', title='Node Types')
        plt.gca().add_artist(node_legend)
        plt.legend(handles=edge_legend, loc='upper right', title='Edge Types')
        
        # Title and stats
        node_count = self.G.number_of_nodes()
        edge_count = self.G.number_of_edges()
        component_count = nx.number_weakly_connected_components(self.G)
        
        plt.title(
            f'Homeskillet Codebase Network Graph\n'
            f'Node size reflects importance (centrality + connections)\n'
            f'Nodes: {node_count} | Edges: {edge_count} | Components: {component_count}',
            fontsize=16
        )
        
        plt.axis('off')
        plt.tight_layout()
        
        # Save
        plt.savefig(output_path, dpi=300, bbox_inches='tight', facecolor='white')
        plt.close()
        
    def print_statistics(self):
        """Print detailed statistics about the graph"""
        print("\n📊 Enhanced Network Graph Statistics:")
        print(f"Total nodes: {self.G.number_of_nodes()}")
        print(f"Total edges: {self.G.number_of_edges()}")
        
        # Count node types
        node_types = defaultdict(int)
        feature_nodes = defaultdict(int)
        
        for node, data in self.G.nodes(data=True):
            node_type = data.get('type', 'unknown')
            node_types[node_type] += 1
            
            # Count feature nodes
            if node in self.labels:
                label = self.labels[node]
                for feature in ['WEBSOCKET', 'OAUTH', 'HOSTED_AI', 'QOQ', 'WASM']:
                    if f'[{feature}]' in label:
                        feature_nodes[feature] += 1
        
        print("\nNode types:")
        for node_type, count in sorted(node_types.items()):
            print(f"  {node_type}: {count}")
        
        print("\nIntegrated features:")
        for feature, count in sorted(feature_nodes.items()):
            print(f"  {feature}: {count} nodes")
        
        # Find most connected nodes
        centrality = nx.degree_centrality(self.G)
        top_nodes = sorted(centrality.items(), key=lambda x: x[1], reverse=True)[:10]
        
        print("\nMost connected nodes:")
        for node, score in top_nodes:
            label = self.labels.get(node, node)
            print(f"  {label}: {score:.3f}")


def main():
    # Create visualizer
    viz = EnhancedNetworkVisualizer()
    
    # Load data
    print("📖 Loading data sources...")
    try:
        qoq_data, codebase_data = viz.load_data()
        print(f"✅ Loaded QoQ manifest: {len(qoq_data.get('tree', []))} files, "
              f"{len(qoq_data.get('symbols', []))} symbols")
        if codebase_data:
            print(f"✅ Loaded codebase analysis: {len(codebase_data.get('functions', {}))} files")
    except Exception as e:
        print(f"❌ Error loading data: {e}")
        return
    
    # Build enhanced graph
    print("\n🔧 Building enhanced network graph...")
    viz.build_enhanced_graph(qoq_data, codebase_data)
    print(f"✅ Graph built: {viz.G.number_of_nodes()} nodes, {viz.G.number_of_edges()} edges")
    
    # Print statistics
    viz.print_statistics()
    
    # Create output directory
    output_dir = Path('docs/analysis')
    output_dir.mkdir(parents=True, exist_ok=True)
    
    # Generate visualizations with different layouts
    print("\n🎨 Generating visualizations...")
    
    # Spring layout (controlled)
    viz.create_visualization(output_dir / 'network_graph_enhanced.png', layout_type='spring')
    print(f"✅ Saved: {output_dir / 'network_graph_enhanced.png'}")
    
    # Self-organized layout
    viz.create_visualization(output_dir / 'network_graph_enhanced_organized.png', layout_type='circular')
    print(f"✅ Saved: {output_dir / 'network_graph_enhanced_organized.png'}")


if __name__ == '__main__':
    main()