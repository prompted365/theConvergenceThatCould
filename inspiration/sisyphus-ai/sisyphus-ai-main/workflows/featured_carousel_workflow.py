"""
Featured Property Carousel Workflow Implementation

This module demonstrates a concrete implementation of the featured property carousel creation
workflow, integrating the knowledge graph with browser-use automation.
"""

import os
import asyncio
import sys
import json
import time
import logging
from typing import Dict, Any, List, Optional
from datetime import datetime

# Add the parent directory to the path to allow proper imports
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Import configuration
try:
    import config
except ImportError:
    import config_template as config
    print("WARNING: config.py not found, using config_template.py instead")

# Try to import required packages, with graceful fallbacks
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    print("WARNING: python-dotenv package not found. Environment variables must be set manually.")

try:
    from browser_use import Agent, Browser
    BROWSER_USE_AVAILABLE = True
except ImportError:
    BROWSER_USE_AVAILABLE = False
    print("WARNING: browser-use package not found. Install with: pip install browser-use")
    # Define placeholder classes for type hints
    class Agent:
        pass
    class Browser:
        pass

try:
    from langchain_openai import ChatOpenAI
    LANGCHAIN_AVAILABLE = True
except ImportError:
    LANGCHAIN_AVAILABLE = False
    print("WARNING: langchain-openai package not found. Install with: pip install langchain-openai")
    # Define placeholder class for type hints
    class ChatOpenAI:
        def __init__(self, *args, **kwargs):
            pass

# Import core components
from core.knowledge_graph import KnowledgeGraph
from core.vision import VisionFallbackSystem

