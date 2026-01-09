#!/usr/bin/env python3
"""
Ubiquity Dashboard
==================
Terminal-based dashboard for monitoring anchor system health.
Shows hot files, decay patterns, semantic drift, and system coherence.
"""

import os
import sys
import time
import curses
from datetime import datetime, timedelta
from pathlib import Path
from typing import List, Tuple
import math

from ubiquity_anchors import AnchorManager

class UbiquityDashboard:
    """
    Terminal dashboard for Ubiquity Workspace monitoring.
    Displays real-time anchor system health and metrics.
    """
    
    def __init__(self, workspace_root: str):
        self.workspace_root = Path(workspace_root).resolve()
        self.anchor_manager = AnchorManager(workspace_root)
        self.refresh_rate = 5  # seconds
        
        # Dashboard state
        self.selected_panel = 0
        self.panels = ['hot_files', 'drift', 'metrics', 'coherence']
        
        # Colors
        self.colors = {}
    
    def init_colors(self):
        """Initialize color pairs for the dashboard"""
        curses.init_pair(1, curses.COLOR_GREEN, curses.COLOR_BLACK)   # Good/Active
        curses.init_pair(2, curses.COLOR_YELLOW, curses.COLOR_BLACK)  # Warning/Warm
        curses.init_pair(3, curses.COLOR_RED, curses.COLOR_BLACK)     # Alert/Cold
        curses.init_pair(4, curses.COLOR_CYAN, curses.COLOR_BLACK)    # Info
        curses.init_pair(5, curses.COLOR_WHITE, curses.COLOR_BLACK)   # Normal
        curses.init_pair(6, curses.COLOR_BLUE, curses.COLOR_BLACK)    # Headers
        
        self.colors = {
            'good': curses.color_pair(1),
            'warning': curses.color_pair(2),
            'alert': curses.color_pair(3),
            'info': curses.color_pair(4),
            'normal': curses.color_pair(5),
            'header': curses.color_pair(6) | curses.A_BOLD
        }
    
    def draw_header(self, stdscr, height, width):
        """Draw the dashboard header"""
        title = "═══ UBIQUITY WORKSPACE ═══"
        subtitle = "Coherence Under Load"
        timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        
        # Draw title
        title_x = (width - len(title)) // 2
        stdscr.addstr(0, title_x, title, self.colors['header'])
        
        # Draw subtitle
        subtitle_x = (width - len(subtitle)) // 2
        stdscr.addstr(1, subtitle_x, subtitle, self.colors['info'])
        
        # Draw timestamp
        stdscr.addstr(1, width - len(timestamp) - 1, timestamp, self.colors['normal'])
        
        # Draw separator
        stdscr.addstr(2, 0, "─" * width, self.colors['normal'])
    
    def draw_hot_files_panel(self, stdscr, y, x, height, width):
        """Draw the hot files panel"""
        panel_height = height - 4
        panel_width = width // 2 - 2
        
        # Panel header
        stdscr.addstr(y, x, "╔" + "═" * (panel_width - 2) + "╗", self.colors['header'])
        title = " HOT FILES "
        title_x = x + (panel_width - len(title)) // 2
        stdscr.addstr(y, title_x, title, self.colors['header'])
        
        # Get hot files
        hot_files = self.anchor_manager.get_hot_files(panel_height - 3)
        
        # Draw files
        for i, (path, importance) in enumerate(hot_files):
            if i >= panel_height - 3:
                break
            
            # Format path
            rel_path = os.path.basename(path)
            if len(rel_path) > panel_width - 10:
                rel_path = rel_path[:panel_width - 13] + "..."
            
            # Choose color based on importance
            if importance > 5.0:
                color = self.colors['good']
            elif importance > 2.0:
                color = self.colors['warning']
            else:
                color = self.colors['normal']
            
            # Draw bar
            bar_width = int((importance / 10.0) * (panel_width - len(rel_path) - 8))
            bar = "█" * min(bar_width, panel_width - len(rel_path) - 8)
            
            line = f"║ {rel_path:<{panel_width - 8}} {bar:<5}║"
            stdscr.addstr(y + i + 2, x, line[:panel_width], color)
        
        # Panel footer
        stdscr.addstr(y + panel_height - 1, x, "╚" + "═" * (panel_width - 2) + "╝", self.colors['header'])
    
    def draw_drift_panel(self, stdscr, y, x, height, width):
        """Draw the semantic drift panel"""
        panel_height = height - 4
        panel_width = width // 2 - 2
        
        # Panel header
        stdscr.addstr(y, x, "╔" + "═" * (panel_width - 2) + "╗", self.colors['header'])
        title = " SEMANTIC DRIFT "
        title_x = x + (panel_width - len(title)) // 2
        stdscr.addstr(y, title_x, title, self.colors['header'])
        
        # Get drift data
        drifted = self.anchor_manager.detect_semantic_drift()
        
        # Draw drift entries
        for i, item in enumerate(drifted[:panel_height - 3]):
            if i >= panel_height - 3:
                break
            
            # Format filename
            filename = os.path.basename(item['path'])
            if len(filename) > panel_width - 15:
                filename = filename[:panel_width - 18] + "..."
            
            # Choose color based on drift count
            if item['drift_count'] > 10:
                color = self.colors['alert']
            elif item['drift_count'] > 5:
                color = self.colors['warning']
            else:
                color = self.colors['normal']
            
            # Format line
            line = f"║ {filename:<{panel_width - 10}} {item['drift_count']:3d}║"
            stdscr.addstr(y + i + 2, x, line[:panel_width], color)
        
        # Panel footer
        stdscr.addstr(y + panel_height - 1, x, "╚" + "═" * (panel_width - 2) + "╝", self.colors['header'])
    
    def draw_metrics_panel(self, stdscr, y, x, height, width):
        """Draw the metrics panel"""
        panel_width = width - 2
        
        # Get metrics
        report = self.anchor_manager.get_metrics_report()
        
        # Panel header
        stdscr.addstr(y, x, "╔" + "═" * (panel_width - 2) + "╗", self.colors['header'])
        title = " SYSTEM METRICS "
        title_x = x + (panel_width - len(title)) // 2
        stdscr.addstr(y, title_x, title, self.colors['header'])
        
        # Draw metrics
        metrics_y = y + 2
        
        # Current state
        total = report['current']['total_anchors']
        active = report['current']['active_anchors']
        percentage = report['current']['active_percentage']
        
        # Choose color based on health
        if percentage > 70:
            health_color = self.colors['good']
            health_text = "HEALTHY"
        elif percentage > 40:
            health_color = self.colors['warning']
            health_text = "MODERATE"
        else:
            health_color = self.colors['alert']
            health_text = "NEEDS ATTENTION"
        
        stdscr.addstr(metrics_y, x + 2, f"System Health: {health_text}", health_color)
        metrics_y += 2
        
        stdscr.addstr(metrics_y, x + 2, f"Total Anchors:  {total:5d}", self.colors['normal'])
        metrics_y += 1
        stdscr.addstr(metrics_y, x + 2, f"Active Anchors: {active:5d} ({percentage:.1f}%)", self.colors['info'])
        metrics_y += 2
        
        # Week summary
        week = report['week_summary']
        stdscr.addstr(metrics_y, x + 2, "Week Summary:", self.colors['header'])
        metrics_y += 1
        stdscr.addstr(metrics_y, x + 2, f"  Decayed:    {week['total_decayed'] or 0:5d}", self.colors['alert'])
        metrics_y += 1
        stdscr.addstr(metrics_y, x + 2, f"  Reinforced: {week['total_reinforced'] or 0:5d}", self.colors['good'])
        
        # Panel footer
        stdscr.addstr(y + height - 1, x, "╚" + "═" * (panel_width - 2) + "╝", self.colors['header'])
    
    def draw_coherence_graph(self, stdscr, y, x, height, width):
        """Draw the coherence under load visualization"""
        panel_width = width - 2
        panel_height = height
        
        # Panel header
        stdscr.addstr(y, x, "╔" + "═" * (panel_width - 2) + "╗", self.colors['header'])
        title = " COHERENCE UNDER LOAD "
        title_x = x + (panel_width - len(title)) // 2
        stdscr.addstr(y, title_x, title, self.colors['header'])
        
        # Calculate coherence score
        report = self.anchor_manager.get_metrics_report()
        active_pct = report['current']['active_percentage']
        drift_count = report['semantic_drift']['files_with_drift']
        
        # Simple coherence calculation
        coherence = min(100, active_pct * 0.7 + max(0, (100 - drift_count * 2)) * 0.3)
        
        # Draw coherence bar
        bar_y = y + 3
        bar_width = panel_width - 6
        filled = int((coherence / 100.0) * bar_width)
        
        # Choose color
        if coherence > 80:
            bar_color = self.colors['good']
        elif coherence > 50:
            bar_color = self.colors['warning']
        else:
            bar_color = self.colors['alert']
        
        # Draw the bar
        bar = "█" * filled + "░" * (bar_width - filled)
        stdscr.addstr(bar_y, x + 3, bar, bar_color)
        
        # Draw percentage
        pct_text = f"{coherence:.1f}%"
        stdscr.addstr(bar_y + 1, x + (panel_width - len(pct_text)) // 2, pct_text, bar_color | curses.A_BOLD)
        
        # Draw status message
        if coherence > 80:
            status = "System maintaining coherence excellently"
        elif coherence > 50:
            status = "Some drift detected, attention recommended"
        else:
            status = "Significant drift, immediate attention needed"
        
        status_y = bar_y + 3
        stdscr.addstr(status_y, x + 3, status, bar_color)
        
        # Panel footer
        stdscr.addstr(y + panel_height - 1, x, "╚" + "═" * (panel_width - 2) + "╝", self.colors['header'])
    
    def draw_help_line(self, stdscr, height, width):
        """Draw the help line at the bottom"""
        help_text = " [Q]uit | [R]efresh | [D]ecay Sweep | [←→] Navigate Panels "
        stdscr.addstr(height - 1, 0, help_text[:width], self.colors['info'])
    
    def run(self, stdscr):
        """Main dashboard loop"""
        # Initialize curses
        curses.curs_set(0)  # Hide cursor
        stdscr.nodelay(True)  # Non-blocking input
        stdscr.clear()
        
        # Initialize colors
        self.init_colors()
        
        last_refresh = 0
        
        while True:
            # Get terminal size
            height, width = stdscr.getmaxyx()
            
            # Clear screen
            stdscr.clear()
            
            # Draw header
            self.draw_header(stdscr, height, width)
            
            # Draw panels
            panel_y = 4
            left_panel_x = 1
            right_panel_x = width // 2 + 1
            panel_height = (height - 8) // 2
            
            # Top panels
            self.draw_hot_files_panel(stdscr, panel_y, left_panel_x, panel_height, width)
            self.draw_drift_panel(stdscr, panel_y, right_panel_x, panel_height, width)
            
            # Bottom panels
            bottom_y = panel_y + panel_height
            self.draw_metrics_panel(stdscr, bottom_y, left_panel_x, panel_height, width // 2)
            self.draw_coherence_graph(stdscr, bottom_y, right_panel_x, panel_height, width // 2)
            
            # Draw help line
            self.draw_help_line(stdscr, height, width)
            
            # Refresh display
            stdscr.refresh()
            
            # Handle input
            key = stdscr.getch()
            
            if key == ord('q') or key == ord('Q'):
                break
            elif key == ord('r') or key == ord('R'):
                last_refresh = 0  # Force refresh
            elif key == ord('d') or key == ord('D'):
                # Run decay sweep
                decayed = self.anchor_manager.decay_sweep()
                status = f"Decayed {len(decayed)} anchors"
                stdscr.addstr(height - 2, 0, status, self.colors['info'])
                stdscr.refresh()
                time.sleep(2)
            elif key == curses.KEY_LEFT:
                self.selected_panel = (self.selected_panel - 1) % len(self.panels)
            elif key == curses.KEY_RIGHT:
                self.selected_panel = (self.selected_panel + 1) % len(self.panels)
            
            # Auto-refresh
            current_time = time.time()
            if current_time - last_refresh > self.refresh_rate:
                last_refresh = current_time
            
            # Small delay to reduce CPU usage
            time.sleep(0.1)
        
        # Cleanup
        self.anchor_manager.close()


def main():
    """Main entry point"""
    import argparse
    
    parser = argparse.ArgumentParser(description='Ubiquity Workspace Dashboard')
    parser.add_argument('--workspace', default='.', help='Workspace root directory')
    
    args = parser.parse_args()
    
    # Resolve workspace path
    workspace = Path(args.workspace).resolve()
    
    if not workspace.exists():
        print(f"Error: Workspace {workspace} does not exist")
        sys.exit(1)
    
    # Create and run dashboard
    dashboard = UbiquityDashboard(workspace)
    
    try:
        curses.wrapper(dashboard.run)
    except KeyboardInterrupt:
        print("\nDashboard stopped.")
    except Exception as e:
        print(f"Dashboard error: {e}")
        raise


if __name__ == '__main__':
    main()
