#!/usr/bin/env python3
"""
Generate high-definition network graph visualization using QoQ manifest data.
Shows all integrated features including WebSocket, GitHub OAuth, and HostedAI.
"""

import json
import math
from pathlib import Path
from collections import defaultdict
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
import numpy as np
from typing import Dict, List, Tuple, Set

# Try to import networkx, install if not available
try:
    import networkx as nx
except ImportError:
    import subprocess
    import sys
    print("Installing networkx...")
    subprocess.check_call([sys.executable, "-m", "pip", "install", "networkx", "matplotlib"])
    import networkx as nx


class QoQNetworkVisualizer:
    def __init__(self, manifest_path: Path = Path('qoq.manifest.json')):
        self.manifest_path = manifest_path
        self.G = nx.DiGraph()
        self.node_sizes = {}
        self.node_colors = {}
        self.edge_weights = {}
        self.labels = {}
        
        # Enhanced color scheme to highlight new features
        self.colors = {
            'crate_root': '#FF6B6B',      # Red for crate roots
            'module': '#4ECDC4',          # Teal for modules
            'public_function': '#45B7D1',  # Blue for public functions
            'private_function': '#96CEB4', # Green for private functions
            'struct': '#DDA0DD',          # Plum for structs
            'trait': '#FFB347',           # Orange for traits
            'enum': '#98D8C8',            # Mint for enums
            'file': '#F7DC6F',            # Yellow for files
            'websocket': '#FF1493',       # Deep pink for WebSocket features
            'oauth': '#8A2BE2',           # Blue violet for OAuth
            'hosted_ai': '#DC143C',       # Crimson for HostedAI
        }
        
        # Keywords to identify integrated features
        self.feature_keywords = {
            'websocket': ['websocket', 'ws', 'WebSocket'],
            'oauth': ['oauth', 'github_oauth', 'GitHubDeviceFlow'],
            'hosted_ai': ['hosted_ai', 'HostedAi', 'vgpu', 'gpu_allocation'],
            'qoq': ['qoq', 'manifest', 'qoq_emit'],
        }
        
    def load_manifest(self):
        """Load the QoQ manifest data"""
        with open(self.manifest_path, 'r') as f:
            return json.load(f)
    
    def get_feature_type(self, path: str, symbol: str = '') -> str:
        """Determine if a node belongs to an integrated feature"""
        combined = f"{path} {symbol}".lower()
        for feature, keywords in self.feature_keywords.items():
            if any(kw.lower() in combined for kw in keywords):
                return feature
        return None
    
    def build_graph_from_qoq(self, data: dict):
        """Build NetworkX graph from QoQ manifest data"""
        # Add nodes from tree
        file_nodes = {}
        for item in data.get('tree', []):
            node_id = item['id']
            if node_id.startswith('file:'):
                path = node_id[5:]  # Remove 'file:' prefix
            else:
                path = node_id
            
            self.G.add_node(node_id)
            file_nodes[path] = node_id
            
            # Determine node properties
            feature = self.get_feature_type(path)
            if feature:
                self.node_colors[node_id] = self.colors.get(feature, self.colors['file'])
                self.labels[node_id] = f"{Path(path).name}\n[{feature.upper()}]"
            else:
                self.node_colors[node_id] = self.colors['file']
                self.labels[node_id] = Path(path).name
            
            self.node_sizes[node_id] = 500  # Base size for files
        
        # Add nodes from symbols
        symbol_nodes = {}
        for symbol in data.get('symbols', []):
            sym_id = symbol['id']
            self.G.add_node(sym_id)
            symbol_nodes[sym_id] = symbol
            
            # Determine symbol properties
            file_path = symbol.get('file', '')
            export = symbol.get('export', '')
            feature = self.get_feature_type(file_path, export)
            
            # Extract symbol name
            if '#' in sym_id:
                _, sym_part = sym_id.split('#', 1)
                if 'pub struct' in sym_part:
                    sym_name = sym_part.replace('pub struct', '').strip()
                    sym_type = 'struct'
                elif 'pub fn' in sym_part:
                    sym_name = sym_part.replace('pub fn', '').strip()
                    sym_type = 'public_function'
                elif 'pub trait' in sym_part:
                    sym_name = sym_part.replace('pub trait', '').strip()
                    sym_type = 'trait'
                else:
                    sym_name = sym_part.strip()
                    sym_type = 'private_function'
            else:
                sym_name = export or sym_id
                sym_type = 'private_function'
            
            # Set node properties
            if feature:
                self.node_colors[sym_id] = self.colors.get(feature, self.colors[sym_type])
                self.labels[sym_id] = f"{sym_name}\n[{feature.upper()}]"
                self.node_sizes[sym_id] = 800  # Larger for featured symbols
            else:
                self.node_colors[sym_id] = self.colors.get(sym_type, self.colors['private_function'])
                self.labels[sym_id] = sym_name
                self.node_sizes[sym_id] = 600
            
            # Add edge from file to symbol
            if file_path and file_path in file_nodes:
                self.G.add_edge(file_nodes[file_path], sym_id)
        
        # Add edges from flows
        for flow in data.get('flows', []):
            from_id = flow.get('from')
            to_id = flow.get('to')
            if from_id and to_id and from_id in self.G and to_id in self.G:
                self.G.add_edge(from_id, to_id)
                # Highlight flows between integrated features
                from_feature = self.get_feature_type(from_id)
                to_feature = self.get_feature_type(to_id)
                if from_feature and to_feature:
                    self.edge_weights[(from_id, to_id)] = 3.0
                else:
                    self.edge_weights[(from_id, to_id)] = 1.0
    
    def create_visualization(self, output_path: Path):
        """Create the network visualization"""
        plt.figure(figsize=(24, 16))
        
        # Use spring layout with custom parameters
        pos = nx.spring_layout(self.G, k=3, iterations=50, seed=42)
        
        # Draw edges with varying widths
        edges = self.G.edges()
        edge_widths = [self.edge_weights.get(e, 1.0) for e in edges]
        nx.draw_networkx_edges(self.G, pos, edge_color='gray', 
                              width=edge_widths, alpha=0.5, 
                              arrows=True, arrowsize=10)
        
        # Draw nodes
        node_colors_list = [self.node_colors.get(n, self.colors['file']) for n in self.G.nodes()]
        node_sizes_list = [self.node_sizes.get(n, 500) for n in self.G.nodes()]
        
        nx.draw_networkx_nodes(self.G, pos, 
                              node_color=node_colors_list,
                              node_size=node_sizes_list,
                              alpha=0.8)
        
        # Draw labels for important nodes (integrated features)
        important_labels = {}
        for node in self.G.nodes():
            label = self.labels.get(node, '')
            if any(f"[{feat.upper()}]" in label for feat in self.feature_keywords):
                important_labels[node] = label
        
        nx.draw_networkx_labels(self.G, pos, labels=important_labels, font_size=8)
        
        # Create legend
        legend_elements = [
            mpatches.Patch(color=self.colors['websocket'], label='WebSocket Integration'),
            mpatches.Patch(color=self.colors['oauth'], label='GitHub OAuth'),
            mpatches.Patch(color=self.colors['hosted_ai'], label='HostedAI Integration'),
            mpatches.Patch(color=self.colors['struct'], label='Structs'),
            mpatches.Patch(color=self.colors['public_function'], label='Public Functions'),
            mpatches.Patch(color=self.colors['file'], label='Files'),
        ]
        plt.legend(handles=legend_elements, loc='upper right')
        
        plt.title('Homeskillet Network Graph - Integrated Features from Forks', fontsize=20)
        plt.axis('off')
        plt.tight_layout()
        
        # Save
        plt.savefig(output_path, dpi=300, bbox_inches='tight', facecolor='white')
        plt.close()
        
        # Create a focused view of integrated features
        self.create_feature_focus_view(output_path.with_name('network_graph_features.png'))
    
    def create_feature_focus_view(self, output_path: Path):
        """Create a view focused on integrated features"""
        # Create subgraph with only feature nodes and their immediate neighbors
        feature_nodes = set()
        for node in self.G.nodes():
            if any(f"[{feat.upper()}]" in self.labels.get(node, '') for feat in self.feature_keywords):
                feature_nodes.add(node)
                # Add immediate neighbors
                feature_nodes.update(self.G.neighbors(node))
                feature_nodes.update(self.G.predecessors(node))
        
        if not feature_nodes:
            print("No integrated features found in graph")
            return
        
        subgraph = self.G.subgraph(feature_nodes)
        
        plt.figure(figsize=(20, 14))
        pos = nx.spring_layout(subgraph, k=2, iterations=50, seed=42)
        
        # Draw the subgraph
        edge_widths = [self.edge_weights.get(e, 1.0) * 2 for e in subgraph.edges()]
        nx.draw_networkx_edges(subgraph, pos, edge_color='gray', 
                              width=edge_widths, alpha=0.6, 
                              arrows=True, arrowsize=15)
        
        node_colors_list = [self.node_colors.get(n, self.colors['file']) for n in subgraph.nodes()]
        node_sizes_list = [self.node_sizes.get(n, 500) * 1.5 for n in subgraph.nodes()]
        
        nx.draw_networkx_nodes(subgraph, pos, 
                              node_color=node_colors_list,
                              node_size=node_sizes_list,
                              alpha=0.9)
        
        # Draw all labels in focused view
        labels = {n: self.labels.get(n, n) for n in subgraph.nodes()}
        nx.draw_networkx_labels(subgraph, pos, labels=labels, font_size=10)
        
        plt.title('Integrated Features Network - WebSocket, OAuth, HostedAI', fontsize=18)
        plt.axis('off')
        plt.tight_layout()
        plt.savefig(output_path, dpi=300, bbox_inches='tight', facecolor='white')
        plt.close()
    
    def print_feature_stats(self, data: dict):
        """Print statistics about integrated features"""
        print("\n📊 Integrated Features Statistics:")
        
        feature_counts = defaultdict(int)
        feature_files = defaultdict(list)
        
        # Count features in tree
        for item in data.get('tree', []):
            node_id = item['id']
            if node_id.startswith('file:'):
                path = node_id[5:]
            else:
                path = node_id
            feature = self.get_feature_type(path)
            if feature:
                feature_counts[feature] += 1
                feature_files[feature].append(path)
        
        # Count features in symbols
        symbol_counts = defaultdict(int)
        for symbol in data.get('symbols', []):
            file_path = symbol.get('file', '')
            export = symbol.get('export', '')
            feature = self.get_feature_type(file_path, export)
            if feature:
                symbol_counts[feature] += 1
        
        # Print results
        for feature, count in feature_counts.items():
            print(f"\n🔹 {feature.upper()}:")
            print(f"   Files: {count}")
            print(f"   Symbols: {symbol_counts.get(feature, 0)}")
            print("   Locations:")
            for f in feature_files[feature][:5]:  # Show first 5
                print(f"     - {f}")
            if len(feature_files[feature]) > 5:
                print(f"     ... and {len(feature_files[feature]) - 5} more")


def main():
    # Create visualizer
    viz = QoQNetworkVisualizer()
    
    # Load QoQ manifest
    print("📖 Loading QoQ manifest...")
    try:
        data = viz.load_manifest()
        print(f"✅ Loaded manifest: {len(data.get('tree', []))} files, "
              f"{len(data.get('symbols', []))} symbols, "
              f"{len(data.get('flows', []))} flows")
    except Exception as e:
        print(f"❌ Error loading manifest: {e}")
        return
    
    # Build graph
    print("\n🔧 Building network graph...")
    viz.build_graph_from_qoq(data)
    print(f"✅ Graph built: {viz.G.number_of_nodes()} nodes, {viz.G.number_of_edges()} edges")
    
    # Print statistics
    viz.print_feature_stats(data)
    
    # Create output directory
    output_dir = Path('docs/analysis')
    output_dir.mkdir(parents=True, exist_ok=True)
    
    # Generate visualizations
    print("\n🎨 Generating visualizations...")
    viz.create_visualization(output_dir / 'network_graph_qoq.png')
    print(f"✅ Saved: {output_dir / 'network_graph_qoq.png'}")
    print(f"✅ Saved: {output_dir / 'network_graph_features.png'}")


if __name__ == '__main__':
    main()