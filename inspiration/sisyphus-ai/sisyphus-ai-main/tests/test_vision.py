"""
Unit tests for the Computer Vision component.
"""

import os
import sys
import unittest
import tempfile
from unittest.mock import patch, MagicMock

# Add parent directory to the path to allow imports to work correctly
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Import the vision components
from core.vision import ComputerVision, MockVision, VisionFallbackSystem


class TestComputerVision(unittest.TestCase):
    """Test cases for the ComputerVision class."""
    
    def setUp(self):
        """Set up the test environment."""
        # Use a temporary directory for templates
        self.temp_dir = tempfile.mkdtemp()
        self.vision = ComputerVision(template_dir=self.temp_dir, use_mock=True)
        
    def tearDown(self):
        """Clean up after tests."""
        # Remove temporary files
        for f in os.listdir(self.temp_dir):
            os.remove(os.path.join(self.temp_dir, f))
        os.rmdir(self.temp_dir)
        
    def test_register_template(self):
        """Test registering a template."""
        # Create a temporary template file
        template_path = os.path.join(self.temp_dir, "test_template.png")
        with open(template_path, 'w') as f:
            f.write("test content")
            
        # Register the template
        result = self.vision.register_template("test_template", template_path)
        
        # Verify the result
        self.assertTrue(result)
        
    def test_register_template_from_image(self):
        """Test registering a template from an image."""
        # Create mock image bytes
        image_bytes = b"test image content"
        
        # Register the template
        result = self.vision.register_template_from_image("test_image_template", image_bytes)
        
        # Verify the result
        self.assertTrue(result)
        
        # Check that the template file was created
        template_file = os.path.join(self.temp_dir, "test_image_template.png")
        self.assertTrue(os.path.exists(template_file))
        
    def test_locate_element(self):
        """Test locating an element in a screenshot."""
        # Register a template
        template_path = os.path.join(self.temp_dir, "button_template.png")
        with open(template_path, 'w') as f:
            f.write("test content")
        self.vision.register_template("button", template_path)
        
        # Create a mock screenshot
        screenshot_path = os.path.join(self.temp_dir, "screenshot.png")
        with open(screenshot_path, 'w') as f:
            f.write("test screenshot")
            
        # Locate the element
        region = self.vision.locate_element(screenshot_path, "button")
        
        # Verify the result (using mock vision, should return fixed coordinates)
        self.assertIsNotNone(region)
        self.assertEqual(len(region), 4)  # x, y, width, height
        self.assertEqual(region, (100, 100, 50, 30))
        
    def test_read_text(self):
        """Test reading text from a screenshot region."""
        # Create a mock screenshot
        screenshot_path = os.path.join(self.temp_dir, "text_screenshot.png")
        with open(screenshot_path, 'w') as f:
            f.write("test screenshot with text")
            
        # Read text
        text = self.vision.read_text(screenshot_path)
        
        # Verify the result (using mock vision)
        self.assertEqual(text, "Sample text from OCR")
        
    def test_get_element_properties(self):
        """Test getting element properties from a screenshot region."""
        # Create a mock screenshot
        screenshot_path = os.path.join(self.temp_dir, "element_screenshot.png")
        with open(screenshot_path, 'w') as f:
            f.write("test screenshot with element")
            
        # Define a region
        region = (100, 100, 50, 30)
        
        # Get element properties
        properties = self.vision.get_element_properties(screenshot_path, region)
        
        # Verify the result (using mock vision)
        self.assertIn("text", properties)
        self.assertIn("type", properties)
        self.assertIn("state", properties)
        self.assertEqual(properties["text"], "Sample text")
        self.assertEqual(properties["type"], "button")
        self.assertEqual(properties["state"], "enabled")


