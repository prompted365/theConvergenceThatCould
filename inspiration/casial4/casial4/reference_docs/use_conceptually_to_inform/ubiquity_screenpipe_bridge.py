#!/usr/bin/env python3
"""
Ubiquity Screenpipe Integration
================================
Connects Screenpipe's activity monitoring to the anchor system.
Uses actual screen time and context to reinforce anchors intelligently.

This goes beyond file access - it tracks what you're ACTUALLY working on.
"""

import os
import json
import sqlite3
import asyncio
import aiohttp
from datetime import datetime, timedelta
from pathlib import Path
from typing import Dict, List, Optional, Set
import logging
import re

from ubiquity_anchors import AnchorManager

class ScreenpipeAnchorBridge:
    """
    Bridges Screenpipe's activity data to Ubiquity's anchor system.
    Reinforces anchors based on actual screen content, not just file access.
    """
    
    def __init__(self, workspace_root: str, screenpipe_db: str = None):
        self.workspace_root = Path(workspace_root).resolve()
        self.anchor_manager = AnchorManager(workspace_root)
        
        # Screenpipe database location (default macOS path)
        self.screenpipe_db = screenpipe_db or Path.home() / ".screenpipe" / "data.db"
        
        # Ollama configuration for Qwen
        self.ollama_host = "http://localhost:11434"
        self.model = "qwen:30b-a3b"  # Your local model
        
        # Context window for analysis
        self.context_window = 30  # seconds of context to analyze
        
        # File pattern matching
        self.file_patterns = set()
        self._build_file_patterns()
        
        # Setup logging
        log_path = self.workspace_root / '.ubiquity' / 'screenpipe.log'
        log_path.parent.mkdir(parents=True, exist_ok=True)
        logging.basicConfig(
            level=logging.INFO,
            format='%(asctime)s - %(levelname)s - %(message)s',
            handlers=[logging.FileHandler(log_path)]
        )
        self.logger = logging.getLogger(__name__)
    
    def _build_file_patterns(self):
        """Build patterns for all tracked files"""
        for anchor_path in self.anchor_manager.anchors.keys():
            # Get filename without extension for flexible matching
            filename = Path(anchor_path).stem
            self.file_patterns.add(filename)
    
    async def analyze_screen_context(self, text: str) -> Dict:
        """
        Use Qwen to analyze screen content and extract file references.
        This is smarter than regex - it understands context.
        """
        prompt = f"""Analyze this screen capture text and identify any files or documents being worked on.
Look for:
- Filenames (especially .md, .py, .js, .tsx files)
- Document titles
- Project names
- Code file references
- Note titles

Screen text:
{text[:2000]}  # Limit context size

Respond with JSON only:
{{
    "files_referenced": ["list", "of", "filenames"],
    "projects_mentioned": ["project", "names"],
    "work_type": "coding|writing|reading|planning",
    "focus_score": 0.0 to 1.0
}}"""

        try:
            async with aiohttp.ClientSession() as session:
                async with session.post(
                    f"{self.ollama_host}/api/generate",
                    json={
                        "model": self.model,
                        "prompt": prompt,
                        "stream": False,
                        "temperature": 0.1,  # Low temperature for structured output
                        "format": "json"
                    }
                ) as response:
                    if response.status == 200:
                        data = await response.json()
                        result = json.loads(data.get('response', '{}'))
                        return result
        except Exception as e:
            self.logger.error(f"Qwen analysis failed: {e}")
            return {}
    
    def query_screenpipe_frames(self, minutes_back: int = 5) -> List[Dict]:
        """Query recent frames from Screenpipe database"""
        if not self.screenpipe_db.exists():
            self.logger.warning(f"Screenpipe database not found at {self.screenpipe_db}")
            return []
        
        frames = []
        try:
            conn = sqlite3.connect(self.screenpipe_db)
            cursor = conn.cursor()
            
            # Query recent OCR frames
            query = """
                SELECT 
                    f.timestamp,
                    f.file_path,
                    o.text,
                    o.app_name,
                    o.window_name
                FROM frames f
                LEFT JOIN ocr_text o ON f.id = o.frame_id
                WHERE f.timestamp > datetime('now', '-{} minutes')
                ORDER BY f.timestamp DESC
            """.format(minutes_back)
            
            cursor.execute(query)
            
            for row in cursor.fetchall():
                frames.append({
                    'timestamp': row[0],
                    'file_path': row[1],
                    'text': row[2] or '',
                    'app_name': row[3] or '',
                    'window_name': row[4] or ''
                })
            
            conn.close()
            
        except Exception as e:
            self.logger.error(f"Failed to query Screenpipe: {e}")
        
        return frames
    
    async def process_activity_window(self):
        """
        Process recent activity and reinforce relevant anchors.
        This is the main intelligence loop.
        """
        # Get recent frames
        frames = self.query_screenpipe_frames(minutes_back=5)
        
        if not frames:
            return
        
        # Group frames by time window
        activity_windows = self._group_frames_by_window(frames)
        
        # Process each window
        for window in activity_windows:
            # Concatenate text from window
            window_text = ' '.join([f.get('text', '') for f in window])
            
            if not window_text.strip():
                continue
            
            # Analyze with Qwen
            analysis = await self.analyze_screen_context(window_text)
            
            if not analysis:
                continue
            
            # Reinforce anchors based on analysis
            await self._reinforce_from_analysis(analysis, window)
    
    def _group_frames_by_window(self, frames: List[Dict], window_seconds: int = 30) -> List[List[Dict]]:
        """Group frames into time windows for analysis"""
        if not frames:
            return []
        
        windows = []
        current_window = [frames[0]]
        window_start = datetime.fromisoformat(frames[0]['timestamp'])
        
        for frame in frames[1:]:
            frame_time = datetime.fromisoformat(frame['timestamp'])
            
            if (frame_time - window_start).total_seconds() <= window_seconds:
                current_window.append(frame)
            else:
                windows.append(current_window)
                current_window = [frame]
                window_start = frame_time
        
        if current_window:
            windows.append(current_window)
        
        return windows
    
    async def _reinforce_from_analysis(self, analysis: Dict, window: List[Dict]):
        """Reinforce anchors based on Qwen's analysis"""
        # Base reinforcement strength from focus score
        base_strength = analysis.get('focus_score', 0.5)
        
        # Files directly referenced get strongest reinforcement
        for filename in analysis.get('files_referenced', []):
            matched_anchors = self._find_matching_anchors(filename)
            for anchor_path in matched_anchors:
                self.anchor_manager.reinforce_on_access(
                    anchor_path,
                    strength=base_strength * 1.5  # Extra boost for direct reference
                )
                self.logger.info(f"Reinforced {anchor_path} from screen reference (strength: {base_strength * 1.5})")
        
        # Projects get moderate reinforcement
        for project in analysis.get('projects_mentioned', []):
            # Find all files in project
            project_files = self._find_project_files(project)
            for file_path in project_files:
                self.anchor_manager.reinforce_on_access(
                    file_path,
                    strength=base_strength * 0.5  # Lighter touch for project association
                )
        
        # Track work type for metrics
        work_type = analysis.get('work_type', 'unknown')
        self._record_activity_metric(work_type, base_strength)
    
    def _find_matching_anchors(self, filename: str) -> List[str]:
        """Find anchor paths that match a filename reference"""
        matches = []
        filename_lower = filename.lower()
        
        for anchor_path in self.anchor_manager.anchors.keys():
            anchor_name = Path(anchor_path).name.lower()
            anchor_stem = Path(anchor_path).stem.lower()
            
            # Exact match or stem match
            if filename_lower in anchor_name or filename_lower in anchor_stem:
                matches.append(anchor_path)
            # Partial match (for cases like "README" matching "readme.md")
            elif anchor_stem in filename_lower:
                matches.append(anchor_path)
        
        return matches
    
    def _find_project_files(self, project_name: str) -> List[str]:
        """Find all files that might belong to a project"""
        project_files = []
        project_lower = project_name.lower()
        
        for anchor_path in self.anchor_manager.anchors.keys():
            # Check if project name appears in the path
            if project_lower in anchor_path.lower():
                project_files.append(anchor_path)
        
        return project_files
    
    def _record_activity_metric(self, work_type: str, focus_score: float):
        """Record activity metrics for analysis"""
        try:
            conn = sqlite3.connect(str(self.workspace_root / '.ubiquity' / 'anchors.db'))
            cursor = conn.cursor()
            
            cursor.execute('''
                CREATE TABLE IF NOT EXISTS screenpipe_activity (
                    timestamp TEXT,
                    work_type TEXT,
                    focus_score REAL
                )
            ''')
            
            cursor.execute('''
                INSERT INTO screenpipe_activity VALUES (?, ?, ?)
            ''', (datetime.now().isoformat(), work_type, focus_score))
            
            conn.commit()
            conn.close()
            
        except Exception as e:
            self.logger.error(f"Failed to record metric: {e}")
    
    async def continuous_monitor(self, interval_minutes: int = 5):
        """
        Continuously monitor Screenpipe and update anchors.
        This runs as a background service.
        """
        self.logger.info("Starting continuous Screenpipe monitoring")
        
        while True:
            try:
                await self.process_activity_window()
                
                # Periodic decay (every hour)
                if datetime.now().minute == 0:
                    decayed = self.anchor_manager.decay_sweep()
                    if decayed:
                        self.logger.info(f"Decay sweep removed {len(decayed)} anchors")
                
            except Exception as e:
                self.logger.error(f"Monitor error: {e}")
            
            # Wait for next interval
            await asyncio.sleep(interval_minutes * 60)
    
    def get_activity_report(self) -> Dict:
        """Generate report on screen-based activity"""
        try:
            conn = sqlite3.connect(str(self.workspace_root / '.ubiquity' / 'anchors.db'))
            cursor = conn.cursor()
            
            # Get work type distribution
            cursor.execute('''
                SELECT work_type, COUNT(*), AVG(focus_score)
                FROM screenpipe_activity
                WHERE timestamp > datetime('now', '-1 day')
                GROUP BY work_type
            ''')
            
            work_distribution = {}
            for work_type, count, avg_focus in cursor.fetchall():
                work_distribution[work_type] = {
                    'count': count,
                    'avg_focus': avg_focus
                }
            
            # Get recent high-focus periods
            cursor.execute('''
                SELECT timestamp, work_type, focus_score
                FROM screenpipe_activity
                WHERE focus_score > 0.7
                AND timestamp > datetime('now', '-1 day')
                ORDER BY focus_score DESC
                LIMIT 10
            ''')
            
            high_focus_periods = []
            for timestamp, work_type, focus in cursor.fetchall():
                high_focus_periods.append({
                    'time': timestamp,
                    'type': work_type,
                    'focus': focus
                })
            
            conn.close()
            
            return {
                'work_distribution': work_distribution,
                'high_focus_periods': high_focus_periods,
                'total_sessions': sum(w['count'] for w in work_distribution.values())
            }
            
        except Exception as e:
            self.logger.error(f"Failed to generate report: {e}")
            return {}


