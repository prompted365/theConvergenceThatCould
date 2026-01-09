#!/usr/bin/env python3
"""
Ubiquity Knowledge Graph Pipe
==============================
Advanced Screenpipe integration that builds a knowledge graph from your actual work.
This pipe understands WHAT you're working on, not just which files you touch.

Inspired by Screenpipe's Obsidian pipe but focused on semantic understanding.
"""

import os
import json
import asyncio
import aiohttp
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Dict, List, Optional, Set, Tuple
import hashlib
import re
from collections import defaultdict
import networkx as nx
import numpy as np

class UbiquityKnowledgeGraphPipe:
    """
    Builds a living knowledge graph from your screen activity.
    Understands relationships between files, concepts, and work patterns.
    """
    
    def __init__(self, workspace_root: str):
        self.workspace_root = Path(workspace_root).resolve()
        self.graph_path = self.workspace_root / '.ubiquity' / 'knowledge_graph.json'
        
        # Initialize or load graph
        self.graph = self._load_or_create_graph()
        
        # Ollama config for Qwen
        self.ollama_host = "http://localhost:11434"
        self.model = "qwen:30b-a3b"
        
        # Screenpipe API config
        self.screenpipe_host = "http://localhost:3030"
        
        # Context understanding parameters
        self.min_context_length = 100  # Minimum text length to analyze
        self.context_window_minutes = 15  # How far back to look for context
        
        # Graph update tracking
        self.pending_edges = []
        self.concept_cache = {}
        
    def _load_or_create_graph(self) -> nx.DiGraph:
        """Load existing graph or create new one"""
        if self.graph_path.exists():
            try:
                with open(self.graph_path, 'r') as f:
                    data = json.load(f)
                    return nx.node_link_graph(data)
            except Exception as e:
                print(f"Failed to load graph: {e}")
        
        # Create new directed graph
        return nx.DiGraph()
    
    def save_graph(self):
        """Persist graph to disk"""
        self.graph_path.parent.mkdir(parents=True, exist_ok=True)
        data = nx.node_link_data(self.graph)
        with open(self.graph_path, 'w') as f:
            json.dump(data, f, indent=2)
    
    async def query_screenpipe(self, start_time: str, end_time: str) -> List[Dict]:
        """Query Screenpipe API for recent activity"""
        try:
            async with aiohttp.ClientSession() as session:
                params = {
                    'start_time': start_time,
                    'end_time': end_time,
                    'limit': 100,
                    'content_type': 'all'  # ocr, audio, all
                }
                
                async with session.get(
                    f"{self.screenpipe_host}/search",
                    params=params
                ) as response:
                    if response.status == 200:
                        data = await response.json()
                        return data.get('data', [])
        except Exception as e:
            print(f"Screenpipe query failed: {e}")
            return []
    
    async def extract_concepts_from_activity(self, activity_text: str) -> Dict:
        """
        Use Qwen to extract concepts, relationships, and work context.
        This is the semantic brain of the system.
        """
        prompt = f"""Analyze this screen activity and extract semantic information.

Activity text:
{activity_text[:3000]}

Extract:
1. Main concepts/topics being worked on
2. File relationships (which files are related)
3. Project context
4. Task type and cognitive load
5. Potential connections to other work

Respond with JSON:
{{
    "concepts": ["concept1", "concept2"],
    "file_relationships": [
        {{"file1": "name1", "file2": "name2", "relationship": "type"}}
    ],
    "project": "project_name",
    "task_type": "coding|writing|research|planning|debugging",
    "cognitive_load": 0.1 to 1.0,
    "potential_links": ["related_topic1", "related_topic2"],
    "summary": "brief description of work"
}}"""

        try:
            async with aiohttp.ClientSession() as session:
                async with session.post(
                    f"{self.ollama_host}/api/generate",
                    json={
                        "model": self.model,
                        "prompt": prompt,
                        "stream": False,
                        "temperature": 0.3,
                        "format": "json"
                    },
                    timeout=aiohttp.ClientTimeout(total=30)
                ) as response:
                    if response.status == 200:
                        data = await response.json()
                        return json.loads(data.get('response', '{}'))
        except Exception as e:
            print(f"Concept extraction failed: {e}")
            return {}
    
    async def build_activity_context(self, minutes_back: int = 15) -> str:
        """Build context from recent activity"""
        end_time = datetime.now(timezone.utc).isoformat()
        start_time = (datetime.now(timezone.utc) - timedelta(minutes=minutes_back)).isoformat()
        
        # Query Screenpipe
        activities = await self.query_screenpipe(start_time, end_time)
        
        if not activities:
            return ""
        
        # Combine text from activities
        context_parts = []
        
        for activity in activities:
            # OCR text
            if 'ocr_text' in activity:
                context_parts.append(activity['ocr_text'])
            
            # Audio transcription
            if 'transcription' in activity:
                context_parts.append(f"[Audio]: {activity['transcription']}")
            
            # App context
            if 'app_name' in activity:
                context_parts.append(f"[App: {activity['app_name']}]")
        
        return ' '.join(context_parts)
    
    def update_graph_with_concepts(self, concepts: Dict):
        """Update knowledge graph with extracted concepts"""
        if not concepts:
            return
        
        timestamp = datetime.now().isoformat()
        
        # Add concept nodes
        for concept in concepts.get('concepts', []):
            if not self.graph.has_node(concept):
                self.graph.add_node(concept, type='concept', first_seen=timestamp)
            
            # Update node weight (importance)
            self.graph.nodes[concept]['weight'] = self.graph.nodes[concept].get('weight', 0) + 1
            self.graph.nodes[concept]['last_seen'] = timestamp
        
        # Add file relationship edges
        for rel in concepts.get('file_relationships', []):
            file1 = rel.get('file1')
            file2 = rel.get('file2')
            relationship = rel.get('relationship', 'related')
            
            if file1 and file2:
                # Add nodes if they don't exist
                for f in [file1, file2]:
                    if not self.graph.has_node(f):
                        self.graph.add_node(f, type='file', first_seen=timestamp)
                
                # Add or strengthen edge
                if self.graph.has_edge(file1, file2):
                    self.graph[file1][file2]['weight'] += 1
                else:
                    self.graph.add_edge(file1, file2, 
                                      relationship=relationship,
                                      weight=1,
                                      created=timestamp)
        
        # Add project node and connections
        project = concepts.get('project')
        if project:
            if not self.graph.has_node(project):
                self.graph.add_node(project, type='project', first_seen=timestamp)
            
            # Connect concepts to project
            for concept in concepts.get('concepts', []):
                if not self.graph.has_edge(project, concept):
                    self.graph.add_edge(project, concept, 
                                      relationship='contains',
                                      weight=1)
                else:
                    self.graph[project][concept]['weight'] += 1
        
        # Track cognitive load over time
        task_type = concepts.get('task_type', 'unknown')
        cognitive_load = concepts.get('cognitive_load', 0.5)
        
        # Add task node with temporal data
        task_node = f"task_{timestamp}"
        self.graph.add_node(task_node, 
                           type='task',
                           task_type=task_type,
                           cognitive_load=cognitive_load,
                           timestamp=timestamp,
                           summary=concepts.get('summary', ''))
    
    def find_related_work(self, query: str, max_results: int = 10) -> List[Tuple[str, float]]:
        """
        Find related work based on graph connections.
        Uses PageRank to find important related nodes.
        """
        if query not in self.graph:
            # Try partial matching
            matches = [n for n in self.graph.nodes() if query.lower() in n.lower()]
            if not matches:
                return []
            query = matches[0]
        
        # Get connected component
        if self.graph.is_directed():
            connected = nx.descendants(self.graph, query) | nx.ancestors(self.graph, query)
        else:
            connected = nx.node_connected_component(self.graph, query)
        
        # Create subgraph
        subgraph = self.graph.subgraph(connected | {query})
        
        # Calculate PageRank for importance
        try:
            pagerank = nx.pagerank(subgraph, weight='weight')
            
            # Sort by PageRank score
            related = [(node, score) for node, score in pagerank.items() if node != query]
            related.sort(key=lambda x: x[1], reverse=True)
            
            return related[:max_results]
        except:
            # Fallback to simple neighbor lookup
            neighbors = list(self.graph.neighbors(query))
            return [(n, 1.0) for n in neighbors[:max_results]]
    
    def get_work_patterns(self) -> Dict:
        """Analyze work patterns from the graph"""
        patterns = {
            'most_connected_concepts': [],
            'project_complexity': {},
            'task_distribution': defaultdict(int),
            'cognitive_load_timeline': []
        }
        
        # Find most connected concepts (hubs)
        concept_nodes = [n for n, d in self.graph.nodes(data=True) if d.get('type') == 'concept']
        if concept_nodes:
            degrees = [(n, self.graph.degree(n)) for n in concept_nodes]
            degrees.sort(key=lambda x: x[1], reverse=True)
            patterns['most_connected_concepts'] = degrees[:10]
        
        # Analyze project complexity
        project_nodes = [n for n, d in self.graph.nodes(data=True) if d.get('type') == 'project']
        for project in project_nodes:
            # Count connected concepts and files
            connected = list(self.graph.successors(project))
            patterns['project_complexity'][project] = {
                'concepts': len([n for n in connected if self.graph.nodes[n].get('type') == 'concept']),
                'files': len([n for n in connected if self.graph.nodes[n].get('type') == 'file'])
            }
        
        # Task distribution
        task_nodes = [n for n, d in self.graph.nodes(data=True) if d.get('type') == 'task']
        for task in task_nodes:
            task_type = self.graph.nodes[task].get('task_type', 'unknown')
            patterns['task_distribution'][task_type] += 1
        
        # Cognitive load timeline (last 24 hours)
        recent_tasks = []
        cutoff = datetime.now() - timedelta(hours=24)
        
        for task in task_nodes:
            task_data = self.graph.nodes[task]
            task_time = datetime.fromisoformat(task_data.get('timestamp', ''))
            
            if task_time > cutoff:
                recent_tasks.append({
                    'time': task_data['timestamp'],
                    'load': task_data.get('cognitive_load', 0.5),
                    'type': task_data.get('task_type', 'unknown')
                })
        
        patterns['cognitive_load_timeline'] = sorted(recent_tasks, key=lambda x: x['time'])
        
        return patterns
    
    async def continuous_analysis(self, interval_minutes: int = 5):
        """Continuously analyze activity and update graph"""
        print(f"Starting continuous knowledge graph analysis...")
        
        while True:
            try:
                # Build context from recent activity
                context = await self.build_activity_context(interval_minutes)
                
                if len(context) > self.min_context_length:
                    # Extract concepts
                    concepts = await self.extract_concepts_from_activity(context)
                    
                    if concepts:
                        # Update graph
                        self.update_graph_with_concepts(concepts)
                        
                        # Save periodically
                        self.save_graph()
                        
                        print(f"Graph updated: {len(concepts.get('concepts', []))} concepts, "
                              f"{len(concepts.get('file_relationships', []))} relationships")
                
            except Exception as e:
                print(f"Analysis error: {e}")
            
            await asyncio.sleep(interval_minutes * 60)
    
    def export_obsidian_graph(self, output_path: str):
        """Export graph in Obsidian-compatible format"""
        output_path = Path(output_path)
        output_path.mkdir(parents=True, exist_ok=True)
        
        # Create note for each major concept
        concept_nodes = [(n, d) for n, d in self.graph.nodes(data=True) 
                        if d.get('type') == 'concept' and d.get('weight', 0) > 5]
        
        for node_name, node_data in concept_nodes:
            note_path = output_path / f"{node_name}.md"
            
            # Build note content
            content = [f"# {node_name}\n"]
            content.append(f"Weight: {node_data.get('weight', 0)}\n")
            content.append(f"First seen: {node_data.get('first_seen', 'unknown')}\n")
            content.append(f"Last seen: {node_data.get('last_seen', 'unknown')}\n\n")
            
            # Add connections
            content.append("## Connections\n\n")
            
            # Get related nodes
            related = self.find_related_work(node_name)
            for related_node, score in related[:10]:
                content.append(f"- [[{related_node}]] (score: {score:.3f})\n")
            
            # Write note
            with open(note_path, 'w') as f:
                f.writelines(content)
        
        print(f"Exported {len(concept_nodes)} concept notes to {output_path}")


