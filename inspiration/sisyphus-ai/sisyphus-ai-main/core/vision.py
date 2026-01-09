"""
Blok Website Design and Fulfillment Pipeline - Computer Vision Module

This module implements the computer vision component that provides fallback
mechanisms for when DOM-based interactions fail. It combines template matching,
OCR, and element recognition to interact with web elements visually.
"""

import os
import sys
import logging
import base64
import json
from typing import Dict, Any, List, Optional, Tuple, Union
from datetime import datetime
import asyncio
from io import BytesIO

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
    import cv2
    import numpy as np
    from PIL import Image
    import pytesseract
    CV_AVAILABLE = True
except ImportError as e:
    CV_AVAILABLE = False
    print(f"WARNING: Computer vision dependencies not found: {e}")
    print("Computer vision capabilities will be limited.")
    print("To enable full computer vision support, install the required packages:")
    print("pip install opencv-python numpy pillow pytesseract")
    
    # Create stub classes for type checking
    class StubCV2:
        """Stub for cv2 module."""
        IMREAD_COLOR = 1
        TM_CCOEFF_NORMED = 5
        
        @staticmethod
        def imread(*args, **kwargs):
            return None
            
        @staticmethod
        def cvtColor(*args, **kwargs):
            return None
            
        @staticmethod
        def matchTemplate(*args, **kwargs):
            return None
            
        @staticmethod
        def minMaxLoc(*args, **kwargs):
            return 0, 0, (0, 0), (0, 0)
            
        @staticmethod
        def imdecode(*args, **kwargs):
            return None
            
        @staticmethod
        def imwrite(*args, **kwargs):
            return None
    
    # Use stubs if modules not available
    cv2 = StubCV2()
    np = type('StubNumpy', (), {'frombuffer': lambda *a, **k: None, 'array': lambda *a, **k: None, 'uint8': None, 'mean': lambda *a, **k: 0})
    Image = type('StubPIL', (), {'open': lambda *a, **k: None, 'fromarray': lambda *a, **k: None, 'Image': type('StubImage', (), {'frombuffer': lambda *a, **k: None})})
    pytesseract = type('StubTesseract', (), {'image_to_string': lambda *a, **k: "", 'image_to_data': lambda *a, **k: {'text': []}, 'Output': type('StubOutput', (), {'DICT': None})})

