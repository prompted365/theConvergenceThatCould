# Browser-Use Implementation Guide

## Overview

This document provides technical guidance for implementing the core automation engine using the browser-use library. The implementation will leverage both the AI-driven browser automation capabilities and computer vision fallbacks for maximum resilience.

## Browser-Use Integration Architecture

The browser-use library will be integrated as follows:

```txt
┌──────────────────────────────────────────────────────────────┐
│                    Automation Engine                         │
├──────────────┬──────────────────┬───────────────────────────┤
│              │                  │                           │
│ Task Handler │   Browser-Use    │   Computer Vision         │
│              │   Controller     │   Fallback System         │
│              │                  │                           │
└──────┬───────┴──────────┬───────┴─────────────┬─────────────┘
       │                  │                     │
┌──────▼───────┐  ┌──────▼────────┐    ┌───────▼─────────────┐
│ Task         │  │ browser-use   │    │ OpenCV/TensorFlow   │
│ Definitions  │  │ Library       │    │ Computer Vision     │
└──────────────┘  └───────────────┘    └─────────────────────┘
```

## Core Components

### 1. Browser-Use Controller

The `BrowserUseController` class will be the primary interface to the browser-use library:

```python
# Example implementation skeleton
from browser_use import Agent, Browser
from langchain_openai import ChatOpenAI
import asyncio

class BrowserUseController:
    def __init__(self, llm_model="gpt-4o", headless=False):
        self.browser = Browser(headless=headless)
        self.llm = ChatOpenAI(model=llm_model)
        self.agent = None
        
    async def initialize(self):
        """Initialize the browser and agent."""
        self.agent = Agent(
            llm=self.llm,
            browser=self.browser
        )
        
    async def execute_task(self, task_description, context=None):
        """Execute a task with optional context."""
        if context:
            task_description = f"{context}\n\n{task_description}"
            
        await self.agent.run(task=task_description)
        return self.agent.get_result()
        
    async def close(self):
        """Close browser and clean up resources."""
        await self.browser.close()
```

### 2. Task Handler

The `TaskHandler` will map high-level tasks to specific browser-use instructions:

```python
class TaskHandler:
    def __init__(self, knowledge_graph):
        self.knowledge_graph = knowledge_graph
        self.controller = None
        
    async def initialize(self, controller):
        """Initialize with a browser-use controller."""
        self.controller = controller
        await self.controller.initialize()
        
    async def execute_workflow(self, workflow_name, parameters=None):
        """Execute a predefined workflow."""
        workflow = self.knowledge_graph.get_workflow(workflow_name)
        
        results = {}
        for step in workflow.steps:
            task_description = self._format_task(step, parameters, results)
            context = self._gather_context(step)
            
            step_result = await self.controller.execute_task(
                task_description, 
                context
            )
            
            results[step.id] = step_result
            
        return results
        
    def _format_task(self, step, parameters, previous_results):
        """Format the task description with parameters and previous results."""
        # Implementation details
        
    def _gather_context(self, step):
        """Gather relevant context from knowledge graph."""
        # Implementation details
```

### 3. Computer Vision Fallback System

A resilient fallback system using computer vision when browser-use encounters issues:

```python
import cv2
import numpy as np
from PIL import Image

class VisionFallbackSystem:
    def __init__(self):
        # Initialize CV models and utilities
        
    async def locate_element(self, screenshot, template_name):
        """Locate an element using template matching."""
        screenshot_np = np.array(screenshot)
        template = self._load_template(template_name)
        
        result = cv2.matchTemplate(screenshot_np, template, cv2.TM_CCOEFF_NORMED)
        _, max_val, _, max_loc = cv2.minMaxLoc(result)
        
        if max_val > 0.8:  # Confidence threshold
            return max_loc
        return None
        
    async def perform_action(self, browser, element_name, action_type, **kwargs):
        """Perform an action using computer vision."""
        screenshot = await browser.screenshot()
        element_loc = await self.locate_element(screenshot, element_name)
        
        if element_loc:
            x, y = element_loc
            # Add template width/height to get center
            if action_type == "click":
                await browser.page.mouse.click(x, y)
                return True
                
        return False
```

## Implementation Guidelines

### Setting Up Browser-Use

1. Install browser-use and dependencies:

```bash
pip install browser-use
pip install langchain-openai
playwright install chromium
```

2. Environment Variables:

Create a `.env` file with necessary API keys:

```txt
OPENAI_API_KEY=your_openai_key
# Other keys as needed
```

3. Initialize with proper configuration:

```python
import asyncio
from dotenv import load_dotenv
load_dotenv()

# Create controller with appropriate settings
controller = BrowserUseController(
    llm_model="gpt-4o",  # Best model for complex tasks
    headless=False  # Set to True in production
)

async def main():
    await controller.initialize()
    # Execute tasks
    await controller.close()

asyncio.run(main())
```

