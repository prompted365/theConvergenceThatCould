#!/usr/bin/env python3
"""
High-signal network graph visualization with algorithmic layout optimization.
Creates 400+ DPI visualizations with smart force direction and edge labeling.
"""

import json
import math
from pathlib import Path
from collections import defaultdict
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
import matplotlib.lines as mlines
from matplotlib.patches import FancyBboxPatch
import numpy as np
from typing import Dict, List, Tuple, Set, Optional
import networkx as nx
from networkx.algorithms import community
import warnings
warnings.filterwarnings('ignore')


class HighSignalVisualizer:
    def __init__(self, analysis_path: Path = Path('docs/analysis/codebase_analysis.json')):
        self.analysis_path = analysis_path
        self.G = nx.DiGraph()
        self.node_sizes = {}
        self.node_colors = {}
        self.edge_colors = {}
        self.edge_widths = {}
        self.edge_labels = {}
        self.node_labels = {}
        self.node_shapes = {}
        
        # Enhanced color palette for features
        self.feature_colors = {
            # Core Infrastructure
            'orchestration': '#FF6B6B',      # Coral red
            'mcp_protocol': '#4ECDC4',       # Teal
            'inference': '#45B7D1',          # Sky blue
            'fusion': '#96CEB4',             # Sage green
            
            # Integration Features
            'websocket': '#FF1493',          # Deep pink
            'oauth': '#8A2BE2',              # Blue violet
            'hosted_ai': '#DC143C',          # Crimson
            'wasm': '#FF69B4',               # Hot pink
            
            # Analysis & Tooling
            'qoq': '#9370DB',                # Medium purple
            'visualization': '#FFB347',       # Orange
            'testing': '#98D8C8',            # Mint
            'cli': '#F7DC6F',                # Yellow
            
            # Core Concepts
            'covenant': '#DA70D6',           # Orchid
            'strike': '#FF4500',             # Orange red
            'cable': '#20B2AA',              # Light sea green
            'anchor': '#4682B4',             # Steel blue
            
            # Development Patterns
            'async': '#87CEEB',              # Sky blue
            'error_handling': '#F08080',     # Light coral
            'serialization': '#DDA0DD',      # Plum
            'configuration': '#F0E68C',      # Khaki
            
            # External Integrations
            'python_bridge': '#3CB371',      # Medium sea green
            'http_service': '#FF7F50',       # Coral
            'database': '#6495ED',           # Cornflower blue
            'monitoring': '#D8BFD8',         # Thistle
            
            # Default
            'default': '#CCCCCC',            # Light gray
        }
        
        # Node type colors
        self.type_colors = {
            'crate_root': '#2E3440',         # Dark
            'file': '#F5F5F5',               # Very light gray
            'struct': '#E6E6FA',             # Lavender
            'trait': '#FFE4B5',              # Moccasin
            'enum': '#E0FFFF',               # Light cyan
            'function': '#F0FFF0',           # Honeydew
            'module': '#FFF8DC',             # Cornsilk
        }
        
        # Edge type styles with valid matplotlib arrow styles
        self.edge_styles = {
            'calls': {'style': 'solid', 'arrow': '-|>', 'color': '#666'},
            'implements': {'style': 'dashed', 'arrow': '-|>', 'color': '#4B0082'},
            'imports': {'style': 'dotted', 'arrow': '-|>', 'color': '#FF8C00'},
            'contains': {'style': 'solid', 'arrow': '-', 'color': '#CCC'},
            'tests': {'style': 'dashdot', 'arrow': '-|>', 'color': '#228B22'},
            'constructs': {'style': 'solid', 'arrow': '-[', 'color': '#8B4513'},
            'awaits': {'style': 'solid', 'arrow': '-|>', 'color': '#4169E1'},
            'emits_to': {'style': 'solid', 'arrow': '-|>', 'color': '#FF1493'},
            'handles': {'style': 'solid', 'arrow': '-|>', 'color': '#32CD32'},
        }
        
    def load_analysis(self) -> dict:
        """Load unified analysis data"""
        with open(self.analysis_path, 'r') as f:
            return json.load(f)
            
    def should_show_label(self, node_id: str, node_data: dict, importance: float) -> bool:
        """Determine if node should have a label"""
        # Always show crate roots
        if node_data.get('type') == 'crate_root':
            return True
            
        # Show high importance nodes
        if importance > 0.7:
            return True
            
        # Show nodes with multiple features
        features = node_data.get('features', [])
        if len(features) >= 2:
            return True
            
        # Show specific feature nodes
        important_features = ['orchestration', 'websocket', 'oauth', 'hosted_ai', 'covenant', 'strike']
        if any(f in features for f in important_features):
            return True
            
        # Exclude common functions
        if node_data.get('type') == 'function':
            name = node_data.get('name', '')
            common = ['new', 'build', 'run', 'create', 'default', 'fmt', 'clone', 'drop']
            if any(c in name.lower() for c in common):
                return False
                
        return False
        
    def build_graph(self, data: dict):
        """Build network graph from unified analysis"""
        # Add nodes from files
        for file_path, file_info in data.get('files', {}).items():
            node_id = f"file::{file_path}"
            features = file_info.get('features', [])
            
            self.G.add_node(
                node_id,
                type='file',
                path=file_path,
                features=features,
                size=file_info.get('size', 0),
            )
            
            # Determine node styling
            primary_feature = features[0] if features else 'default'
            self.node_colors[node_id] = self.feature_colors.get(primary_feature, self.feature_colors['default'])
            self.node_labels[node_id] = Path(file_path).stem
            
            # Add crate hierarchy
            if 'crates/' in file_path:
                parts = file_path.split('/')
                if len(parts) > 1:
                    crate_name = parts[1]
                    crate_id = f"crate::{crate_name}"
                    
                    if crate_id not in self.G:
                        self.G.add_node(crate_id, type='crate_root', name=crate_name)
                        self.node_colors[crate_id] = self.type_colors['crate_root']
                        self.node_labels[crate_id] = f"📦 {crate_name}"
                        
                    self.G.add_edge(crate_id, node_id, type='contains')
                    
        # Add nodes from symbols
        for sym_id, sym_info in data.get('symbols', {}).items():
            features = sym_info.get('features', [])
            file_path = sym_info.get('file', '')
            export = sym_info.get('export', '')
            
            # Parse symbol type
            if 'pub fn' in export:
                sym_type = 'function'
                name = export.split('pub fn')[1].split('(')[0].strip()
            elif 'pub struct' in export:
                sym_type = 'struct'
                name = export.split('pub struct')[1].split('<')[0].split('{')[0].strip()
            elif 'pub trait' in export:
                sym_type = 'trait'
                name = export.split('pub trait')[1].split('<')[0].split('{')[0].strip()
            elif 'pub enum' in export:
                sym_type = 'enum'
                name = export.split('pub enum')[1].split('<')[0].split('{')[0].strip()
            else:
                continue
                
            self.G.add_node(
                sym_id,
                type=sym_type,
                name=name,
                features=features,
                file=file_path,
                export=export,
            )
            
            # Styling
            if features:
                primary_feature = features[0]
                self.node_colors[sym_id] = self.feature_colors.get(primary_feature, self.type_colors.get(sym_type, '#CCC'))
            else:
                self.node_colors[sym_id] = self.type_colors.get(sym_type, '#CCC')
                
            self.node_labels[sym_id] = name
            
            # Connect to file
            if file_path:
                file_id = f"file::{file_path}"
                if file_id in self.G:
                    self.G.add_edge(file_id, sym_id, type='contains')
                    
        # Add edges from call graph
        for edge in data.get('call_graph', {}).get('edges', []):
            from_id = edge['from']
            to_id = edge['to']
            edge_type = edge.get('type', 'calls')
            label = edge.get('label', '')
            
            if from_id in self.G and to_id in self.G:
                self.G.add_edge(from_id, to_id, type=edge_type, label=label)
                
                # Store edge styling
                edge_key = (from_id, to_id)
                style = self.edge_styles.get(edge_type, self.edge_styles['calls'])
                self.edge_colors[edge_key] = style['color']
                self.edge_widths[edge_key] = 2.0 if edge_type in ['implements', 'tests'] else 1.0
                if label and label != 'calls':
                    self.edge_labels[edge_key] = label
                    
        # Add import relationships
        for imp_rel in data.get('relationships', {}).get('imports', []):
            from_file = f"file::{imp_rel['from']}"
            to_file = f"file::{imp_rel['to']}"
            
            if from_file in self.G and to_file in self.G:
                self.G.add_edge(from_file, to_file, type='imports', label='imports')
                
        # Calculate node sizes based on importance
        importance_scores = data.get('importance_scores', {})
        
        for node in self.G.nodes:
            importance = importance_scores.get(node, 0.3)
            node_type = self.G.nodes[node].get('type', 'file')
            
            # Base sizes by type
            base_sizes = {
                'crate_root': 2000,
                'file': 800,
                'struct': 1200,
                'trait': 1200,
                'enum': 1000,
                'function': 600,
                'module': 1000,
            }
            
            base_size = base_sizes.get(node_type, 600)
            self.node_sizes[node] = base_size * (0.5 + importance * 1.5)
            
    def apply_algorithmic_layout(self) -> dict:
        """Apply sophisticated layout algorithm with force-directed optimization"""
        # Detect communities for grouping
        if self.G.is_directed():
            undirected = self.G.to_undirected()
        else:
            undirected = self.G
            
        communities = community.greedy_modularity_communities(undirected)
        
        # Create hierarchical layout
        pos = {}
        
        # First, position communities in a circle
        num_communities = len(communities)
        community_centers = {}
        
        for i, comm in enumerate(communities):
            angle = 2 * math.pi * i / num_communities
            radius = 20
            center = (radius * math.cos(angle), radius * math.sin(angle))
            community_centers[i] = center
            
            # Position nodes within community using spring layout
            subgraph = self.G.subgraph(comm)
            sub_pos = nx.spring_layout(
                subgraph,
                k=3,
                iterations=50,
                seed=42,
                center=center,
                scale=8
            )
            
            pos.update(sub_pos)
            
        # Apply force-directed refinement
        pos = nx.spring_layout(
            self.G,
            pos=pos,  # Use community positions as initial
            k=5,
            iterations=100,
            weight='weight',
            seed=42
        )
        
        # Normalize positions for better visualization
        pos_array = np.array(list(pos.values()))
        pos_min = pos_array.min(axis=0)
        pos_max = pos_array.max(axis=0)
        pos_range = pos_max - pos_min
        
        # Scale to fit nicely in plot
        scale_factor = 40
        for node in pos:
            normalized = (np.array(pos[node]) - pos_min) / pos_range
            pos[node] = (normalized - 0.5) * scale_factor
            
        return pos
        
    def create_visualization(self, output_path: Path, dpi: int = 400):
        """Create high-resolution visualization with smart labeling"""
        # Set up high-res figure
        plt.figure(figsize=(32, 24), dpi=dpi/4)  # Adjust size for high DPI
        ax = plt.gca()
        
        # Apply algorithmic layout
        pos = self.apply_algorithmic_layout()
        
        # Draw edges with labels
        for edge_type, style in self.edge_styles.items():
            edges = [(u, v) for u, v, d in self.G.edges(data=True) if d.get('type') == edge_type]
            
            if edges:
                # Draw edges
                nx.draw_networkx_edges(
                    self.G, pos,
                    edgelist=edges,
                    edge_color=style['color'],
                    width=[self.edge_widths.get(e, 1.0) for e in edges],
                    alpha=0.6,
                    arrows=True,
                    arrowsize=15,
                    arrowstyle=style.get('arrow', '-|>'),
                    connectionstyle="arc3,rad=0.1",
                    style=style['style'],
                    ax=ax
                )
                
        # Draw edge labels for important edges
        edge_labels_to_draw = {}
        for (u, v), label in self.edge_labels.items():
            if label and label not in ['calls', 'contains']:
                edge_labels_to_draw[(u, v)] = label
                
        nx.draw_networkx_edge_labels(
            self.G, pos,
            edge_labels=edge_labels_to_draw,
            font_size=8,
            font_color='#666',
            bbox=dict(boxstyle="round,pad=0.3", facecolor="white", edgecolor="none", alpha=0.7),
            ax=ax
        )
        
        # Group nodes by type for drawing
        nodes_by_type = defaultdict(list)
        for node in self.G.nodes:
            node_type = self.G.nodes[node].get('type', 'unknown')
            nodes_by_type[node_type].append(node)
            
        # Draw nodes by type with different shapes
        shapes = {
            'crate_root': 's',  # square
            'file': 'h',        # hexagon
            'struct': 'D',      # diamond
            'trait': '^',       # triangle up
            'enum': 'v',        # triangle down
            'function': 'o',    # circle
            'module': 'p',      # pentagon
        }
        
        for node_type, nodes in nodes_by_type.items():
            if nodes:
                node_colors = [self.node_colors.get(n, '#CCC') for n in nodes]
                node_sizes = [self.node_sizes.get(n, 600) for n in nodes]
                
                nx.draw_networkx_nodes(
                    self.G, pos,
                    nodelist=nodes,
                    node_color=node_colors,
                    node_size=node_sizes,
                    node_shape=shapes.get(node_type, 'o'),
                    alpha=0.9,
                    linewidths=2,
                    edgecolors='black',
                    ax=ax
                )
                
        # Draw labels for important nodes only
        labels_to_draw = {}
        importance_scores = {n: self.node_sizes.get(n, 600) / 1000 for n in self.G.nodes}
        
        for node in self.G.nodes:
            node_data = self.G.nodes[node]
            importance = importance_scores.get(node, 0.5)
            
            if self.should_show_label(node, node_data, importance):
                label = self.node_labels.get(node, '')
                
                # Add feature tags to label
                features = node_data.get('features', [])
                if features and node_data.get('type') != 'crate_root':
                    feature_str = ', '.join(f[:4].upper() for f in features[:2])
                    label = f"{label}\n[{feature_str}]"
                    
                labels_to_draw[node] = label
                
        # Draw labels with background
        for node, label in labels_to_draw.items():
            x, y = pos[node]
            
            # Determine text color based on node color brightness
            node_color = self.node_colors.get(node, '#CCC')
            # Simple brightness calculation
            r, g, b = int(node_color[1:3], 16), int(node_color[3:5], 16), int(node_color[5:7], 16)
            brightness = (r * 299 + g * 587 + b * 114) / 1000
            text_color = 'white' if brightness < 128 else 'black'
            
            ax.text(
                x, y, label,
                horizontalalignment='center',
                verticalalignment='center',
                fontsize=9,
                fontweight='bold',
                color=text_color,
                bbox=dict(boxstyle="round,pad=0.3", facecolor=node_color, edgecolor='black', alpha=0.8)
            )
            
        # Create comprehensive legend
        legend_elements = []
        
        # Feature legend
        legend_elements.append(mpatches.Patch(color='white', label='=== FEATURES ==='))
        for feature, color in sorted(self.feature_colors.items()):
            if feature != 'default':
                legend_elements.append(mpatches.Patch(color=color, label=feature.replace('_', ' ').title()))
                
        # Node type legend
        legend_elements.append(mpatches.Patch(color='white', label='\n=== NODE TYPES ==='))
        for node_type, shape in shapes.items():
            legend_elements.append(mlines.Line2D(
                [], [], 
                color='gray',
                marker=shape,
                markersize=10,
                label=node_type.replace('_', ' ').title(),
                linestyle='None'
            ))
            
        # Edge type legend
        legend_elements.append(mpatches.Patch(color='white', label='\n=== RELATIONSHIPS ==='))
        for edge_type, style in self.edge_styles.items():
            legend_elements.append(mlines.Line2D(
                [], [], 
                color=style['color'],
                label=edge_type.replace('_', ' ').title(),
                linestyle=style['style'],
                linewidth=2
            ))
            
        # Add legend
        ax.legend(
            handles=legend_elements,
            loc='upper left',
            bbox_to_anchor=(1.02, 1),
            borderaxespad=0,
            fontsize=10,
            ncol=2
        )
        
        # Title and statistics
        node_count = self.G.number_of_nodes()
        edge_count = self.G.number_of_edges()
        components = nx.number_weakly_connected_components(self.G)
        
        plt.title(
            f'Homeskillet High-Signal Network Analysis\n'
            f'Nodes: {node_count} | Edges: {edge_count} | Components: {components}\n'
            f'Node size = importance | Color = primary feature | Shape = type',
            fontsize=20,
            fontweight='bold',
            pad=20
        )
        
        plt.axis('off')
        plt.tight_layout()
        
        # Save high-res
        plt.savefig(
            output_path,
            dpi=dpi,
            bbox_inches='tight',
            facecolor='white',
            edgecolor='black'
        )
        plt.close()
        
        print(f"✅ Saved high-resolution visualization to {output_path}")
        

