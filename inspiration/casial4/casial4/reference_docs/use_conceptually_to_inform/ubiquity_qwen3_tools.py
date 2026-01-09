#!/usr/bin/env python3
"""
Ubiquity Qwen3 Tool System
===========================
Configures Qwen3-30B-A3B (MoE) for tool calling with Screenpipe.
Uses Qwen3-embedding for semantic search and similarity.

This leverages:
- Qwen3's native tool calling capabilities
- Thinking mode for complex reasoning
- Qwen3-embedding for semantic retrieval
"""

import os
import json
import asyncio
import aiohttp
from datetime import datetime, timedelta
from pathlib import Path
from typing import Dict, List, Optional, Any, Callable
import numpy as np
from dataclasses import dataclass
import logging

@dataclass
class Tool:
    """Tool definition for Qwen3"""
    name: str
    description: str
    parameters: Dict[str, Any]
    function: Optional[Callable] = None
    requires_thinking: bool = False

class Qwen3ToolSystem:
    """
    Complete tool-calling system for Qwen3-30B-A3B.
    Integrates with Screenpipe and uses embeddings for semantic operations.
    """
    
    def __init__(self, workspace_root: str):
        self.workspace_root = Path(workspace_root).resolve()
        
        # Ollama configuration
        self.ollama_host = "http://localhost:11434"
        self.model = "qwen3:30b-a3b"  # The MoE model
        self.embedding_model = "qwen3-embedding"  # For semantic search
        
        # Tool registry
        self.tools: Dict[str, Tool] = {}
        self._register_default_tools()
        
        # Embedding cache
        self.embedding_cache = {}
        
        # Setup logging
        self.logger = logging.getLogger(__name__)
    
    def _register_default_tools(self):
        """Register default tools for Qwen3"""
        
        # File operations
        self.register_tool(Tool(
            name="search_files",
            description="Search for files in the workspace using semantic search",
            parameters={
                "type": "object",
                "properties": {
                    "query": {"type": "string", "description": "Search query"},
                    "file_types": {"type": "array", "items": {"type": "string"}},
                    "limit": {"type": "integer", "default": 10}
                },
                "required": ["query"]
            },
            function=self.search_files,
            requires_thinking=False
        ))
        
        # Screenpipe integration
        self.register_tool(Tool(
            name="analyze_screen_activity",
            description="Analyze recent screen activity to understand work context",
            parameters={
                "type": "object",
                "properties": {
                    "minutes_back": {"type": "integer", "default": 5},
                    "focus": {"type": "string", "enum": ["files", "concepts", "issues", "all"]}
                },
                "required": []
            },
            function=self.analyze_screen_activity,
            requires_thinking=True  # Uses thinking mode
        ))
        
        # Anchor management
        self.register_tool(Tool(
            name="reinforce_anchor",
            description="Reinforce a file anchor based on importance",
            parameters={
                "type": "object",
                "properties": {
                    "file_path": {"type": "string"},
                    "strength": {"type": "number", "minimum": 0, "maximum": 1}
                },
                "required": ["file_path"]
            },
            function=self.reinforce_anchor,
            requires_thinking=False
        ))
        
        # Knowledge graph operations
        self.register_tool(Tool(
            name="find_related_work",
            description="Find work related to a concept or file using knowledge graph",
            parameters={
                "type": "object",
                "properties": {
                    "query": {"type": "string"},
                    "depth": {"type": "integer", "default": 2},
                    "limit": {"type": "integer", "default": 10}
                },
                "required": ["query"]
            },
            function=self.find_related_work,
            requires_thinking=False
        ))
        
        # Code analysis
        self.register_tool(Tool(
            name="analyze_code_dependencies",
            description="Analyze code dependencies and relationships",
            parameters={
                "type": "object",
                "properties": {
                    "file_path": {"type": "string"},
                    "include_external": {"type": "boolean", "default": True}
                },
                "required": ["file_path"]
            },
            function=self.analyze_code_dependencies,
            requires_thinking=True
        ))
        
        # Work insights
        self.register_tool(Tool(
            name="get_work_insights",
            description="Get insights about work patterns and productivity",
            parameters={
                "type": "object",
                "properties": {
                    "days_back": {"type": "integer", "default": 7},
                    "insight_type": {"type": "string", "enum": ["patterns", "blockers", "focus", "all"]}
                },
                "required": []
            },
            function=self.get_work_insights,
            requires_thinking=True
        ))
    
    def register_tool(self, tool: Tool):
        """Register a tool for use by Qwen3"""
        self.tools[tool.name] = tool
        self.logger.info(f"Registered tool: {tool.name}")
    
    async def get_embedding(self, text: str) -> np.ndarray:
        """Get embedding for text using Qwen3-embedding"""
        
        # Check cache
        if text in self.embedding_cache:
            return self.embedding_cache[text]
        
        try:
            async with aiohttp.ClientSession() as session:
                async with session.post(
                    f"{self.ollama_host}/api/embeddings",
                    json={
                        "model": self.embedding_model,
                        "prompt": text
                    }
                ) as response:
                    if response.status == 200:
                        data = await response.json()
                        embedding = np.array(data['embedding'])
                        
                        # Cache it
                        self.embedding_cache[text] = embedding
                        return embedding
        except Exception as e:
            self.logger.error(f"Failed to get embedding: {e}")
            return np.zeros(4096)  # Default dimension
    
    async def search_files(self, query: str, file_types: List[str] = None, limit: int = 10) -> Dict:
        """Semantic search for files"""
        
        # Get query embedding
        query_embedding = await self.get_embedding(query)
        
        # Search through workspace files
        results = []
        for root, dirs, files in os.walk(self.workspace_root):
            # Skip hidden directories
            dirs[:] = [d for d in dirs if not d.startswith('.')]
            
            for file in files:
                # Filter by type if specified
                if file_types:
                    if not any(file.endswith(ft) for ft in file_types):
                        continue
                
                file_path = Path(root) / file
                
                # Get file content for embedding
                try:
                    with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
                        content = f.read(1000)  # First 1000 chars
                    
                    # Get embedding and calculate similarity
                    file_embedding = await self.get_embedding(content)
                    similarity = np.dot(query_embedding, file_embedding) / (
                        np.linalg.norm(query_embedding) * np.linalg.norm(file_embedding)
                    )
                    
                    results.append({
                        'path': str(file_path.relative_to(self.workspace_root)),
                        'similarity': float(similarity)
                    })
                except Exception as e:
                    continue
        
        # Sort by similarity
        results.sort(key=lambda x: x['similarity'], reverse=True)
        
        return {
            'query': query,
            'results': results[:limit]
        }
    
    async def analyze_screen_activity(self, minutes_back: int = 5, focus: str = "all") -> Dict:
        """Analyze screen activity using thinking mode"""
        
        # This would integrate with Screenpipe
        # For now, returning mock data structure
        return {
            'analysis_type': 'screen_activity',
            'minutes_analyzed': minutes_back,
            'focus': focus,
            'findings': {
                'active_files': [],
                'concepts': [],
                'potential_issues': [],
                'cognitive_load': 0.5
            }
        }
    
    async def reinforce_anchor(self, file_path: str, strength: float = 0.5) -> Dict:
        """Reinforce a file anchor"""
        
        # This would integrate with anchor system
        return {
            'file': file_path,
            'reinforcement_strength': strength,
            'status': 'reinforced'
        }
    
    async def find_related_work(self, query: str, depth: int = 2, limit: int = 10) -> Dict:
        """Find related work using knowledge graph"""
        
        # Get embedding for query
        query_embedding = await self.get_embedding(query)
        
        # This would search the knowledge graph
        # For now, using semantic search as proxy
        return await self.search_files(query, limit=limit)
    
    async def analyze_code_dependencies(self, file_path: str, include_external: bool = True) -> Dict:
        """Analyze code dependencies (uses thinking mode)"""
        
        return {
            'file': file_path,
            'dependencies': {
                'imports': [],
                'exports': [],
                'external_libs': [] if include_external else None
            }
        }
    
    async def get_work_insights(self, days_back: int = 7, insight_type: str = "all") -> Dict:
        """Get work insights using thinking mode"""
        
        return {
            'period': f"Last {days_back} days",
            'type': insight_type,
            'insights': {
                'patterns': [],
                'blockers': [],
                'focus_areas': []
            }
        }
    
    async def call_tool_with_qwen3(self, user_query: str) -> Dict:
        """
        Main entry point for tool calling with Qwen3.
        Determines which tools to use and executes them.
        """
        
        # Format tools for Qwen3
        tools_description = []
        for name, tool in self.tools.items():
            tools_description.append({
                'type': 'function',
                'function': {
                    'name': tool.name,
                    'description': tool.description,
                    'parameters': tool.parameters
                }
            })
        
        # Prepare prompt for tool selection
        prompt = f"""You have access to the following tools:

{json.dumps(tools_description, indent=2)}

User query: {user_query}

Determine which tool(s) to call and with what parameters.
If the query requires deep analysis, use thinking mode.

Respond with a JSON array of tool calls:
[
    {{
        "name": "tool_name",
        "arguments": {{}}
    }}
]"""

        # Determine if we need thinking mode
        needs_thinking = any(
            keyword in user_query.lower() 
            for keyword in ['analyze', 'understand', 'debug', 'why', 'how', 'complex']
        )
        
        if needs_thinking:
            prompt += "\n/think"  # Enable thinking mode
        else:
            prompt += "\n/no_think"  # Disable for speed
        
        try:
            async with aiohttp.ClientSession() as session:
                async with session.post(
                    f"{self.ollama_host}/api/generate",
                    json={
                        "model": self.model,
                        "prompt": prompt,
                        "stream": False,
                        "temperature": 0.6 if needs_thinking else 0.7,
                        "top_p": 0.95 if needs_thinking else 0.8,
                        "format": "json"
                    }
                ) as response:
                    if response.status == 200:
                        data = await response.json()
                        tool_calls = json.loads(data.get('response', '[]'))
                        
                        # Execute tool calls
                        results = []
                        for call in tool_calls:
                            tool_name = call.get('name')
                            if tool_name in self.tools:
                                tool = self.tools[tool_name]
                                if tool.function:
                                    result = await tool.function(**call.get('arguments', {}))
                                    results.append({
                                        'tool': tool_name,
                                        'result': result
                                    })
                        
                        return {
                            'query': user_query,
                            'tool_calls': tool_calls,
                            'results': results,
                            'thinking_mode': needs_thinking
                        }
        
        except Exception as e:
            self.logger.error(f"Tool calling failed: {e}")
            return {'error': str(e)}
    
    def get_tool_schema_for_mcp(self) -> Dict:
        """
        Export tool schema in MCP (Model Context Protocol) format.
        This allows integration with other MCP-compatible systems.
        """
        mcp_tools = {
            "name": "ubiquity-workspace",
            "version": "1.0.0",
            "tools": {}
        }
        
        for name, tool in self.tools.items():
            mcp_tools["tools"][name] = {
                "description": tool.description,
                "inputSchema": tool.parameters,
                "requiresThinking": tool.requires_thinking
            }
        
        return mcp_tools


