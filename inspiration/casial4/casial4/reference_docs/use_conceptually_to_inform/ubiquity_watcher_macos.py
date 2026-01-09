#!/usr/bin/env python3
"""
Ubiquity macOS Watcher
======================
Monitors file system events on macOS and reinforces anchors based on actual usage.
Uses FSEvents for efficient file system monitoring.
"""

import os
import sys
import time
import subprocess
import json
from pathlib import Path
from datetime import datetime
from typing import Set, Dict
import logging

# For macOS file watching
try:
    from fsevents import Observer, Stream
except ImportError:
    print("Installing fsevents for macOS file watching...")
    subprocess.check_call([sys.executable, "-m", "pip", "install", "pyobjc-framework-FSEvents"])
    from fsevents import Observer, Stream

from ubiquity_anchors import AnchorManager

class UbiquityWatcher:
    """
    Watches file system events and reinforces anchors based on actual usage.
    Integrates with macOS metadata for richer context.
    """
    
    def __init__(self, workspace_root: str, anchor_manager: AnchorManager = None):
        self.workspace_root = Path(workspace_root).resolve()
        self.anchor_manager = anchor_manager or AnchorManager(workspace_root)
        
        # Track recent events to avoid duplicate reinforcement
        self.recent_events: Dict[str, datetime] = {}
        self.debounce_seconds = 2  # Ignore repeated events within 2 seconds
        
        # Setup logging
        log_path = self.workspace_root / '.ubiquity' / 'watcher.log'
        log_path.parent.mkdir(parents=True, exist_ok=True)
        
        logging.basicConfig(
            level=logging.INFO,
            format='%(asctime)s - %(levelname)s - %(message)s',
            handlers=[
                logging.FileHandler(log_path),
                logging.StreamHandler()
            ]
        )
        self.logger = logging.getLogger(__name__)
        
        # File patterns to watch
        self.watch_patterns = {
            '.md', '.txt', '.py', '.js', '.jsx', '.ts', '.tsx',
            '.json', '.yaml', '.yml', '.toml', '.env', '.csv'
        }
        
        # Directories to ignore
        self.ignore_dirs = {
            '.git', 'node_modules', '.ubiquity', '__pycache__',
            '.pytest_cache', 'dist', 'build', '.next', '.DS_Store'
        }
    
    def should_track_file(self, path: str) -> bool:
        """Determine if a file should be tracked"""
        path_obj = Path(path)
        
        # Check if in ignored directory
        for part in path_obj.parts:
            if part in self.ignore_dirs:
                return False
        
        # Check file extension
        return path_obj.suffix in self.watch_patterns
    
    def is_debounced(self, path: str) -> bool:
        """Check if event is within debounce window"""
        if path in self.recent_events:
            time_diff = (datetime.now() - self.recent_events[path]).total_seconds()
            return time_diff < self.debounce_seconds
        return False
    
    def handle_file_event(self, path: str, event_type: str):
        """Handle a file system event"""
        if not self.should_track_file(path):
            return
        
        # Debounce check
        if self.is_debounced(path):
            return
        
        # Update debounce tracker
        self.recent_events[path] = datetime.now()
        
        # Clean old entries from debounce tracker
        cutoff = datetime.now()
        self.recent_events = {
            p: t for p, t in self.recent_events.items()
            if (cutoff - t).total_seconds() < 60
        }
        
        # Calculate relative path
        try:
            rel_path = Path(path).relative_to(self.workspace_root)
        except ValueError:
            # Path is outside workspace
            return
        
        # Reinforce anchor based on event type
        strength = self.calculate_reinforcement_strength(event_type)
        self.anchor_manager.reinforce_on_access(str(rel_path), strength)
        
        # Get macOS metadata for richer context
        metadata = self.get_macos_metadata(path)
        if metadata:
            self.enrich_anchor_with_metadata(str(rel_path), metadata)
        
        self.logger.info(f"Reinforced anchor: {rel_path} (event: {event_type}, strength: {strength})")
    
    def calculate_reinforcement_strength(self, event_type: str) -> float:
        """Calculate reinforcement strength based on event type"""
        strengths = {
            'Created': 0.5,
            'Modified': 0.3,
            'Renamed': 0.2,
            'ItemXattrMod': 0.1,  # Extended attributes modified
            'ItemFinderInfoMod': 0.1,  # Finder info modified
            'ItemInodeMetaMod': 0.05,  # Basic metadata modified
        }
        return strengths.get(event_type, 0.1)
    
    def get_macos_metadata(self, path: str) -> Dict:
        """Extract macOS metadata using mdls"""
        try:
            # Run mdls to get Spotlight metadata
            result = subprocess.run(
                ['mdls', '-plist', '-', path],
                capture_output=True,
                text=True,
                timeout=5
            )
            
            if result.returncode != 0:
                return {}
            
            # Parse plist output
            import plistlib
            metadata = plistlib.loads(result.stdout.encode())
            
            # Extract relevant fields
            extracted = {}
            
            # Usage information
            if 'kMDItemUseCount' in metadata:
                extracted['use_count'] = metadata['kMDItemUseCount']
            if 'kMDItemLastUsedDate' in metadata:
                extracted['last_used'] = metadata['kMDItemLastUsedDate'].isoformat()
            if 'kMDItemUsedDates' in metadata:
                extracted['used_dates'] = [d.isoformat() for d in metadata['kMDItemUsedDates'][-5:]]
            
            # Tags and labels
            if 'kMDItemUserTags' in metadata:
                extracted['tags'] = metadata['kMDItemUserTags']
            if 'kMDItemFinderComment' in metadata:
                extracted['comment'] = metadata['kMDItemFinderComment']
            
            # Content info
            if 'kMDItemContentType' in metadata:
                extracted['content_type'] = metadata['kMDItemContentType']
            if 'kMDItemCreator' in metadata:
                extracted['creator'] = metadata['kMDItemCreator']
            
            return extracted
            
        except Exception as e:
            self.logger.debug(f"Could not get metadata for {path}: {e}")
            return {}
    
    def enrich_anchor_with_metadata(self, rel_path: str, metadata: Dict):
        """Enrich anchor with macOS metadata"""
        full_path = str(self.workspace_root / rel_path)
        
        if full_path in self.anchor_manager.anchors:
            anchor = self.anchor_manager.anchors[full_path]
            
            # Add reinforcement based on use count
            if 'use_count' in metadata:
                bonus_reinforcement = min(metadata['use_count'] * 0.01, 1.0)
                anchor.reinforce(bonus_reinforcement)
            
            # Update link count if we have tags
            if 'tags' in metadata:
                anchor.link_count = len(metadata['tags'])
            
            # Save enriched anchor
            self.anchor_manager._save_anchor(anchor)
    
    def start_watching(self):
        """Start watching file system events"""
        self.logger.info(f"Starting Ubiquity watcher on {self.workspace_root}")
        
        # Create FSEvents stream
        def callback(event):
            """FSEvents callback"""
            path = event.name
            flags = event.mask
            
            # Determine event type from flags
            event_types = []
            if flags & 0x00000100:  # ItemCreated
                event_types.append('Created')
            if flags & 0x00000200:  # ItemRemoved
                event_types.append('Removed')
            if flags & 0x00000800:  # ItemRenamed
                event_types.append('Renamed')
            if flags & 0x00001000:  # ItemModified
                event_types.append('Modified')
            if flags & 0x00002000:  # ItemFinderInfoMod
                event_types.append('ItemFinderInfoMod')
            if flags & 0x00004000:  # ItemChangeOwner
                event_types.append('ItemChangeOwner')
            if flags & 0x00008000:  # ItemXattrMod
                event_types.append('ItemXattrMod')
            if flags & 0x00010000:  # ItemIsFile
                event_types.append('ItemIsFile')
            if flags & 0x00020000:  # ItemIsDir
                event_types.append('ItemIsDir')
            
            # Handle each event type
            for event_type in event_types:
                if event_type not in ['ItemIsFile', 'ItemIsDir', 'Removed']:
                    self.handle_file_event(path, event_type)
        
        # Setup observer
        observer = Observer()
        stream = Stream(callback, str(self.workspace_root), file_events=True)
        observer.schedule(stream)
        
        # Start observing
        observer.start()
        
        try:
            self.logger.info("Watcher is running. Press Ctrl+C to stop.")
            while True:
                time.sleep(1)
                
                # Periodic decay sweep (every hour)
                if int(time.time()) % 3600 == 0:
                    self.logger.info("Running periodic decay sweep...")
                    decayed = self.anchor_manager.decay_sweep()
                    if decayed:
                        self.logger.info(f"Decayed {len(decayed)} anchors")
                
        except KeyboardInterrupt:
            self.logger.info("Stopping watcher...")
            observer.stop()
            observer.join()
            self.anchor_manager.close()
            self.logger.info("Watcher stopped.")
    
    def run_spotlight_scan(self):
        """
        Use Spotlight to find recently used files and reinforce their anchors.
        This catches files that were accessed while the watcher wasn't running.
        """
        self.logger.info("Running Spotlight scan for recently used files...")
        
        # Find markdown files used in the last 7 days
        query = f'kMDItemContentType == "net.daringfireball.markdown" && kMDItemLastUsedDate >= $time.now(-7d)'
        
        try:
            result = subprocess.run(
                ['mdfind', '-onlyin', str(self.workspace_root), query],
                capture_output=True,
                text=True,
                timeout=30
            )
            
            if result.returncode == 0:
                files = result.stdout.strip().split('\n')
                reinforced_count = 0
                
                for file_path in files:
                    if file_path and os.path.exists(file_path):
                        metadata = self.get_macos_metadata(file_path)
                        
                        # Calculate reinforcement based on use count
                        use_count = metadata.get('use_count', 1)
                        strength = min(use_count * 0.05, 1.0)
                        
                        # Reinforce anchor
                        rel_path = Path(file_path).relative_to(self.workspace_root)
                        self.anchor_manager.reinforce_on_access(str(rel_path), strength)
                        reinforced_count += 1
                
                self.logger.info(f"Reinforced {reinforced_count} anchors from Spotlight scan")
        
        except Exception as e:
            self.logger.error(f"Spotlight scan failed: {e}")


