"""
Blok Website Design and Fulfillment Pipeline - Error Recovery System

This module provides robust error recovery mechanisms for the automation system,
allowing workflows to handle failures gracefully and implement retry strategies.
"""

import os
import sys
import time
import logging
import asyncio
import traceback
from typing import Dict, Any, List, Optional, Callable, Tuple, Type, Union
from datetime import datetime, timedelta
from enum import Enum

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
            'RECOVERY': {'max_retries': 3, 'retry_delay': 5}
        })

# Configure logging
logging.basicConfig(
    level=getattr(logging, config.SYSTEM.get("log_level", "INFO")),
    format="%(asctime)s [%(levelname)s] %(name)s - %(message)s",
    handlers=[
        logging.FileHandler("error_recovery.log"),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger("error_recovery")


class ErrorType(Enum):
    """Types of errors that can occur during automation."""
    
    NETWORK = "network"
    AUTHENTICATION = "authentication"
    ELEMENT_NOT_FOUND = "element_not_found"
    TIMEOUT = "timeout"
    INPUT_VALIDATION = "input_validation"
    UNEXPECTED_STATE = "unexpected_state"
    EXTERNAL_API = "external_api"
    PERMISSION = "permission"
    RESOURCE_LIMIT = "resource_limit"
    INTERNAL = "internal"


class RecoveryStrategy(Enum):
    """Strategies for recovering from errors."""
    
    RETRY = "retry"               # Simple retry
    DELAYED_RETRY = "delayed_retry"  # Retry after a delay
    EXPONENTIAL_BACKOFF = "exponential_backoff"  # Retry with increasing delays
    ALTERNATIVE_APPROACH = "alternative_approach"  # Try a different method
    HUMAN_INTERVENTION = "human_intervention"  # Require human assistance
    SKIP_STEP = "skip_step"        # Skip the current step
    ROLLBACK = "rollback"          # Undo previous steps
    ABORT = "abort"                # Abort the entire workflow


class ErrorInfo:
    """Information about an error occurrence."""
    
    def __init__(
        self, error_type: ErrorType, exception: Exception, context: Dict[str, Any] = None,
        timestamp: datetime = None, step_id: str = None, workflow_id: str = None
    ):
        """Initialize error information."""
        self.error_type = error_type
        self.exception = exception
        self.context = context or {}
        self.timestamp = timestamp or datetime.now()
        self.step_id = step_id
        self.workflow_id = workflow_id
        self.traceback = traceback.format_exc()
        
    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary for logging and storage."""
        return {
            "error_type": self.error_type.value,
            "exception": str(self.exception),
            "exception_type": type(self.exception).__name__,
            "context": self.context,
            "timestamp": self.timestamp.isoformat(),
            "step_id": self.step_id,
            "workflow_id": self.workflow_id,
            "traceback": self.traceback
        }
        
    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'ErrorInfo':
        """Create from dictionary."""
        return cls(
            error_type=ErrorType(data["error_type"]),
            exception=Exception(data["exception"]),
            context=data.get("context", {}),
            timestamp=datetime.fromisoformat(data["timestamp"]) if "timestamp" in data else None,
            step_id=data.get("step_id"),
            workflow_id=data.get("workflow_id")
        )
        
    def __str__(self) -> str:
        """String representation."""
        return f"Error({self.error_type.value}): {self.exception} in step {self.step_id}"


class ErrorClassifier:
    """Classifies exceptions into error types."""
    
    @staticmethod
    def classify(exception: Exception, context: Dict[str, Any] = None) -> ErrorType:
        """Classify an exception into an error type."""
        context = context or {}
        error_msg = str(exception).lower()
        
        # Network errors
        if any(term in error_msg for term in ["network", "connection", "timeout", "socket", "dns"]):
            return ErrorType.NETWORK
            
        # Authentication errors
        if any(term in error_msg for term in ["auth", "login", "password", "credential", "permission"]):
            return ErrorType.AUTHENTICATION
            
        # Element not found errors
        if any(term in error_msg for term in ["element", "not found", "selector", "xpath", "css"]):
            return ErrorType.ELEMENT_NOT_FOUND
            
        # Timeout errors
        if "timeout" in error_msg:
            return ErrorType.TIMEOUT
            
        # Input validation errors
        if any(term in error_msg for term in ["input", "validation", "invalid", "format"]):
            return ErrorType.INPUT_VALIDATION
            
        # External API errors
        if any(term in error_msg for term in ["api", "request", "response", "service"]):
            return ErrorType.EXTERNAL_API
            
        # Permission errors
        if any(term in error_msg for term in ["permission", "access", "denied", "forbidden"]):
            return ErrorType.PERMISSION
            
        # Resource limit errors
        if any(term in error_msg for term in ["limit", "quota", "exceeded", "resource"]):
            return ErrorType.RESOURCE_LIMIT
            
        # Unexpected state errors (can be inferred from context)
        if context.get("unexpected_state", False):
            return ErrorType.UNEXPECTED_STATE
            
        # Default to internal error
        return ErrorType.INTERNAL


class RecoveryManager:
    """Manages error recovery strategies."""
    
    def __init__(self, max_retries: int = None, retry_delay: int = None):
        """Initialize the recovery manager."""
        # Get configuration from parameters or config
        self.max_retries = max_retries or getattr(config, "RECOVERY", {}).get("max_retries", 3)
        self.retry_delay = retry_delay or getattr(config, "RECOVERY", {}).get("retry_delay", 5)
        
        # Error history
        self.error_history: List[ErrorInfo] = []
        
        # Recovery strategy map (error type -> strategy)
        self.strategy_map = {
            ErrorType.NETWORK: RecoveryStrategy.EXPONENTIAL_BACKOFF,
            ErrorType.AUTHENTICATION: RecoveryStrategy.RETRY,
            ErrorType.ELEMENT_NOT_FOUND: RecoveryStrategy.ALTERNATIVE_APPROACH,
            ErrorType.TIMEOUT: RecoveryStrategy.DELAYED_RETRY,
            ErrorType.INPUT_VALIDATION: RecoveryStrategy.HUMAN_INTERVENTION,
            ErrorType.UNEXPECTED_STATE: RecoveryStrategy.ALTERNATIVE_APPROACH,
            ErrorType.EXTERNAL_API: RecoveryStrategy.EXPONENTIAL_BACKOFF,
            ErrorType.PERMISSION: RecoveryStrategy.HUMAN_INTERVENTION,
            ErrorType.RESOURCE_LIMIT: RecoveryStrategy.HUMAN_INTERVENTION,
            ErrorType.INTERNAL: RecoveryStrategy.ABORT
        }
        
    def record_error(self, error_info: ErrorInfo) -> None:
        """Record an error in the history."""
        self.error_history.append(error_info)
        logger.error(f"Error recorded: {error_info}")
        
    def get_strategy(self, error_type: ErrorType, context: Dict[str, Any] = None) -> RecoveryStrategy:
        """Get the recovery strategy for an error type."""
        context = context or {}
        
        # Check for retry exhaustion
        if context.get("retry_count", 0) >= self.max_retries:
            logger.warning(f"Max retries exceeded for {error_type.value}")
            return RecoveryStrategy.HUMAN_INTERVENTION
            
        # Check for custom strategy in context
        if "recovery_strategy" in context:
            strategy_name = context["recovery_strategy"]
            try:
                return RecoveryStrategy(strategy_name)
            except ValueError:
                logger.warning(f"Invalid recovery strategy in context: {strategy_name}")
                
        # Use the default strategy map
        return self.strategy_map.get(error_type, RecoveryStrategy.ABORT)
        
    async def execute_strategy(
        self, strategy: RecoveryStrategy, error_info: ErrorInfo, 
        retry_function: Callable, context: Dict[str, Any] = None
    ) -> Tuple[bool, Any]:
        """Execute a recovery strategy."""
        context = context or {}
        retry_count = context.get("retry_count", 0)
        
        logger.info(f"Executing recovery strategy {strategy.value} for {error_info.error_type.value}")
        
        if strategy == RecoveryStrategy.RETRY:
            # Simple retry
            try:
                result = await retry_function()
                return True, result
            except Exception as e:
                logger.error(f"Retry failed: {e}")
                return False, None
                
        elif strategy == RecoveryStrategy.DELAYED_RETRY:
            # Retry after a delay
            delay = self.retry_delay
            logger.info(f"Delaying retry for {delay} seconds")
            await asyncio.sleep(delay)
            
            try:
                result = await retry_function()
                return True, result
            except Exception as e:
                logger.error(f"Delayed retry failed: {e}")
                return False, None
                
        elif strategy == RecoveryStrategy.EXPONENTIAL_BACKOFF:
            # Retry with exponential backoff
            delay = self.retry_delay * (2 ** retry_count)
            logger.info(f"Exponential backoff: Delaying retry for {delay} seconds")
            await asyncio.sleep(delay)
            
            try:
                result = await retry_function()
                return True, result
            except Exception as e:
                logger.error(f"Exponential backoff retry failed: {e}")
                return False, None
                
        elif strategy == RecoveryStrategy.ALTERNATIVE_APPROACH:
            # Try an alternative approach
            alternative_function = context.get("alternative_function")
            if alternative_function and callable(alternative_function):
                try:
                    result = await alternative_function()
                    return True, result
                except Exception as e:
                    logger.error(f"Alternative approach failed: {e}")
                    return False, None
            else:
                logger.error("No alternative function provided in context")
                return False, None
                
        elif strategy == RecoveryStrategy.SKIP_STEP:
            # Skip the current step (return success but no result)
            logger.warning(f"Skipping step {error_info.step_id}")
            return True, None
            
        elif strategy == RecoveryStrategy.ROLLBACK:
            # Rollback (call rollback function if provided)
            rollback_function = context.get("rollback_function")
            if rollback_function and callable(rollback_function):
                try:
                    await rollback_function()
                    logger.info(f"Rollback completed for step {error_info.step_id}")
                except Exception as e:
                    logger.error(f"Rollback failed: {e}")
            else:
                logger.error("No rollback function provided in context")
            
            return False, None
            
        elif strategy in [RecoveryStrategy.HUMAN_INTERVENTION, RecoveryStrategy.ABORT]:
            # These strategies require external handling, so just return failure
            return False, None
            
        else:
            logger.error(f"Unknown recovery strategy: {strategy.value}")
            return False, None
            
    async def handle_error(
        self, exception: Exception, context: Dict[str, Any], retry_function: Callable, 
        step_id: str = None, workflow_id: str = None, 
        alternative_function: Callable = None, rollback_function: Callable = None
    ) -> Tuple[bool, Any]:
        """Handle an error with appropriate recovery strategy."""
        # Update context with additional info
        retry_count = context.get("retry_count", 0)
        context.update({
            "retry_count": retry_count + 1,
            "alternative_function": alternative_function,
            "rollback_function": rollback_function,
            "last_error_time": datetime.now()
        })
        
        # Classify the error
        error_type = ErrorClassifier.classify(exception, context)
        
        # Create error info
        error_info = ErrorInfo(
            error_type=error_type,
            exception=exception,
            context=context,
            step_id=step_id,
            workflow_id=workflow_id
        )
        
        # Record the error
        self.record_error(error_info)
        
        # Get recovery strategy
        strategy = self.get_strategy(error_type, context)
        
        # Execute the strategy
        return await self.execute_strategy(strategy, error_info, retry_function, context)


class RetryDecorator:
    """Decorator for functions to add automatic retry capability."""
    
    def __init__(
        self, max_retries: int = 3, retry_delay: int = 5, 
        error_types: List[ErrorType] = None, recovery_manager: RecoveryManager = None,
        step_id: str = None, workflow_id: str = None
    ):
        """Initialize the retry decorator."""
        self.max_retries = max_retries
        self.retry_delay = retry_delay
        self.error_types = error_types or list(ErrorType)
        self.recovery_manager = recovery_manager or RecoveryManager(max_retries, retry_delay)
        self.step_id = step_id
        self.workflow_id = workflow_id
        
    def __call__(self, func):
        """Apply the decorator to a function."""
        async def wrapped_func(*args, **kwargs):
            context = {
                "retry_count": 0,
                "func_name": func.__name__,
                "args": args,
                "kwargs": kwargs
            }
            
            try:
                # First attempt
                return await func(*args, **kwargs)
            except Exception as e:
                # Check if this error type should be retried
                error_type = ErrorClassifier.classify(e, context)
                if error_type not in self.error_types:
                    raise
                    
                # Define retry function
                async def retry_func():
                    return await func(*args, **kwargs)
                    
                # Handle error with recovery manager
                success, result = await self.recovery_manager.handle_error(
                    exception=e,
                    context=context,
                    retry_function=retry_func,
                    step_id=self.step_id,
                    workflow_id=self.workflow_id
                )
                
                if success:
                    return result
                else:
                    raise e
                    
        return wrapped_func


# Example usage
if __name__ == "__main__":
    # Configure recovery manager
    recovery_manager = RecoveryManager(max_retries=3, retry_delay=2)
    
    # Test function with network error
    async def test_network_error():
        raise Exception("Network connection failed")
        
    # Test function with authentication error
    async def test_auth_error():
        raise Exception("Authentication failed: Invalid password")
        
    # Test function that succeeds
    async def test_success():
        return "Success!"
        
    # Alternative function
    async def alternative_approach():
        return "Alternative approach succeeded"
        
    # Test error handling
    async def run_tests():
        print("Testing error recovery:")
        
        # Test network error
        try:
            context = {"retry_count": 0}
            success, result = await recovery_manager.handle_error(
                exception=Exception("Network connection failed"),
                context=context,
                retry_function=test_success,  # Use success function to simulate recovery
                step_id="test_step",
                workflow_id="test_workflow"
            )
            print(f"Network error recovery: {'Success' if success else 'Failed'}")
        except Exception as e:
            print(f"Network error recovery failed: {e}")
            
        # Test authentication error with alternative approach
        try:
            context = {"retry_count": 0}
            success, result = await recovery_manager.handle_error(
                exception=Exception("Authentication failed"),
                context=context,
                retry_function=test_auth_error,
                alternative_function=alternative_approach,
                step_id="auth_step",
                workflow_id="test_workflow"
            )
            print(f"Auth error recovery: {'Success' if success else 'Failed'}")
            if success:
                print(f"Result: {result}")
        except Exception as e:
            print(f"Auth error recovery failed: {e}")
            
        # Test decorator
        print("\nTesting retry decorator:")
        
        @RetryDecorator(max_retries=2, retry_delay=1, recovery_manager=recovery_manager)
        async def decorated_function():
            if getattr(decorated_function, 'call_count', 0) < 1:
                # Store call count as attribute
                decorated_function.call_count = getattr(decorated_function, 'call_count', 0) + 1
                raise Exception("Network error on first call")
            return "Decorator success!"
            
        try:
            result = await decorated_function()
            print(f"Decorated function result: {result}")
        except Exception as e:
            print(f"Decorated function failed: {e}")
            
    # Run the tests
    asyncio.run(run_tests())