async def main():
    """Example usage and testing"""
    import argparse
    
    parser = argparse.ArgumentParser(description='Qwen3 Tool System')
    parser.add_argument('--workspace', default='.', help='Workspace root')
    parser.add_argument('--query', help='Natural language query for tool calling')
    parser.add_argument('--search', help='Semantic search query')
    parser.add_argument('--export-mcp', action='store_true', help='Export MCP schema')
    parser.add_argument('--test-embedding', help='Test embedding generation')
    
    args = parser.parse_args()
    
    # Initialize system
    tool_system = Qwen3ToolSystem(args.workspace)
    
    if args.export_mcp:
        schema = tool_system.get_tool_schema_for_mcp()
        print(json.dumps(schema, indent=2))
    
    elif args.search:
        results = await tool_system.search_files(args.search)
        print(f"\nSemantic search results for: {args.search}")
        for result in results['results'][:5]:
            print(f"  {result['similarity']:.3f} - {result['path']}")
    
    elif args.test_embedding:
        embedding = await tool_system.get_embedding(args.test_embedding)
        print(f"Embedding shape: {embedding.shape}")
        print(f"Embedding norm: {np.linalg.norm(embedding):.3f}")
        print(f"First 10 dimensions: {embedding[:10]}")
    
    elif args.query:
        print(f"\nProcessing query: {args.query}")
        result = await tool_system.call_tool_with_qwen3(args.query)
        
        if 'error' not in result:
            print(f"Thinking mode: {result.get('thinking_mode', False)}")
            print(f"Tool calls: {json.dumps(result.get('tool_calls', []), indent=2)}")
            
            for tool_result in result.get('results', []):
                print(f"\n{tool_result['tool']} result:")
                print(json.dumps(tool_result['result'], indent=2))
        else:
            print(f"Error: {result['error']}")
    
    else:
        print("Examples:")
        print("  --query 'Find files related to oauth authentication'")
        print("  --query 'Analyze my recent work on the routing project'")
        print("  --query 'What are the main blockers in my code?'")
        print("  --search 'railway deployment'")
        print("  --test-embedding 'test text for embedding'")


if __name__ == '__main__':
    asyncio.run(main())
