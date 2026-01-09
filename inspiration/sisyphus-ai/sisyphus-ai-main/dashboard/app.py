"""
Blok Website Design and Fulfillment Pipeline - Web Dashboard

This module implements a Flask-based web dashboard for monitoring and controlling
the automation system. It provides real-time status updates, workflow control,
and system configuration capabilities.
"""

import os
import sys
import json
import logging
import asyncio
from typing import Dict, Any, List
from datetime import datetime
from functools import wraps
import threading

# Add parent directory to the path to allow imports to work correctly
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Import configuration
try:
    import config
except ImportError:
    try:
        import config_template as config
        print("WARNING: config.py not found, using config_template.py instead")
    except ImportError:
        print("ERROR: Neither config.py nor config_template.py found.")
        config = type('ConfigStub', (), {
            'SYSTEM': {'log_level': 'INFO'},
            'DASHBOARD': {'port': 5000, 'host': '127.0.0.1', 'debug': False}
        })

# Try to import required packages, with graceful fallbacks
try:
    from flask import Flask, render_template, request, jsonify, redirect, url_for, session, flash, Response
    from flask_socketio import SocketIO, emit
    FLASK_AVAILABLE = True
except ImportError:
    FLASK_AVAILABLE = False
    print("WARNING: Flask or Flask-SocketIO not available. Web dashboard will not work.")
    print("To enable the web dashboard, install required packages:")
    print("pip install flask flask-socketio eventlet")
    Flask = None
    SocketIO = None

# Import core components
from core.controller import SystemController
from core.knowledge_graph import KnowledgeGraph

