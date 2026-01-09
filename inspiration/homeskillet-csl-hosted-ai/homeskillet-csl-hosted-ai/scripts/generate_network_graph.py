#!/usr/bin/env python3
"""
Generate high-definition network graph visualization of codebase structure.
Uses force-directed spring layout with hierarchical importance sizing.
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


class CodebaseNetworkVisualizer:
    def __init__(self, analysis_path: Path):
        self.analysis_path = analysis_path
        self.G = nx.DiGraph()
        self.node_sizes = {}
        self.node_colors = {}
        self.edge_weights = {}
        self.labels = {}
        
        # Color scheme
        self.colors = {
            'crate_root': '#FF6B6B',      # Red for crate roots
            'module': '#4ECDC4',          # Teal for modules
            'public_function': '#45B7D1', # Blue for public functions
            'private_function': '#96CEB4', # Green for private functions
            'struct': '#DDA0DD',          # Plum for structs
            'trait': '#FFB347',           # Orange for traits
            'enum': '#98D8C8',            # Mint for enums
            'file': '#F7DC6F',            # Yellow for files
        }
        
    def load_analysis(self):
        """Load the codebase analysis data and QoQ manifest"""
        # Primary: Load QoQ manifest
        qoq_data = {}
        qoq_path = Path('qoq.manifest.json')
        if qoq_path.exists():
            with open(qoq_path, 'r') as f:
                qoq_data = json.load(f)
        
        # Secondary: Load codebase analysis if exists
        codebase_data = {}
        try:
            with open(self.analysis_path / 'codebase_analysis.json', 'r') as f:
                codebase_data = json.load(f)
        except:
            pass
            
        # Merge data - use codebase structure but update with QoQ info
        if qoq_data and not codebase_data:
            # Convert QoQ to codebase format
            codebase_data = self._convert_qoq_to_codebase(qoq_data)
        elif qoq_data and codebase_data:
            # Enhance codebase with QoQ
            self._enhance_with_qoq(codebase_data, qoq_data)
            
        return codebase_data
    
    def _convert_qoq_to_codebase(self, qoq_data):
        """Convert QoQ manifest to codebase analysis format"""
        result = {
            'functions': {},
            'exports': {},
            'imports': {},
            'call_graph': {'edges': []},
            'file_tree': {}
        }
        
        # Extract files and symbols
        for item in qoq_data.get('tree', []):
            if item['id'].startswith('file:'):
                file_path = item['id'][5:]
                result['functions'][file_path] = []
                result['exports'][file_path] = []
                
        # Extract symbols
        for symbol in qoq_data.get('symbols', []):
            file_path = symbol.get('file', '')
            if not file_path:
                continue
                
            export = symbol.get('export', '')
            if 'pub fn' in export:
                name = export.replace('pub fn', '').strip().split('(')[0]
                result['functions'].setdefault(file_path, []).append({
                    'name': name,
                    'visibility': 'public',
                    'async': 'async' in export
                })
            elif 'pub struct' in export:
                name = export.replace('pub struct', '').strip()
                result['exports'].setdefault(file_path, []).append({
                    'name': name,
                    'type': 'struct',
                    'visibility': 'public'
                })
            elif 'pub trait' in export:
                name = export.replace('pub trait', '').strip()
                result['exports'].setdefault(file_path, []).append({
                    'name': name,
                    'type': 'trait',
                    'visibility': 'public'
                })
                
        # Convert flows to edges
        for flow in qoq_data.get('flows', []):
            result['call_graph']['edges'].append({
                'from': flow.get('from', ''),
                'to': flow.get('to', '')
            })
            
        return result
    
    def _enhance_with_qoq(self, codebase_data, qoq_data):
        """Enhance codebase data with QoQ information"""
        # Add any missing files from QoQ
        for item in qoq_data.get('tree', []):
            if item['id'].startswith('file:'):
                file_path = item['id'][5:]
                if file_path not in codebase_data['functions']:
                    codebase_data['functions'][file_path] = []
                if file_path not in codebase_data['exports']:
                    codebase_data['exports'][file_path] = []
            
    def build_graph(self, data: Dict):
        """Build the network graph from analysis data"""
        # Add file nodes
        for file_path in data['functions']:
            file_node = self._get_file_node(file_path)
            self.G.add_node(file_node, type='file', path=file_path)
            self.labels[file_node] = Path(file_path).stem
            
            # Add module hierarchy
            self._add_module_hierarchy(file_path)
            
        # Add function nodes and connections
        for file_path, functions in data['functions'].items():
            file_node = self._get_file_node(file_path)
            
            for func in functions:
                func_id = f"{file_path}::{func['name']}"
                func_type = 'public_function' if func.get('visibility') == 'public' else 'private_function'
                
                self.G.add_node(
                    func_id, 
                    type=func_type,
                    name=func['name'],
                    is_async=func.get('async', False),
                    file=file_path
                )
                self.labels[func_id] = func['name']
                
                # Connect function to its file
                self.G.add_edge(file_node, func_id, type='contains')
                
        # Add export nodes
        for file_path, exports in data['exports'].items():
            file_node = self._get_file_node(file_path)
            
            for export in exports:
                export_id = f"{file_path}::{export['name']}"
                export_type = export['type']  # struct, enum, trait, class
                
                # Special handling for new feature components
                if 'websocket' in file_path.lower() and 'Transport' in export['name']:
                    export_type = 'websocket'
                elif 'qoq' in export['name'].lower():
                    export_type = 'qoq_tool'
                elif 'github' in file_path.lower() and 'auth' in file_path.lower():
                    export_type = 'github_auth'
                elif 'wasm' in file_path.lower():
                    export_type = 'wasm_module'
                elif 'hosted' in export['name'].lower() and 'ai' in export['name'].lower():
                    export_type = 'hosted_ai'
                
                self.G.add_node(
                    export_id,
                    type=export_type,
                    name=export['name'],
                    visibility=export.get('visibility', 'public'),
                    file=file_path
                )
                self.labels[export_id] = export['name']
                
                # Connect export to its file
                self.G.add_edge(file_node, export_id, type='defines')
                
        # Add call edges from the call graph
        if 'call_graph' in data and 'edges' in data['call_graph']:
            for edge in data['call_graph']['edges']:
                if edge['from'] in self.G.nodes and edge['to'] in self.G.nodes:
                    self.G.add_edge(edge['from'], edge['to'], type='calls')
                    
        # Add import relationships
        for file_path, imports in data.get('imports', {}).items():
            file_node = self._get_file_node(file_path)
            
            for imp in imports:
                # Try to find the imported item in the graph
                for node in self.G.nodes:
                    if node.endswith(f"::{imp.split('::')[-1]}"):
                        self.G.add_edge(file_node, node, type='imports')
                        break
                        
    def _get_file_node(self, file_path: str) -> str:
        """Get consistent file node identifier"""
        return f"file::{file_path}"
        
    def _add_module_hierarchy(self, file_path: str):
        """Add module hierarchy nodes"""
        parts = Path(file_path).parts
        
        # Add crate root if it's a crate
        if len(parts) > 1 and parts[0] == 'crates':
            crate_name = parts[1]
            crate_node = f"crate::{crate_name}"
            
            if crate_node not in self.G:
                self.G.add_node(crate_node, type='crate_root', name=crate_name)
                self.labels[crate_node] = f"📦 {crate_name}"
                
            # Connect file to crate
            file_node = self._get_file_node(file_path)
            self.G.add_edge(crate_node, file_node, type='contains')
            
    def calculate_importance(self):
        """Calculate node importance based on multiple factors"""
        # Calculate different centrality measures
        in_degree = dict(self.G.in_degree())
        out_degree = dict(self.G.out_degree())
        total_degree = {node: in_degree[node] + out_degree[node] for node in self.G.nodes}
        
        try:
            betweenness = nx.betweenness_centrality(self.G)
            pagerank = nx.pagerank(self.G, max_iter=100)
        except:
            # Fallback for disconnected graphs
            betweenness = {node: 0.1 for node in self.G.nodes}
            pagerank = {node: 0.1 for node in self.G.nodes}
            
        # Normalize and combine metrics
        max_in = max(in_degree.values()) if in_degree else 1
        max_out = max(out_degree.values()) if out_degree else 1
        max_total = max(total_degree.values()) if total_degree else 1
        max_between = max(betweenness.values()) if betweenness else 1
        max_pagerank = max(pagerank.values()) if pagerank else 1
        
        # Debug: print top connected nodes
        top_nodes = sorted(total_degree.items(), key=lambda x: x[1], reverse=True)[:15]
        print(f"Top 15 most connected nodes:")
        for node_id, degree in top_nodes:
            node_name = self.labels.get(node_id, node_id)
            node_type = self.G.nodes[node_id].get('type', 'unknown')
            print(f"  {node_name} ({node_type}): {degree} connections")
            
        # Look for specific nodes like inference
        for node_id in self.G.nodes:
            if 'inference' in node_id.lower() or 'inference' in self.labels.get(node_id, '').lower():
                print(f"\nFound inference node: {node_id}")
                print(f"  Label: {self.labels.get(node_id, 'N/A')}")
                print(f"  Connections: {total_degree.get(node_id, 0)}")
                print(f"  Type: {self.G.nodes[node_id].get('type', 'unknown')}")
        
        for node in self.G.nodes:
            node_data = self.G.nodes[node]
            
            # Base size by node type (updated for new features)
            base_size = {
                'crate_root': 3000,
                'file': 1500,
                'module': 1200,
                'public_function': 1000,  # Increased base size for public functions
                'private_function': 600,   # Slightly increased for private functions
                'struct': 1200,
                'trait': 1400,
                'enum': 1000,
                'websocket': 2000,  # WebSocket components
                'qoq_tool': 1800,   # QoQ tools
                'github_auth': 1600, # GitHub OAuth
                'wasm_module': 1700, # WASM components
                'hosted_ai': 1900,   # HostedAI components
            }.get(node_data.get('type', 'default'), 800)
            
            # Calculate importance score with higher weight on total degree
            importance = (
                0.4 * (total_degree[node] / max_total) +  # Increased weight on total connections
                0.15 * (in_degree[node] / max_in) +
                0.15 * (out_degree[node] / max_out) +
                0.2 * (betweenness[node] / max_between) +
                0.1 * (pagerank[node] / max_pagerank)
            )
            
            # Scale size based on importance with a wider range
            # Min multiplier: 0.3, Max multiplier: 3.0 for more variation
            self.node_sizes[node] = base_size * (0.3 + importance * 2.7)
            
            # Special handling for highly connected nodes
            # If a node has more than 10 connections, ensure minimum size
            if total_degree[node] > 10:
                min_size = base_size * 1.5
                self.node_sizes[node] = max(self.node_sizes[node], min_size)
                
            # Special handling for important API functions (tools, handlers)
            node_label = self.labels.get(node, '')
            if any(keyword in node_label.lower() for keyword in ['tool', 'handler', 'orchestrat', 'classify', 'inference', 'process', 'execute']):
                # Boost size for important API functions
                self.node_sizes[node] *= 1.3
                
            # Ensure constructor functions don't dominate
            if node_label == 'new' and self.node_sizes[node] > 3000:
                self.node_sizes[node] = 3000  # Cap constructor size
            
            # Set color
            self.node_colors[node] = self.colors.get(
                node_data.get('type', 'default'), 
                '#CCCCCC'
            )
            
    def create_visualization(self, output_path: Path, layout_type: str = 'controlled'):
        """Create the high-definition network visualization"""
        # Create figure with high DPI
        plt.figure(figsize=(24, 18), dpi=300)
        ax = plt.gca()
        ax.set_facecolor('#F5F5F5')
        
        # Calculate layout with force-directed algorithm
        print(f"Calculating {layout_type} layout...")
        
        if layout_type == 'self-organized':
            # Multi-layer radial layout with improved spacing and clarity
            
            # Separate nodes by type for strategic positioning
            private_function_nodes = [n for n, d in self.G.nodes(data=True) 
                                    if d.get('type') in ['private_function', 'private']]
            public_function_nodes = [n for n, d in self.G.nodes(data=True) 
                                   if d.get('type') == 'public_function']
            
            # Further categorize other nodes
            crate_nodes = [n for n, d in self.G.nodes(data=True) if d.get('type') == 'crate_root']
            file_nodes = [n for n, d in self.G.nodes(data=True) if d.get('type') == 'file']
            struct_nodes = [n for n, d in self.G.nodes(data=True) if d.get('type') == 'struct']
            trait_nodes = [n for n, d in self.G.nodes(data=True) if d.get('type') == 'trait']
            enum_nodes = [n for n, d in self.G.nodes(data=True) if d.get('type') == 'enum']
            
            # Calculate node degrees for importance-based positioning
            node_degrees = dict(self.G.degree())
            
            pos = {}
            
            # Layer 1 (innermost): High-degree hub nodes (crates and important files)
            hub_nodes = crate_nodes + [n for n in file_nodes if node_degrees.get(n, 0) > 10]
            if hub_nodes:
                angle_step = 2 * math.pi / len(hub_nodes)
                radius = 4.0
                for i, node in enumerate(hub_nodes):
                    angle = i * angle_step
                    pos[node] = np.array([radius * math.cos(angle), radius * math.sin(angle)])
            
            # Layer 2: Structs, Traits, Enums in a ring
            architectural_nodes = struct_nodes + trait_nodes + enum_nodes
            if architectural_nodes:
                # Sort by degree to spread important ones
                architectural_nodes.sort(key=lambda n: node_degrees.get(n, 0), reverse=True)
                angle_step = 2 * math.pi / len(architectural_nodes)
                radius = 8.0
                for i, node in enumerate(architectural_nodes):
                    angle = i * angle_step + math.pi / len(architectural_nodes)  # Offset for better spacing
                    pos[node] = np.array([radius * math.cos(angle), radius * math.sin(angle)])
            
            # Layer 3: Less connected files
            other_files = [n for n in file_nodes if n not in hub_nodes]
            if other_files:
                angle_step = 2 * math.pi / len(other_files)
                radius = 11.0
                for i, node in enumerate(other_files):
                    angle = i * angle_step
                    pos[node] = np.array([radius * math.cos(angle), radius * math.sin(angle)])
            
            # Layer 4: Public functions in arcs by file
            public_by_file = defaultdict(list)
            for node in public_function_nodes:
                file_path = node.split('::')[0] if '::' in node else 'unknown'
                public_by_file[file_path].append(node)
            
            # Position public functions in upper hemisphere
            arc_start = math.pi * 0.25  # 45 degrees
            arc_end = math.pi * 0.75    # 135 degrees
            file_angle_step = (arc_end - arc_start) / max(len(public_by_file), 1)
            
            for idx, (file_path, nodes) in enumerate(public_by_file.items()):
                base_angle = arc_start + idx * file_angle_step
                base_radius = 15.0
                
                if len(nodes) > 1:
                    # Spread nodes in a small arc around the file position
                    node_arc = 0.15  # 15% of the file's allocated arc
                    for i, node in enumerate(nodes):
                        angle_offset = (i - len(nodes)/2) * node_arc / len(nodes)
                        angle = base_angle + angle_offset
                        # Vary radius slightly for visual interest
                        r = base_radius + (i % 3) * 0.5
                        pos[node] = np.array([r * math.cos(angle), r * math.sin(angle)])
                else:
                    pos[nodes[0]] = np.array([base_radius * math.cos(base_angle), 
                                              base_radius * math.sin(base_angle)])
            
            # Layer 5: Private functions in lower hemisphere
            private_by_file = defaultdict(list)
            for node in private_function_nodes:
                file_path = node.split('::')[0] if '::' in node else 'unknown'
                private_by_file[file_path].append(node)
            
            # Position private functions in lower hemisphere
            arc_start = math.pi * 1.25  # 225 degrees
            arc_end = math.pi * 1.75    # 315 degrees
            file_angle_step = (arc_end - arc_start) / max(len(private_by_file), 1)
            
            for idx, (file_path, nodes) in enumerate(private_by_file.items()):
                base_angle = arc_start + idx * file_angle_step
                base_radius = 15.0
                
                if len(nodes) > 1:
                    # Spread nodes in a small arc
                    node_arc = 0.15
                    for i, node in enumerate(nodes):
                        angle_offset = (i - len(nodes)/2) * node_arc / len(nodes)
                        angle = base_angle + angle_offset
                        r = base_radius + (i % 3) * 0.5
                        pos[node] = np.array([r * math.cos(angle), r * math.sin(angle)])
                else:
                    pos[nodes[0]] = np.array([base_radius * math.cos(base_angle), 
                                              base_radius * math.sin(base_angle)])
            
            # Apply force-directed refinement to improve local spacing
            # while maintaining the overall radial structure
            for _ in range(20):
                for node in pos:
                    # Calculate repulsive forces from nearby nodes
                    force = np.array([0.0, 0.0])
                    node_radius = np.linalg.norm(pos[node])
                    
                    for other in pos:
                        if node != other:
                            delta = pos[node] - pos[other]
                            dist = np.linalg.norm(delta)
                            if dist > 0 and dist < 3.0:  # Only repel nearby nodes
                                # Stronger repulsion for nodes on same layer
                                other_radius = np.linalg.norm(pos[other])
                                if abs(node_radius - other_radius) < 2.0:
                                    force += (delta / dist) * (1.0 / dist)
                                else:
                                    force += (delta / dist) * (0.5 / dist)
                    
                    # Apply force with damping, maintaining radial structure
                    if np.linalg.norm(force) > 0:
                        # Project force to maintain radius
                        radial_dir = pos[node] / node_radius if node_radius > 0 else np.array([1, 0])
                        tangential_force = force - np.dot(force, radial_dir) * radial_dir
                        pos[node] += tangential_force * 0.1
            
            # Ensure all nodes have positions (fallback for any missed nodes)
            for node in self.G.nodes:
                if node not in pos:
                    # Place missed nodes at outer edge
                    angle = np.random.random() * 2 * math.pi
                    pos[node] = np.array([18 * math.cos(angle), 18 * math.sin(angle)])
            
        else:  # controlled layout
            # Categorize nodes by connectivity and type
            node_degrees = dict(self.G.degree())
            avg_degree = sum(node_degrees.values()) / len(node_degrees)
            
            # Identify highly connected nodes (hubs)
            hub_nodes = [n for n, d in node_degrees.items() if d > avg_degree * 1.5]
            
            # Adjust edge weights based on node types and connectivity
            for u, v in self.G.edges():
                u_data = self.G.nodes[u]
                v_data = self.G.nodes[v]
                u_private = u_data.get('type') in ['private_function', 'private']
                v_private = v_data.get('type') in ['private_function', 'private']
                
                # Base weight
                weight = 1.0
                
                if u_private and v_private:
                    # Reduce weight for private-to-private connections
                    weight = 0.3
                
                # Reduce weight for connections between highly connected nodes
                # This helps spread out dense clusters
                if u in hub_nodes and v in hub_nodes:
                    weight *= 0.5
                
                # Increase weight for file-to-crate connections to maintain hierarchy
                if (u_data.get('type') == 'crate_root' and v_data.get('type') == 'file') or \
                   (v_data.get('type') == 'crate_root' and u_data.get('type') == 'file'):
                    weight *= 1.5
                    
                self.G[u][v]['layout_weight'] = weight
            
            # Identify node categories for intelligent spacing
            trait_nodes = [n for n, d in self.G.nodes(data=True) if d.get('type') == 'trait']
            file_nodes = [n for n, d in self.G.nodes(data=True) if d.get('type') == 'file']
            crate_nodes = [n for n, d in self.G.nodes(data=True) if d.get('type') == 'crate_root']
            
            # Use spring layout with variable k based on node types
            base_k = 2.5 / math.sqrt(self.G.number_of_nodes())  # Slightly reduced for tighter overall layout
            
            # First pass: rough layout with strong repulsion
            # Use slightly perturbed circular initial positions for organic feel
            initial_pos = {}
            nodes_list = list(self.G.nodes())
            n_nodes = len(nodes_list)
            for i, node in enumerate(nodes_list):
                angle = 2 * math.pi * i / n_nodes
                # Add small random perturbation for natural asymmetry
                r = 5 + np.random.normal(0, 0.5)
                angle_offset = np.random.normal(0, 0.1)
                initial_pos[node] = np.array([
                    r * math.cos(angle + angle_offset), 
                    r * math.sin(angle + angle_offset)
                ])
            
            pos = nx.spring_layout(
                self.G,
                pos=initial_pos,  # Use perturbed circular initial positions
                k=base_k * 1.5,  # Increased initial repulsion
                iterations=50,
                weight='layout_weight',
                scale=10,
                seed=42
            )
            
            # Second pass: refine with adaptive repulsion
            # This creates better spacing between different node types
            for i in range(30):
                # Calculate forces with variable repulsion
                for n1 in self.G.nodes():
                    if n1 not in pos:
                        continue
                        
                    force = np.array([0.0, 0.0])
                    
                    for n2 in self.G.nodes():
                        if n1 == n2 or n2 not in pos:
                            continue
                        
                        # Vector from n2 to n1
                        delta = pos[n1] - pos[n2]
                        distance = np.linalg.norm(delta)
                        
                        if distance > 0:
                            # Determine repulsion strength
                            k = base_k
                            
                            # Increase repulsion for certain node type combinations
                            n1_type = self.G.nodes[n1].get('type')
                            n2_type = self.G.nodes[n2].get('type')
                            
                            # Strong repulsion between traits
                            if n1_type == 'trait' and n2_type == 'trait':
                                k *= 3.0
                            # Medium repulsion between files
                            elif n1_type == 'file' and n2_type == 'file':
                                k *= 1.8
                            # Extra repulsion for hub nodes to spread clusters
                            elif n1 in hub_nodes or n2 in hub_nodes:
                                k *= 2.0
                            
                            # Apply repulsive force
                            force += (delta / distance) * (k**2 / distance)
                    
                    # Apply attractive forces from edges (bidirectional)
                    for neighbor in self.G.neighbors(n1):
                        if neighbor in pos:
                            delta = pos[neighbor] - pos[n1]
                            distance = np.linalg.norm(delta)
                            if distance > 0:
                                weight = self.G[n1][neighbor].get('layout_weight', 1.0)
                                # Use square root of distance for more balanced attraction
                                force += (delta / distance) * math.sqrt(distance) * weight * 0.05
                    
                    # Update position with damping
                    pos[n1] += force * 0.05
            
            # Final pass: normalize positions to desired scale
            positions = np.array(list(pos.values()))
            
            # Gently shift center to control extreme drift but keep natural asymmetry
            center = positions.mean(axis=0)
            # Only partially center - keep 30% of the natural drift
            positions -= center * 0.7
            
            # Find the maximum extent in any direction
            max_extent = np.max([np.abs(positions[:, 0]).max(), np.abs(positions[:, 1]).max()])
            
            # Scale to fit within desired bounds
            if max_extent > 0:
                positions = positions / max_extent * 9  # Slightly smaller to ensure fit
            
            # Add a subtle overall shift for organic feel
            drift = np.array([0.5, 0.3])  # Small drift to break perfect symmetry
            
            # Update positions
            for i, node in enumerate(pos.keys()):
                pos[node] = positions[i] + drift
        
        # Draw edges with different styles
        edge_styles = {
            'contains': {'style': 'solid', 'width': 2.0, 'alpha': 0.3, 'color': '#666666'},
            'calls': {'style': 'solid', 'width': 1.5, 'alpha': 0.6, 'color': '#FF6B6B'},
            'imports': {'style': 'dashed', 'width': 1.0, 'alpha': 0.4, 'color': '#4ECDC4'},
            'defines': {'style': 'dotted', 'width': 1.5, 'alpha': 0.4, 'color': '#45B7D1'},
        }
        
        for edge_type, style in edge_styles.items():
            edges = [(u, v) for u, v, d in self.G.edges(data=True) if d.get('type') == edge_type]
            if edges:
                # Adjust alpha and width based on edge characteristics
                edge_alphas = []
                edge_widths = []
                for u, v in edges:
                    u_private = self.G.nodes[u].get('type') in ['private_function', 'private']
                    v_private = self.G.nodes[v].get('type') in ['private_function', 'private']
                    
                    # Calculate edge length for distance-based fading
                    if u in pos and v in pos:
                        edge_length = np.linalg.norm(pos[u] - pos[v])
                    else:
                        edge_length = 1.0
                    
                    # Base adjustments
                    alpha = style['alpha']
                    width = style['width']
                    
                    # Private-to-private edges are much less prominent
                    if u_private and v_private:
                        alpha *= 0.3
                        width *= 0.5
                    
                    # Fade long edges more (distance-based opacity)
                    if edge_length > 10:
                        alpha *= 0.5
                    elif edge_length > 15:
                        alpha *= 0.3
                    
                    # For self-organized layout, further reduce edge prominence
                    if layout_type == 'self-organized':
                        alpha *= 0.7
                        
                    edge_alphas.append(alpha)
                    edge_widths.append(width)
                
                nx.draw_networkx_edges(
                    self.G, pos,
                    edgelist=edges,
                    style=style['style'],
                    width=edge_widths,
                    alpha=edge_alphas,
                    edge_color=style['color'],
                    arrows=True,
                    arrowsize=8 if layout_type == 'self-organized' else 10,
                    node_size=[self.node_sizes[node] for node in self.G.nodes],
                    ax=ax
                )
                
        # Draw nodes
        for node_type in ['crate_root', 'file', 'struct', 'trait', 'enum', 'public_function', 'private_function']:
            nodes = [n for n, d in self.G.nodes(data=True) if d.get('type') == node_type]
            if nodes:
                node_colors = [self.node_colors[n] for n in nodes]
                node_sizes = [self.node_sizes[n] for n in nodes]
                
                # Add white border for better visibility
                nx.draw_networkx_nodes(
                    self.G, pos,
                    nodelist=nodes,
                    node_color='white',
                    node_size=[s * 1.1 for s in node_sizes],
                    ax=ax
                )
                
                # Draw actual nodes
                nx.draw_networkx_nodes(
                    self.G, pos,
                    nodelist=nodes,
                    node_color=node_colors,
                    node_size=node_sizes,
                    ax=ax
                )
                
        # Draw labels with intelligent selection
        labels_to_draw = {}
        
        if layout_type == 'self-organized':
            # For radial layout, be more selective with labels
            node_degrees = dict(self.G.degree())
            
            for node, label in self.labels.items():
                node_data = self.G.nodes[node]
                node_type = node_data.get('type')
                
                # Always show crate roots
                if node_type == 'crate_root':
                    labels_to_draw[node] = label
                # Show high-degree nodes
                elif node_degrees.get(node, 0) > 15:
                    labels_to_draw[node] = label
                # Show important architectural elements
                elif node_type in ['trait', 'struct'] and self.node_sizes[node] > 1500:
                    labels_to_draw[node] = label
                # Show files only if they're hubs
                elif node_type == 'file' and node_degrees.get(node, 0) > 10:
                    labels_to_draw[node] = Path(label).name
                # Show only the most connected functions
                elif node_type in ['public_function', 'private_function'] and node_degrees.get(node, 0) > 20:
                    labels_to_draw[node] = label
                    
        else:
            # Original labeling for controlled layout
            for node, label in self.labels.items():
                node_data = self.G.nodes[node]
                if (node_data.get('type') in ['crate_root', 'file', 'struct', 'trait', 'public_function'] or 
                    self.node_sizes[node] > 1200):
                    if node_data.get('type') == 'file':
                        label = Path(label).name
                    labels_to_draw[node] = label
                
        nx.draw_networkx_labels(
            self.G, pos,
            labels=labels_to_draw,
            font_size=8,
            font_weight='bold',
            ax=ax
        )
        
        # Create legend
        legend_elements = [
            mpatches.Patch(color=self.colors['crate_root'], label='Crate'),
            mpatches.Patch(color=self.colors['file'], label='File'),
            mpatches.Patch(color=self.colors['struct'], label='Struct'),
            mpatches.Patch(color=self.colors['trait'], label='Trait'),
            mpatches.Patch(color=self.colors['enum'], label='Enum'),
            mpatches.Patch(color=self.colors['public_function'], label='Public Function'),
            mpatches.Patch(color=self.colors['private_function'], label='Private Function'),
        ]
        
        edge_legend = [
            plt.Line2D([0], [0], color='#666666', linewidth=2, label='Contains'),
            plt.Line2D([0], [0], color='#FF6B6B', linewidth=1.5, label='Calls'),
            plt.Line2D([0], [0], color='#4ECDC4', linewidth=1, linestyle='--', label='Imports'),
            plt.Line2D([0], [0], color='#45B7D1', linewidth=1.5, linestyle=':', label='Defines'),
        ]
        
        # Add legends
        legend1 = ax.legend(
            handles=legend_elements,
            loc='upper left',
            title='Node Types',
            fontsize=10,
            title_fontsize=12
        )
        
        legend2 = ax.legend(
            handles=edge_legend,
            loc='upper right',
            title='Edge Types',
            fontsize=10,
            title_fontsize=12
        )
        
        # Add the first legend back
        ax.add_artist(legend1)
        
        # Set title
        title_suffix = " (Self-Organized)" if layout_type == 'self-organized' else ""
        plt.title(
            f'Homeskillet Codebase Network Graph{title_suffix}\nNode size reflects importance (centrality + connections)',
            fontsize=20,
            fontweight='bold',
            pad=20
        )
        
        # Draw visual guides for self-organized radial layout
        if layout_type == 'self-organized':
            # Draw concentric circles to indicate layers
            layer_alpha = 0.1
            layer_color = '#CCCCCC'
            
            # Layer circles
            for radius in [4, 8, 11, 15]:
                circle = plt.Circle((0, 0), radius, fill=False, 
                                  color=layer_color, alpha=layer_alpha, 
                                  linestyle=':', linewidth=1, zorder=0)
                ax.add_artist(circle)
            
            # Add layer labels with subtle positioning
            ax.text(4.5, 0, 'Core\nHubs', ha='left', va='center', fontsize=10, 
                   alpha=0.4, style='italic')
            ax.text(8.5, 0, 'Architecture\n(Structs, Traits)', ha='left', va='center', fontsize=10, 
                   alpha=0.4, style='italic')
            ax.text(11.5, 0, 'Files', ha='left', va='center', fontsize=10, 
                   alpha=0.4, style='italic')
            
            # Add arc labels for function areas
            ax.text(0, 16, 'Public Functions', ha='center', va='bottom', fontsize=14, 
                   weight='bold', alpha=0.6)
            ax.text(0, -16, 'Private Functions', ha='center', va='top', fontsize=14, 
                   weight='bold', alpha=0.6)
            
            # Draw subtle arc guides for function areas
            # Upper arc for public functions
            upper_arc = mpatches.Arc((0, 0), 30, 30, angle=0, 
                                    theta1=45, theta2=135, 
                                    color='#4ECDC4', alpha=0.2, 
                                    linewidth=3, zorder=0)
            ax.add_patch(upper_arc)
            
            # Lower arc for private functions
            lower_arc = mpatches.Arc((0, 0), 30, 30, angle=0, 
                                    theta1=225, theta2=315, 
                                    color='#96CEB4', alpha=0.2, 
                                    linewidth=3, zorder=0)
            ax.add_patch(lower_arc)
        
        # Remove axes
        ax.set_axis_off()
        
        # Add statistics text
        stats_text = (
            f"Nodes: {self.G.number_of_nodes()} | "
            f"Edges: {self.G.number_of_edges()} | "
            f"Components: {nx.number_weakly_connected_components(self.G)}"
        )
        plt.figtext(0.5, 0.02, stats_text, ha='center', fontsize=12, style='italic')
        
        # Save with high quality
        plt.tight_layout()
        plt.savefig(
            output_path,
            dpi=300,
            bbox_inches='tight',
            facecolor='#F5F5F5',
            edgecolor='none'
        )
        plt.close()
        
        print(f"✅ Network graph saved to {output_path}")
        
    def generate_supplementary_visualizations(self, analysis_dir: Path):
        """Generate additional visualization perspectives"""
        # 1. Crate-level overview
        self._generate_crate_overview(analysis_dir / 'crate_overview.png')
        
        # 2. Call hierarchy
        self._generate_call_hierarchy(analysis_dir / 'call_hierarchy.png')
        
        # 3. Crate story spoke diagram
        self._generate_crate_story_diagram(analysis_dir / 'crate_story_diagram.png')
        
    def _generate_crate_overview(self, output_path: Path):
        """Generate simplified crate-level view"""
        # Create subgraph with only crates and files
        crate_graph = nx.DiGraph()
        
        for node, data in self.G.nodes(data=True):
            if data.get('type') in ['crate_root', 'file']:
                crate_graph.add_node(node, **data)
                
        for u, v, data in self.G.edges(data=True):
            if u in crate_graph and v in crate_graph:
                crate_graph.add_edge(u, v, **data)
                
        # Visualize
        plt.figure(figsize=(16, 12), dpi=200)
        pos = nx.spring_layout(crate_graph, k=2, iterations=50)
        
        # Draw by type
        crates = [n for n, d in crate_graph.nodes(data=True) if d.get('type') == 'crate_root']
        files = [n for n, d in crate_graph.nodes(data=True) if d.get('type') == 'file']
        
        nx.draw_networkx_nodes(crate_graph, pos, nodelist=crates, 
                              node_color=self.colors['crate_root'], 
                              node_size=3000, alpha=0.9)
        nx.draw_networkx_nodes(crate_graph, pos, nodelist=files, 
                              node_color=self.colors['file'], 
                              node_size=1000, alpha=0.7)
        
        nx.draw_networkx_edges(crate_graph, pos, alpha=0.5, arrows=True)
        
        # Labels
        labels = {n: self.labels.get(n, n) for n in crate_graph.nodes}
        nx.draw_networkx_labels(crate_graph, pos, labels, font_size=10)
        
        plt.title('Crate and File Structure Overview', fontsize=16, fontweight='bold')
        plt.axis('off')
        plt.tight_layout()
        plt.savefig(output_path, dpi=200, bbox_inches='tight', facecolor='white')
        plt.close()
        
        print(f"✅ Crate overview saved to {output_path}")
        
    def _generate_call_hierarchy(self, output_path: Path):
        """Generate call hierarchy visualization"""
        # Create subgraph with only function calls
        call_graph = nx.DiGraph()
        
        for node, data in self.G.nodes(data=True):
            if 'function' in data.get('type', ''):
                call_graph.add_node(node, **data)
                
        for u, v, data in self.G.edges(data=True):
            if data.get('type') == 'calls' and u in call_graph and v in call_graph:
                call_graph.add_edge(u, v, **data)
                
        if not call_graph.nodes:
            return
            
        # Visualize with hierarchical layout
        plt.figure(figsize=(20, 16), dpi=200)
        
        # Try hierarchical layout
        try:
            pos = nx.nx_agraph.graphviz_layout(call_graph, prog='dot')
        except:
            # Fallback to spring layout
            pos = nx.spring_layout(call_graph, k=3, iterations=50)
            
        # Draw nodes by visibility
        public_funcs = [n for n, d in call_graph.nodes(data=True) if d.get('type') == 'public_function']
        private_funcs = [n for n, d in call_graph.nodes(data=True) if d.get('type') == 'private_function']
        
        nx.draw_networkx_nodes(call_graph, pos, nodelist=public_funcs,
                              node_color=self.colors['public_function'],
                              node_size=1200, alpha=0.9)
        nx.draw_networkx_nodes(call_graph, pos, nodelist=private_funcs,
                              node_color=self.colors['private_function'],
                              node_size=800, alpha=0.7)
                              
        nx.draw_networkx_edges(call_graph, pos, edge_color='#FF6B6B',
                              alpha=0.6, arrows=True, arrowsize=15)
                              
        # Labels
        labels = {n: self.labels.get(n, n) for n in call_graph.nodes}
        nx.draw_networkx_labels(call_graph, pos, labels, font_size=8)
        
        plt.title('Function Call Hierarchy', fontsize=16, fontweight='bold')
        plt.axis('off')
        plt.tight_layout()
        plt.savefig(output_path, dpi=200, bbox_inches='tight', facecolor='white')
        plt.close()
        
        print(f"✅ Call hierarchy saved to {output_path}")
        
    def _generate_crate_story_diagram(self, output_path: Path):
        """Generate crate-centric spoke diagram with data story"""
        # Define the data story - manually configure the narrative flow
        data_story = {
            'orchestrator': {
                'story': 'Request Router',
                'position': (0, 0),  # Center
                'connections': ['engine_pymlx', 'harpoon_bridge', 'service']
            },
            'harpoon_bridge': {
                'story': 'Covenant Builder',
                'position': (0, 6),  # North
                'connections': ['harpoon-core', 'resources', 'mcp_server']
            },
            'engine_pymlx': {
                'story': 'MLX Engine',
                'position': (-6, 0),  # West
                'connections': ['pyffi']
            },
            'service': {
                'story': 'API Gateway',
                'position': (6, 0),  # East
                'connections': ['orchestrator', 'harpoon_bridge']
            },
            'mcp_server': {
                'story': 'MCP Protocol',
                'position': (0, -6),  # South
                'connections': ['resources']
            },
            'resources': {
                'story': 'Knowledge Base',
                'position': (-4, -4),  # Southwest
                'connections': []
            },
            'harpoon-core': {
                'story': 'Fusion Core',
                'position': (4, 4),  # Northeast
                'connections': []
            },
            'pyffi': {
                'story': 'Python Bridge',
                'position': (-4, 4),  # Northwest
                'connections': []
            },
            'wasm_classifier': {
                'story': 'Edge Classifier',
                'position': (4, -4),  # Southeast
                'connections': []
            }
        }
        
        plt.figure(figsize=(20, 20), dpi=200)
        ax = plt.gca()
        ax.set_facecolor('#FAFAFA')
        
        # First, collect all crate nodes and their functions
        crate_functions = defaultdict(list)
        for node, data in self.G.nodes(data=True):
            if data.get('type') == 'public_function':
                # Extract crate name from path
                if '/' in node:
                    parts = node.split('/')
                    if len(parts) > 1 and parts[0] == 'crates':
                        crate_name = parts[1]
                        func_name = node.split('::')[-1] if '::' in node else node
                        crate_functions[crate_name].append((node, func_name))
        
        # Draw each crate with its spoke functions
        for crate_name, story_data in data_story.items():
            center_x, center_y = story_data['position']
            
            # Draw central crate node
            crate_circle = plt.Circle((center_x, center_y), 1.5, 
                                    color='#FF6B6B', alpha=0.8, zorder=3)
            ax.add_artist(crate_circle)
            
            # Add crate label
            ax.text(center_x, center_y, crate_name, 
                   ha='center', va='center', fontsize=12, 
                   weight='bold', color='white', zorder=4)
            
            # Add story label
            ax.text(center_x, center_y - 2.2, story_data['story'], 
                   ha='center', va='center', fontsize=10, 
                   style='italic', alpha=0.7)
            
            # Draw function spokes
            functions = crate_functions.get(crate_name, [])
            if functions:
                # Limit to most important functions (by degree)
                node_degrees = dict(self.G.degree())
                functions.sort(key=lambda x: node_degrees.get(x[0], 0), reverse=True)
                functions = functions[:12]  # Max 12 functions per crate
                
                angle_step = 2 * math.pi / len(functions)
                for i, (func_node, func_name) in enumerate(functions):
                    angle = i * angle_step
                    
                    # Position for function node
                    func_radius = 3.5
                    func_x = center_x + func_radius * math.cos(angle)
                    func_y = center_y + func_radius * math.sin(angle)
                    
                    # Draw spoke line
                    ax.plot([center_x, func_x], [center_y, func_y], 
                           color='#CCCCCC', alpha=0.5, linewidth=1, zorder=1)
                    
                    # Draw function node
                    func_size = min(300 + node_degrees.get(func_node, 0) * 10, 600)
                    ax.scatter(func_x, func_y, s=func_size, 
                             color='#4ECDC4', alpha=0.7, zorder=2)
                    
                    # Add function label (rotated for readability)
                    label_angle = angle * 180 / math.pi
                    if 90 < label_angle < 270:
                        label_angle += 180
                        ha = 'right'
                    else:
                        ha = 'left'
                    
                    ax.text(func_x + 0.3 * math.cos(angle), 
                           func_y + 0.3 * math.sin(angle), 
                           func_name[:15] + '...' if len(func_name) > 15 else func_name,
                           rotation=label_angle if abs(label_angle) > 45 else 0,
                           ha=ha, va='center', fontsize=8, alpha=0.8)
        
        # Draw story connections between crates
        for crate_name, story_data in data_story.items():
            start_x, start_y = story_data['position']
            for connected_crate in story_data['connections']:
                if connected_crate in data_story:
                    end_x, end_y = data_story[connected_crate]['position']
                    
                    # Draw curved connection
                    # Calculate control point for curve
                    mid_x = (start_x + end_x) / 2
                    mid_y = (start_y + end_y) / 2
                    # Offset perpendicular to the line
                    dx = end_y - start_y
                    dy = start_x - end_x
                    length = math.sqrt(dx**2 + dy**2)
                    if length > 0:
                        dx /= length
                        dy /= length
                    ctrl_x = mid_x + dx * 1
                    ctrl_y = mid_y + dy * 1
                    
                    # Create bezier curve
                    t = np.linspace(0, 1, 50)
                    bezier_x = (1-t)**2 * start_x + 2*(1-t)*t * ctrl_x + t**2 * end_x
                    bezier_y = (1-t)**2 * start_y + 2*(1-t)*t * ctrl_y + t**2 * end_y
                    
                    ax.plot(bezier_x, bezier_y, color='#FF6B6B', 
                           alpha=0.4, linewidth=3, zorder=0)
                    
                    # Add arrowhead
                    arrow_pos = 0.7  # Position along curve for arrow
                    arrow_x = (1-arrow_pos)**2 * start_x + 2*(1-arrow_pos)*arrow_pos * ctrl_x + arrow_pos**2 * end_x
                    arrow_y = (1-arrow_pos)**2 * start_y + 2*(1-arrow_pos)*arrow_pos * ctrl_y + arrow_pos**2 * end_y
                    
                    # Calculate arrow direction
                    t_delta = 0.01
                    prev_x = (1-(arrow_pos-t_delta))**2 * start_x + 2*(1-(arrow_pos-t_delta))*(arrow_pos-t_delta) * ctrl_x + (arrow_pos-t_delta)**2 * end_x
                    prev_y = (1-(arrow_pos-t_delta))**2 * start_y + 2*(1-(arrow_pos-t_delta))*(arrow_pos-t_delta) * ctrl_y + (arrow_pos-t_delta)**2 * end_y
                    
                    dx = arrow_x - prev_x
                    dy = arrow_y - prev_y
                    
                    ax.arrow(prev_x, prev_y, dx*0.5, dy*0.5, 
                            head_width=0.3, head_length=0.2, 
                            fc='#FF6B6B', ec='#FF6B6B', alpha=0.6, zorder=1)
        
        # Add title and legend
        ax.text(0, 10, 'Homeskillet Crate Story Diagram', 
               ha='center', va='center', fontsize=24, 
               weight='bold', alpha=0.8)
        
        ax.text(0, 8.5, 'Data Flow and Function Distribution', 
               ha='center', va='center', fontsize=14, 
               style='italic', alpha=0.6)
        
        # Add legend
        legend_elements = [
            plt.scatter([], [], s=400, color='#FF6B6B', alpha=0.8, label='Crate'),
            plt.scatter([], [], s=300, color='#4ECDC4', alpha=0.7, label='Public Function'),
            plt.Line2D([0], [0], color='#FF6B6B', linewidth=3, alpha=0.4, label='Data Flow'),
            plt.Line2D([0], [0], color='#CCCCCC', linewidth=1, alpha=0.5, label='Function Access')
        ]
        ax.legend(handles=legend_elements, loc='upper right', fontsize=10)
        
        # Set axis properties
        ax.set_xlim(-10, 10)
        ax.set_ylim(-10, 10)
        ax.set_aspect('equal')
        ax.axis('off')
        
        plt.tight_layout()
        plt.savefig(output_path, dpi=200, bbox_inches='tight', facecolor='#FAFAFA')
        plt.close()
        
        print(f"✅ Crate story diagram saved to {output_path}")


def main():
    """Generate network visualizations"""
    print("🎨 Generating network graph visualizations...")
    
    # Paths
    project_root = Path.cwd()
    analysis_dir = project_root / 'docs' / 'analysis'
    
    # Check if analysis exists
    if not (analysis_dir / 'codebase_analysis.json').exists():
        print("❌ No analysis found. Running analysis first...")
        import subprocess
        subprocess.run(['python3', 'scripts/analyze_codebase_simple.py'])
        
    # Create visualizer
    visualizer = CodebaseNetworkVisualizer(analysis_dir)
    
    # Load and process data
    data = visualizer.load_analysis()
    visualizer.build_graph(data)
    visualizer.calculate_importance()
    
    # Generate BOTH controlled and self-organized visualizations
    # 1. Controlled layout (with custom forces and constraints)
    output_path_controlled = analysis_dir / 'network_graph.png'
    visualizer.create_visualization(output_path_controlled, layout_type='controlled')
    
    # 2. Self-organized layout (natural positioning)
    output_path_self = analysis_dir / 'network_graph_self_organized.png'
    visualizer.create_visualization(output_path_self, layout_type='self-organized')
    
    # Generate supplementary visualizations
    visualizer.generate_supplementary_visualizations(analysis_dir)
    
    # Update the README to include both graphs
    readme_path = analysis_dir / 'README.md'
    with open(readme_path, 'r') as f:
        content = f.read()
        
    # Update or add the visualization section
    viz_section = """
