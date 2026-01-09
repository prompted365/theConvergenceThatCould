#!/bin/bash
# Blok Website Design and Fulfillment Pipeline - Installation Script

# Exit on error
set -e

echo "Installing Blok Website Design and Fulfillment Pipeline..."

# Create virtual environment if it doesn't exist
if [ ! -d "venv" ]; then
    echo "Creating virtual environment..."
    python3 -m venv venv
fi

# Activate virtual environment
echo "Activating virtual environment..."
source venv/bin/activate

# Install Python dependencies
echo "Installing Python dependencies..."
pip install --upgrade pip
pip install -r requirements.txt

# Install Playwright browsers
echo "Installing Playwright browsers..."
playwright install chromium

# Check if .env file exists, create it if not
if [ ! -f ".env" ]; then
    echo "Creating .env file..."
    cat > .env << EOF
# API Keys
OPENAI_API_KEY=your_openai_key_here

# Knowledge Graph
NEO4J_URI=bolt://localhost:7687
NEO4J_USER=neo4j
NEO4J_PASSWORD=password
USE_MOCK_DB=true

# System Configuration
HEADLESS=false
EOF
    echo "Please edit .env file and add your API keys"
fi

# Create directories
echo "Creating necessary directories..."
mkdir -p screenshots
mkdir -p templates
mkdir -p telemetry

echo "Installation complete!"
echo "To run the system, activate the virtual environment and execute:"
echo "python main.py"