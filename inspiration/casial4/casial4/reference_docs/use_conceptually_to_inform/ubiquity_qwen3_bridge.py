#!/usr/bin/env python3
"""
Ubiquity Screenpipe + Qwen3 Integration
========================================
Leverages Qwen3's thinking mode for deep semantic analysis of screen activity.
The thinking/non-thinking switch allows us to balance depth vs speed.
"""

import os
import json
import asyncio
import aiohttp
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Dict, List, Optional, Tuple
import logging
import sqlite3
from collections import defaultdict

from ubiquity_anchors import AnchorManager

class Qwen3ScreenpipeBridge:
    """
    Enhanced Screenpipe bridge using Qwen3's thinking capabilities.
    Uses thinking mode for complex analysis, non-thinking for quick tasks.
    """
    
    def __init__(self, workspace_root: str):
        self.workspace_root = Path(workspace_root).resolve()
        self.anchor_manager = AnchorManager(workspace_root)
        
        # Ollama config for Qwen3
        self.ollama_host = "http://localhost:11434"
        self.model = "qwen3:30b-a3b"
        
        # Screenpipe config
        self.screenpipe_db = Path.home() / ".screenpipe" / "data.db"
        
        # Analysis thresholds
        self.complexity_threshold = 500  # chars - use thinking mode above this
        self.batch_size = 10  # frames to analyze together
        
        # Setup logging
        log_path = self.workspace_root / '.ubiquity' / 'qwen3_bridge.log'
        log_path.parent.mkdir(parents=True, exist_ok=True)
        logging.basicConfig(
            level=logging.INFO,
            format='%(asctime)s - %(levelname)s - %(message)s',
            handlers=[logging.FileHandler(log_path), logging.StreamHandler()]
        )
        self.logger = logging.getLogger(__name__)
    
    async def analyze_with_thinking(self, context: str) -> Dict:
        """
        Use Qwen3's thinking mode for complex semantic analysis.
        This extracts deep relationships and understands work context.
        """
        prompt = f"""Analyze this screen activity to understand what work is being done.

Screen context:
{context[:4000]}

Extract:
1. Files being worked on (be specific about names)
2. Concepts and topics being explored
3. Relationships between files and concepts
4. The cognitive task type (coding, debugging, writing, research, planning)
5. Dependencies or related work that might not be visible
6. Potential problems or blockers being faced

Use deep reasoning to understand the actual work, not just surface observations.

Respond with JSON:
{{
    "files": ["file1.md", "file2.py"],
    "concepts": ["oauth", "authentication", "railway deployment"],
    "relationships": [
        {{"from": "file1", "to": "file2", "type": "implements"}}
    ],
    "task_type": "debugging|coding|writing|research|planning",
    "cognitive_load": 0.1-1.0,
    "dependencies": ["external_service", "library"],
    "potential_issues": ["description of problems"],
    "work_summary": "what is actually being accomplished"
}}"""

        try:
            # Use thinking mode for complex analysis
            async with aiohttp.ClientSession() as session:
                async with session.post(
                    f"{self.ollama_host}/api/generate",
                    json={
                        "model": self.model,
                        "prompt": prompt,
                        "stream": False,
                        "temperature": 0.6,  # Recommended for thinking mode
                        "top_p": 0.95,
                        "top_k": 20,
                        "format": "json",
                        "options": {
                            "num_predict": 8192,  # Allow space for thinking
                        }
                    },
                    timeout=aiohttp.ClientTimeout(total=60)
                ) as response:
                    if response.status == 200:
                        data = await response.json()
                        
                        # Parse response, handling potential thinking content
                        response_text = data.get('response', '')
                        
                        # Extract JSON from response (might be wrapped in thinking)
                        try:
                            # Look for JSON structure
                            json_start = response_text.find('{')
                            json_end = response_text.rfind('}') + 1
                            if json_start >= 0 and json_end > json_start:
                                json_str = response_text[json_start:json_end]
                                result = json.loads(json_str)
                                
                                self.logger.info(f"Thinking mode analysis extracted {len(result.get('concepts', []))} concepts")
                                return result
                        except json.JSONDecodeError:
                            self.logger.warning("Failed to parse JSON from thinking response")
                            
        except Exception as e:
            self.logger.error(f"Thinking mode analysis failed: {e}")
        
        return {}
    
    async def quick_file_match(self, text: str) -> List[str]:
        """
        Use non-thinking mode for quick file matching.
        Fast and efficient for simple pattern recognition.
        """
        prompt = f"""List any filenames mentioned in this text. 
Only include actual filenames with extensions.

Text: {text[:1000]}

Respond with JSON array only:
["file1.md", "file2.py"]"""

        try:
            async with aiohttp.ClientSession() as session:
                async with session.post(
                    f"{self.ollama_host}/api/generate",
                    json={
                        "model": self.model,
                        "prompt": prompt + " /no_think",  # Disable thinking for speed
                        "stream": False,
                        "temperature": 0.7,  # Recommended for non-thinking
                        "top_p": 0.8,
                        "top_k": 20,
                        "format": "json",
                        "options": {
                            "num_predict": 512,  # Smaller for quick response
                        }
                    },
                    timeout=aiohttp.ClientTimeout(total=10)
                ) as response:
                    if response.status == 200:
                        data = await response.json()
                        result = json.loads(data.get('response', '[]'))
                        if isinstance(result, list):
                            return result
        except Exception as e:
            self.logger.debug(f"Quick match failed: {e}")
        
        return []
    
    async def analyze_activity_batch(self, frames: List[Dict]) -> Dict:
        """
        Analyze a batch of frames, choosing thinking vs non-thinking based on complexity.
        """
        # Combine text from frames
        combined_text = ' '.join([f.get('text', '') for f in frames])
        text_length = len(combined_text)
        
        if text_length < 100:
            return {}  # Too little context
        
        # Decide on analysis mode based on complexity
        if text_length > self.complexity_threshold:
            # Complex context - use thinking mode
            self.logger.info(f"Using thinking mode for {text_length} chars of context")
            analysis = await self.analyze_with_thinking(combined_text)
            
            if analysis:
                # Deep reinforcement based on thinking analysis
                await self.deep_reinforce(analysis)
                return analysis
        else:
            # Simple context - use non-thinking mode
            self.logger.debug(f"Using non-thinking mode for quick matching")
            files = await self.quick_file_match(combined_text)
            
            # Light reinforcement for mentioned files
            for filename in files:
                self.light_reinforce(filename)
            
            return {"files": files}
    
    async def deep_reinforce(self, analysis: Dict):
        """
        Deep reinforcement based on thinking mode analysis.
        Understands context and relationships.
        """
        # Files get strongest reinforcement
        for filename in analysis.get('files', []):
            matched = self._find_matching_anchors(filename)
            strength = analysis.get('cognitive_load', 0.5) * 1.5
            
            for anchor_path in matched:
                self.anchor_manager.reinforce_on_access(anchor_path, strength)
                self.logger.info(f"Deep reinforced {anchor_path} (strength: {strength:.2f})")
        
        # Concepts create semantic connections
        concepts = analysis.get('concepts', [])
        if concepts:
            self._create_concept_connections(concepts, analysis.get('files', []))
        
        # Track issues for future reference
        issues = analysis.get('potential_issues', [])
        if issues:
            self._record_work_issues(issues, analysis.get('work_summary', ''))
    
    def light_reinforce(self, filename: str):
        """
        Light reinforcement for simple file mentions.
        Quick and efficient.
        """
        matched = self._find_matching_anchors(filename)
        for anchor_path in matched:
            self.anchor_manager.reinforce_on_access(anchor_path, 0.2)
    
    def _find_matching_anchors(self, filename: str) -> List[str]:
        """Find anchors matching a filename"""
        matches = []
        filename_lower = filename.lower()
        
        for anchor_path in self.anchor_manager.anchors.keys():
            if filename_lower in Path(anchor_path).name.lower():
                matches.append(anchor_path)
        
        return matches
    
    def _create_concept_connections(self, concepts: List[str], files: List[str]):
        """Store concept-file relationships for knowledge graph"""
        try:
            conn = sqlite3.connect(str(self.workspace_root / '.ubiquity' / 'anchors.db'))
            cursor = conn.cursor()
            
            # Create concepts table if needed
            cursor.execute('''
                CREATE TABLE IF NOT EXISTS concept_connections (
                    concept TEXT,
                    file TEXT,
                    timestamp TEXT,
                    strength REAL
                )
            ''')
            
            # Store connections
            timestamp = datetime.now().isoformat()
            for concept in concepts:
                for file in files:
                    cursor.execute('''
                        INSERT INTO concept_connections VALUES (?, ?, ?, ?)
                    ''', (concept, file, timestamp, 1.0))
            
            conn.commit()
            conn.close()
            
        except Exception as e:
            self.logger.error(f"Failed to store concepts: {e}")
    
    def _record_work_issues(self, issues: List[str], summary: str):
        """Track work issues and blockers"""
        try:
            conn = sqlite3.connect(str(self.workspace_root / '.ubiquity' / 'anchors.db'))
            cursor = conn.cursor()
            
            cursor.execute('''
                CREATE TABLE IF NOT EXISTS work_issues (
                    timestamp TEXT,
                    issues TEXT,
                    summary TEXT
                )
            ''')
            
            cursor.execute('''
                INSERT INTO work_issues VALUES (?, ?, ?)
            ''', (datetime.now().isoformat(), json.dumps(issues), summary))
            
            conn.commit()
            conn.close()
            
        except Exception as e:
            self.logger.error(f"Failed to record issues: {e}")
    
    def query_screenpipe_frames(self, minutes_back: int = 5) -> List[Dict]:
        """Query recent frames from Screenpipe"""
        if not self.screenpipe_db.exists():
            self.logger.warning(f"Screenpipe database not found")
            return []
        
        frames = []
        try:
            conn = sqlite3.connect(self.screenpipe_db)
            cursor = conn.cursor()
            
            query = """
                SELECT 
                    f.timestamp,
                    o.text,
                    o.app_name,
                    o.window_name
                FROM frames f
                LEFT JOIN ocr_text o ON f.id = o.frame_id
                WHERE f.timestamp > datetime('now', '-{} minutes')
                AND o.text IS NOT NULL
                ORDER BY f.timestamp DESC
            """.format(minutes_back)
            
            cursor.execute(query)
            
            for row in cursor.fetchall():
                frames.append({
                    'timestamp': row[0],
                    'text': row[1] or '',
                    'app_name': row[2] or '',
                    'window_name': row[3] or ''
                })
            
            conn.close()
            
        except Exception as e:
            self.logger.error(f"Failed to query Screenpipe: {e}")
        
        return frames
    
    async def continuous_monitor(self, interval_minutes: int = 5):
        """
        Continuously monitor and analyze screen activity.
        Balances thinking and non-thinking modes for optimal performance.
        """
        self.logger.info("Starting Qwen3-powered continuous monitoring")
        
        thinking_cooldown = 0  # Prevent thinking mode overuse
        
        while True:
            try:
                # Get recent frames
                frames = self.query_screenpipe_frames(interval_minutes)
                
                if frames:
                    # Group frames into batches
                    for i in range(0, len(frames), self.batch_size):
                        batch = frames[i:i+self.batch_size]
                        
                        # Analyze batch (will auto-select thinking vs non-thinking)
                        if thinking_cooldown <= 0:
                            await self.analyze_activity_batch(batch)
                            thinking_cooldown = 3  # Cool down for 3 iterations
                        else:
                            # Force non-thinking mode during cooldown
                            combined_text = ' '.join([f.get('text', '') for f in batch])
                            files = await self.quick_file_match(combined_text)
                            for f in files:
                                self.light_reinforce(f)
                            thinking_cooldown -= 1
                
                # Periodic decay
                if datetime.now().minute == 0:
                    decayed = self.anchor_manager.decay_sweep()
                    if decayed:
                        self.logger.info(f"Decay sweep: {len(decayed)} anchors removed")
                
            except Exception as e:
                self.logger.error(f"Monitor error: {e}")
            
            await asyncio.sleep(interval_minutes * 60)
    
    def get_insights_report(self) -> Dict:
        """Generate insights from collected data"""
        try:
            conn = sqlite3.connect(str(self.workspace_root / '.ubiquity' / 'anchors.db'))
            cursor = conn.cursor()
            
            # Get top concepts
            cursor.execute('''
                SELECT concept, COUNT(*) as count, AVG(strength) as avg_strength
                FROM concept_connections
                WHERE timestamp > datetime('now', '-7 days')
                GROUP BY concept
                ORDER BY count DESC
                LIMIT 10
            ''')
            
            top_concepts = []
            for concept, count, strength in cursor.fetchall():
                top_concepts.append({
                    'concept': concept,
                    'occurrences': count,
                    'avg_strength': strength
                })
            
            # Get recent issues
            cursor.execute('''
                SELECT timestamp, issues, summary
                FROM work_issues
                WHERE timestamp > datetime('now', '-1 day')
                ORDER BY timestamp DESC
                LIMIT 5
            ''')
            
            recent_issues = []
            for timestamp, issues_json, summary in cursor.fetchall():
                recent_issues.append({
                    'time': timestamp,
                    'issues': json.loads(issues_json),
                    'summary': summary
                })
            
            # Get concept-file relationships
            cursor.execute('''
                SELECT concept, file, COUNT(*) as strength
                FROM concept_connections
                WHERE timestamp > datetime('now', '-7 days')
                GROUP BY concept, file
                ORDER BY strength DESC
                LIMIT 20
            ''')
            
            relationships = []
            for concept, file, strength in cursor.fetchall():
                relationships.append({
                    'concept': concept,
                    'file': file,
                    'strength': strength
                })
            
            conn.close()
            
            return {
                'top_concepts': top_concepts,
                'recent_issues': recent_issues,
                'concept_file_relationships': relationships
            }
            
        except Exception as e:
            self.logger.error(f"Failed to generate insights: {e}")
            return {}


