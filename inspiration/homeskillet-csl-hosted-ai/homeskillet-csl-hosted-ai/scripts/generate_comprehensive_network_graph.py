#!/usr/bin/env python3
"""
Generate comprehensive network graph visualization showing all project components
"""

import json
import matplotlib.pyplot as plt
import matplotlib.patches as patches
from matplotlib.patches import FancyBboxPatch, Circle, Rectangle
import numpy as np

# Set up the figure
fig, ax = plt.subplots(1, 1, figsize=(20, 16))

# Define color scheme
colors = {
    'rust': '#CE422B',
    'python': '#3776AB',
    'typescript': '#3178C6',
    'documentation': '#0366D6',
    'infrastructure': '#40C463',
    'ai_agent': '#9333EA',
    'compliance': '#F59E0B',
    'web': '#06B6D4',
    'integration': '#6B7280'
}

# Define component positions
positions = {
    # Core Rust Components (top layer)
    'orchestrator': (10, 14),
    'harpoon-core': (7, 14),
    'mcp_server': (13, 14),
    'service': (5, 13),
    'harpoon_bridge': (15, 13),
    'resources': (10, 12.5),
    'wasm_classifier': (3, 12),
    'engine_pymlx': (17, 12),
    'pyffi': (10, 11),
    
    # Python Components (middle layer)
    'ubiquity-harpoon': (10, 9),
    'api': (7, 8),
    'services': (13, 8),
    'rx_bus': (10, 7.5),
    'psi': (5, 7),
    'exchange': (15, 7),
    
    # Web Components (left side)
    'web-ui': (2, 9),
    'mcp-webstack': (2, 6),
    
    # Compliance & GTM (right side)
    'compliance_hub': (18, 9),
    'ai_agents': (18, 7),
    'gtm_docs': (18, 5),
    
    # Infrastructure (bottom)
    'docker': (6, 3),
    'kubernetes': (10, 3),
    'database': (14, 3),
    
    # Integrations (bottom corners)
    'github': (3, 2),
    'prometheus': (17, 2),
    'mlx': (10, 1)
}

# Draw components
def draw_component(name, pos, color, size=(2, 0.8), style='round'):
    x, y = pos
    if style == 'round':
        box = FancyBboxPatch((x-size[0]/2, y-size[1]/2), size[0], size[1],
                           boxstyle="round,pad=0.1",
                           facecolor=color, edgecolor='black', linewidth=2)
    else:
        box = Rectangle((x-size[0]/2, y-size[1]/2), size[0], size[1],
                       facecolor=color, edgecolor='black', linewidth=2)
    ax.add_patch(box)
    ax.text(x, y, name, ha='center', va='center', fontsize=9, fontweight='bold', color='white')

# Draw Rust crates
for crate in ['orchestrator', 'harpoon-core', 'mcp_server', 'service', 'harpoon_bridge', 
              'resources', 'wasm_classifier', 'engine_pymlx', 'pyffi']:
    draw_component(crate, positions[crate], colors['rust'])

# Draw Python components
draw_component('ubiquity-harpoon', positions['ubiquity-harpoon'], colors['python'], size=(3, 1))
for comp in ['api', 'services', 'rx_bus', 'psi', 'exchange']:
    draw_component(comp, positions[comp], colors['python'], size=(1.5, 0.7))

# Draw Web components
draw_component('web-ui', positions['web-ui'], colors['typescript'])
draw_component('mcp-webstack', positions['mcp-webstack'], colors['typescript'])

# Draw Compliance components
draw_component('Compliance\nHub', positions['compliance_hub'], colors['compliance'], size=(2.5, 1))
draw_component('AI Agents\n(4)', positions['ai_agents'], colors['ai_agent'])
draw_component('GTM Docs\n(35 files)', positions['gtm_docs'], colors['documentation'])

# Draw Infrastructure
draw_component('Docker', positions['docker'], colors['infrastructure'])
draw_component('Kubernetes', positions['kubernetes'], colors['infrastructure'])
draw_component('PostgreSQL', positions['database'], colors['infrastructure'])

# Draw Integrations
draw_component('GitHub', positions['github'], colors['integration'], size=(1.5, 0.7))
draw_component('Prometheus', positions['prometheus'], colors['integration'], size=(1.5, 0.7))
draw_component('MLX', positions['mlx'], colors['integration'], size=(1.5, 0.7))

# Draw connections
def draw_arrow(start, end, style='solid', curved=False):
    x1, y1 = positions[start]
    x2, y2 = positions[end]
    
    if curved:
        # Create curved arrow
        mid_x = (x1 + x2) / 2
        mid_y = (y1 + y2) / 2 + 0.5
        ax.annotate('', xy=(x2, y2), xytext=(x1, y1),
                   arrowprops=dict(arrowstyle='->', lw=1.5, linestyle=style,
                                 connectionstyle="arc3,rad=0.3", alpha=0.7))
    else:
        ax.arrow(x1, y1, x2-x1, y2-y1, head_width=0.2, head_length=0.1,
                fc='gray', ec='gray', linestyle=style, alpha=0.7, lw=1.5)

