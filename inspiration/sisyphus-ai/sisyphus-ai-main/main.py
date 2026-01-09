#!/usr/bin/env python3
"""
Blok Website Design and Fulfillment Pipeline - Main Script

This script provides a command-line interface for running the automation system.
It ties together all the components and allows executing workflows for clients.
"""

import os
import sys
import asyncio
import argparse
import logging
import json
from datetime import datetime
from typing import Dict, Any, List, Optional

# Add the current directory to the path to allow imports to work correctly
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

# Import core components
from core.controller import SystemController, ConfigurationManager
from core.knowledge_graph import KnowledgeGraph

# Try to import the config file, use template as fallback
try:
    import config
    CONFIG_LOADED = True
except ImportError:
    # If config.py doesn't exist, use config_template.py as a fallback
    try:
        import config_template as config
        CONFIG_LOADED = False
        print("WARNING: config.py not found, using config_template.py instead.")
        print("Please create a config.py file by copying config_template.py and updating the values.")
    except ImportError:
        print("ERROR: Neither config.py nor config_template.py found.")
        print("Please create a config.py file with the required configuration.")
        sys.exit(1)

# Configure logging
logging.basicConfig(
    level=getattr(logging, config.SYSTEM.get("log_level", "INFO")),
    format="%(asctime)s [%(levelname)s] %(name)s - %(message)s",
    handlers=[
        logging.FileHandler("automation.log"),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger("main")

# Import workflow modules, but handle ImportError gracefully
try:
    # These imports are dynamically loaded when needed
    # from workflows.featured_carousel_workflow import FeaturedCarouselWorkflow
    # from workflows.neighborhood_page_workflow import NeighborhoodPageWorkflow
    WORKFLOWS_AVAILABLE = True
except ImportError:
    WORKFLOWS_AVAILABLE = False
    logger.warning("Workflow modules not found. Some functionality will be limited.")


class BlokAutomationSystem:
    """Main class for the Blok Website Design and Fulfillment Pipeline automation system."""
    
    def __init__(self):
        """Initialize the automation system."""
        self.config = ConfigurationManager()
        self.controller = SystemController()
        self.knowledge_graph = KnowledgeGraph(
            uri=config.KNOWLEDGE_GRAPH.get("uri"),
            user=config.KNOWLEDGE_GRAPH.get("user"),
            password=config.KNOWLEDGE_GRAPH.get("password"),
            use_mock=config.KNOWLEDGE_GRAPH.get("use_mock", True)
        )
        
    async def initialize(self):
        """Initialize the system components."""
        logger.info("Initializing Blok Automation System...")
        
        # Register workflows - using dynamic import to handle missing modules gracefully
        try:
            # Import here to avoid circular imports
            from workflows.featured_carousel_workflow import FeaturedCarouselWorkflow
            self.controller.workflow_registry.register_workflow("featured_carousel", FeaturedCarouselWorkflow)
            logger.info("Registered featured carousel workflow")
        except ImportError:
            logger.warning("Featured carousel workflow module not found")
            
        try:
            # Import here to avoid circular imports
            from workflows.neighborhood_page_workflow import NeighborhoodPageWorkflow
            self.controller.workflow_registry.register_workflow("neighborhood_page", NeighborhoodPageWorkflow)
            logger.info("Registered neighborhood page workflow")
        except ImportError:
            logger.warning("Neighborhood page workflow module not found")
        
        logger.info("Blok Automation System initialized")
        return True
        
    async def execute_workflow(self, workflow_id: str, client_id: str, parameters: Dict[str, Any] = None):
        """Execute a workflow for a client."""
        logger.info(f"Executing workflow '{workflow_id}' for client '{client_id}'...")
        
        # Get client configuration from config
        client_config = {}
        for client_key, client_data in config.CLIENTS.items():
            if client_data["id"] == client_id:
                client_config = client_data
                break
                
        if not client_config:
            logger.warning(f"Client '{client_id}' not found in configuration")
        
        # Get workflow context from knowledge graph
        context = self.knowledge_graph.get_workflow_context(client_id, workflow_id)
        
        # Merge with provided parameters and client configuration
        workflow_parameters = {
            **(parameters or {}),
            **(context or {}),
            "client": client_config
        }
        
        # Execute workflow
        result = await self.controller.execute_workflow(workflow_id, client_id, workflow_parameters)
        
        return result
        
    async def list_available_workflows(self):
        """List all available workflows."""
        return list(self.controller.workflow_registry.workflows.keys())
        
    async def list_clients(self):
        """List all available clients."""
        # Get clients from configuration
        clients = []
        for client_key, client_data in config.CLIENTS.items():
            clients.append({
                "id": client_data["id"],
                "name": client_data["name"]
            })
            
        return clients
        
    def shutdown(self):
        """Shut down the system components."""
        logger.info("Shutting down Blok Automation System...")
        self.knowledge_graph.close()
        logger.info("Blok Automation System shut down")


async def run_cli():
    """Run the command-line interface."""
    parser = argparse.ArgumentParser(description="Blok Website Design and Fulfillment Pipeline Automation")
    subparsers = parser.add_subparsers(dest="command", help="Command to execute")
    
    # Config check command
    config_check_parser = subparsers.add_parser("config-check", help="Check configuration")
    
    # List workflows command
    list_workflows_parser = subparsers.add_parser("list-workflows", help="List available workflows")
    
    # List clients command
    list_clients_parser = subparsers.add_parser("list-clients", help="List available clients")
    
    # Execute workflow command
    execute_parser = subparsers.add_parser("execute", help="Execute a workflow")
    execute_parser.add_argument("workflow", help="Workflow ID to execute")
    execute_parser.add_argument("client", help="Client ID to execute the workflow for")
    execute_parser.add_argument("--parameters", help="JSON string of workflow parameters")
    
    # Parse arguments
    args = parser.parse_args()
    
    # If no command specified, print help
    if not args.command:
        parser.print_help()
        return 0
    
    # Check if using template config
    if not CONFIG_LOADED:
        print("WARNING: Using template configuration. Please create a config.py file.")
        if args.command != "config-check":
            response = input("Continue anyway? (y/n): ").lower()
            if response != 'y':
                print("Exiting.")
                return 0
    
    # Initialize the system
    system = BlokAutomationSystem()
    await system.initialize()
    
    try:
        # Execute the requested command
        if args.command == "config-check":
            print("Configuration check:")
            print(f"  Config file: {'config.py' if CONFIG_LOADED else 'config_template.py (WARNING)'}")
            print(f"  API Keys configured: {len(config.API_KEYS)}")
            print(f"  Clients configured: {len(config.CLIENTS)}")
            print(f"  Knowledge Graph: {'Real' if not config.KNOWLEDGE_GRAPH.get('use_mock', True) else 'Mock'}")
            print(f"  System headless mode: {'Enabled' if config.SYSTEM.get('headless', False) else 'Disabled'}")
                
        elif args.command == "list-workflows":
            workflows = await system.list_available_workflows()
            print("Available workflows:")
            if workflows:
                for workflow in workflows:
                    print(f"  - {workflow}")
            else:
                print("  No workflows available")
                
        elif args.command == "list-clients":
            clients = await system.list_clients()
            print("Available clients:")
            if clients:
                for client in clients:
                    print(f"  - {client['name']} (ID: {client['id']})")
            else:
                print("  No clients configured")
                
        elif args.command == "execute":
            # Parse parameters
            parameters = None
            if args.parameters:
                try:
                    parameters = json.loads(args.parameters)
                except json.JSONDecodeError:
                    print("Error: Parameters must be a valid JSON string")
                    return 1
                    
            # Execute workflow
            result = await system.execute_workflow(args.workflow, args.client, parameters)
            
            # Print result
            print("\n=== Workflow Execution Result ===")
            print(f"Instance ID: {result.get('instance_id')}")
            print(f"Success: {result.get('result', {}).get('success', False)}")
            
            if not result.get('result', {}).get('success', False):
                print(f"Error: {result.get('result', {}).get('error', 'Unknown error')}")
                
            completed_steps = result.get('result', {}).get('completed_steps', [])
            print(f"Completed Steps: {len(completed_steps)}/{len(result.get('result', {}).get('results', {}))}")
            
        else:
            parser.print_help()
            
    finally:
        # Shut down the system
        system.shutdown()
        
    return 0


async def run_demo():
    """Run a demonstration of the system."""
    print(f"Starting Blok Automation System demo at {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    
    # Check if using template config
    if not CONFIG_LOADED:
        print("WARNING: Using template configuration. Demo will show placeholders.")
        print("Please create a config.py file by copying config_template.py and updating the values.")
        response = input("Continue anyway? (y/n): ").lower()
        if response != 'y':
            print("Exiting demo.")
            return
    
    # Initialize the system
    system = BlokAutomationSystem()
    await system.initialize()
    
    try:
        # List available workflows
        workflows = await system.list_available_workflows()
        print("\nAvailable workflows:")
        if workflows:
            for workflow in workflows:
                print(f"  - {workflow}")
        else:
            print("  No workflows available")
            
        # List available clients
        clients = await system.list_clients()
        print("\nAvailable clients:")
        if clients:
            for client in clients:
                print(f"  - {client['name']} (ID: {client['id']})")
        else:
            print("  No clients configured")
            
        # Check if we can execute a workflow
        if workflows and clients and "featured_carousel" in workflows:
            client_id = clients[0]["id"]
            print(f"\nExecuting featured carousel workflow for {clients[0]['name']}...")
            
            # Get client-specific parameters from config
            client_config = {}
            for client_key, client_data in config.CLIENTS.items():
                if client_data["id"] == client_id:
                    client_config = client_data
                    break
            
            parameters = {}
            if client_config.get("featured_carousel"):
                parameters = client_config["featured_carousel"]
            
            # Execute the workflow
            result = await system.execute_workflow(
                workflow_id="featured_carousel",
                client_id=client_id,
                parameters=parameters
            )
            
            # Print result
            print("\n=== Workflow Execution Result ===")
            print(f"Instance ID: {result.get('instance_id')}")
            print(f"Success: {result.get('result', {}).get('success', False)}")
            
            if not result.get('result', {}).get('success', False):
                print(f"Error: {result.get('result', {}).get('error', 'Unknown error')}")
                
            completed_steps = result.get('result', {}).get('completed_steps', [])
            print(f"Completed Steps: {len(completed_steps)}/{len(result.get('result', {}).get('results', {}))}")
        else:
            print("\nDemo execution skipped: Workflows or clients not available")
            
    finally:
        # Shut down the system
        system.shutdown()
        
    print(f"\nDemo completed at {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")


if __name__ == "__main__":
    if len(sys.argv) > 1:
        # Run CLI mode
        exit_code = asyncio.run(run_cli())
        sys.exit(exit_code)
    else:
        # Run demo mode
        asyncio.run(run_demo())