#!/bin/bash
# 
# Firecrawl EE Show Scraper - Execution Wrapper
# Runs the comprehensive web presence mapping workflow
#

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging functions
log_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

log_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

log_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

log_error() {
    echo -e "${RED}❌ $1${NC}"
}

# Check if Python 3 is installed
check_python() {
    if ! command -v python3 &> /dev/null; then
        log_error "Python 3 is not installed. Please install Python 3.8 or higher."
        exit 1
    fi
    
    PYTHON_VERSION=$(python3 --version | cut -d' ' -f2 | cut -d'.' -f1,2)
    log_info "Python version: $(python3 --version)"
}

# Check if virtual environment exists, create if not
setup_venv() {
    VENV_DIR="$PROJECT_ROOT/.venv-firecrawl"
    
    if [ ! -d "$VENV_DIR" ]; then
        log_info "Creating virtual environment..."
        python3 -m venv "$VENV_DIR"
        log_success "Virtual environment created at $VENV_DIR"
    else
        log_info "Using existing virtual environment at $VENV_DIR"
    fi
    
    # Activate virtual environment
    source "$VENV_DIR/bin/activate"
    log_success "Virtual environment activated"
}

# Install dependencies
install_dependencies() {
    log_info "Installing dependencies..."
    
    if [ -f "$SCRIPT_DIR/requirements-firecrawl.txt" ]; then
        pip install -q --upgrade pip
        pip install -q -r "$SCRIPT_DIR/requirements-firecrawl.txt"
        log_success "Dependencies installed"
    else
        log_warning "requirements-firecrawl.txt not found, installing core packages..."
        pip install -q --upgrade pip
        pip install -q firecrawl-py pydantic
        log_success "Core packages installed"
    fi
}

# Check for API key
check_api_key() {
    if [ -z "$FIRECRAWL_API_KEY" ]; then
        log_warning "FIRECRAWL_API_KEY not set in environment"
        
        # Check if .env file exists
        if [ -f "$PROJECT_ROOT/.env" ]; then
            log_info "Loading .env file..."
            set -a
            source "$PROJECT_ROOT/.env"
            set +a
        fi
        
        if [ -z "$FIRECRAWL_API_KEY" ]; then
            log_error "FIRECRAWL_API_KEY is required. Set it as an environment variable or in .env file."
            echo ""
            echo "To set it, run:"
            echo "  export FIRECRAWL_API_KEY='your-api-key'"
            echo ""
            echo "Or add it to $PROJECT_ROOT/.env:"
            echo "  FIRECRAWL_API_KEY=your-api-key"
            exit 1
        fi
    fi
    
    log_success "FIRECRAWL_API_KEY found"
}

# Display usage
usage() {
    cat << EOF
Usage: $(basename "$0") [OPTIONS]

Run the Firecrawl web presence mapper for Everything's Energy Show

OPTIONS:
    -h, --help          Show this help message
    -m, --model MODEL   Specify model to use (default: spark-1-mini)
    -o, --output DIR    Specify output directory (default: data/firecrawl-results)
    --no-report         Skip generating human-readable report
    --skip-setup        Skip environment setup and dependency installation

ENVIRONMENT:
    FIRECRAWL_API_KEY   Your Firecrawl API key (required)

EXAMPLES:
    # Run with defaults
    ./run-firecrawl-ee-show.sh

    # Use a different model
    ./run-firecrawl-ee-show.sh --model claude-3-sonnet

    # Custom output directory
    ./run-firecrawl-ee-show.sh --output /tmp/results

    # Skip report generation
    ./run-firecrawl-ee-show.sh --no-report

EOF
}

# Parse arguments
MODEL="spark-1-mini"
OUTPUT_DIR="data/firecrawl-results"
NO_REPORT=""
SKIP_SETUP=false

while [[ $# -gt 0 ]]; do
    case $1 in
        -h|--help)
            usage
            exit 0
            ;;
        -m|--model)
            MODEL="$2"
            shift 2
            ;;
        -o|--output)
            OUTPUT_DIR="$2"
            shift 2
            ;;
        --no-report)
            NO_REPORT="--no-report"
            shift
            ;;
        --skip-setup)
            SKIP_SETUP=true
            shift
            ;;
        *)
            log_error "Unknown option: $1"
            usage
            exit 1
            ;;
    esac
done

# Main execution
main() {
    echo ""
    log_info "🚀 Firecrawl EE Show Scraper - Starting workflow"
    echo ""
    
    # Pre-flight checks
    check_python
    check_api_key
    
    # Setup environment
    if [ "$SKIP_SETUP" = false ]; then
        setup_venv
        install_dependencies
    else
        log_info "Skipping setup (--skip-setup flag set)"
        # Still need to activate venv if it exists
        VENV_DIR="$PROJECT_ROOT/.venv-firecrawl"
        if [ -d "$VENV_DIR" ]; then
            source "$VENV_DIR/bin/activate"
        fi
    fi
    
    echo ""
    log_info "Configuration:"
    log_info "  Model: $MODEL"
    log_info "  Output Directory: $OUTPUT_DIR"
    log_info "  Script: $SCRIPT_DIR/firecrawl-ee-show-scraper.py"
    echo ""
    
    # Run the Python script
    log_info "Executing Firecrawl extraction..."
    echo ""
    
    python3 "$SCRIPT_DIR/firecrawl-ee-show-scraper.py" \
        --model "$MODEL" \
        --output-dir "$OUTPUT_DIR" \
        $NO_REPORT
    
    EXIT_CODE=$?
    
    echo ""
    if [ $EXIT_CODE -eq 0 ]; then
        log_success "Workflow completed successfully!"
        log_info "Results saved to: $OUTPUT_DIR"
    else
        log_error "Workflow failed with exit code $EXIT_CODE"
        exit $EXIT_CODE
    fi
}

# Run main function
main