## Network Visualization

### Full Network Graph (Controlled Layout)
![Network Graph](network_graph.png)

The network graph with controlled force-directed layout optimized for readability.

### Full Network Graph (Self-Organized)
![Network Graph Self-Organized](network_graph_self_organized.png)

The same network with natural self-organization, allowing nodes to find their equilibrium positions.

### Graph Features:
- **Node Size**: Reflects importance (centrality + edge count)
- **Node Color**: Indicates component type
- **Edge Style**: Shows relationship type

### Crate Structure
![Crate Overview](crate_overview.png)

Simplified view showing crate and file organization.

### Call Hierarchy
![Call Hierarchy](call_hierarchy.png)

Function-to-function call relationships.

### Crate Story Diagram
![Crate Story Diagram](crate_story_diagram.png)

Narrative data flow between crates with their public function spokes.
"""
    
    # Replace existing section or add new one
    if '## Network Visualization' in content:
        # Find and replace the entire section
        start = content.find('## Network Visualization')
        end = content.find('\n## ', start + 1)
        if end == -1:
            # It's the last section
            content = content[:start] + viz_section
        else:
            content = content[:start] + viz_section + '\n' + content[end:]
    else:
        # Insert before the Functions section
        if '## Functions by File' in content:
            parts = content.split('## Functions by File')
            content = parts[0] + viz_section + '\n## Functions by File' + parts[1]
        else:
            content += '\n' + viz_section
            
    with open(readme_path, 'w') as f:
        f.write(content)
            
    print("✅ Network graph generation complete!")
    print(f"📊 Controlled layout: {output_path_controlled}")
    print(f"📊 Self-organized layout: {output_path_self}")
    

if __name__ == "__main__":
    main()