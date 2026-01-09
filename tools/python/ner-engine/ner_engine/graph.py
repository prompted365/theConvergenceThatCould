"""
Boris NER Entity Graph System.

Builds a bipartite graph of documents and entities with automatic deduplication.
Integrates extraction and classification to create a unified entity relationship model.
"""

from typing import List, Dict, Optional, Set
from .extraction import extract_entities
from .classification import classify_name_cand


class EntityGraph:
    """
    Entity graph builder for document-entity relationships.

    Maintains a bipartite graph where:
    - Nodes: Documents (by UUID) and Entities (by ID)
    - Edges: Document → Entity relationships
    - Deduplication: Same (class, value) = same entity_id

    Usage:
        graph = EntityGraph()
        graph.add_document("doc-001", "John Smith works at Microsoft.")
        entities = graph.get_entity_summary()
        edges = graph.get_edges()
    """

    def __init__(self):
        """Initialize an empty entity graph."""
        # Entity lookup: (class, value) → entity_id
        self.entities: Dict[tuple, int] = {}

        # Entity data storage: entity_id → entity record
        self.entity_data: Dict[int, Dict] = {}

        # Edge list: (doc_uuid, entity_id, class, value)
        self.edges: List[Dict] = []

        # Auto-increment entity ID
        self.next_entity_id: int = 1

    def get_or_create_entity(self, entity_class: str, value: str) -> int:
        """
        Get existing entity ID or create new entity.

        Entities are deduplicated by (class, value) key.
        If entity exists, increments mention count and adds doc to tracking.
        If new, creates entity with new ID.

        Args:
            entity_class: Entity classification (PERSON, ORG, PLACE, etc.)
            value: Entity value (normalized)

        Returns:
            entity_id: Unique integer ID for this entity
        """
        key = (entity_class, value)

        if key in self.entities:
            # Existing entity - return ID
            return self.entities[key]
        else:
            # New entity - create with new ID
            entity_id = self.next_entity_id
            self.next_entity_id += 1

            # Store lookup
            self.entities[key] = entity_id

            # Store entity data
            self.entity_data[entity_id] = {
                "entity_id": entity_id,
                "class": entity_class,
                "value": value,
                "mentions": 0,
                "doc_count": 0,
                "doc_uuids": set()  # Track unique documents
            }

            return entity_id

    def add_document(
        self,
        uuid: str,
        content: str,
        metadata: Optional[Dict] = None
    ) -> None:
        """
        Add a document to the entity graph.

        Process:
        1. Extract entities from content using extraction.extract_entities()
        2. Classify NAME_CAND entities using classification.classify_name_cand()
        3. For each entity:
           - Get or create entity_id (dedup by (class, value))
           - Record edge: (uuid, entity_id, class, value)
           - Update mention counts and doc tracking

        Args:
            uuid: Unique document identifier
            content: Document text content
            metadata: Optional metadata dict (reserved for future use)
        """
        # Step 1: Extract entities
        raw_entities = extract_entities(content)

        # Step 2: Process each entity
        for entity_type, entity_value in raw_entities:
            # Classify NAME_CAND entities
            if entity_type == "NAME_CAND":
                entity_class = classify_name_cand(entity_value)
            else:
                entity_class = entity_type

            # Step 3: Get or create entity
            entity_id = self.get_or_create_entity(entity_class, entity_value)

            # Update entity tracking
            entity_record = self.entity_data[entity_id]
            entity_record["mentions"] += 1

            # Track unique documents
            if uuid not in entity_record["doc_uuids"]:
                entity_record["doc_uuids"].add(uuid)
                entity_record["doc_count"] += 1

            # Step 4: Record edge
            self.edges.append({
                "uuid": uuid,
                "entity_id": entity_id,
                "class": entity_class,
                "value": entity_value
            })

    def get_entity_summary(self) -> List[Dict]:
        """
        Get summary of all entities in the graph.

        Returns list of entity records sorted by entity_id.
        Each record contains:
        - entity_id: Unique integer ID
        - class: Entity classification
        - value: Entity value
        - mentions: Total occurrence count across all docs
        - doc_count: Number of unique documents mentioning entity

        Returns:
            List of entity summary dicts (without internal doc_uuids set)
        """
        summary = []

        for entity_id in sorted(self.entity_data.keys()):
            record = self.entity_data[entity_id]
            summary.append({
                "entity_id": record["entity_id"],
                "class": record["class"],
                "value": record["value"],
                "mentions": record["mentions"],
                "doc_count": record["doc_count"]
            })

        return summary

    def get_edges(self) -> List[Dict]:
        """
        Get all document-entity edges.

        Returns list of edge records in insertion order.
        Each edge represents one entity occurrence in a document.

        Returns:
            List of edge dicts with uuid, entity_id, class, value
        """
        return self.edges.copy()

    def get_document_entities(self, uuid: str) -> List[Dict]:
        """
        Get all entities mentioned in a specific document.

        Args:
            uuid: Document UUID

        Returns:
            List of entity summary dicts for entities in this document
        """
        entity_ids = set()
        for edge in self.edges:
            if edge["uuid"] == uuid:
                entity_ids.add(edge["entity_id"])

        result = []
        for entity_id in sorted(entity_ids):
            record = self.entity_data[entity_id]
            result.append({
                "entity_id": record["entity_id"],
                "class": record["class"],
                "value": record["value"],
                "mentions": record["mentions"],
                "doc_count": record["doc_count"]
            })

        return result

    def get_entity_documents(self, entity_id: int) -> Set[str]:
        """
        Get all documents mentioning a specific entity.

        Args:
            entity_id: Entity ID

        Returns:
            Set of document UUIDs
        """
        if entity_id not in self.entity_data:
            return set()

        return self.entity_data[entity_id]["doc_uuids"].copy()

    def get_stats(self) -> Dict:
        """
        Get graph statistics.

        Returns:
            Dict with graph metrics:
            - total_entities: Number of unique entities
            - total_edges: Number of doc-entity relationships
            - total_mentions: Total entity mentions across all docs
        """
        total_mentions = sum(
            record["mentions"] for record in self.entity_data.values()
        )

        return {
            "total_entities": len(self.entity_data),
            "total_edges": len(self.edges),
            "total_mentions": total_mentions
        }
