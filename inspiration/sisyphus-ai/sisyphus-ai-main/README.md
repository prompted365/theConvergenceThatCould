# Blok Website Design and Fulfillment Pipeline

## Overview

This system provides automated workflows for the Blok website design and fulfillment pipeline, combining browser automation, computer vision, and AI to create a robust and resilient system for website component creation and management.

## Key Features

- **Hybrid Automation**: Combines DOM-based interactions with computer vision fallbacks for maximum reliability
- **Modular Architecture**: Decoupled components allow for easy maintenance and extension
- **Knowledge-Driven**: Graph database stores relationships and context for intelligent decision making
- **Error Recovery**: Sophisticated error handling with multiple recovery strategies
- **Web Dashboard**: Real-time monitoring and control through a web interface
- **Comprehensive Testing**: Unit and integration tests ensure reliable operation

## System Architecture

The system is built with a 5-component architecture:

1. **Controller**: Orchestrates workflows and manages system-wide state
2. **Knowledge Graph**: Stores entities, relationships, and contextual information
3. **Vision System**: Provides computer vision capabilities for resilient automation
4. **Workflow Engine**: Executes specific automation workflows
5. **Web Dashboard**: Monitors and controls the system through a web interface

## Installation

### Prerequisites

- Python 3.9+
- Node.js 16+ (for browser-use)
- Chrome/Chromium browser
- Tesseract OCR (optional, for enhanced vision capabilities)

### Setup

```bash
# Clone the repository if you haven't already
git clone https://github.com/browser-use/browser-use.git browser-use
cd implementation

# Run the installation script
./install.sh
```

This will:
- Create a Python virtual environment
- Install required dependencies
- Set up configuration files
- Create necessary directories

## Configuration

After installation, you need to configure the system:

1. Copy `config_template.py` to `config.py` if it doesn't exist:
   ```bash
   cp config_template.py config.py
   ```

2. Edit `config.py` to update:
   - API keys (OpenAI, etc.)
   - Client information
   - System settings
   - Knowledge graph connection details

## Usage

### Command Line Interface

```bash
# Run in demo mode
./run.sh

# List available workflows
./run.sh list-workflows

# List configured clients
./run.sh list-clients

# Execute a specific workflow
./run.sh execute featured_carousel client1_id

# Schedule a workflow for later execution
./run.sh schedule neighborhood_page client1_id "2025-03-30T15:00:00"

# Run in headless mode (no browser UI)
./run.sh --headless execute featured_carousel client1_id

# Run unit tests
./run.sh test

# Start the web dashboard
./run.sh dashboard
```

### Web Dashboard

The system includes a web-based dashboard for monitoring and control:

```bash
# Start the dashboard
./run.sh dashboard
```

Then open your browser to `http://localhost:5000` and log in with the default credentials:
- Username: admin
- Password: password (change this in config.py)

The dashboard provides:
- Real-time system status
- Workflow execution and monitoring
- Client management
- System configuration
- Telemetry and statistics

## Implemented Workflows

### Featured Carousel Workflow

Creates a featured property carousel for a client's website:

1. Logs into iHomeFinder
2. Creates and configures a market report
3. Obtains the market ID
4. Logs into the client's website admin
5. Updates the shortcode with the new market ID
6. Verifies the carousel on the homepage

### Neighborhood Page Workflow

Creates a new neighborhood page for a client's website:

1. Logs into the client's website admin
2. Duplicates an existing neighborhood page template
3. Generates and updates content sections using AI
4. Creates a market in iHomeFinder for the neighborhood
5. Updates listings with the new market ID
6. Publishes and verifies the page

## Error Recovery System

The system includes a sophisticated error recovery system with multiple strategies:

- **Retry**: Simple retry for transient errors
- **Delayed Retry**: Retry after a delay
- **Exponential Backoff**: Retry with increasing delays
- **Alternative Approach**: Fall back to alternative implementation
- **Vision Fallback**: Use computer vision when DOM selectors fail
- **Human Intervention**: Request human assistance for complex issues

Error recovery is deployed automatically through:
- Decorators on workflow functions
- Context-aware error classification
- Strategic recovery selection based on error type

## Testing

The system includes a comprehensive testing framework:

```bash
# Run all tests
./run.sh test

# Run specific test module
./run.sh test test_knowledge_graph
```

Tests cover:
- Knowledge graph operations
- Computer vision capabilities
- Controller logic
- Workflow execution
- Error recovery strategies

## Extending the System

### Adding a New Workflow

1. Create a new file in the `workflows` directory:
   ```python
   # workflows/my_new_workflow.py
   class MyNewWorkflow:
       async def initialize(self):
           # Setup code
           
       async def execute(self):
           # Workflow implementation
   ```

2. Register the workflow in `core/controller.py`:
   ```python
   self.workflow_registry.register_workflow("my_new_workflow", MyNewWorkflow)
   ```

3. Add workflow details to the knowledge graph

### Adding Computer Vision Templates

Place template images in the `templates` directory:

```bash
mkdir -p templates
cp my_button.png templates/
```

Then register the template in your workflow:

```python
self.vision.register_template("my_button", "templates/my_button.png")
```

## Troubleshooting

### Common Issues

1. **Browser Detection Problems**
   - Ensure Chrome/Chromium is installed
   - Check Playwright installation: `playwright install chromium`

2. **API Connectivity Issues**
   - Verify API keys in config.py
   - Check network connectivity
   - Look for rate limiting or service outages

3. **Vision System Failures**
   - Verify Tesseract OCR installation
   - Update template images if UI has changed
   - Adjust confidence thresholds in config.py

### Logs

Log files can be found in the project root:
- `controller.log`: System controller logs
- `knowledge_graph.log`: Graph database operations
- `vision.log`: Computer vision operations
- `carousel_workflow.log`: Featured carousel workflow logs
- `neighborhood_workflow.log`: Neighborhood page workflow logs
- `dashboard.log`: Web dashboard logs

## License

This project is proprietary and confidential. Unauthorized copying, transfer, or use is strictly prohibited.

## Acknowledgments

- [browser-use](https://github.com/browser-use/browser-use.git) - Browser automation library
- OpenAI - AI content generation
- Neo4j - Graph database technology