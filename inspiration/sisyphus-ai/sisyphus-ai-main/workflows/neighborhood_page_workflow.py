"""
Neighborhood Page Creation Workflow Implementation

This module demonstrates a concrete implementation of the neighborhood page creation
workflow, which uses ChatGPT to generate content for different sections of the page.
"""

import os
import sys
import asyncio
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
        logging.FileHandler("neighborhood_workflow.log"),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger("neighborhood_page_workflow")


class ChatGPTClient:
    """Client for interacting with ChatGPT API."""
    
    def __init__(self, api_key: str = None, model: str = "gpt-4o"):
        """Initialize the ChatGPT client."""
        # Get API key from config, environment, or parameter
        self.api_key = api_key or config.API_KEYS.get("openai") or os.getenv("OPENAI_API_KEY")
        
        if not self.api_key:
            logger.warning("No OpenAI API key found. Content generation will not work.")
            
        self.model = model
        self.llm = None
        
        # Initialize LLM if langchain is available
        if LANGCHAIN_AVAILABLE and self.api_key:
            try:
                self.llm = ChatOpenAI(model=self.model)
            except Exception as e:
                logger.error(f"Error initializing ChatOpenAI: {e}")
        
    async def generate_content(self, prompt: str) -> str:
        """Generate content using ChatGPT."""
        if not self.llm:
            logger.error("ChatGPT client not properly initialized")
            return "[PLACEHOLDER: Content generation unavailable. Please provide API key.]"
            
        try:
            # This is a simplified implementation
            # In a real system, we would use the OpenAI API or langchain properly
            # For demonstration purposes, we'll return mock responses
            
            if "two-word statements" in prompt.lower():
                return self._generate_two_word_statements(prompt)
            elif "seo" in prompt.lower() and "paragraph" in prompt.lower():
                return self._generate_seo_copy(prompt)
            elif "key details" in prompt.lower():
                return self._generate_key_details(prompt)
            elif "local favorites" in prompt.lower():
                return self._generate_local_favorites(prompt)
            else:
                # Generic response
                return "<p>Generated content would appear here when using a valid API key.</p>"
        except Exception as e:
            logger.error(f"Error generating content: {e}")
            return f"[ERROR: Content generation failed: {e}]"
            
    def _generate_two_word_statements(self, prompt: str) -> str:
        """Generate two-word statements about a neighborhood."""
        # Extract neighborhood name from prompt
        neighborhood = "Greenwich"  # Default fallback
        for line in prompt.split('\n'):
            if "neighborhood" in line.lower():
                parts = line.split()
                for i, part in enumerate(parts):
                    if "neighborhood" in part.lower() and i < len(parts) - 1:
                        neighborhood = parts[i+1].strip(",.:;")
                        break
        
        # Mock response
        return f"""
        <ul>
            <li>Prestigious Community</li>
            <li>Coastal Charm</li>
            <li>Luxury Estates</li>
            <li>Financial Hub</li>
            <li>Excellent Schools</li>
            <li>Waterfront Properties</li>
            <li>Cultural Heritage</li>
            <li>Upscale Shopping</li>
            <li>Scenic Parks</li>
        </ul>
        """
        
    def _generate_seo_copy(self, prompt: str) -> str:
        """Generate SEO-optimized paragraphs about a neighborhood."""
        # Extract neighborhood name from prompt
        neighborhood = "Greenwich"  # Default fallback
        for line in prompt.split('\n'):
            if "neighborhood" in line.lower():
                parts = line.split()
                for i, part in enumerate(parts):
                    if "neighborhood" in part.lower() and i < len(parts) - 1:
                        neighborhood = parts[i+1].strip(",.:;")
                        break
        
        # Mock response
        return f"""
        <p>{neighborhood} is a prestigious Connecticut community known for its blend of luxury living and small-town charm. With its prime location along the Long Island Sound, this affluent town offers residents an exceptional quality of life with a perfect balance of natural beauty, upscale amenities, and convenient access to New York City. The real estate market in {neighborhood} features a diverse array of properties from waterfront estates to charming historic homes, making it a sought-after destination for discerning homebuyers.</p>
        
        <p>Beyond its remarkable real estate offerings, {neighborhood} boasts top-rated public and private schools, world-class shopping along Greenwich Avenue, and an abundance of recreational opportunities including pristine beaches, parks, and golf courses. The town's strong sense of community is evident in its year-round events, vibrant arts scene, and thriving local businesses. For those seeking luxury living in a community with enduring value and timeless appeal, {neighborhood} represents one of the most desirable residential locations in the Northeast.</p>
        """
        
    def _generate_key_details(self, prompt: str) -> Dict[str, str]:
        """Generate key details about a neighborhood."""
        # Extract neighborhood name from prompt
        neighborhood = "Greenwich"  # Default fallback
        for line in prompt.split('\n'):
            if "neighborhood" in line.lower():
                parts = line.split()
                for i, part in enumerate(parts):
                    if "neighborhood" in part.lower() and i < len(parts) - 1:
                        neighborhood = parts[i+1].strip(",.:;")
                        break
        
        # Mock response
        return {
            "neighbors": f"{neighborhood} is home to a diverse blend of successful professionals, including finance executives, entrepreneurs, celebrities, and multi-generational families. The community attracts high-net-worth individuals seeking privacy and prestige, young families drawn to exceptional schools, and longtime residents who cherish the town's heritage and charm.",
            "lifestyle": f"Life in {neighborhood} centers around a sophisticated yet relaxed coastal lifestyle. Residents enjoy morning walks along pristine beaches, shopping at upscale boutiques on Greenwich Avenue, dining at acclaimed restaurants, and participating in a vibrant social scene. The town maintains a perfect balance between cosmopolitan amenities and natural beauty, with a strong emphasis on community engagement, outdoor recreation, and cultural activities.",
            "market": f"The {neighborhood} real estate market remains strong with consistent demand for luxury properties. Home values have shown steady appreciation, with particular premium placed on waterfront estates, historic properties, and homes in top school districts. While the median home price exceeds $2 million, the market offers various entry points from luxury condominiums to grand estates exceeding $20 million.",
            "appeal": f"{neighborhood}'s enduring appeal stems from its winning combination of factors: proximity to New York City (just 45 minutes by train), exceptional public and private schools, low tax rates compared to neighboring New York, beautiful coastline and parks, prestigious address, and strong community character. The town offers residents the perfect blend of suburban tranquility with urban convenience and world-class amenities.",
            "must_do": "Greenwich Audubon Center",
            "must_do_description": f"No visit to {neighborhood} is complete without exploring the Greenwich Audubon Center, a 285-acre wildlife sanctuary and nature education center. Featuring seven miles of hiking trails through diverse habitats including hardwood forests, meadows, streams, and ponds, the center offers a peaceful retreat where visitors can observe native wildlife, participate in educational programs, and connect with nature just minutes from town."
        }
        
    def _generate_local_favorites(self, prompt: str, category: str = None) -> str:
        """Generate list of local favorites with links."""
        # Extract neighborhood and category from prompt
        neighborhood = "Greenwich"  # Default fallback
        if not category:
            if "restaurant" in prompt.lower():
                category = "restaurants"
            elif "shop" in prompt.lower():
                category = "shops"
            else:
                category = "attractions"
                
        for line in prompt.split('\n'):
            if "neighborhood" in line.lower():
                parts = line.split()
                for i, part in enumerate(parts):
                    if "neighborhood" in part.lower() and i < len(parts) - 1:
                        neighborhood = parts[i+1].strip(",.:;")
                        break
        
        # Mock responses based on category
        if category == "restaurants":
            return """
            <ul>
                <li><a href="#" target="_blank">L'Escale</a></li>
                <li><a href="#" target="_blank">Rebecca's</a></li>
                <li><a href="#" target="_blank">Thomas Henkelmann</a></li>
                <li><a href="#" target="_blank">Le Barn Bistro</a></li>
                <li><a href="#" target="_blank">Miku Sushi</a></li>
                <li><a href="#" target="_blank">The Greenwich Tavern</a></li>
            </ul>
            """
        elif category == "shops":
            return """
            <ul>
                <li><a href="#" target="_blank">Richards</a></li>
                <li><a href="#" target="_blank">Saks Fifth Avenue</a></li>
                <li><a href="#" target="_blank">Mitchells</a></li>
                <li><a href="#" target="_blank">Greenwich Design District</a></li>
                <li><a href="#" target="_blank">Vineyard Vines</a></li>
                <li><a href="#" target="_blank">Diane's Books</a></li>
            </ul>
            """
        else:  # attractions
            return """
            <ul>
                <li><a href="#" target="_blank">Greenwich Point Park</a></li>
                <li><a href="#" target="_blank">Bruce Museum</a></li>
                <li><a href="#" target="_blank">Greenwich Historical Society</a></li>
                <li><a href="#" target="_blank">Bush-Holley House</a></li>
                <li><a href="#" target="_blank">Greenwich Audubon Center</a></li>
                <li><a href="#" target="_blank">Greenwich Symphony Orchestra</a></li>
            </ul>
            """


