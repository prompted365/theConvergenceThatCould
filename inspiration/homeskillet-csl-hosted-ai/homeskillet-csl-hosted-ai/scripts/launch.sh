#!/bin/bash
# Launch script for Homeskillet Unified Orchestrator

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Default values
MODE="native"
PORT="${SERVICE_PORT:-8080}"
LOG_LEVEL="${LOG_LEVEL:-info}"

# Function to print colored output
print_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

# Check for Python
check_python() {
    if ! command -v python3 &> /dev/null; then
        print_error "Python 3 is required but not installed"
        exit 1
    fi
    print_info "Python $(python3 --version) found"
}

# Check for MLX (Apple Silicon only)
check_mlx() {
    if [[ $(uname -m) == "arm64" ]] && [[ $(uname) == "Darwin" ]]; then
        if python3 -c "import mlx" 2>/dev/null; then
            print_info "MLX is installed"
        else
            print_warning "MLX not found. Installing..."
            pip3 install mlx mlx-lm
        fi
    fi
}

# Build if needed
build_if_needed() {
    if [[ ! -f "target/release/service" ]]; then
        print_info "Building service..."
        cargo build --release -p service
    else
        print_info "Service binary found"
    fi
}

# Load environment variables
load_env() {
    if [[ -f ".env" ]]; then
        print_info "Loading environment from .env"
        export $(grep -v '^#' .env | xargs)
    elif [[ -f ".env.example" ]]; then
        print_warning "No .env file found, copying from .env.example"
        cp .env.example .env
        print_info "Please edit .env with your configuration"
        exit 0
    fi
}

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --mode)
            MODE="$2"
            shift 2
            ;;
        --port)
            PORT="$2"
            shift 2
            ;;
        --log-level)
            LOG_LEVEL="$2"
            shift 2
            ;;
        --help)
            echo "Usage: $0 [options]"
            echo "Options:"
            echo "  --mode <native|hosted|docker>  Launch mode (default: native)"
            echo "  --port <port>                  Service port (default: 8080)"
            echo "  --log-level <level>            Log level (default: info)"
            exit 0
            ;;
        *)
            print_error "Unknown option: $1"
            exit 1
            ;;
    esac
done

print_info "Starting Homeskillet Unified Orchestrator"
print_info "Mode: $MODE, Port: $PORT, Log Level: $LOG_LEVEL"

# Main launch logic
case $MODE in
    native)
        check_python
        check_mlx
        load_env
        build_if_needed
        
        print_info "Launching native service..."
        export RUST_LOG=$LOG_LEVEL
        export SERVICE_PORT=$PORT
        
        ./target/release/service
        ;;
        
    hosted)
        load_env
        
        if [[ -z "$HOSTED_AI_URL" ]] || [[ -z "$HOSTED_AI_API_KEY" ]]; then
            print_error "HostedAI configuration missing. Set HOSTED_AI_URL and HOSTED_AI_API_KEY"
            exit 1
        fi
        
        build_if_needed
        
        print_info "Launching with HostedAI backend..."
        export RUST_LOG=$LOG_LEVEL
        export SERVICE_PORT=$PORT
        export ORCHESTRATOR__DEPLOYMENT=hosted_ai
        
        ./target/release/service
        ;;
        
    docker)
        if ! command -v docker &> /dev/null; then
            print_error "Docker is required but not installed"
            exit 1
        fi
        
        print_info "Building Docker image..."
        docker build -t homeskillet-unified .
        
        print_info "Running Docker container..."
        docker run -it --rm \
            -p ${PORT}:8080 \
            -e RUST_LOG=$LOG_LEVEL \
            $(env | grep HOSTED_AI | sed 's/^/-e /') \
            homeskillet-unified
        ;;
        
    *)
        print_error "Invalid mode: $MODE"
        exit 1
        ;;
esac