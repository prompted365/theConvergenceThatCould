"""
Boris NER Engine - Core NER modules.

Provides deterministic entity extraction, heuristic-based classification,
entity graph building for document-entity relationships, and CSV export utilities.
"""

from .extraction import extract_entities, normalize_value
from .classification import classify_name_cand, ORG_HINTS, PLACE_HINTS, META_END
from .graph import EntityGraph
from .export import (
    get_snippet,
    export_entity_summary,
    export_doc_entity_edges,
    export_top_instances
)

__all__ = [
    "extract_entities",
    "normalize_value",
    "classify_name_cand",
    "ORG_HINTS",
    "PLACE_HINTS",
    "META_END",
    "EntityGraph",
    "get_snippet",
    "export_entity_summary",
    "export_doc_entity_edges",
    "export_top_instances"
]
