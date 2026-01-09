"""
Blok Website Design and Fulfillment Pipeline - Core Controller

This module implements the central controller component for the automation system.
It serves as the orchestration layer that manages workflow execution, knowledge graph
integration, and system-wide configuration.
"""

import os
import sys
import json
import logging
import asyncio
from typing import Dict, Any, List, Optional, Callable, Type
from datetime import datetime

# Add the parent directory to the path to allow proper imports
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
            'KNOWLEDGE_GRAPH': {'use_mock': True}
        })

# Try to import required packages, with graceful fallbacks
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    print("WARNING: python-dotenv package not found. Environment variables must be set manually.")

# Configure logging
logging.basicConfig(
    level=getattr(logging, config.SYSTEM.get("log_level", "INFO")),
    format="%(asctime)s [%(levelname)s] %(name)s - %(message)s",
    handlers=[
        logging.FileHandler("controller.log"),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger("controller")


class ConfigurationManager:
    """Manages system-wide configuration."""
    
    def __init__(self, config_path: str = None):
        """Initialize the configuration manager."""
        self.config_path = config_path or os.getenv("CONFIG_PATH", "config.py")
        self.config = self._load_config()
        
    def _load_config(self) -> Dict[str, Any]:
        """Load configuration from file."""
        try:
            # Try to use the imported config module
            return {
                "system": config.SYSTEM,
                "knowledge_graph": config.KNOWLEDGE_GRAPH,
                "browser": getattr(config, "BROWSER", {"browser_type": "chromium"}),
                "llm": getattr(config, "LLM", {"provider": "openai", "model": "gpt-4o"}),
                "security": getattr(config, "SECURITY", {"credential_storage": "env"})
            }
        except Exception as e:
            logger.error(f"Error loading configuration: {e}")
            # Return minimal configuration
            return {
                "system": {"headless": False, "log_level": "INFO"},
                "knowledge_graph": {"use_mock": True}
            }
            
    def save_config(self) -> bool:
        """Save configuration to file."""
        try:
            # We don't actually save the config here since we're using a Python module
            # This is just a placeholder for future functionality
            logger.info("Configuration saved (placeholder)")
            return True
        except Exception as e:
            logger.error(f"Error saving configuration: {e}")
            return False
            
    def get(self, section: str, key: str, default: Any = None) -> Any:
        """Get a configuration value."""
        try:
            return self.config.get(section, {}).get(key, default)
        except Exception as e:
            logger.error(f"Error getting configuration value {section}.{key}: {e}")
            return default
            
    def set(self, section: str, key: str, value: Any) -> bool:
        """Set a configuration value."""
        try:
            if section not in self.config:
                self.config[section] = {}
            self.config[section][key] = value
            return True
        except Exception as e:
            logger.error(f"Error setting configuration value {section}.{key}: {e}")
            return False


class WorkflowRegistry:
    """Registry for workflow classes and instances."""
    
    def __init__(self):
        """Initialize the workflow registry."""
        self.workflows = {}
        self.instances = {}
        
    def register_workflow(self, workflow_id: str, workflow_class: Type) -> bool:
        """Register a workflow class."""
        try:
            self.workflows[workflow_id] = workflow_class
            logger.info(f"Registered workflow '{workflow_id}'")
            return True
        except Exception as e:
            logger.error(f"Error registering workflow '{workflow_id}': {e}")
            return False
            
    async def create_instance(self, workflow_id: str, client_id: str, config: Dict[str, Any]) -> str:
        """Create a workflow instance."""
        try:
            if workflow_id not in self.workflows:
                raise ValueError(f"Workflow '{workflow_id}' not registered")
                
            instance_id = f"{workflow_id}_{client_id}_{datetime.now().strftime('%Y%m%d%H%M%S')}"
            
            # Create instance
            workflow_class = self.workflows[workflow_id]
            instance = workflow_class(client_id=client_id, **config)
            
            # Initialize the instance
            await instance.initialize()
            
            self.instances[instance_id] = {
                "instance": instance,
                "status": "initialized",
                "workflow_id": workflow_id,
                "client_id": client_id,
                "created_at": datetime.now(),
                "updated_at": datetime.now()
            }
            
            logger.info(f"Created workflow instance '{instance_id}'")
            return instance_id
        except Exception as e:
            logger.error(f"Error creating workflow instance for '{workflow_id}': {e}")
            raise
            
    async def execute_workflow(self, instance_id: str) -> Dict[str, Any]:
        """Execute a workflow instance."""
        try:
            if instance_id not in self.instances:
                raise ValueError(f"Workflow instance '{instance_id}' not found")
                
            instance_data = self.instances[instance_id]
            instance = instance_data["instance"]
            
            # Update status
            self.instances[instance_id]["status"] = "running"
            self.instances[instance_id]["updated_at"] = datetime.now()
            self.instances[instance_id]["started_at"] = datetime.now()
            
            logger.info(f"Executing workflow instance '{instance_id}'")
            
            # Execute workflow
            try:
                result = await instance.execute()
                
                # Update status
                self.instances[instance_id]["status"] = "completed" if result.get("success", False) else "failed"
                self.instances[instance_id]["updated_at"] = datetime.now()
                self.instances[instance_id]["completed_at"] = datetime.now()
                self.instances[instance_id]["result"] = result
                
                return result
            except Exception as e:
                logger.error(f"Error executing workflow instance '{instance_id}': {e}")
                
                # Update status
                self.instances[instance_id]["status"] = "failed"
                self.instances[instance_id]["updated_at"] = datetime.now()
                self.instances[instance_id]["error"] = str(e)
                
                return {
                    "success": False,
                    "error": str(e)
                }
        except Exception as e:
            logger.error(f"Error with workflow instance '{instance_id}': {e}")
            raise
            
    def get_instance_status(self, instance_id: str) -> Dict[str, Any]:
        """Get the status of a workflow instance."""
        if instance_id not in self.instances:
            raise ValueError(f"Workflow instance '{instance_id}' not found")
            
        instance_data = self.instances[instance_id]
        
        return {
            "instance_id": instance_id,
            "workflow_id": instance_data["workflow_id"],
            "client_id": instance_data["client_id"],
            "status": instance_data["status"],
            "created_at": instance_data["created_at"].isoformat(),
            "updated_at": instance_data["updated_at"].isoformat(),
            "started_at": instance_data.get("started_at", "").isoformat() if instance_data.get("started_at") else None,
            "completed_at": instance_data.get("completed_at", "").isoformat() if instance_data.get("completed_at") else None,
            "error": instance_data.get("error")
        }
        
    def list_instances(self, workflow_id: str = None, client_id: str = None, status: str = None) -> List[Dict[str, Any]]:
        """List workflow instances with optional filtering."""
        instances = []
        
        for instance_id, instance_data in self.instances.items():
            # Apply filters
            if workflow_id and instance_data["workflow_id"] != workflow_id:
                continue
            if client_id and instance_data["client_id"] != client_id:
                continue
            if status and instance_data["status"] != status:
                continue
                
            instances.append({
                "instance_id": instance_id,
                "workflow_id": instance_data["workflow_id"],
                "client_id": instance_data["client_id"],
                "status": instance_data["status"],
                "created_at": instance_data["created_at"].isoformat(),
                "updated_at": instance_data["updated_at"].isoformat()
            })
            
        return instances


class TelemetryCollector:
    """Collects and records system telemetry."""
    
    def __init__(self, telemetry_dir: str = None):
        """Initialize the telemetry collector."""
        self.telemetry_dir = telemetry_dir or config.SYSTEM.get("telemetry_dir", "telemetry")
        os.makedirs(self.telemetry_dir, exist_ok=True)
        
    def record_workflow_execution(self, instance_id: str, result: Dict[str, Any]) -> bool:
        """Record workflow execution telemetry."""
        try:
            # Create telemetry record
            telemetry = {
                "instance_id": instance_id,
                "timestamp": datetime.now().isoformat(),
                "success": result.get("success", False),
                "execution_time": result.get("execution_time"),
                "steps_completed": len(result.get("completed_steps", [])),
                "error": result.get("error")
            }
            
            # Save telemetry record
            filename = f"{self.telemetry_dir}/workflow_{instance_id}.json"
            with open(filename, 'w') as f:
                json.dump(telemetry, f, indent=2)
                
            logger.info(f"Recorded telemetry for workflow instance '{instance_id}'")
            return True
        except Exception as e:
            logger.error(f"Error recording telemetry for workflow instance '{instance_id}': {e}")
            return False
            
    def record_task_execution(self, instance_id: str, task_id: str, result: Dict[str, Any]) -> bool:
        """Record task execution telemetry."""
        try:
            # Create telemetry record
            telemetry = {
                "instance_id": instance_id,
                "task_id": task_id,
                "timestamp": datetime.now().isoformat(),
                "success": result.get("success", False),
                "execution_time": result.get("execution_time"),
                "error": result.get("error")
            }
            
            # Save telemetry record
            filename = f"{self.telemetry_dir}/task_{instance_id}_{task_id}.json"
            with open(filename, 'w') as f:
                json.dump(telemetry, f, indent=2)
                
            logger.info(f"Recorded telemetry for task '{task_id}' in workflow instance '{instance_id}'")
            return True
        except Exception as e:
            logger.error(f"Error recording telemetry for task '{task_id}' in workflow instance '{instance_id}': {e}")
            return False
            
    def get_workflow_stats(self, workflow_id: str = None) -> Dict[str, Any]:
        """Get execution statistics for workflows."""
        try:
            # Collect telemetry files
            telemetry_files = [f for f in os.listdir(self.telemetry_dir) if f.startswith("workflow_")]
            
            # Parse telemetry data
            telemetry_data = []
            for filename in telemetry_files:
                with open(f"{self.telemetry_dir}/{filename}", 'r') as f:
                    data = json.load(f)
                    telemetry_data.append(data)
                    
            # Filter by workflow ID if provided
            if workflow_id:
                telemetry_data = [data for data in telemetry_data if workflow_id in data.get("instance_id", "")]
                
            # Calculate statistics
            total_executions = len(telemetry_data)
            successful_executions = len([data for data in telemetry_data if data.get("success", False)])
            
            execution_times = [data.get("execution_time", 0) for data in telemetry_data if data.get("execution_time")]
            avg_execution_time = sum(execution_times) / len(execution_times) if execution_times else 0
            
            return {
                "total_executions": total_executions,
                "successful_executions": successful_executions,
                "success_rate": successful_executions / total_executions if total_executions > 0 else 0,
                "avg_execution_time": avg_execution_time
            }
        except Exception as e:
            logger.error(f"Error getting workflow statistics: {e}")
            return {
                "total_executions": 0,
                "successful_executions": 0,
                "success_rate": 0,
                "avg_execution_time": 0
            }


class EventBus:
    """Simple event bus for system-wide event management."""
    
    def __init__(self):
        """Initialize the event bus."""
        self.subscribers = {}
        
    def subscribe(self, event_type: str, callback: Callable) -> None:
        """Subscribe to an event type."""
        if event_type not in self.subscribers:
            self.subscribers[event_type] = []
        self.subscribers[event_type].append(callback)
        
    def unsubscribe(self, event_type: str, callback: Callable) -> None:
        """Unsubscribe from an event type."""
        if event_type in self.subscribers and callback in self.subscribers[event_type]:
            self.subscribers[event_type].remove(callback)
            
    async def publish(self, event_type: str, data: Any = None) -> None:
        """Publish an event."""
        if event_type in self.subscribers:
            for callback in self.subscribers[event_type]:
                try:
                    await callback(event_type, data)
                except Exception as e:
                    logger.error(f"Error in event handler for '{event_type}': {e}")


class SystemController:
    """Main controller for the automation system."""
    
    def __init__(self):
        """Initialize the system controller."""
        self.config = ConfigurationManager()
        self.workflow_registry = WorkflowRegistry()
        self.telemetry = TelemetryCollector()
        self.event_bus = EventBus()
        
        # Set up event handlers
        self.event_bus.subscribe("workflow_completed", self._handle_workflow_completed)
        self.event_bus.subscribe("workflow_failed", self._handle_workflow_failed)
        
    async def register_workflows(self):
        """Register all available workflows."""
        # This would dynamically load workflow classes in a real implementation
        # For demo purposes, we'll try to import workflow classes as needed
        try:
            # Import workflow classes
            # We use dynamic import to avoid import errors
            from workflows.featured_carousel_workflow import FeaturedCarouselWorkflow
            self.workflow_registry.register_workflow("featured_carousel", FeaturedCarouselWorkflow)
            logger.info("Registered featured carousel workflow")
        except ImportError as e:
            logger.warning(f"Could not register featured carousel workflow: {e}")
            
        try:
            from workflows.neighborhood_page_workflow import NeighborhoodPageWorkflow
            self.workflow_registry.register_workflow("neighborhood_page", NeighborhoodPageWorkflow)
            logger.info("Registered neighborhood page workflow")
        except ImportError as e:
            logger.warning(f"Could not register neighborhood page workflow: {e}")
            
        # Check if we registered any workflows
        if self.workflow_registry.workflows:
            logger.info(f"Registered {len(self.workflow_registry.workflows)} workflows")
            return True
        else:
            logger.warning("No workflows registered")
            return False
            
    async def execute_workflow(self, workflow_id: str, client_id: str, parameters: Dict[str, Any] = None) -> Dict[str, Any]:
        """Execute a workflow for a client."""
        try:
            # Prepare configuration
            headless = config.SYSTEM.get("headless", False)
            workflow_config = {
                "headless": headless,
                "parameters": parameters or {}
            }
            
            # Create workflow instance
            instance_id = await self.workflow_registry.create_instance(workflow_id, client_id, workflow_config)
            
            # Execute workflow
            result = await self.workflow_registry.execute_workflow(instance_id)
            
            # Record telemetry
            self.telemetry.record_workflow_execution(instance_id, result)
            
            # Publish event
            event_type = "workflow_completed" if result.get("success", False) else "workflow_failed"
            await self.event_bus.publish(event_type, {
                "instance_id": instance_id,
                "workflow_id": workflow_id,
                "client_id": client_id,
                "result": result
            })
            
            return {
                "instance_id": instance_id,
                "result": result
            }
        except Exception as e:
            logger.error(f"Error executing workflow '{workflow_id}' for client '{client_id}': {e}")
            await self.event_bus.publish("workflow_failed", {
                "workflow_id": workflow_id,
                "client_id": client_id,
                "error": str(e)
            })
            return {
                "success": False,
                "error": str(e)
            }
            
    async def schedule_workflow(self, workflow_id: str, client_id: str, parameters: Dict[str, Any] = None, scheduled_time: datetime = None) -> Dict[str, Any]:
        """Schedule a workflow to run at a specific time."""
        try:
            if not scheduled_time:
                scheduled_time = datetime.now()
                
            # Calculate delay in seconds
            now = datetime.now()
            delay = (scheduled_time - now).total_seconds()
            
            if delay < 0:
                raise ValueError("Scheduled time is in the past")
                
            # Schedule workflow execution
            asyncio.create_task(self._scheduled_execution(workflow_id, client_id, parameters, delay))
            
            return {
                "success": True,
                "workflow_id": workflow_id,
                "client_id": client_id,
                "scheduled_time": scheduled_time.isoformat()
            }
        except Exception as e:
            logger.error(f"Error scheduling workflow '{workflow_id}' for client '{client_id}': {e}")
            return {
                "success": False,
                "error": str(e)
            }
            
    async def _scheduled_execution(self, workflow_id: str, client_id: str, parameters: Dict[str, Any], delay: float) -> None:
        """Execute a workflow after a delay."""
        try:
            # Wait for the specified delay
            await asyncio.sleep(delay)
            
            # Execute workflow
            await self.execute_workflow(workflow_id, client_id, parameters)
        except Exception as e:
            logger.error(f"Error in scheduled execution of workflow '{workflow_id}' for client '{client_id}': {e}")
            
    async def _handle_workflow_completed(self, event_type: str, data: Dict[str, Any]) -> None:
        """Handle workflow completed event."""
        instance_id = data.get("instance_id")
        workflow_id = data.get("workflow_id")
        client_id = data.get("client_id")
        
        logger.info(f"Workflow '{workflow_id}' for client '{client_id}' completed successfully (instance '{instance_id}')")
        
        # Could trigger notifications, reports, or follow-up actions
        
    async def _handle_workflow_failed(self, event_type: str, data: Dict[str, Any]) -> None:
        """Handle workflow failed event."""
        instance_id = data.get("instance_id")
        workflow_id = data.get("workflow_id")
        client_id = data.get("client_id")
        error = data.get("error") or data.get("result", {}).get("error")
        
        logger.error(f"Workflow '{workflow_id}' for client '{client_id}' failed: {error} (instance '{instance_id}')")
        
        # Could trigger error recovery, notifications, or escalation procedures


async def run_demo():
    """Run a demonstration of the system controller."""
    controller = SystemController()
    
    # Register workflows
    workflows_registered = await controller.register_workflows()
    if not workflows_registered:
        print("No workflows registered. Demo cannot proceed.")
        return
    
    # Try to execute a workflow if one is registered
    for workflow_id in controller.workflow_registry.workflows:
        print(f"Executing workflow: {workflow_id}")
        
        # Find a client from config
        client_id = None
        for client_key, client_data in config.CLIENTS.items():
            client_id = client_data.get("id")
            if client_id:
                break
                
        if not client_id:
            print("No clients configured. Using demo_client as fallback.")
            client_id = "demo_client"
            
        # Build parameters based on workflow type
        parameters = {}
        if workflow_id == "featured_carousel":
            parameters = {
                "location": "Delaware PA",
                "price_min": "300k",
                "price_max": "1 million"
            }
        elif workflow_id == "neighborhood_page":
            parameters = {
                "neighborhood": {
                    "name": "Greenwich",
                    "location": "Greenwich, Connecticut"
                }
            }
            
        # Execute the workflow
        result = await controller.execute_workflow(
            workflow_id=workflow_id,
            client_id=client_id,
            parameters=parameters
        )
        
        print(f"\n=== Workflow Execution Result ===")
        print(f"Success: {result.get('result', {}).get('success', False)}")
        print(f"Instance ID: {result.get('instance_id')}")
        
        # Just execute one workflow for the demo
        break
    
    # For demonstration purposes, also schedule a workflow
    from datetime import timedelta
    
    scheduled_time = datetime.now() + timedelta(minutes=5)
    
    for workflow_id in controller.workflow_registry.workflows:
        if workflow_id != "featured_carousel":  # Schedule a different workflow than we executed
            schedule_result = await controller.schedule_workflow(
                workflow_id=workflow_id,
                client_id=client_id,
                parameters={},
                scheduled_time=scheduled_time
            )
            
            print("\n=== Workflow Scheduling Result ===")
            print(f"Success: {schedule_result.get('success', False)}")
            print(f"Scheduled Time: {schedule_result.get('scheduled_time')}")
            break


if __name__ == "__main__":
    # Run the demo
    asyncio.run(run_demo())