# Configure logging
logging.basicConfig(
    level=getattr(logging, config.SYSTEM.get("log_level", "INFO")),
    format="%(asctime)s [%(levelname)s] %(name)s - %(message)s",
    handlers=[
        logging.FileHandler("vision.log"),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger("vision")


class MockVision:
    """Mock implementation of vision capabilities for demonstration purposes."""
    
    def __init__(self):
        """Initialize the mock vision system."""
        self.templates = {}
        
    def register_template(self, name: str, template_path: str) -> bool:
        """Register a template for element matching."""
        self.templates[name] = template_path
        return True
        
    def locate_element(self, screenshot, template_name: str) -> Optional[Tuple[int, int, int, int]]:
        """Mock locating an element in a screenshot."""
        if template_name not in self.templates:
            return None
            
        # Return mock coordinates (x, y, width, height)
        return (100, 100, 50, 30)
        
    def read_text(self, screenshot, region: Optional[Tuple[int, int, int, int]] = None) -> str:
        """Mock OCR to read text from a screenshot."""
        return "Sample text from OCR"
        
    def get_element_properties(self, screenshot, region: Tuple[int, int, int, int]) -> Dict[str, Any]:
        """Mock get element properties from a region."""
        return {
            "text": "Sample text",
            "type": "button",
            "state": "enabled"
        }


class ComputerVision:
    """Computer vision component for the automation system."""
    
    def __init__(self, template_dir: str = None, use_mock: bool = None):
        """Initialize the computer vision component."""
        self.template_dir = template_dir or config.SYSTEM.get("template_dir", "templates")
        os.makedirs(self.template_dir, exist_ok=True)
        
        # Determine whether to use mock vision
        if use_mock is None:
            use_mock = not CV_AVAILABLE
            
        self.use_mock = use_mock
        self.mock_vision = None
        
        if self.use_mock:
            self.mock_vision = MockVision()
            
        # Templates cache
        self.templates = {}
        
    def register_template(self, name: str, template_path: str) -> bool:
        """Register a template for element matching."""
        try:
            if self.use_mock:
                return self.mock_vision.register_template(name, template_path)
                
            # Verify template exists
            if not os.path.exists(template_path):
                logger.error(f"Template file not found: {template_path}")
                return False
                
            # Load template image
            template = cv2.imread(template_path, cv2.IMREAD_COLOR)
            if template is None:
                logger.error(f"Failed to load template image: {template_path}")
                return False
                
            # Store template
            self.templates[name] = template
            logger.info(f"Registered template '{name}' from {template_path}")
            return True
        except Exception as e:
            logger.error(f"Error registering template '{name}': {e}")
            return False
            
    def register_template_from_image(self, name: str, image) -> bool:
        """Register a template from an image object or bytes."""
        try:
            if self.use_mock:
                # Save to file for mock
                template_path = os.path.join(self.template_dir, f"{name}.png")
                
                if isinstance(image, bytes):
                    with open(template_path, 'wb') as f:
                        f.write(image)
                else:
                    image.save(template_path)
                    
                return self.mock_vision.register_template(name, template_path)
                
            # Convert image to OpenCV format
            if isinstance(image, bytes):
                # Convert bytes to numpy array
                nparr = np.frombuffer(image, np.uint8)
                template = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            elif hasattr(image, 'save'):  # Check if it's a PIL Image
                # Convert PIL Image to numpy array
                template = cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)
            elif isinstance(image, np.ndarray):
                # Already a numpy array
                template = image
            else:
                logger.error(f"Unsupported image type: {type(image)}")
                return False
                
            # Store template
            self.templates[name] = template
            
            # Also save to file for reference
            template_path = os.path.join(self.template_dir, f"{name}.png")
            cv2.imwrite(template_path, template)
            
            logger.info(f"Registered template '{name}' from image")
            return True
        except Exception as e:
            logger.error(f"Error registering template from image: {e}")
            return False
            
    def locate_element(self, screenshot, template_name: str, threshold: float = 0.8) -> Optional[Tuple[int, int, int, int]]:
        """Locate an element in a screenshot using template matching."""
        try:
            if self.use_mock:
                return self.mock_vision.locate_element(screenshot, template_name)
                
            # Check if CV is available
            if not CV_AVAILABLE:
                logger.error("OpenCV not available for template matching")
                return None
                
            # Get template
            if template_name not in self.templates:
                logger.error(f"Template not found: {template_name}")
                return None
                
            template = self.templates[template_name]
            
            # Convert screenshot to OpenCV format if needed
            if isinstance(screenshot, bytes):
                nparr = np.frombuffer(screenshot, np.uint8)
                img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            elif hasattr(screenshot, 'save'):  # Check if it's a PIL Image
                img = cv2.cvtColor(np.array(screenshot), cv2.COLOR_RGB2BGR)
            elif isinstance(screenshot, np.ndarray):
                img = screenshot
            elif isinstance(screenshot, str) and os.path.exists(screenshot):
                img = cv2.imread(screenshot, cv2.IMREAD_COLOR)
            else:
                logger.error(f"Unsupported screenshot type: {type(screenshot)}")
                return None
                
            # Perform template matching
            result = cv2.matchTemplate(img, template, cv2.TM_CCOEFF_NORMED)
            min_val, max_val, min_loc, max_loc = cv2.minMaxLoc(result)
            
            if max_val < threshold:
                logger.warning(f"Template matching failed for '{template_name}': confidence {max_val} < threshold {threshold}")
                return None
                
            # Get coordinates
            h, w = template.shape[:2]
            x, y = max_loc
            
            logger.info(f"Located element '{template_name}' at ({x}, {y}) with confidence {max_val}")
            return (x, y, w, h)
        except Exception as e:
            logger.error(f"Error locating element with template '{template_name}': {e}")
            return None
            
    def read_text(self, screenshot, region: Optional[Tuple[int, int, int, int]] = None) -> str:
        """Use OCR to read text from a screenshot or region."""
        try:
            if self.use_mock:
                return self.mock_vision.read_text(screenshot, region)
                
            # Check if CV and Tesseract are available
            if not CV_AVAILABLE:
                logger.error("OpenCV or Tesseract not available for OCR")
                return ""
                
            # Convert screenshot to PIL Image
            if isinstance(screenshot, bytes):
                img = Image.open(BytesIO(screenshot))
            elif isinstance(screenshot, np.ndarray):
                img = Image.fromarray(cv2.cvtColor(screenshot, cv2.COLOR_BGR2RGB))
            elif hasattr(screenshot, 'save'):  # Check if it's a PIL Image
                img = screenshot
            elif isinstance(screenshot, str) and os.path.exists(screenshot):
                img = Image.open(screenshot)
            else:
                logger.error(f"Unsupported screenshot type: {type(screenshot)}")
                return ""
                
            # Crop to region if specified
            if region:
                x, y, w, h = region
                img = img.crop((x, y, x + w, y + h))
                
            # Perform OCR
            text = pytesseract.image_to_string(img)
            
            logger.info(f"OCR extracted text: {text[:50]}...")
            return text.strip()
        except Exception as e:
            logger.error(f"Error reading text from image: {e}")
            return ""
            
    def get_element_properties(self, screenshot, region: Tuple[int, int, int, int]) -> Dict[str, Any]:
        """Get element properties from a region in the screenshot."""
        try:
            if self.use_mock:
                return self.mock_vision.get_element_properties(screenshot, region)
                
            # Check if CV and Tesseract are available
            if not CV_AVAILABLE:
                logger.error("OpenCV or Tesseract not available for element property detection")
                return {
                    "text": "",
                    "type": "unknown",
                    "state": "unknown",
                    "region": region
                }
                
            # Convert screenshot to numpy array
            if isinstance(screenshot, bytes):
                nparr = np.frombuffer(screenshot, np.uint8)
                img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            elif hasattr(screenshot, 'save'):  # Check if it's a PIL Image
                img = cv2.cvtColor(np.array(screenshot), cv2.COLOR_RGB2BGR)
            elif isinstance(screenshot, np.ndarray):
                img = screenshot
            elif isinstance(screenshot, str) and os.path.exists(screenshot):
                img = cv2.imread(screenshot, cv2.IMREAD_COLOR)
            else:
                logger.error(f"Unsupported screenshot type: {type(screenshot)}")
                return {}
                
            # Extract region
            x, y, w, h = region
            region_img = img[y:y+h, x:x+w]
            
            # Extract text using OCR
            region_pil = Image.fromarray(cv2.cvtColor(region_img, cv2.COLOR_BGR2RGB))
            text = pytesseract.image_to_string(region_pil).strip()
            
            # Analyze region to determine element type
            # This is a simplified example - in a real implementation, this would use
            # more sophisticated image analysis or ML-based element classification
            element_type = self._determine_element_type(region_img)
            
            # Determine state (enabled/disabled)
            is_enabled = self._determine_element_state(region_img)
            
            properties = {
                "text": text,
                "type": element_type,
                "state": "enabled" if is_enabled else "disabled",
                "region": region
            }
            
            logger.info(f"Extracted element properties: {properties}")
            return properties
        except Exception as e:
            logger.error(f"Error extracting element properties: {e}")
            return {
                "text": "",
                "type": "unknown",
                "state": "unknown",
                "region": region
            }
            
    def _determine_element_type(self, region_img) -> str:
        """Determine the type of element from its image."""
        # This is a simplified placeholder implementation
        # In a real system, this would use ML-based element classification
        
        if not CV_AVAILABLE:
            return "unknown"
            
        h, w = region_img.shape[:2]
        aspect_ratio = w / h
        
        if aspect_ratio > 5:
            return "text_field"
        elif 2 < aspect_ratio < 5:
            return "button"
        elif aspect_ratio < 1.5:
            return "checkbox"
        else:
            return "generic"
            
    def _determine_element_state(self, region_img) -> bool:
        """Determine if an element is enabled or disabled."""
        # This is a simplified placeholder implementation
        # In a real system, this would use more sophisticated image analysis
        
        if not CV_AVAILABLE:
            return True
            
        # Convert to grayscale
        gray = cv2.cvtColor(region_img, cv2.COLOR_BGR2GRAY)
        
        # Calculate the average brightness
        brightness = np.mean(gray)
        
        # Darker elements are often disabled
        return brightness > 100


class VisionFallbackSystem:
    """System that provides vision-based fallbacks for browser automation."""
    
    def __init__(self, browser, vision: ComputerVision = None):
        """Initialize the vision fallback system."""
        self.browser = browser
        self.vision = vision or ComputerVision()
        
    async def locate_and_click_element(self, element_identifier: str, screenshot_path: str = None) -> bool:
        """Locate an element using computer vision and click it."""
        try:
            # Take screenshot if none provided
            if not screenshot_path:
                screenshot_dir = config.SYSTEM.get("screenshot_dir", "screenshots")
                os.makedirs(screenshot_dir, exist_ok=True)
                screenshot_path = f"{screenshot_dir}/fallback_{int(datetime.now().timestamp())}.png"
                await self.browser.page.screenshot(path=screenshot_path)
                
            # Locate element
            region = self.vision.locate_element(screenshot_path, element_identifier)
            if not region:
                logger.error(f"Failed to locate element '{element_identifier}'")
                return False
                
            # Calculate center point
            x, y, w, h = region
            center_x = x + w / 2
            center_y = y + h / 2
            
            # Click at the center
            await self.browser.page.mouse.click(center_x, center_y)
            
            logger.info(f"Clicked element '{element_identifier}' at ({center_x}, {center_y})")
            return True
        except Exception as e:
            logger.error(f"Error with vision-based click for '{element_identifier}': {e}")
            return False
            
    async def locate_and_type_text(self, element_identifier: str, text: str, screenshot_path: str = None) -> bool:
        """Locate a text field using computer vision and type text into it."""
        try:
            # First locate and click the element
            success = await self.locate_and_click_element(element_identifier, screenshot_path)
            if not success:
                return False
                
            # Type the text
            await self.browser.page.keyboard.type(text)
            
            logger.info(f"Typed text into element '{element_identifier}'")
            return True
        except Exception as e:
            logger.error(f"Error with vision-based typing for '{element_identifier}': {e}")
            return False
            
    async def locate_text_on_page(self, text: str, screenshot_path: str = None) -> Optional[Tuple[int, int, int, int]]:
        """Locate text on the page using OCR."""
        try:
            # Take screenshot if none provided
            if not screenshot_path:
                screenshot_dir = config.SYSTEM.get("screenshot_dir", "screenshots")
                os.makedirs(screenshot_dir, exist_ok=True)
                screenshot_path = f"{screenshot_dir}/text_search_{int(datetime.now().timestamp())}.png"
                await self.browser.page.screenshot(path=screenshot_path)
                
            # Check if CV and Tesseract are available
            if not CV_AVAILABLE:
                logger.error("OpenCV or Tesseract not available for text location")
                return None
                
            # Load the screenshot
            img = cv2.imread(screenshot_path)
            
            # Use Tesseract OCR with bounding box info
            ocr_data = pytesseract.image_to_data(
                Image.fromarray(cv2.cvtColor(img, cv2.COLOR_BGR2RGB)),
                output_type=pytesseract.Output.DICT
            )
            
            # Search for the text
            for i, word in enumerate(ocr_data['text']):
                if text.lower() in word.lower():
                    x = ocr_data['left'][i]
                    y = ocr_data['top'][i]
                    w = ocr_data['width'][i]
                    h = ocr_data['height'][i]
                    
                    logger.info(f"Found text '{text}' at ({x}, {y})")
                    return (x, y, w, h)
                    
            logger.warning(f"Text '{text}' not found on page")
            return None
        except Exception as e:
            logger.error(f"Error locating text '{text}' on page: {e}")
            return None
            
    async def click_text_on_page(self, text: str, screenshot_path: str = None) -> bool:
        """Click on text found on the page."""
        try:
            # Locate the text
            region = await self.locate_text_on_page(text, screenshot_path)
            if not region:
                return False
                
            # Calculate center point
            x, y, w, h = region
            center_x = x + w / 2
            center_y = y + h / 2
            
            # Click at the center
            await self.browser.page.mouse.click(center_x, center_y)
            
            logger.info(f"Clicked on text '{text}' at ({center_x}, {center_y})")
            return True
        except Exception as e:
            logger.error(f"Error clicking on text '{text}': {e}")
            return False
            
    async def verify_element_exists(self, element_identifier: str, screenshot_path: str = None) -> bool:
        """Verify that an element exists on the page using computer vision."""
        try:
            # Take screenshot if none provided
            if not screenshot_path:
                screenshot_dir = config.SYSTEM.get("screenshot_dir", "screenshots")
                os.makedirs(screenshot_dir, exist_ok=True)
                screenshot_path = f"{screenshot_dir}/verify_{int(datetime.now().timestamp())}.png"
                await self.browser.page.screenshot(path=screenshot_path)
                
            # Locate element
            region = self.vision.locate_element(screenshot_path, element_identifier)
            return region is not None
        except Exception as e:
            logger.error(f"Error verifying element '{element_identifier}': {e}")
            return False
            
    async def wait_for_element(self, element_identifier: str, timeout: int = 30, interval: int = 1) -> bool:
        """Wait for an element to appear on the page using computer vision."""
        try:
            end_time = datetime.now().timestamp() + timeout
            
            while datetime.now().timestamp() < end_time:
                # Take screenshot
                screenshot_dir = config.SYSTEM.get("screenshot_dir", "screenshots")
                os.makedirs(screenshot_dir, exist_ok=True)
                screenshot_path = f"{screenshot_dir}/wait_{int(datetime.now().timestamp())}.png"
                await self.browser.page.screenshot(path=screenshot_path)
                
                # Check if element exists
                region = self.vision.locate_element(screenshot_path, element_identifier)
                if region is not None:
                    logger.info(f"Element '{element_identifier}' found after waiting")
                    return True
                    
                # Wait before next check
                await asyncio.sleep(interval)
                
            logger.warning(f"Element '{element_identifier}' not found after waiting {timeout}s")
            return False
        except Exception as e:
            logger.error(f"Error waiting for element '{element_identifier}': {e}")
            return False
            
    async def train_element_template(self, element_identifier: str, selector: str) -> bool:
        """Train a new element template by taking a screenshot of a DOM element."""
        try:
            # Verify the element exists in DOM
            element = await self.browser.page.query_selector(selector)
            if not element:
                logger.error(f"Element with selector '{selector}' not found in DOM")
                return False
                
            # Take screenshot of the element
            screenshot = await element.screenshot()
            
            # Register the template
            success = self.vision.register_template_from_image(element_identifier, screenshot)
            
            if success:
                logger.info(f"Trained template for '{element_identifier}' from selector '{selector}'")
            
            return success
        except Exception as e:
            logger.error(f"Error training element template '{element_identifier}': {e}")
            return False


# Example usage
if __name__ == "__main__":
    # This would use browser from a real browser automation instance
    class MockBrowser:
        def __init__(self):
            self.page = MockPage()
            
    class MockPage:
        async def screenshot(self, path=None):
            print(f"Taking screenshot: {path}")
            # Create empty file
            with open(path, 'w') as f:
                f.write("")
            return path
            
        @property
        def mouse(self):
            return MockMouse()
            
        @property
        def keyboard(self):
            return MockKeyboard()
            
        async def query_selector(self, selector):
            print(f"Querying selector: {selector}")
            return MockElement()
            
    class MockMouse:
        async def click(self, x, y):
            print(f"Clicking at ({x}, {y})")
            
    class MockKeyboard:
        async def type(self, text):
            print(f"Typing: {text}")
            
    class MockElement:
        async def screenshot(self):
            print("Taking element screenshot")
            return b""
    
    async def main():
        # Create mock browser
        browser = MockBrowser()
        
        # Create vision fallback system
        vision = ComputerVision(use_mock=True)
        fallback = VisionFallbackSystem(browser, vision)
        
        # Register template
        vision.register_template("login_button", "templates/login_button.png")
        
        # Use fallback to click element
        await fallback.locate_and_click_element("login_button")
        
        # Use fallback to type text
        await fallback.locate_and_type_text("username_field", "admin")
        
        # Find and click text
        await fallback.click_text_on_page("Login")
        
        # Wait for element
        await fallback.wait_for_element("dashboard_logo")
        
        # Train new template
        await fallback.train_element_template("logout_button", "#logout")
    
    # Run the example
    if __name__ == "__main__":
        asyncio.run(main())