def main():
    """Main entry point for the watcher"""
    import argparse
    
    parser = argparse.ArgumentParser(description='Ubiquity macOS File Watcher')
    parser.add_argument('--workspace', default='.', help='Workspace root directory')
    parser.add_argument('--spotlight', action='store_true', help='Run Spotlight scan for recent files')
    parser.add_argument('--daemon', action='store_true', help='Run as background daemon')
    
    args = parser.parse_args()
    
    # Resolve workspace path
    workspace = Path(args.workspace).resolve()
    
    if not workspace.exists():
        print(f"Error: Workspace {workspace} does not exist")
        sys.exit(1)
    
    # Create watcher
    watcher = UbiquityWatcher(workspace)
    
    # Run Spotlight scan if requested
    if args.spotlight:
        watcher.run_spotlight_scan()
    
    # Run as daemon if requested
    if args.daemon:
        # Daemonize the process
        try:
            pid = os.fork()
            if pid > 0:
                # Parent process
                print(f"Watcher daemon started with PID {pid}")
                sys.exit(0)
        except OSError as e:
            print(f"Failed to daemonize: {e}")
            sys.exit(1)
        
        # Child process continues
        os.setsid()
        os.umask(0)
        
        # Redirect standard streams
        sys.stdin = open(os.devnull, 'r')
        sys.stdout = open(os.devnull, 'w')
        sys.stderr = open(os.devnull, 'w')
    
    # Start watching
    watcher.start_watching()


if __name__ == '__main__':
    main()