## Task Templates

Task templates provide standardized instructions for common operations. Here are templates for key tasks identified in the transcripts:

### 1. Creating a Featured Property Carousel

```txt
Task: Create a featured property carousel for the website

Steps:
1. Log into the client's iHomeFinder account at {ihomefinder_url} using credentials:
   - Username: {username}
   - Password: {password}

2. Navigate to the Markets tab and click "Add New"

3. Create a new market with these settings:
   - Name: "featured carousel"
   - Location: {location}
   - Price Range: {price_min} to {price_max}

4. Once created, go to settings tab and:
   - Expand each accordion section
   - Uncheck "Display in Navigation" in each section
   - Save each section

5. Copy the market ID (displayed next to the name)

6. Log into the website admin at {website_admin_url} using credentials:
   - Username: {admin_username}
   - Password: {admin_password}

7. Navigate to Pages and edit the Home page

8. Find the Featured Properties block

9. Locate the Optima Express shortcode and replace the ID value with the copied ID

10. Update/publish the page

11. Verify the properties appear on the home page
```

### 2. Creating Neighborhood Pages

```txt
Task: Create a neighborhood page for {neighborhood_name}

Steps:
1. Log into the website admin at {website_admin_url} using credentials:
   - Username: {admin_username}
   - Password: {admin_password}

2. Go to Pages and find an existing neighborhood page (e.g., {template_neighborhood})

3. Duplicate the page and:
   - Change title to: {neighborhood_name}
   - Change slug to: {neighborhood_name}

4. For each content block on the page:
   - Remove the existing copy
   - For specific blocks, generate new content as follows:

5. For the intro block:
   - Use ChatGPT to generate two-word statements about {neighborhood_name}
   - Format as an HTML list
   - Generate SEO copy and use first sentence for intro statement

6. For key details block:
   - Generate content for: neighbors, lifestyle, market, appeal, and "if you do one thing"
   - Add each piece to the appropriate field

7. For listings block:
   - Create a new market in iHomeFinder with {neighborhood_name}
   - Configure H1 headers for listing report, open homes, and market report
   - Copy market ID and update on page
   - Update JavaScript with new market report URL

8. For local favorites:
   - Use ChatGPT with web plugins to generate lists of restaurants, shops, and attractions
   - Format as HTML and update each category

9. Update all references to the old neighborhood with {neighborhood_name}

10. Publish the page and verify it displays correctly
```

## Error Handling

Implement comprehensive error handling to manage browser-use failures:

```python
async def execute_with_fallback(self, task_func, *args, **kwargs):
    """Execute a function with fallbacks."""
    try:
        # First try: Normal browser-use execution
        return await task_func(*args, **kwargs)
    except Exception as e:
        self.logger.warning(f"Browser-use error: {e}, trying vision fallback")
        
        try:
            # Second try: Vision-based fallback
            return await self.vision_fallback.execute_alternative(*args, **kwargs)
        except Exception as e2:
            self.logger.error(f"Vision fallback failed: {e2}")
            
            # Third try: Simplified retry with different approach
            return await self.execute_simplified_alternative(*args, **kwargs)
```

## Performance Optimization

To ensure optimal performance:

1. **Concurrency Management**: Limit concurrent browser tasks to avoid resource contention.
2. **Memory Management**: Restart browser periodically to prevent memory leaks.
3. **Timeout Handling**: Set appropriate timeouts for different operations.
4. **Resource Limiting**: Monitor and limit CPU/memory usage.

## Debugging and Testing

Each automation module should include:

1. **Visual Debugging Mode**: Option to see the browser during execution
2. **Detailed Logging**: Comprehensive logging of all steps and decisions
3. **Step-by-Step Testing**: Ability to pause and inspect after each step
4. **Record/Replay**: Record successful sessions for replay during testing

## Monitoring and Telemetry

Implement telemetry to gather insights on automation performance:

```python
class AutomationTelemetry:
    def __init__(self):
        self.metrics = {
            "task_success_rate": {},
            "execution_times": {},
            "error_counts": {},
            "fallback_usage": {}
        }
        
    def record_task_execution(self, task_name, success, duration, errors, fallbacks_used):
        """Record metrics for a task execution."""
        # Implementation details
```

## Security Considerations

1. **Credentials**: Never hardcode credentials; use environment variables or secure vaults.
2. **Sandboxing**: Run browser automation in isolated environments.
3. **Input Validation**: Validate all inputs before processing.
4. **Rate Limiting**: Implement rate limiting to avoid overloading target systems.

## Conclusion

This implementation guide provides the foundation for building the automation engine using browser-use. The modular architecture allows for flexibility and resilience, ensuring robust automation of the web-based tasks required for the Blok website design and fulfillment pipeline.