async def main():
    """Main entry point"""
    import argparse
    
    parser = argparse.ArgumentParser(description='Ubiquity Knowledge Graph Pipe')
    parser.add_argument('--workspace', default='.', help='Workspace root directory')
    parser.add_argument('--analyze-once', action='store_true', help='Analyze current activity once')
    parser.add_argument('--find-related', help='Find work related to a query')
    parser.add_argument('--patterns', action='store_true', help='Show work patterns')
    parser.add_argument('--export-obsidian', help='Export graph to Obsidian vault')
    parser.add_argument('--continuous', action='store_true', help='Run continuous analysis')
    
    args = parser.parse_args()
    
    # Create pipe
    pipe = UbiquityKnowledgeGraphPipe(args.workspace)
    
    if args.find_related:
        print(f"\nFinding work related to: {args.find_related}")
        related = pipe.find_related_work(args.find_related)
        for node, score in related:
            print(f"  {score:.3f} - {node}")
    
    elif args.patterns:
        patterns = pipe.get_work_patterns()
        
        print("\n=== Work Patterns Analysis ===")
        
        print("\nMost Connected Concepts:")
        for concept, degree in patterns['most_connected_concepts'][:5]:
            print(f"  {concept}: {degree} connections")
        
        print("\nProject Complexity:")
        for project, complexity in patterns['project_complexity'].items():
            print(f"  {project}: {complexity['concepts']} concepts, {complexity['files']} files")
        
        print("\nTask Distribution:")
        for task_type, count in patterns['task_distribution'].items():
            print(f"  {task_type}: {count} sessions")
    
    elif args.export_obsidian:
        pipe.export_obsidian_graph(args.export_obsidian)
    
    elif args.analyze_once:
        context = await pipe.build_activity_context()
        if context:
            concepts = await pipe.extract_concepts_from_activity(context)
            if concepts:
                pipe.update_graph_with_concepts(concepts)
                pipe.save_graph()
                print(f"Analysis complete: {len(concepts.get('concepts', []))} concepts found")
        else:
            print("No recent activity to analyze")
    
    elif args.continuous:
        await pipe.continuous_analysis()
    
    else:
        print("Use --help to see available options")


if __name__ == '__main__':
    asyncio.run(main())
