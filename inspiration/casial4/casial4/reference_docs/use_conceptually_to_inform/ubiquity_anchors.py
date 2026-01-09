#!/usr/bin/env python3
"""
Ubiquity Workspace Anchors
==========================
Context management with decay and reinforcement based on actual usage.
Inspired by Ubiquity OS's anchor system but adapted for local file management.

Core principle: Context persists through use, not declaration.
"""

import os
import json
import sqlite3
import hashlib
from datetime import datetime, timedelta
from pathlib import Path
from typing import Dict, List, Optional, Tuple
import math

class UbiquityAnchor:
    """
    Represents a context anchor for a file or directory.
    Anchors decay over time unless reinforced through use.
    """
    
    def __init__(self, path: str, base_importance: float = 1.0):
        self.path = path
        self.created_at = datetime.now()
        self.last_accessed = datetime.now()
        self.base_importance = base_importance
        self.reinforcement_score = 0
        self.access_count = 0
        self.link_count = 0
        self.semantic_hash = self._calculate_semantic_hash()
        self.semantic_drift_history = []
        
    def _calculate_semantic_hash(self) -> str:
        """Generate a hash representing the semantic content"""
        # For now, simple hash of path + stats
        # In production, would analyze actual content
        content = f"{self.path}:{os.path.getmtime(self.path) if os.path.exists(self.path) else 0}"
        return hashlib.sha256(content.encode()).hexdigest()[:16]
    
    def calculate_current_importance(self, decay_days: int = 7) -> float:
        """
        Calculate current importance with exponential decay.
        Mirrors Ubiquity OS's anchor decay mechanism.
        """
        days_since_access = (datetime.now() - self.last_accessed).days
        
        # Exponential decay factor
        decay_factor = math.exp(-days_since_access / decay_days)
        
        # Current importance = base * decay + reinforcement
        current = (self.base_importance * decay_factor) + self.reinforcement_score
        
        return max(0, current)  # Never go negative
    
    def reinforce(self, strength: float = 0.1):
        """Reinforce this anchor through use"""
        self.reinforcement_score += strength
        self.access_count += 1
        self.last_accessed = datetime.now()
        
        # Check for semantic drift
        new_hash = self._calculate_semantic_hash()
        if new_hash != self.semantic_hash:
            self.semantic_drift_history.append({
                'timestamp': datetime.now().isoformat(),
                'old_hash': self.semantic_hash,
                'new_hash': new_hash
            })
            self.semantic_hash = new_hash
    
    def should_decay(self, threshold: float = 0.1) -> bool:
        """Determine if this anchor should be removed due to decay"""
        return self.calculate_current_importance() < threshold