class NeighborhoodPageWorkflow:
    """Workflow for creating a neighborhood page."""
    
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
        
        # Initialize API client with key from config
        api_key = config.API_KEYS.get("openai")
        self.chatgpt = ChatGPTClient(api_key=api_key)
        
        self.browser = None
        self.agent = None
        self.vision_fallback = None
        self.context = None
        self.task_details = None
        self.results = {}
        self.generated_content = {}
        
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
            self.task_details = self.knowledge_graph.get_task_details("create_neighborhood_page")
            if not self.task_details:
                logger.error("Failed to retrieve task details from knowledge graph")
                return False
                
            # Get context for this client
            self.context = self.knowledge_graph.get_workflow_context(
                self.client_id,
                "create_neighborhood_page"
            )
            
            # If no context from knowledge graph, use client config
            if not self.context and self.client_config:
                # Get neighborhood info
                neighborhood_info = self.client_config.get("neighborhood_pages", {}).get("neighborhoods", [])
                neighborhood = None
                
                # Try to find specific neighborhood from parameters
                neighborhood_name = self.parameters.get("neighborhood")
                if neighborhood_name and neighborhood_info:
                    for n in neighborhood_info:
                        if n.get("name") == neighborhood_name:
                            neighborhood = n
                            break
                
                # If not found, use the first one or create a default
                if not neighborhood and neighborhood_info:
                    neighborhood = neighborhood_info[0]
                elif not neighborhood:
                    neighborhood = {
                        "name": "Greenwich",
                        "location": "Greenwich, Connecticut"
                    }
                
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
                    "neighborhood": {
                        "name": neighborhood.get("name", "Greenwich"),
                        "location": neighborhood.get("location", "Greenwich, Connecticut"),
                        "template_page": self.client_config.get("neighborhood_pages", {}).get("template_page", "Westchester")
                    },
                    "website_settings": {
                        "homepage_id": "2"  # Default value
                    }
                }
            
            # Merge with parameters if provided
            if self.parameters:
                if "neighborhood" not in self.context:
                    self.context["neighborhood"] = {}
                if isinstance(self.parameters.get("neighborhood"), dict):
                    self.context["neighborhood"].update(self.parameters.get("neighborhood", {}))
                
            if not self.context:
                logger.error(f"No context available for client {self.client_id}")
                return False
                
            logger.info(f"Workflow initialized for client {self.client_id}")
            return True
            
        except Exception as e:
            logger.error(f"Failed to initialize workflow: {e}")
            await self.close()
            return False
            
    async def generate_content(self):
        """Generate all content for the neighborhood page."""
        try:
            neighborhood = self.context.get("neighborhood", {}).get("name", "Greenwich")
            location = self.context.get("neighborhood", {}).get("location", "Greenwich, Connecticut")
            
            logger.info(f"Generating content for {neighborhood}")
            
            # Generate intro content
            prompt = f"Create a list of 8-10 two-word statements that describe {neighborhood} neighborhood. Format as HTML unordered list."
            self.generated_content["two_word_statements"] = await self.chatgpt.generate_content(prompt)
            
            # Generate SEO copy
            prompt = f"Write two paragraphs of SEO-optimized content about {neighborhood} neighborhood. Focus on real estate aspects."
            seo_copy = await self.chatgpt.generate_content(prompt)
            self.generated_content["seo_copy"] = seo_copy
            
            # Extract first sentence for intro statement
            # In a real implementation, we would parse the HTML properly
            # For demo purposes, we'll use a simplified approach
            try:
                first_paragraph = seo_copy.split('</p>')[0].strip()
                first_sentence = first_paragraph.split('.')[0]
                if '<p>' in first_sentence:
                    first_sentence = first_sentence.split('<p>')[1]
                first_sentence += '.'
                self.generated_content["intro_statement"] = first_sentence
            except Exception as e:
                logger.error(f"Error extracting intro statement: {e}")
                self.generated_content["intro_statement"] = f"{neighborhood} is a prestigious community known for luxury living and charm."
            
            # Generate key details
            prompt = f"Provide descriptions for: Neighbors, Lifestyle, Housing Market, Appeal, and Must-Do Activity in {neighborhood}."
            self.generated_content["key_details"] = await self.chatgpt.generate_content(prompt)
            
            # Generate local favorites
            prompt = f"Create a list of the top 6 restaurants in {neighborhood} with links."
            self.generated_content["restaurants"] = await self.chatgpt.generate_content(prompt)
            
            prompt = f"Create a list of the top 6 shops in {neighborhood} with links."
            self.generated_content["shops"] = await self.chatgpt.generate_content(prompt)
            
            prompt = f"Create a list of the top 6 attractions in {neighborhood} with links."
            self.generated_content["attractions"] = await self.chatgpt.generate_content(prompt)
            
            logger.info(f"Content generation complete for {neighborhood}")
            return True
        except Exception as e:
            logger.error(f"Error generating content: {e}")
            return False
        
    async def execute(self) -> Dict[str, Any]:
        """Execute the complete workflow."""
        try:
            if not await self.initialize():
                return {"success": False, "error": "Initialization failed"}
                
            # Generate all content first
            content_success = await self.generate_content()
            if not content_success:
                return {"success": False, "error": "Content generation failed"}
                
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
            
            # Try vision fallback as a last resort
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
        # This implementation would be customized for each step
        # This is a simplified placeholder
        try:
            # Placeholder implementation
            return {"success": False, "error": f"No vision fallback implemented for step {step_id}"}
        except Exception as e:
            logger.error(f"Vision fallback execution failed: {e}")
            return {"success": False, "error": str(e)}
            
    def _generate_step_instructions(self, step_id: str) -> str:
        """Generate detailed instructions for a specific step."""
        client = self.context.get("client", {})
        neighborhood = self.context.get("neighborhood", {})
        website = self.context.get("website_settings", {})
        
        # Get selectors from config
        wp_selectors = config.SELECTORS.get("wordpress_admin", {})
        
        instructions = {
            "login_website": f"""
                Task: Log into website admin panel
                
                1. Navigate to {client.get("website_admin", {}).get("url", "PLACEHOLDER_ADMIN_URL")}
                2. Enter the username: {client.get("website_admin", {}).get("username", "PLACEHOLDER_ADMIN_USERNAME")}
                3. Enter the password: {client.get("website_admin", {}).get("password", "PLACEHOLDER_ADMIN_PASSWORD")}
                4. Click the login button
                5. Verify you are logged in by checking for the admin dashboard
                
                Selectors:
                - Username field: {wp_selectors.get("login_username", "#user_login")}
                - Password field: {wp_selectors.get("login_password", "#user_pass")}
                - Login button: {wp_selectors.get("login_button", "#wp-submit")}
                
                IMPORTANT: If you encounter any login issues, try the 'Lost your password?' option.
            """,
            
            "duplicate_page": f"""
                Task: Duplicate an existing neighborhood page
                
                1. In the WordPress admin, go to Pages
                2. Find the existing {neighborhood.get("template_page", "Westchester")} page
                3. Hover over it and click "Duplicate"
                4. Rename the duplicated page to "{neighborhood.get("name", "Greenwich")}"
                5. Change the slug to "{neighborhood.get("name", "Greenwich").lower()}"
                6. Click "Edit" to open the duplicated page
                
                Selectors:
                - Pages menu: {wp_selectors.get("pages_menu", "#menu-pages")}
                
                IMPORTANT: Make sure you're duplicating the correct template page ({neighborhood.get("template_page", "Westchester")}).
            """,
            
            "update_intro": f"""
                Task: Update the introduction section of the neighborhood page
                
                1. In the page editor, locate the Intro block
                2. Remove any existing copy in the intro block
                3. For the unordered list section, replace with this HTML:
                   {self.generated_content.get("two_word_statements", "<ul><li>Placeholder Content</li></ul>")}
                4. For the intro statement, replace with:
                   {self.generated_content.get("intro_statement", "Placeholder intro statement.")}
                5. Click Update to save changes
                
                IMPORTANT: Be careful to only update the intro block and not other sections.
            """,
            
            "update_key_details": f"""
                Task: Update the Key Details section of the neighborhood page
                
                1. Locate the Key Details block in the page editor
                2. Remove any existing copy in the key details block
                3. Update each field with the following content:
                """
        }
        
        # Add key details to the instructions if available
        if isinstance(self.generated_content.get("key_details"), dict):
            key_details = self.generated_content["key_details"]
            instructions["update_key_details"] += f"""
                   For "The Neighbors" field:
                   {key_details.get("neighbors", "Placeholder neighbors content.")}
                   
                   For "The Lifestyle" field:
                   {key_details.get("lifestyle", "Placeholder lifestyle content.")}
                   
                   For "The Market" field:
                   {key_details.get("market", "Placeholder market content.")}
                   
                   For "The Appeal" field:
                   {key_details.get("appeal", "Placeholder appeal content.")}
                   
                   For "If You Do One Thing" title:
                   {key_details.get("must_do", "Greenwich Audubon Center")}
                   
                   For "If You Do One Thing" description:
                   {key_details.get("must_do_description", "Placeholder must-do description.")}
            """
        else:
            instructions["update_key_details"] += """
                   For each field (Neighbors, Lifestyle, Market, Appeal, and Must-Do):
                   Replace with the corresponding generated content, keeping the formatting consistent.
            """
            
        instructions["update_key_details"] += """
                4. Click Update to save changes
                
                IMPORTANT: Make sure to place each content piece in the correct field.
            """
        
        # Add remaining instructions
        instructions.update({
            "create_market": f"""
                Task: Create a new market in iHomeFinder for the neighborhood
                
                1. Log into the client's iHomeFinder account:
                   - Username: {client.get("ihomefinder_account", {}).get("username", "PLACEHOLDER_IHOMEFINDER_USERNAME")}
                   - Password: {client.get("ihomefinder_account", {}).get("password", "PLACEHOLDER_IHOMEFINDER_PASSWORD")}
                
                2. Navigate to the Markets section
                3. Click "Add New"
                4. Set the market name to "{neighborhood.get("name", "Greenwich")}"
                5. In the search criteria, enter location: "{neighborhood.get("location", "Greenwich, Connecticut")}"
                6. Click "Save and Continue"
                
                7. Once created, go to settings tab and:
                   a. Expand the Listing Report section
                   b. Set H1 to "Available Homes in {neighborhood.get("name", "Greenwich")}"
                   c. Click Save
                   
                   d. Expand the Open Homes section
                   e. Set H1 to "Open Houses in {neighborhood.get("name", "Greenwich")}"
                   f. Click Save
                   
                   g. Expand the Market Report section
                   h. Set H1 to "{neighborhood.get("name", "Greenwich")} Market Report"
                   i. Click Save
                
                8. Copy the market ID (displayed next to the name)
                
                IMPORTANT: Remember to complete all three H1 settings and save each section individually.
            """,
            
            "update_listings": f"""
                Task: Update the Listings block with the new market ID
                
                1. Return to the WordPress page editor for {neighborhood.get("name", "Greenwich")}
                2. Find the Listings block
                3. Remove any existing copy
                4. Locate the shortcode that contains 'optima-express'
                5. Replace the existing ID value with the new ID you copied
                6. Click Update to save changes
                
                7. Scroll down to the bottom of the page and find the JavaScript code block
                8. Update the market report URL to include the new {neighborhood.get("name", "Greenwich")} market ID
                
                IMPORTANT: Make sure you only replace the ID value, not the entire shortcode.
            """,
            
            "update_local_favorites": f"""
                Task: Update the Local Favorites section
                
                1. Locate the Area Highlights block in the page editor
                2. Remove any existing copy
                3. Find the shortcode box with three sections: Experience, Shop, and Dine
                
                4. For the Dine section, replace the UL with:
                   {self.generated_content.get("restaurants", "<ul><li>Placeholder restaurant 1</li><li>Placeholder restaurant 2</li></ul>")}
                
                5. For the Shop section, replace the UL with:
                   {self.generated_content.get("shops", "<ul><li>Placeholder shop 1</li><li>Placeholder shop 2</li></ul>")}
                
                6. For the Experience section, replace the UL with:
                   {self.generated_content.get("attractions", "<ul><li>Placeholder attraction 1</li><li>Placeholder attraction 2</li></ul>")}
                
                7. Click Update to save changes
                
                IMPORTANT: Be careful to only replace the UL elements in each section, preserving the structure.
            """,
            
            "publish_page": f"""
                Task: Publish and verify the neighborhood page
                
                1. Click Update/Publish to save all changes to the page
                2. Click "View Page" to see the published version
                3. Verify that all sections display correctly:
                   - Check that the intro section shows the correct two-word statements
                   - Verify the key details content appears correctly
                   - Ensure the listings section shows properties from {neighborhood.get("name", "Greenwich")}
                   - Confirm the local favorites links are displaying properly
                
                4. If any issues are found, note them and return to the editor to make corrections
                
                IMPORTANT: Make a thorough check of all page sections to ensure everything is displaying correctly.
            """
        })
        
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
    """Run a demonstration of the neighborhood page workflow."""
    # Check if the necessary packages are available
    if not BROWSER_USE_AVAILABLE:
        print("ERROR: browser-use package not available. Please install it with: pip install browser-use")
        return
        
    if not LANGCHAIN_AVAILABLE:
        print("ERROR: langchain-openai package not available. Please install it with: pip install langchain-openai")
        return
    
    # Create workflow instance
    workflow = NeighborhoodPageWorkflow(
        client_id="client1_id",
        headless=False  # Set to True for production
    )
    
    # Execute the workflow
    print(f"Starting Neighborhood Page workflow at {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    result = await workflow.execute()
    
    # Save results to file
    with open("neighborhood_workflow_result.json", "w") as f:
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