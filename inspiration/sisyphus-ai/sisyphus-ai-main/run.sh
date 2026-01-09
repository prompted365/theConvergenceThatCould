#!/bin/bash
# Blok Website Design and Fulfillment Pipeline - Run Script

# Exit on error
set -e

# Default settings
HEADLESS=false
CONFIG_PATH="config.py"
MODE="demo"
DEBUG=false
DASHBOARD=false

# Help message
function show_help {
    echo "Blok Website Design and Fulfillment Pipeline"
    echo ""
    echo "Usage: ./run.sh [OPTIONS] [COMMAND]"
    echo ""
    echo "Options:"
    echo "  -h, --help            Show this help message"
    echo "  --headless            Run in headless mode without browser UI"
    echo "  --config PATH         Use custom config file"
    echo "  --debug               Enable debug logging"
    echo "  --dashboard           Start the web dashboard"
    echo ""
    echo "Commands:"
    echo "  (none)                Run in demo mode"
    echo "  list-workflows        List available workflows"
    echo "  list-clients          List available clients"
    echo "  execute WORKFLOW CLIENT [PARAM_JSON]"
    echo "                        Execute a workflow for a client with optional parameters"
    echo "  schedule WORKFLOW CLIENT DATETIME [PARAM_JSON]"
    echo "                        Schedule a workflow for a client at a specific date/time"
    echo "  test                  Run unit tests"
    echo "  dashboard             Start the web dashboard"
    echo ""
    echo "Examples:"
    echo "  ./run.sh                                  # Run in demo mode"
    echo "  ./run.sh list-workflows                   # List available workflows"
    echo "  ./run.sh --headless execute featured_carousel client1_id '{\"location\":\"Greenwich\"}'"
    echo "  ./run.sh dashboard                        # Start the web dashboard"
    echo "  ./run.sh test                             # Run all unit tests"
}

# Parse arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        -h|--help)
            show_help
            exit 0
            ;;
        --headless)
            HEADLESS=true
            shift
            ;;
        --config)
            CONFIG_PATH="$2"
            shift 2
            ;;
        --debug)
            DEBUG=true
            shift
            ;;
        --dashboard)
            DASHBOARD=true
            shift
            ;;
        *)
            # If it's a command, break out of the loop
            break
            ;;
    esac
done

# Determine command
COMMAND=${1:-demo}
shift 2>/dev/null || true  # Shift to remove the command, but ignore error if no arguments

# Activate virtual environment if it exists
if [ -d "venv" ]; then
    echo "Activating virtual environment..."
    source venv/bin/activate
fi

# Set environment variables
export HEADLESS=$HEADLESS
export CONFIG_PATH=$CONFIG_PATH
export DEBUG=$DEBUG

# Process command
case $COMMAND in
    demo)
        echo "Running in demo mode..."
        python main.py
        ;;
    list-workflows)
        echo "Listing available workflows..."
        python main.py list-workflows
        ;;
    list-clients)
        echo "Listing available clients..."
        python main.py list-clients
        ;;
    execute)
        if [ -z "$1" ] || [ -z "$2" ]; then
            echo "Error: Missing required arguments for 'execute' command."
            echo "Usage: ./run.sh execute WORKFLOW CLIENT [PARAM_JSON]"
            exit 1
        fi
        
        WORKFLOW=$1
        CLIENT=$2
        PARAMS=${3:-{}}
        
        echo "Executing workflow '$WORKFLOW' for client '$CLIENT'..."
        python main.py execute "$WORKFLOW" "$CLIENT" --parameters="$PARAMS"
        ;;
    schedule)
        if [ -z "$1" ] || [ -z "$2" ] || [ -z "$3" ]; then
            echo "Error: Missing required arguments for 'schedule' command."
            echo "Usage: ./run.sh schedule WORKFLOW CLIENT DATETIME [PARAM_JSON]"
            exit 1
        fi
        
        WORKFLOW=$1
        CLIENT=$2
        DATETIME=$3
        PARAMS=${4:-{}}
        
        echo "Scheduling workflow '$WORKFLOW' for client '$CLIENT' at '$DATETIME'..."
        python main.py schedule "$WORKFLOW" "$CLIENT" "$DATETIME" --parameters="$PARAMS"
        ;;
    config-check)
        echo "Checking configuration..."
        python main.py config-check
        ;;
    dashboard)
        echo "Starting web dashboard..."
        cd dashboard
        python app.py
        ;;
    test)
        echo "Running tests..."
        # Run all tests if no specific test provided
        if [ -z "$1" ]; then
            python -m unittest discover -s tests
        else
            # Run specific test module
            python -m unittest tests.$1
        fi
        ;;
    *)
        echo "Error: Unknown command '$COMMAND'"
        show_help
        exit 1
        ;;
esac

# Start dashboard if requested
if [ "$DASHBOARD" = true ] && [ "$COMMAND" != "dashboard" ]; then
    echo "Starting web dashboard in background..."
    cd dashboard && python app.py &
fi

echo "Done."