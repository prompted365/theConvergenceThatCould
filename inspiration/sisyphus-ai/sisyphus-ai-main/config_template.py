"""
Blok Website Design and Fulfillment Pipeline - Configuration Template

This file contains all customizable settings with placeholders. Before running the system,
copy this file to config.py and replace all placeholders with your actual values.
"""

# API Keys
API_KEYS = {
    "openai": "YOUR_OPENAI_API_KEY",  # Replace with your OpenAI API key
}

# Client Information
CLIENTS = {
    "client1": {
        "id": "client1_id",  # A unique identifier for the client
        "name": "Client Name",  # The client's name
        "website": {
            "url": "https://client-website.com",  # The client's website URL
            "admin_url": "https://client-website.com/wp-admin",  # Admin panel URL
            "username": "admin_username",  # Admin username
            "password": "admin_password",  # Admin password
        },
        "ihomefinder": {
            "username": "ihomefinder_username",  # iHomeFinder username
            "password": "ihomefinder_password",  # iHomeFinder password
        },
        "featured_carousel": {
            "location": "Delaware PA",  # Location for carousel properties
            "price_min": "300k",  # Minimum price for properties
            "price_max": "1 million",  # Maximum price for properties
        },
        "neighborhood_pages": {
            "template_page": "Westchester",  # The existing page to use as template
            "neighborhoods": [  # List of neighborhoods to create pages for
                {
                    "name": "Greenwich",
                    "location": "Greenwich, Connecticut",
                },
                # Add more neighborhoods as needed
            ],
        },
    },
    # Add more clients as needed
}

# System Settings
SYSTEM = {
    "headless": False,  # Set to True to run browsers in headless mode
    "screenshot_dir": "screenshots",  # Directory to save screenshots
    "log_level": "INFO",  # Logging level (DEBUG, INFO, WARNING, ERROR)
    "telemetry_dir": "telemetry",  # Directory for telemetry data
    "template_dir": "templates",  # Directory for template images
}

# Knowledge Graph Settings
KNOWLEDGE_GRAPH = {
    "use_mock": True,  # Set to False to use a real Neo4j database
    "uri": "bolt://localhost:7687",  # Neo4j database URI
    "user": "neo4j",  # Neo4j username
    "password": "password",  # Neo4j password
}

# URLs and Endpoints
URLS = {
    "ihomefinder_login": "https://ihomefinder.com/login",  # iHomeFinder login URL
    "google_recaptcha": "https://www.google.com/recaptcha/admin",  # Google reCAPTCHA admin URL
}

# Task-specific Selectors
SELECTORS = {
    "featured_carousel": {
        "market_tab": "#market-tab",
        "add_new_button": "#add-new-market",
        "market_name_field": "#market-name",
        "location_field": "#location-search",
        "price_min_field": "#price-min",
        "price_max_field": "#price-max",
        "save_button": "#save-market",
        "market_id": ".market-id",
    },
    "wordpress_admin": {
        "login_username": "#user_login",
        "login_password": "#user_pass",
        "login_button": "#wp-submit",
        "pages_menu": "#menu-pages",
    },
    # Add more selectors as needed
}

# Templates for Computer Vision Fallbacks
VISION_TEMPLATES = {
    "featured_carousel": {
        "market_tab": "market_tab.png",
        "add_new_button": "add_new_button.png",
        "save_button": "save_button.png",
    },
    # Add more templates as needed
}