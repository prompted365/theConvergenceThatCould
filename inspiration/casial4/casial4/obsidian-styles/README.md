# Obsidian CSS Snippets for MCP Integration

Custom CSS snippets designed to enhance the visual experience when using Obsidian with the Qwen3 RAG Orchestrator MCP system.

## Installation

1. Copy the CSS files to your Obsidian vault's `.obsidian/snippets/` folder
2. Enable the snippets in Obsidian Settings → Appearance → CSS Snippets
3. Toggle individual snippets as needed

## Available Styles

### mcp-semantic-results.css
Enhanced styling for semantic search results displayed in Obsidian notes.

### mcp-ai-generated.css
Visual indicators and styling for AI-generated content and notes.

### mcp-knowledge-graph.css
Improved graph view styling for better visualization of knowledge connections.

### mcp-dark-mode-enhanced.css
Enhanced dark mode with better contrast and MCP-specific highlights.

### mcp-tags-metadata.css
Beautiful tag and metadata display for MCP-indexed content.

## Customization

Each CSS file includes CSS variables at the top that can be customized:

```css
:root {
  --mcp-primary: #7c3aed;
  --mcp-accent: #a78bfa;
  --mcp-semantic: #3b82f6;
  /* ... more variables */
}
```

## Features

- **Semantic Search Highlights**: Visual emphasis on search results
- **AI Content Indicators**: Clear marking of AI-generated content
- **Enhanced Graph View**: Better node and edge styling
- **Metadata Display**: Beautiful frontmatter and tag rendering
- **Dark Mode Optimization**: Carefully selected colors for reduced eye strain

## Compatibility

- Obsidian v1.0+
- Works with all Obsidian themes
- Mobile-friendly responsive design