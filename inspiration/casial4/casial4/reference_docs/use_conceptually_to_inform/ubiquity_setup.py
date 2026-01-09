#!/usr/bin/env python3
"""
Ubiquity Workspace Setup
========================
Quick setup and initialization for your Ubiquity anchor system.
"""

import os
import sys
import subprocess
from pathlib import Path
import argparse

def setup_workspace(workspace_path: str):
    """Initialize Ubiquity Workspace in the specified directory"""
    workspace = Path(workspace_path).resolve()
    
    print(f"🚀 Setting up Ubiquity Workspace in: {workspace}")
    
    # Create .ubiquity directory
    ubiquity_dir = workspace / '.ubiquity'
    ubiquity_dir.mkdir(exist_ok=True)
    
    print("✓ Created .ubiquity directory")
    
    # Check for required Python packages
    required_packages = []
    
    # Check macOS
    if sys.platform == 'darwin':
        try:
            import fsevents
        except ImportError:
            required_packages.append('pyobjc-framework-FSEvents')
    
    if required_packages:
        print(f"📦 Installing required packages: {', '.join(required_packages)}")
        subprocess.check_call([sys.executable, "-m", "pip", "install"] + required_packages)
    
    # Import anchor manager
    from ubiquity_anchors import AnchorManager
    
    # Initialize anchor system
    print("⚓ Initializing anchor system...")
    manager = AnchorManager(workspace)
    
    # Scan for existing markdown files
    print("🔍 Scanning for markdown files...")
    md_count = 0
    
    for root, dirs, files in os.walk(workspace):
        # Skip hidden directories
        dirs[:] = [d for d in dirs if not d.startswith('.')]
        
        for file in files:
            if file.endswith('.md'):
                rel_path = os.path.relpath(os.path.join(root, file), workspace)
                manager.create_anchor(rel_path)
                md_count += 1
                
                # Show progress
                if md_count % 100 == 0:
                    print(f"  Anchored {md_count} files...")
    
    print(f"✓ Anchored {md_count} markdown files")
    
    # Get initial metrics
    report = manager.get_metrics_report()
    
    print("\n📊 Initial System State:")
    print(f"  Total anchors: {report['current']['total_anchors']}")
    print(f"  Active anchors: {report['current']['active_anchors']}")
    print(f"  System health: {report['current']['active_percentage']:.1f}%")
    
    # Close manager
    manager.close()
    
    print("\n✅ Ubiquity Workspace setup complete!")
    
    return True

def print_usage():
    """Print usage instructions"""
    print("""
╔══════════════════════════════════════════════════════════════╗
║                  UBIQUITY WORKSPACE                          ║
║              Coherence Under Load for Your Files             ║
╚══════════════════════════════════════════════════════════════╝

Quick Start Guide:
─────────────────

1. Initialize your workspace:
   python ubiquity_setup.py --init /path/to/your/workspace

2. Start the file watcher (macOS):
   python ubiquity_watcher_macos.py --workspace /path/to/workspace

3. View the dashboard:
   python ubiquity_dashboard.py --workspace /path/to/workspace

4. Check hot files:
   python ubiquity_anchors.py --workspace /path/to/workspace --hot 10

5. Run decay sweep:
   python ubiquity_anchors.py --workspace /path/to/workspace --decay

6. Generate report:
   python ubiquity_anchors.py --workspace /path/to/workspace --report

Key Concepts:
────────────
• Anchors: Context points that decay unless reinforced through use
• Hot Files: Files with high importance scores (recently/frequently used)
• Semantic Drift: Files whose content has changed significantly
• Coherence: Overall system health based on active anchors and drift

The system tracks:
• File access patterns (reinforcement on use)
• Content changes (semantic drift detection)
• Temporal decay (unused files fade naturally)
• macOS metadata (tags, use counts, etc.)

Tips:
────
• Let the watcher run in the background to track usage
• Check the dashboard regularly to see patterns
• Files you actually use will naturally stay "hot"
• Unused files decay automatically - this is good!
• Semantic drift helps identify rapidly changing files

Remember: "Coherence under load, not optimization for applause"
""")

def main():
    parser = argparse.ArgumentParser(description='Ubiquity Workspace Setup')
    parser.add_argument('--init', metavar='PATH', help='Initialize workspace at PATH')
    parser.add_argument('--help-extended', action='store_true', help='Show extended usage guide')
    
    args = parser.parse_args()
    
    if args.help_extended:
        print_usage()
        sys.exit(0)
    
    if args.init:
        workspace = Path(args.init).resolve()
        
        if not workspace.exists():
            print(f"Error: Directory {workspace} does not exist")
            sys.exit(1)
        
        success = setup_workspace(workspace)
        
        if success:
            print("\nNext steps:")
            print("───────────")
            print(f"1. Start watcher: python ubiquity_watcher_macos.py --workspace {workspace}")
            print(f"2. View dashboard: python ubiquity_dashboard.py --workspace {workspace}")
            print(f"\nRun 'python ubiquity_setup.py --help-extended' for full usage guide")
    else:
        print("Ubiquity Workspace Setup")
        print("========================")
        print("\nTo initialize a workspace:")
        print("  python ubiquity_setup.py --init /path/to/workspace")
        print("\nFor full usage guide:")
        print("  python ubiquity_setup.py --help-extended")

if __name__ == '__main__':
    main()