async def main():
    """Main entry point"""
    import argparse
    
    parser = argparse.ArgumentParser(description='Qwen3-Enhanced Screenpipe Bridge')
    parser.add_argument('--workspace', default='.', help='Workspace root directory')
    parser.add_argument('--insights', action='store_true', help='Show insights report')
    parser.add_argument('--test-thinking', help='Test thinking mode on text')
    parser.add_argument('--monitor', action='store_true', help='Start continuous monitoring')
    
    args = parser.parse_args()
    
    bridge = Qwen3ScreenpipeBridge(args.workspace)
    
    if args.insights:
        insights = bridge.get_insights_report()
        
        print("\n=== Qwen3 Insights Report ===")
        
        print("\nTop Concepts (7 days):")
        for concept in insights.get('top_concepts', [])[:5]:
            print(f"  {concept['concept']}: {concept['occurrences']} occurrences")
        
        print("\nRecent Work Issues:")
        for issue in insights.get('recent_issues', [])[:3]:
            print(f"  {issue['time'][:16]}: {', '.join(issue['issues'][:2])}")
            if issue['summary']:
                print(f"    Summary: {issue['summary'][:100]}")
        
        print("\nStrong Concept-File Relationships:")
        for rel in insights.get('concept_file_relationships', [])[:5]:
            print(f"  {rel['concept']} ←→ {rel['file']} (strength: {rel['strength']})")
    
    elif args.test_thinking:
        # Test thinking mode
        analysis = await bridge.analyze_with_thinking(args.test_thinking)
        print("\nThinking Mode Analysis:")
        print(json.dumps(analysis, indent=2))
    
    elif args.monitor:
        print("Starting Qwen3-enhanced monitoring...")
        print("Thinking mode will activate for complex contexts")
        print("Press Ctrl+C to stop")
        
        try:
            await bridge.continuous_monitor()
        except KeyboardInterrupt:
            print("\nMonitoring stopped")
    
    else:
        parser.print_help()


if __name__ == '__main__':
    asyncio.run(main())