class TestMockVision(unittest.TestCase):
    """Test cases for the MockVision class."""
    
    def setUp(self):
        """Set up the test environment."""
        self.mock_vision = MockVision()
        
    def test_register_and_locate_template(self):
        """Test registering and locating a template."""
        # Register a template
        self.mock_vision.register_template("test_button", "path/to/template.png")
        
        # Locate the element
        region = self.mock_vision.locate_element("screenshot", "test_button")
        
        # Verify the result
        self.assertIsNotNone(region)
        self.assertEqual(region, (100, 100, 50, 30))
        
        # Try to locate a non-existent template
        region = self.mock_vision.locate_element("screenshot", "non_existent")
        self.assertIsNone(region)
        
    def test_read_text(self):
        """Test reading text from a screenshot."""
        # Read text
        text = self.mock_vision.read_text("screenshot")
        
        # Verify the result
        self.assertEqual(text, "Sample text from OCR")
        
    def test_get_element_properties(self):
        """Test getting element properties."""
        # Get properties
        properties = self.mock_vision.get_element_properties("screenshot", (0, 0, 10, 10))
        
        # Verify the result
        self.assertEqual(properties["text"], "Sample text")
        self.assertEqual(properties["type"], "button")
        self.assertEqual(properties["state"], "enabled")


class TestVisionFallbackSystem(unittest.TestCase):
    """Test cases for the VisionFallbackSystem class."""
    
    def setUp(self):
        """Set up the test environment."""
        # Create mock browser
        self.mock_browser = MagicMock()
        self.mock_page = MagicMock()
        self.mock_browser.page = self.mock_page
        
        # Set up screenshot method
        async def mock_screenshot(path):
            with open(path, 'w') as f:
                f.write("mock screenshot")
            return path
        self.mock_page.screenshot = mock_screenshot
        
        # Set up mouse and keyboard
        self.mock_mouse = MagicMock()
        self.mock_keyboard = MagicMock()
        self.mock_page.mouse = self.mock_mouse
        self.mock_page.keyboard = self.mock_keyboard
        
        # Create vision fallback system
        self.vision = ComputerVision(use_mock=True)
        self.fallback = VisionFallbackSystem(self.mock_browser, self.vision)
        
    @patch('os.makedirs')
    async def test_locate_and_click_element(self, mock_makedirs):
        """Test locating and clicking an element."""
        # Register a template
        self.vision.register_template("test_button", "test_button.png")
        
        # Mock the locate_element method
        self.vision.locate_element = MagicMock(return_value=(100, 100, 50, 30))
        
        # Set up click method
        async def mock_click(x, y):
            self.clicked_x = x
            self.clicked_y = y
        self.mock_mouse.click = mock_click
        
        # Locate and click the element
        result = await self.fallback.locate_and_click_element("test_button")
        
        # Verify the result
        self.assertTrue(result)
        self.assertEqual(self.clicked_x, 125)  # Center x
        self.assertEqual(self.clicked_y, 115)  # Center y
        
    @patch('os.makedirs')
    async def test_locate_and_type_text(self, mock_makedirs):
        """Test locating and typing text into an element."""
        # Register a template
        self.vision.register_template("test_field", "test_field.png")
        
        # Mock the locate_element method
        self.vision.locate_element = MagicMock(return_value=(100, 100, 50, 30))
        
        # Track clicked coordinates
        self.clicked_x = None
        self.clicked_y = None
        
        # Set up click method
        async def mock_click(x, y):
            self.clicked_x = x
            self.clicked_y = y
        self.mock_mouse.click = mock_click
        
        # Set up type method
        self.typed_text = None
        async def mock_type(text):
            self.typed_text = text
        self.mock_keyboard.type = mock_type
        
        # Locate and type text
        result = await self.fallback.locate_and_type_text("test_field", "Hello World")
        
        # Verify the result
        self.assertTrue(result)
        self.assertEqual(self.clicked_x, 125)  # Center x
        self.assertEqual(self.clicked_y, 115)  # Center y
        self.assertEqual(self.typed_text, "Hello World")


if __name__ == "__main__":
    unittest.main()