# Configure logging
logging.basicConfig(
    level=getattr(logging, config.SYSTEM.get("log_level", "INFO")),
    format="%(asctime)s [%(levelname)s] %(name)s - %(message)s",
    handlers=[
        logging.FileHandler("carousel_workflow.log"),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger("featured_carousel_workflow")


class FeaturedCarouselWorkflow:
    """Workflow for creating a featured property carousel."""
    
    def __init__(self, client_id: str, headless: bool = None, **kwargs):
        """Initialize the workflow for a specific client."""
        self.client_id = client_id
        self.headless = headless if headless is not None else config.SYSTEM.get("headless", False)
        self.parameters = kwargs.get("parameters", {})
        self.client_config = kwargs.get("client", {})
        
        # Initialize components
        self.knowledge_graph = KnowledgeGraph(
            uri=config.KNOWLEDGE_GRAPH.get("uri"),
            user=config.KNOWLEDGE_GRAPH.get("user"),
            password=config.KNOWLEDGE_GRAPH.get("password"),
            use_mock=config.KNOWLEDGE_GRAPH.get("use_mock", True)
        )
        
        self.browser = None
        self.agent = None
        self.vision_fallback = None
        self.context = None
        self.task_details = None
        self.results = {}
        
    async def initialize(self):
        """Initialize the workflow."""
        # Check if browser-use is available
        if not BROWSER_USE_AVAILABLE:
            logger.error("Cannot initialize workflow: browser-use package not available")
            return False
            
        # Initialize browser and agent
        try:
            self.browser = Browser(headless=self.headless)
            
            # Initialize agent with API key from config
            api_key = config.API_KEYS.get("openai")
            if api_key:
                os.environ["OPENAI_API_KEY"] = api_key
                
            if not LANGCHAIN_AVAILABLE:
                logger.error("Cannot initialize agent: langchain-openai package not available")
                return False
                
            self.agent = Agent(
                task="I will help automate website tasks",
                llm=ChatOpenAI(model="gpt-4o"),
                browser=self.browser
            )
            
            # Initialize vision fallback system
            self.vision_fallback = VisionFallbackSystem(self.browser)
            
            # Get task details from knowledge graph
            self.task_details = self.knowledge_graph.get_task_details("create_featured_carousel")
            if not self.task_details:
                logger.error("Failed to retrieve task details from knowledge graph")
                return False
                
            # Get context for this client
            self.context = self.knowledge_graph.get_workflow_context(
                self.client_id,
                "create_featured_carousel"
            )
            
            # If no context from knowledge graph, use client config
            if not self.context and self.client_config:
                self.context = {
                    "client": {
                        "name": self.client_config.get("name", ""),
                        "website": self.client_config.get("website", {}).get("url", ""),
                        "ihomefinder_account": {
                            "username": self.client_config.get("ihomefinder", {}).get("username", ""),
                            "password": self.client_config.get("ihomefinder", {}).get("password", "")
                        },
                        "website_admin": {
                            "url": self.client_config.get("website", {}).get("admin_url", ""),
                            "username": self.client_config.get("website", {}).get("username", ""),
                            "password": self.client_config.get("website", {}).get("password", "")
                        }
                    },
                    "market_settings": self.client_config.get("featured_carousel", {}),
                    "website_settings": {
                        "homepage_id": "2",  # Default value
                        "carousel_block_id": "featured-properties"  # Default value
                    }
                }
            
            # Merge with parameters if provided
            if self.parameters:
                if "market_settings" not in self.context:
                    self.context["market_settings"] = {}
                self.context["market_settings"].update(self.parameters)
                
            if not self.context:
                logger.error(f"No context available for client {self.client_id}")
                return False
                
            logger.info(f"Workflow initialized for client {self.client_id}")
            return True
            
        except Exception as e:
            logger.error(f"Failed to initialize workflow: {e}")
            await self.close()
            return False
            
    async def execute(self) -> Dict[str, Any]:
        """Execute the complete workflow."""
        try:
            if not await self.initialize():
                return {"success": False, "error": "Initialization failed"}
                
            # Execute each step in the workflow
            steps = sorted(self.task_details["steps"], key=lambda x: x["order"])
            
            for step in steps:
                logger.info(f"Executing step: {step['name']}")
                
                # Generate step-specific instructions
                instructions = self._generate_step_instructions(step["id"])
                
                # Execute the step
                step_result = await self._execute_step(step["id"], instructions)
                self.results[step["id"]] = step_result
                
                # Check for failure
                if not step_result.get("success", False):
                    logger.error(f"Step {step['name']} failed: {step_result.get('error')}")
                    return {
                        "success": False,
                        "completed_steps": list(self.results.keys()),
                        "failed_step": step["id"],
                        "error": step_result.get("error"),
                        "results": self.results
                    }
                    
            # All steps completed successfully
            logger.info("Workflow completed successfully")
            return {
                "success": True,
                "completed_steps": list(self.results.keys()),
                "results": self.results
            }
        except Exception as e:
            logger.error(f"Workflow execution failed: {e}")
            return {
                "success": False,
                "error": str(e),
                "results": self.results
            }
        finally:
            # Ensure browser is closed
            await self.close()
            
    async def _execute_step(self, step_id: str, instructions: str) -> Dict[str, Any]:
        """Execute a single step with browser-use, with vision fallback if needed."""
        try:
            # Create screenshot directory if it doesn't exist
            screenshot_dir = config.SYSTEM.get("screenshot_dir", "screenshots")
            os.makedirs(screenshot_dir, exist_ok=True)
            
            # First attempt: Use browser-use
            start_time = time.time()
            logger.info(f"Executing step {step_id} with browser-use")
            
            result = await self.agent.run(task=instructions)
            
            # Take a screenshot for verification
            screenshot_path = f"{screenshot_dir}/{step_id}_{int(time.time())}.png"
            await self.browser.page.screenshot(path=screenshot_path)
            
            execution_time = time.time() - start_time
            logger.info(f"Step {step_id} completed in {execution_time:.2f} seconds")
            
            return {
                "success": True,
                "result": result,
                "screenshot": screenshot_path,
                "execution_time": execution_time
            }
        except Exception as e:
            logger.error(f"Step {step_id} failed with browser-use: {e}")
            
            # Second attempt: Try vision fallback
            try:
                if hasattr(self, "vision_fallback") and self.vision_fallback:
                    logger.info(f"Attempting vision fallback for step {step_id}")
                    
                    # Create error screenshot
                    error_screenshot = f"{screenshot_dir}/error_{step_id}_{int(time.time())}.png"
                    await self.browser.page.screenshot(path=error_screenshot)
                    
                    # Use vision fallback based on step type
                    vision_result = await self._execute_vision_fallback(step_id, error_screenshot)
                    
                    if vision_result.get("success", False):
                        logger.info(f"Vision fallback succeeded for step {step_id}")
                        return vision_result
                    else:
                        logger.error(f"Vision fallback failed for step {step_id}: {vision_result.get('error')}")
                        return {
                            "success": False,
                            "error": f"Both browser-use and vision fallback failed: {e}. Fallback error: {vision_result.get('error')}",
                            "screenshot": error_screenshot
                        }
                else:
                    return {
                        "success": False,
                        "error": f"Browser-use failed and vision fallback not available: {e}",
                        "screenshot": None
                    }
            except Exception as fallback_error:
                logger.error(f"Vision fallback attempt failed: {fallback_error}")
                return {
                    "success": False,
                    "error": f"Both browser-use and vision fallback failed with errors: {e}. Fallback error: {fallback_error}",
                    "screenshot": None
                }
                
    async def _execute_vision_fallback(self, step_id: str, screenshot_path: str) -> Dict[str, Any]:
        """Execute a step using vision fallbacks."""
        # This implementation would be customized based on the step
        # Here's a simplified example
        try:
            start_time = time.time()
            
            # Different fallback strategy based on step type
            if step_id == "login_ihomefinder":
                # Simple example of a vision-based login
                # First click the username field
                username_clicked = await self.vision_fallback.locate_and_click_element(
                    "ihomefinder_username_field", 
                    screenshot_path
                )
                if not username_clicked:
                    return {"success": False, "error": "Could not locate username field"}
                
                # Type username
                await self.browser.page.keyboard.type(
                    self.context["client"]["ihomefinder_account"]["username"]
                )
                
                # Click password field
                password_clicked = await self.vision_fallback.locate_and_click_element(
                    "ihomefinder_password_field", 
                    screenshot_path
                )
                if not password_clicked:
                    return {"success": False, "error": "Could not locate password field"}
                
                # Type password
                await self.browser.page.keyboard.type(
                    self.context["client"]["ihomefinder_account"]["password"]
                )
                
                # Click login button
                login_clicked = await self.vision_fallback.locate_and_click_element(
                    "ihomefinder_login_button", 
                    screenshot_path
                )
                if not login_clicked:
                    return {"success": False, "error": "Could not locate login button"}
                
                # Take a screenshot of the result
                result_screenshot = f"{config.SYSTEM.get('screenshot_dir', 'screenshots')}/vision_result_{step_id}_{int(time.time())}.png"
                await self.browser.page.screenshot(path=result_screenshot)
                
                execution_time = time.time() - start_time
                
                return {
                    "success": True,
                    "result": "Login completed with vision fallback",
                    "screenshot": result_screenshot,
                    "execution_time": execution_time
                }
            
            # For other steps, implement specific vision fallbacks
            # This would be expanded with detailed implementations for each step
            
            return {"success": False, "error": f"No vision fallback implemented for step {step_id}"}
            
        except Exception as e:
            logger.error(f"Vision fallback execution failed: {e}")
            return {"success": False, "error": str(e)}
            
    def _generate_step_instructions(self, step_id: str) -> str:
        """Generate detailed instructions for a specific step."""
        client = self.context.get("client", {})
        market = self.context.get("market_settings", {})
        website = self.context.get("website_settings", {})
        
        # Get selectors from config
        selectors = config.SELECTORS.get("featured_carousel", {})
        urls = config.URLS
        
        instructions = {
            "login_ihomefinder": f"""
                Task: Log into iHomeFinder account
                
                1. Navigate to {urls.get("ihomefinder_login", "https://ihomefinder.com/login")}
                2. Enter the username: {client.get("ihomefinder_account", {}).get("username", "PLACEHOLDER_USERNAME")}
                3. Enter the password: {client.get("ihomefinder_account", {}).get("password", "PLACEHOLDER_PASSWORD")}
                4. Click the login button
                5. Verify you are logged in by checking for the dashboard
                
                Selectors:
                - Username field: {selectors.get("login_username", "#username")}
                - Password field: {selectors.get("login_password", "#password")}
                - Login button: {selectors.get("login_button", "button[type='submit']")}
                
                IMPORTANT: If you encounter any login issues, try the 'Forgot Password' option.
            """,
            
            "create_market": f"""
                Task: Create a new market report for featured properties
                
                1. Click on the 'Markets' tab {selectors.get("market_tab", "#market-tab")}
                2. Click 'Add New' {selectors.get("add_new_button", "#add-new-market")}
                3. Set the market name to: {market.get("name", "featured carousel")}
                4. In the search criteria, enter location: {market.get("location", "PLACEHOLDER_LOCATION")}
                5. Set the price range from {market.get("price_min", "300k")} to {market.get("price_max", "1 million")}
                6. Click 'Save and Continue' {selectors.get("save_button", "#save-market")}
                
                Selectors:
                - Market name field: {selectors.get("market_name_field", "#market-name")}
                - Location field: {selectors.get("location_field", "#location-search")}
                - Price min field: {selectors.get("price_min_field", "#price-min")}
                - Price max field: {selectors.get("price_max_field", "#price-max")}
                
                IMPORTANT: Verify the market was created successfully before proceeding.
            """,
            
            "configure_market": f"""
                Task: Configure the market display settings
                
                1. On the market settings page, look for the accordions sections
                2. For each accordion (Listing Report, Open Homes, Market Report):
                   a. Expand the section
                   b. Find the checkbox for "Display in Navigation"
                   c. Uncheck this option
                   d. Click the Save button within that section
                3. Verify all three sections have been updated
                
                IMPORTANT: You must save each section individually after unchecking the option.
            """,
            
            "get_market_id": f"""
                Task: Copy the market report ID
                
                1. Locate the market ID displayed next to the market name {selectors.get("market_id", ".market-id")}
                2. Select and copy this ID
                3. Make sure you have copied the complete ID
                
                NOTE: The ID is a numeric identifier that will be needed for the website integration.
            """,
            
            "login_website": f"""
                Task: Log into the website admin panel
                
                1. Navigate to {client.get("website_admin", {}).get("url", "PLACEHOLDER_ADMIN_URL")}
                2. Enter the username: {client.get("website_admin", {}).get("username", "PLACEHOLDER_ADMIN_USERNAME")}
                3. Enter the password: {client.get("website_admin", {}).get("password", "PLACEHOLDER_ADMIN_PASSWORD")}
                4. Click the login button
                5. Verify you are logged in by checking for the admin dashboard
                
                Selectors:
                - Username field: {config.SELECTORS.get("wordpress_admin", {}).get("login_username", "#user_login")}
                - Password field: {config.SELECTORS.get("wordpress_admin", {}).get("login_password", "#user_pass")}
                - Login button: {config.SELECTORS.get("wordpress_admin", {}).get("login_button", "#wp-submit")}
                
                IMPORTANT: If you encounter any login issues, try the 'Lost your password?' option.
            """,
            
            "update_shortcode": f"""
                Task: Update the featured properties shortcode
                
                1. Navigate to Pages in the admin menu
                2. Find and edit the Home page (ID: {website.get("homepage_id", "2")})
                3. Locate the Featured Properties block ({website.get("carousel_block_id", "featured-properties")})
                4. Find the shortcode that contains 'optima-express'
                5. Replace the existing ID value with the new ID you copied
                6. Update/publish the page
                
                IMPORTANT: Make sure you only replace the ID value, not the entire shortcode.
            """,
            
            "verify_carousel": f"""
                Task: Verify the featured carousel on the homepage
                
                1. Visit the website homepage {client.get("website", "PLACEHOLDER_WEBSITE")}
                2. Scroll to the featured properties section
                3. Verify that the carousel is displaying property listings
                4. Check that the properties match the criteria (location: {market.get("location", "PLACEHOLDER_LOCATION")}, price: {market.get("price_min", "300k")} to {market.get("price_max", "1 million")})
                
                IMPORTANT: If the carousel is not displaying correctly, check that the shortcode was updated properly.
            """
        }
        
        return instructions.get(step_id, "No instructions available for this step.")
        
    async def close(self):
        """Close the browser and clean up resources."""
        if hasattr(self, "browser") and self.browser:
            try:
                await self.browser.close()
                logger.info("Browser closed successfully")
            except Exception as e:
                logger.error(f"Error closing browser: {e}")


async def run_demo():
    """Run a demonstration of the featured carousel workflow."""
    # Check if the necessary packages are available
    if not BROWSER_USE_AVAILABLE:
        print("ERROR: browser-use package not available. Please install it with: pip install browser-use")
        return
        
    if not LANGCHAIN_AVAILABLE:
        print("ERROR: langchain-openai package not available. Please install it with: pip install langchain-openai")
        return
    
    # Create workflow instance
    workflow = FeaturedCarouselWorkflow(
        client_id="client1_id",
        headless=False  # Set to True for production
    )
    
    # Execute the workflow
    print(f"Starting Featured Carousel workflow at {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    result = await workflow.execute()
    
    # Save results to file
    with open("carousel_workflow_result.json", "w") as f:
        json.dump(result, f, indent=2)
    
    # Output summary
    print("\n=== Workflow Execution Summary ===")
    print(f"Success: {result['success']}")
    if result['success']:
        print(f"Completed Steps: {', '.join(result['completed_steps'])}")
    else:
        print(f"Error: {result.get('error', 'Unknown error')}")
        if 'failed_step' in result:
            print(f"Failed Step: {result['failed_step']}")
    print(f"Execution completed at {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")


if __name__ == "__main__":
    # Run the demo
    asyncio.run(run_demo())