"""
Blok Website Design and Fulfillment Pipeline - Workflows Package

This package contains workflow implementations for the automation system.
"""

# Import workflow classes for easier access
try:
    from .featured_carousel_workflow import FeaturedCarouselWorkflow
except ImportError:
    pass

try:
    from .neighborhood_page_workflow import NeighborhoodPageWorkflow
except ImportError:
    pass