# Core connections
draw_arrow('harpoon-core', 'orchestrator')
draw_arrow('orchestrator', 'service')
draw_arrow('orchestrator', 'mcp_server')
draw_arrow('harpoon_bridge', 'ubiquity-harpoon')
draw_arrow('pyffi', 'ubiquity-harpoon')
draw_arrow('resources', 'orchestrator')

# Python internal connections
draw_arrow('ubiquity-harpoon', 'api')
draw_arrow('ubiquity-harpoon', 'services')
draw_arrow('api', 'rx_bus')
draw_arrow('services', 'rx_bus')
draw_arrow('rx_bus', 'psi')
draw_arrow('rx_bus', 'exchange')

# Web connections
draw_arrow('web-ui', 'api', curved=True)
draw_arrow('mcp-webstack', 'mcp_server', curved=True)

# Compliance connections
draw_arrow('compliance_hub', 'ai_agents')
draw_arrow('ai_agents', 'gtm_docs')
draw_arrow('services', 'compliance_hub', curved=True)

# Infrastructure connections
draw_arrow('service', 'docker', style='dashed')
draw_arrow('orchestrator', 'kubernetes', style='dashed')
draw_arrow('ubiquity-harpoon', 'database', style='dashed')

# Integration connections
draw_arrow('service', 'github', curved=True, style='dotted')
draw_arrow('orchestrator', 'prometheus', curved=True, style='dotted')
draw_arrow('engine_pymlx', 'mlx', curved=True, style='dotted')

# Add metrics annotations
metrics_text = """Project Metrics:
• 6,250 total files
• 2.93M lines of code
• 9 Rust crates
• 4 AI agents
• 6 compliance frameworks
• 89 documentation files"""

ax.text(0.5, 15, metrics_text, fontsize=10, bbox=dict(boxstyle="round,pad=0.5", 
        facecolor='lightgray', alpha=0.8))

# Add legend
legend_elements = [
    patches.Patch(color=colors['rust'], label='Rust Components'),
    patches.Patch(color=colors['python'], label='Python Components'),
    patches.Patch(color=colors['typescript'], label='TypeScript/Web'),
    patches.Patch(color=colors['compliance'], label='Compliance'),
    patches.Patch(color=colors['ai_agent'], label='AI Agents'),
    patches.Patch(color=colors['documentation'], label='Documentation'),
    patches.Patch(color=colors['infrastructure'], label='Infrastructure'),
    patches.Patch(color=colors['integration'], label='Integrations')
]
ax.legend(handles=legend_elements, loc='upper right', fontsize=10)

# Set title and labels
ax.set_title('Ubiquity Harpoon - Comprehensive System Architecture', fontsize=16, fontweight='bold', pad=20)
ax.set_xlim(0, 20)
ax.set_ylim(0, 16)
ax.axis('off')

# Save the figure
plt.tight_layout()
plt.savefig('reports/comprehensive_network_graph.png', dpi=300, bbox_inches='tight')
print("Comprehensive network graph saved to reports/comprehensive_network_graph.png")

# Create a second visualization showing file distribution
fig2, (ax1, ax2) = plt.subplots(1, 2, figsize=(16, 8))

# Pie chart for file types
file_data = {
    'Python': 5963,
    'Rust': 92,
    'Markdown': 89,
    'TypeScript': 27,
    'TOML': 25,
    'YAML': 19,
    'JSON': 15,
    'JavaScript': 10,
    'Shell': 10
}

colors_pie = ['#3776AB', '#CE422B', '#0366D6', '#3178C6', '#FF6B6B', '#40C463', '#FFA07A', '#F4D03F', '#8B4513']
ax1.pie(file_data.values(), labels=file_data.keys(), colors=colors_pie, autopct='%1.1f%%', startangle=90)
ax1.set_title('File Distribution by Type', fontsize=14, fontweight='bold')

# Bar chart for lines of code
loc_data = {
    'Python': 2834044,
    'Markdown': 37697,
    'JSON': 40598,
    'Rust': 14867,
    'YAML': 1559,
    'TypeScript': 1155,
    'JavaScript': 1449,
    'TOML': 671,
    'Shell': 670
}

# Use log scale for better visualization
ax2.bar(loc_data.keys(), loc_data.values(), color=colors_pie[:len(loc_data)])
ax2.set_yscale('log')
ax2.set_ylabel('Lines of Code (log scale)', fontsize=12)
ax2.set_xlabel('Language', fontsize=12)
ax2.set_title('Lines of Code by Language', fontsize=14, fontweight='bold')
ax2.tick_params(axis='x', rotation=45)

# Add value labels on bars
for i, (lang, lines) in enumerate(loc_data.items()):
    ax2.text(i, lines, f'{lines:,}', ha='center', va='bottom', fontsize=9)

plt.tight_layout()
plt.savefig('reports/file_and_loc_distribution.png', dpi=300, bbox_inches='tight')
print("File and LOC distribution saved to reports/file_and_loc_distribution.png")