def main():
    print("🎨 Generating high-signal network visualizations...")
    
    # First generate unified analysis
    import subprocess
    print("\n📊 Generating unified analysis...")
    subprocess.run(['python', 'scripts/generate_unified_analysis.py'])
    
    # Create visualizer
    viz = HighSignalVisualizer()
    
    # Load analysis
    try:
        data = viz.load_analysis()
        print(f"\n✅ Loaded analysis: {len(data.get('files', {}))} files, "
              f"{len(data.get('symbols', {}))} symbols")
    except Exception as e:
        print(f"❌ Error loading analysis: {e}")
        return
        
    # Build graph
    print("\n🔧 Building high-signal network graph...")
    viz.build_graph(data)
    print(f"✅ Graph built: {viz.G.number_of_nodes()} nodes, {viz.G.number_of_edges()} edges")
    
    # Create output directory
    output_dir = Path('docs/analysis')
    output_dir.mkdir(parents=True, exist_ok=True)
    
    # Generate visualizations
    print("\n🎨 Creating high-resolution visualizations...")
    viz.create_visualization(output_dir / 'network_graph_high_signal.png', dpi=400)
    
    # Also create a web-friendly version
    viz.create_visualization(output_dir / 'network_graph_web.png', dpi=150)
    print("✅ Created web-friendly version at 150 DPI")
    
    print("\n🎉 High-signal visualization complete!")


if __name__ == '__main__':
    main()