class AnchorManager:
    """
    Manages all anchors in the Ubiquity Workspace.
    Handles persistence, decay, and reinforcement.
    """
    
    def __init__(self, workspace_root: str, db_path: str = None):
        self.workspace_root = Path(workspace_root)
        self.db_path = db_path or self.workspace_root / '.ubiquity' / 'anchors.db'
        self.anchors: Dict[str, UbiquityAnchor] = {}
        
        # Ensure .ubiquity directory exists
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        
        # Initialize database
        self._init_db()
        
        # Load existing anchors
        self._load_anchors()
    
    def _init_db(self):
        """Initialize SQLite database for anchor persistence"""
        self.conn = sqlite3.connect(str(self.db_path))
        self.cursor = self.conn.cursor()
        
        self.cursor.execute('''
            CREATE TABLE IF NOT EXISTS anchors (
                path TEXT PRIMARY KEY,
                created_at TEXT,
                last_accessed TEXT,
                base_importance REAL,
                reinforcement_score REAL,
                access_count INTEGER,
                link_count INTEGER,
                semantic_hash TEXT,
                semantic_drift_history TEXT
            )
        ''')
        
        self.cursor.execute('''
            CREATE TABLE IF NOT EXISTS metrics (
                timestamp TEXT,
                total_anchors INTEGER,
                active_anchors INTEGER,
                decayed_today INTEGER,
                reinforced_today INTEGER,
                avg_importance REAL
            )
        ''')
        
        self.conn.commit()
    
    def _load_anchors(self):
        """Load anchors from database"""
        self.cursor.execute('SELECT * FROM anchors')
        for row in self.cursor.fetchall():
            anchor = UbiquityAnchor(row[0])
            anchor.created_at = datetime.fromisoformat(row[1])
            anchor.last_accessed = datetime.fromisoformat(row[2])
            anchor.base_importance = row[3]
            anchor.reinforcement_score = row[4]
            anchor.access_count = row[5]
            anchor.link_count = row[6]
            anchor.semantic_hash = row[7]
            anchor.semantic_drift_history = json.loads(row[8] or '[]')
            
            self.anchors[row[0]] = anchor
    
    def create_anchor(self, path: str, importance: float = 1.0) -> UbiquityAnchor:
        """Create a new anchor for a file or directory"""
        full_path = str(self.workspace_root / path)
        
        if full_path in self.anchors:
            # Reinforce existing anchor instead
            self.anchors[full_path].reinforce()
            return self.anchors[full_path]
        
        anchor = UbiquityAnchor(full_path, importance)
        self.anchors[full_path] = anchor
        
        # Persist to database
        self._save_anchor(anchor)
        
        return anchor
    
    def _save_anchor(self, anchor: UbiquityAnchor):
        """Save anchor to database"""
        self.cursor.execute('''
            INSERT OR REPLACE INTO anchors VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', (
            anchor.path,
            anchor.created_at.isoformat(),
            anchor.last_accessed.isoformat(),
            anchor.base_importance,
            anchor.reinforcement_score,
            anchor.access_count,
            anchor.link_count,
            anchor.semantic_hash,
            json.dumps(anchor.semantic_drift_history)
        ))
        self.conn.commit()
    
    def reinforce_on_access(self, path: str, strength: float = 0.1):
        """Reinforce an anchor when its file is accessed"""
        full_path = str(self.workspace_root / path)
        
        if full_path not in self.anchors:
            # Auto-create anchor on first access
            self.create_anchor(path)
        
        anchor = self.anchors[full_path]
        anchor.reinforce(strength)
        self._save_anchor(anchor)
    
    def decay_sweep(self, threshold: float = 0.1) -> List[str]:
        """
        Perform decay sweep, removing anchors below threshold.
        Returns list of decayed anchor paths.
        """
        decayed = []
        
        for path, anchor in list(self.anchors.items()):
            if anchor.should_decay(threshold):
                decayed.append(path)
                del self.anchors[path]
                
                # Remove from database
                self.cursor.execute('DELETE FROM anchors WHERE path = ?', (path,))
        
        self.conn.commit()
        
        # Record metrics
        self._record_metrics(decayed_count=len(decayed))
        
        return decayed
    
    def get_hot_files(self, top_n: int = 20) -> List[Tuple[str, float]]:
        """Get the most important files based on current importance"""
        ranked = []
        
        for path, anchor in self.anchors.items():
            importance = anchor.calculate_current_importance()
            if importance > 0:
                ranked.append((path, importance))
        
        ranked.sort(key=lambda x: x[1], reverse=True)
        return ranked[:top_n]
    
    def detect_semantic_drift(self) -> List[Dict]:
        """Find files with semantic drift (content changes)"""
        drifted = []
        
        for path, anchor in self.anchors.items():
            if anchor.semantic_drift_history:
                drifted.append({
                    'path': path,
                    'drift_count': len(anchor.semantic_drift_history),
                    'last_drift': anchor.semantic_drift_history[-1]['timestamp'],
                    'importance': anchor.calculate_current_importance()
                })
        
        return sorted(drifted, key=lambda x: x['drift_count'], reverse=True)
    
    def _record_metrics(self, decayed_count: int = 0, reinforced_count: int = 0):
        """Record operational metrics"""
        active_anchors = sum(1 for a in self.anchors.values() 
                           if a.calculate_current_importance() > 0.1)
        
        avg_importance = sum(a.calculate_current_importance() 
                           for a in self.anchors.values()) / max(len(self.anchors), 1)
        
        self.cursor.execute('''
            INSERT INTO metrics VALUES (?, ?, ?, ?, ?, ?)
        ''', (
            datetime.now().isoformat(),
            len(self.anchors),
            active_anchors,
            decayed_count,
            reinforced_count,
            avg_importance
        ))
        self.conn.commit()
    
    def get_metrics_report(self) -> Dict:
        """Generate metrics report on anchor system health"""
        # Current state
        total_anchors = len(self.anchors)
        active_anchors = sum(1 for a in self.anchors.values() 
                           if a.calculate_current_importance() > 0.1)
        
        # Hot files
        hot_files = self.get_hot_files(10)
        
        # Semantic drift
        drifted = self.detect_semantic_drift()
        
        # Historical metrics
        self.cursor.execute('''
            SELECT COUNT(*), 
                   SUM(decayed_today),
                   SUM(reinforced_today),
                   AVG(avg_importance)
            FROM metrics 
            WHERE timestamp > datetime('now', '-7 days')
        ''')
        week_stats = self.cursor.fetchone()
        
        return {
            'current': {
                'total_anchors': total_anchors,
                'active_anchors': active_anchors,
                'active_percentage': (active_anchors / max(total_anchors, 1)) * 100
            },
            'hot_files': hot_files[:5],  # Top 5 for summary
            'semantic_drift': {
                'files_with_drift': len(drifted),
                'top_drifted': drifted[:3] if drifted else []
            },
            'week_summary': {
                'measurements': week_stats[0] if week_stats else 0,
                'total_decayed': week_stats[1] if week_stats else 0,
                'total_reinforced': week_stats[2] if week_stats else 0,
                'avg_importance': week_stats[3] if week_stats else 0
            }
        }
    
    def close(self):
        """Clean up database connection"""
        self.conn.close()


def main():
    """Example usage and testing"""
    import argparse
    
    parser = argparse.ArgumentParser(description='Ubiquity Workspace Anchor System')
    parser.add_argument('--workspace', default='.', help='Workspace root directory')
    parser.add_argument('--scan', action='store_true', help='Scan workspace for files to anchor')
    parser.add_argument('--decay', action='store_true', help='Run decay sweep')
    parser.add_argument('--report', action='store_true', help='Generate metrics report')
    parser.add_argument('--hot', type=int, help='Show top N hot files')
    parser.add_argument('--drift', action='store_true', help='Show semantic drift report')
    
    args = parser.parse_args()
    
    manager = AnchorManager(args.workspace)
    
    if args.scan:
        print("Scanning workspace for markdown files...")
        for root, dirs, files in os.walk(args.workspace):
            # Skip hidden directories
            dirs[:] = [d for d in dirs if not d.startswith('.')]
            
            for file in files:
                if file.endswith('.md'):
                    rel_path = os.path.relpath(os.path.join(root, file), args.workspace)
                    anchor = manager.create_anchor(rel_path)
                    print(f"Anchored: {rel_path}")
    
    if args.decay:
        print("Running decay sweep...")
        decayed = manager.decay_sweep()
        print(f"Decayed {len(decayed)} anchors")
        for path in decayed[:10]:  # Show first 10
            print(f"  - {path}")
    
    if args.hot:
        print(f"\nTop {args.hot} Hot Files:")
        for path, importance in manager.get_hot_files(args.hot):
            rel_path = os.path.relpath(path, args.workspace)
            print(f"  {importance:.3f} - {rel_path}")
    
    if args.drift:
        print("\nSemantic Drift Report:")
        drifted = manager.detect_semantic_drift()
        for item in drifted[:10]:
            print(f"  {item['drift_count']} changes - {item['path']}")
            print(f"    Last drift: {item['last_drift']}")
    
    if args.report:
        print("\n=== Ubiquity Anchor System Report ===")
        report = manager.get_metrics_report()
        
        print(f"\nCurrent State:")
        print(f"  Total anchors: {report['current']['total_anchors']}")
        print(f"  Active anchors: {report['current']['active_anchors']}")
        print(f"  Active percentage: {report['current']['active_percentage']:.1f}%")
        
        print(f"\nHot Files (Top 5):")
        for path, importance in report['hot_files']:
            print(f"  {importance:.3f} - {os.path.basename(path)}")
        
        print(f"\nSemantic Drift:")
        print(f"  Files with drift: {report['semantic_drift']['files_with_drift']}")
        
        print(f"\nWeek Summary:")
        print(f"  Measurements: {report['week_summary']['measurements']}")
        print(f"  Total decayed: {report['week_summary']['total_decayed']}")
        print(f"  Total reinforced: {report['week_summary']['total_reinforced']}")
    
    manager.close()


if __name__ == '__main__':
    main()