async def main():
    """Main entry point"""
    import argparse
    
    parser = argparse.ArgumentParser(description='Ubiquity Screenpipe Integration')
    parser.add_argument('--workspace', default='.', help='Workspace root directory')
    parser.add_argument('--screenpipe-db', help='Path to Screenpipe database')
    parser.add_argument('--once', action='store_true', help='Run once instead of continuous')
    parser.add_argument('--report', action='store_true', help='Show activity report')
    
    args = parser.parse_args()
    
    # Create bridge
    bridge = ScreenpipeAnchorBridge(
        args.workspace,
        args.screenpipe_db
    )
    
    if args.report:
        report = bridge.get_activity_report()
        print("\n=== Screenpipe Activity Report ===")
        print(f"Total sessions: {report.get('total_sessions', 0)}")
        
        print("\nWork Distribution (24h):")
        for work_type, stats in report.get('work_distribution', {}).items():
            print(f"  {work_type}: {stats['count']} sessions, {stats['avg_focus']:.2f} avg focus")
        
        print("\nHigh Focus Periods:")
        for period in report.get('high_focus_periods', [])[:5]:
            print(f"  {period['time']}: {period['type']} ({period['focus']:.2f} focus)")
    
    elif args.once:
        # Run once
        await bridge.process_activity_window()
        print("Processed current activity window")
    
    else:
        # Continuous monitoring
        print(f"Starting continuous monitoring of {args.workspace}")
        print("Press Ctrl+C to stop")
        
        try:
            await bridge.continuous_monitor()
        except KeyboardInterrupt:
            print("\nMonitoring stopped")


if __name__ == '__main__':
    asyncio.run(main())