# Configure logging
logging.basicConfig(
    level=getattr(logging, config.SYSTEM.get("log_level", "INFO")),
    format="%(asctime)s [%(levelname)s] %(name)s - %(message)s",
    handlers=[
        logging.FileHandler("dashboard.log"),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger("dashboard")

# Check if Flask is available
if not FLASK_AVAILABLE:
    # Create a placeholder app for type checking
    app = type('PlaceholderApp', (), {'route': lambda *a, **kw: lambda f: f})
    socketio = type('PlaceholderSocketIO', (), {'on': lambda *a, **kw: lambda f: f})
else:
    # Create Flask app
    app = Flask(__name__, 
                template_folder=os.path.join(os.path.dirname(__file__), 'templates'),
                static_folder=os.path.join(os.path.dirname(__file__), 'static'))
    app.secret_key = config.DASHBOARD.get("secret_key", os.urandom(24).hex())
    
    # Create SocketIO instance
    socketio = SocketIO(app, cors_allowed_origins="*")

# Create controller instance
controller = SystemController()

# Global variables for dashboard state
dashboard_state = {
    "workflows": {},
    "clients": {},
    "active_instances": {},
    "system_status": {
        "status": "initializing",
        "last_updated": datetime.now().isoformat(),
        "version": "1.0.0"
    }
}


# Helper functions
def to_json_serializable(obj):
    """Convert objects to JSON serializable format."""
    if isinstance(obj, datetime):
        return obj.isoformat()
    elif hasattr(obj, 'to_dict') and callable(obj.to_dict):
        return obj.to_dict()
    elif hasattr(obj, '__dict__'):
        return {k: to_json_serializable(v) for k, v in obj.__dict__.items()
                if not k.startswith('_')}
    elif isinstance(obj, dict):
        return {k: to_json_serializable(v) for k, v in obj.items()}
    elif isinstance(obj, list):
        return [to_json_serializable(item) for item in obj]
    else:
        return obj


def login_required(f):
    """Decorator to require login for routes."""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'logged_in' not in session:
            flash('Please log in to access this page', 'error')
            return redirect(url_for('login', next=request.url))
        return f(*args, **kwargs)
    return decorated_function


async def initialize_system():
    """Initialize the system controller and register workflows."""
    try:
        # Update system status
        dashboard_state["system_status"]["status"] = "initializing"
        dashboard_state["system_status"]["last_updated"] = datetime.now().isoformat()
        
        # Initialize controller
        await controller.register_workflows()
        
        # Get available workflows
        workflows = controller.workflow_registry.workflows
        dashboard_state["workflows"] = {name: {"name": name} for name in workflows}
        
        # Get available clients
        client_result = await controller.execute_query("MATCH (c:Client) RETURN c")
        dashboard_state["clients"] = {client["id"]: client for client in client_result}
        
        # Update system status
        dashboard_state["system_status"]["status"] = "ready"
        dashboard_state["system_status"]["last_updated"] = datetime.now().isoformat()
        
        # Emit status update via SocketIO if available
        if FLASK_AVAILABLE and socketio:
            socketio.emit('system_status', dashboard_state["system_status"])
        
        logger.info("System initialized successfully")
        return True
    except Exception as e:
        logger.error(f"Error initializing system: {e}")
        
        # Update system status
        dashboard_state["system_status"]["status"] = "error"
        dashboard_state["system_status"]["error"] = str(e)
        dashboard_state["system_status"]["last_updated"] = datetime.now().isoformat()
        
        # Emit status update via SocketIO if available
        if FLASK_AVAILABLE and socketio:
            socketio.emit('system_status', dashboard_state["system_status"])
        
        return False


def run_event_loop_in_thread(loop):
    """Run the asyncio event loop in a separate thread."""
    asyncio.set_event_loop(loop)
    loop.run_forever()


# Initialize the app and system on startup
if FLASK_AVAILABLE:
    # Create a new event loop for background tasks
    background_loop = asyncio.new_event_loop()
    
    # Start the event loop in a separate thread
    background_thread = threading.Thread(
        target=run_event_loop_in_thread,
        args=(background_loop,),
        daemon=True
    )
    background_thread.start()
    
    # Schedule the initialization task
    asyncio.run_coroutine_threadsafe(initialize_system(), background_loop)


# Websocket event handlers
@socketio.on('connect')
def handle_connect():
    """Handle client connection."""
    logger.info(f"Client connected: {request.sid}")
    emit('system_status', dashboard_state["system_status"])


@socketio.on('disconnect')
def handle_disconnect():
    """Handle client disconnection."""
    logger.info(f"Client disconnected: {request.sid}")


@socketio.on('request_update')
def handle_update_request(data):
    """Handle request for status update."""
    emit('system_status', dashboard_state["system_status"])
    emit('workflows', list(dashboard_state["workflows"].values()))
    emit('clients', list(dashboard_state["clients"].values()))
    emit('active_instances', list(dashboard_state["active_instances"].values()))


# API Routes
@app.route('/api/status')
def api_status():
    """Get system status."""
    return jsonify(dashboard_state["system_status"])


@app.route('/api/workflows')
def api_workflows():
    """Get available workflows."""
    return jsonify(list(dashboard_state["workflows"].values()))


@app.route('/api/clients')
def api_clients():
    """Get available clients."""
    return jsonify(list(dashboard_state["clients"].values()))


@app.route('/api/instances')
def api_instances():
    """Get active workflow instances."""
    return jsonify(list(dashboard_state["active_instances"].values()))


@app.route('/api/execute', methods=['POST'])
def api_execute_workflow():
    """Execute a workflow."""
    try:
        # Get parameters from request
        data = request.json
        workflow_id = data.get('workflow_id')
        client_id = data.get('client_id')
        parameters = data.get('parameters', {})
        
        if not workflow_id or not client_id:
            return jsonify({"success": False, "error": "Missing required parameters"}), 400
            
        # Schedule the workflow execution
        execution_future = asyncio.run_coroutine_threadsafe(
            controller.execute_workflow(workflow_id, client_id, parameters),
            background_loop
        )
        
        # Get the result (with a timeout)
        try:
            result = execution_future.result(timeout=5)
            return jsonify({"success": True, "result": to_json_serializable(result)})
        except asyncio.TimeoutError:
            # Execution is taking longer, return success but still running
            return jsonify({
                "success": True, 
                "status": "running",
                "message": "Workflow execution started but still running"
            })
    except Exception as e:
        logger.error(f"Error executing workflow: {e}")
        return jsonify({"success": False, "error": str(e)}), 500


@app.route('/api/cancel/<instance_id>', methods=['POST'])
def api_cancel_workflow(instance_id):
    """Cancel a running workflow instance."""
    try:
        if instance_id not in dashboard_state["active_instances"]:
            return jsonify({"success": False, "error": "Instance not found"}), 404
            
        # Schedule the cancellation
        cancel_future = asyncio.run_coroutine_threadsafe(
            controller.cancel_workflow(instance_id),
            background_loop
        )
        
        # Get the result (with a timeout)
        try:
            result = cancel_future.result(timeout=5)
            return jsonify({"success": True, "result": to_json_serializable(result)})
        except asyncio.TimeoutError:
            # Cancellation is taking longer
            return jsonify({
                "success": True, 
                "status": "cancelling",
                "message": "Workflow cancellation started"
            })
    except Exception as e:
        logger.error(f"Error cancelling workflow: {e}")
        return jsonify({"success": False, "error": str(e)}), 500


# Web Routes
@app.route('/')
@login_required
def index():
    """Dashboard home page."""
    return render_template('index.html')


@app.route('/login', methods=['GET', 'POST'])
def login():
    """Login page."""
    if request.method == 'POST':
        username = request.form.get('username')
        password = request.form.get('password')
        
        # Check credentials (very simple for demo purposes)
        if (username == config.DASHBOARD.get("admin_username", "admin") and
            password == config.DASHBOARD.get("admin_password", "password")):
            session['logged_in'] = True
            session['username'] = username
            flash('Login successful', 'success')
            
            # Redirect to next parameter or index
            next_url = request.args.get('next')
            if next_url:
                return redirect(next_url)
            return redirect(url_for('index'))
        else:
            flash('Invalid username or password', 'error')
            
    return render_template('login.html')


@app.route('/logout')
def logout():
    """Logout route."""
    session.pop('logged_in', None)
    session.pop('username', None)
    flash('You have been logged out', 'info')
    return redirect(url_for('login'))


@app.route('/workflows')
@login_required
def workflows():
    """Workflow management page."""
    return render_template('workflows.html', workflows=dashboard_state["workflows"].values())


@app.route('/clients')
@login_required
def clients():
    """Client management page."""
    return render_template('clients.html', clients=dashboard_state["clients"].values())


@app.route('/instances')
@login_required
def instances():
    """Workflow instances page."""
    return render_template('instances.html', instances=dashboard_state["active_instances"].values())


@app.route('/telemetry')
@login_required
def telemetry():
    """System telemetry page."""
    return render_template('telemetry.html')


@app.route('/settings')
@login_required
def settings():
    """System settings page."""
    return render_template('settings.html')


@app.errorhandler(404)
def page_not_found(e):
    """Handle 404 errors."""
    return render_template('404.html'), 404


@app.errorhandler(500)
def server_error(e):
    """Handle 500 errors."""
    logger.error(f"Server error: {e}")
    return render_template('500.html'), 500


# Event handler to update dashboard state when workflows change
async def on_workflow_status_change(event_type, data):
    """Update dashboard state when workflow status changes."""
    if 'instance_id' in data:
        instance_id = data['instance_id']
        
        if event_type == 'workflow_completed' or event_type == 'workflow_failed':
            # Get instance status
            status = controller.workflow_registry.get_instance_status(instance_id)
            dashboard_state["active_instances"][instance_id] = status
            
            # Emit update via SocketIO
            if FLASK_AVAILABLE and socketio:
                socketio.emit('instance_update', to_json_serializable(status))
        elif event_type == 'workflow_started':
            # Add to active instances
            status = controller.workflow_registry.get_instance_status(instance_id)
            dashboard_state["active_instances"][instance_id] = status
            
            # Emit update via SocketIO
            if FLASK_AVAILABLE and socketio:
                socketio.emit('instance_update', to_json_serializable(status))


# Register event handlers
if FLASK_AVAILABLE:
    # Register the event handler with the controller
    controller.event_bus.subscribe('workflow_completed', on_workflow_status_change)
    controller.event_bus.subscribe('workflow_failed', on_workflow_status_change)
    controller.event_bus.subscribe('workflow_started', on_workflow_status_change)


def run_dashboard():
    """Run the dashboard."""
    if not FLASK_AVAILABLE:
        print("ERROR: Flask not available. Cannot run web dashboard.")
        return
        
    # Get configuration
    host = config.DASHBOARD.get("host", "127.0.0.1")
    port = config.DASHBOARD.get("port", 5000)
    debug = config.DASHBOARD.get("debug", False)
    
    # Start the SocketIO server
    socketio.run(app, host=host, port=port, debug=debug)


if __name__ == "__main__":
    run_dashboard()