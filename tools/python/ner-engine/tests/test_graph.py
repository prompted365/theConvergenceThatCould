"""
Comprehensive tests for EntityGraph class.

Tests cover:
- Entity deduplication across documents
- Mention counting
- Document count tracking
- Integration with extraction and classification
- Edge cases and error handling
"""

import pytest
from ner_engine.graph import EntityGraph


class TestEntityGraphBasics:
    """Test basic EntityGraph functionality."""

    def test_empty_graph(self):
        """Empty graph should have no entities or edges."""
        graph = EntityGraph()
        assert graph.get_entity_summary() == []
        assert graph.get_edges() == []
        stats = graph.get_stats()
        assert stats["total_entities"] == 0
        assert stats["total_edges"] == 0
        assert stats["total_mentions"] == 0

    def test_single_document_single_entity(self):
        """Single document with one entity should create one entity."""
        graph = EntityGraph()
        graph.add_document("doc-001", "John Smith works here.")

        entities = graph.get_entity_summary()
        assert len(entities) == 1
        assert entities[0]["class"] == "PERSON"
        assert entities[0]["value"] == "John Smith"
        assert entities[0]["mentions"] == 1
        assert entities[0]["doc_count"] == 1

        edges = graph.get_edges()
        assert len(edges) == 1
        assert edges[0]["uuid"] == "doc-001"
        assert edges[0]["entity_id"] == 1

    def test_single_document_multiple_entities(self):
        """Single document with multiple entities."""
        graph = EntityGraph()
        graph.add_document(
            "doc-001",
            "John Smith works at Microsoft Corp. Email: john@example.com"
        )

        entities = graph.get_entity_summary()
        assert len(entities) == 3

        # Check entity types
        classes = {e["class"] for e in entities}
        assert "PERSON" in classes
        assert "ORG" in classes
        assert "EMAIL" in classes

        # All should have 1 mention and 1 doc_count
        for entity in entities:
            assert entity["mentions"] == 1
            assert entity["doc_count"] == 1


class TestEntityDeduplication:
    """Test entity deduplication logic."""

    def test_same_entity_across_documents(self):
        """Same entity in multiple docs should get same entity_id."""
        graph = EntityGraph()

        # Add document 1
        graph.add_document("doc-001", "John Smith works here.")

        # Add document 2 with same entity
        graph.add_document("doc-002", "John Smith is great.")

        entities = graph.get_entity_summary()
        assert len(entities) == 1  # Only one unique entity

        entity = entities[0]
        assert entity["class"] == "PERSON"
        assert entity["value"] == "John Smith"
        assert entity["mentions"] == 2  # Mentioned twice
        assert entity["doc_count"] == 2  # In 2 docs

        edges = graph.get_edges()
        assert len(edges) == 2  # Two edges

        # Both edges should reference same entity_id
        assert edges[0]["entity_id"] == edges[1]["entity_id"]
        assert edges[0]["entity_id"] == 1

    def test_different_entities_get_different_ids(self):
        """Different entities should get different entity_ids."""
        graph = EntityGraph()
        graph.add_document("doc-001", "John Smith and Mary Johnson.")

        entities = graph.get_entity_summary()
        assert len(entities) == 2

        # Should have different IDs
        ids = {e["entity_id"] for e in entities}
        assert len(ids) == 2
        assert ids == {1, 2}

    def test_same_value_different_class(self):
        """Same value but different class = different entity."""
        graph = EntityGraph()

        # This is a contrived example, but tests the key logic
        # Manually create entities with same value, different class
        id1 = graph.get_or_create_entity("PERSON", "Smith")
        id2 = graph.get_or_create_entity("PLACE", "Smith")

        assert id1 != id2
        assert len(graph.entity_data) == 2

    def test_multiple_mentions_same_document(self):
        """Entity mentioned multiple times in same doc."""
        graph = EntityGraph()
        graph.add_document(
            "doc-001",
            "John Smith met John Smith. John Smith twice!"
        )

        entities = graph.get_entity_summary()
        assert len(entities) == 1

        entity = entities[0]
        assert entity["value"] == "John Smith"
        assert entity["mentions"] == 3  # Mentioned 3 times
        assert entity["doc_count"] == 1  # Still only 1 doc

        edges = graph.get_edges()
        assert len(edges) == 3  # 3 edges (one per mention)


class TestMentionCounting:
    """Test mention and document count tracking."""

    def test_mention_count_increments(self):
        """Mention count should increment with each occurrence."""
        graph = EntityGraph()

        graph.add_document("doc-001", "John Smith here.")
        graph.add_document("doc-002", "John Smith and John Smith.")
        graph.add_document("doc-003", "John Smith appears.")

        entity = graph.get_entity_summary()[0]
        assert entity["mentions"] == 4  # 1 + 2 + 1
        assert entity["doc_count"] == 3  # 3 docs

    def test_doc_count_tracking(self):
        """doc_count should track unique documents."""
        graph = EntityGraph()

        # Same entity in 3 different docs
        for i in range(1, 4):
            graph.add_document(f"doc-{i:03d}", "Microsoft Corp is big.")

        entity = graph.get_entity_summary()[0]
        assert entity["doc_count"] == 3
        assert entity["mentions"] == 3


class TestIntegration:
    """Test integration with extraction and classification."""

    def test_extraction_integration(self):
        """EntityGraph should use extract_entities for extraction."""
        graph = EntityGraph()
        graph.add_document(
            "doc-001",
            "Visit https://example.com and email john@example.com"
        )

        entities = graph.get_entity_summary()

        # Should extract URL and EMAIL
        classes = {e["class"] for e in entities}
        assert "URL" in classes
        assert "EMAIL" in classes

    def test_classification_integration(self):
        """EntityGraph should classify NAME_CAND entities."""
        graph = EntityGraph()
        graph.add_document(
            "doc-001",
            "John Smith works at Microsoft Corp in California."
        )

        entities = graph.get_entity_summary()
        classes = {e["class"] for e in entities}

        # Should classify name candidates
        assert "PERSON" in classes  # John Smith
        assert "ORG" in classes  # Microsoft Corp
        assert "PLACE" in classes  # California

    def test_handle_extraction(self):
        """Should extract Twitter-style handles."""
        graph = EntityGraph()
        graph.add_document("doc-001", "Follow @johndoe and @janedoe")

        entities = graph.get_entity_summary()
        assert len(entities) == 2

        # Both should be HANDLE type
        for entity in entities:
            assert entity["class"] == "HANDLE"
            assert entity["value"].startswith("@")


class TestEdgeCases:
    """Test edge cases and error handling."""

    def test_empty_content(self):
        """Empty content should not crash."""
        graph = EntityGraph()
        graph.add_document("doc-001", "")

        assert graph.get_entity_summary() == []
        assert graph.get_edges() == []

    def test_no_entities(self):
        """Content with no entities should work."""
        graph = EntityGraph()
        graph.add_document("doc-001", "this is all lowercase text.")

        # Might have no entities or very few
        entities = graph.get_entity_summary()
        assert isinstance(entities, list)

    def test_duplicate_document_uuid(self):
        """Adding same UUID twice should work (update scenario)."""
        graph = EntityGraph()

        graph.add_document("doc-001", "John Smith here.")
        graph.add_document("doc-001", "Mary Johnson there.")

        # Should have both entities
        entities = graph.get_entity_summary()
        assert len(entities) == 2

        # doc_count should still be correct (1 for each)
        for entity in entities:
            assert entity["doc_count"] == 1


class TestGraphQueries:
    """Test graph query methods."""

    def test_get_document_entities(self):
        """Should retrieve all entities for a document."""
        graph = EntityGraph()
        graph.add_document(
            "doc-001",
            "John Smith works at Microsoft Corp."
        )
        graph.add_document("doc-002", "Mary Johnson visits.")

        # Get entities for doc-001
        doc1_entities = graph.get_document_entities("doc-001")
        assert len(doc1_entities) == 2

        values = {e["value"] for e in doc1_entities}
        assert "John Smith" in values
        assert "Microsoft Corp" in values

        # Get entities for doc-002
        doc2_entities = graph.get_document_entities("doc-002")
        assert len(doc2_entities) == 1
        assert doc2_entities[0]["value"] == "Mary Johnson"

    def test_get_entity_documents(self):
        """Should retrieve all documents for an entity."""
        graph = EntityGraph()
        graph.add_document("doc-001", "John Smith here.")
        graph.add_document("doc-002", "John Smith there.")
        graph.add_document("doc-003", "Mary Johnson elsewhere.")

        # Get entity_id for John Smith
        entities = graph.get_entity_summary()
        john_entity = [e for e in entities if e["value"] == "John Smith"][0]

        # Get documents
        docs = graph.get_entity_documents(john_entity["entity_id"])
        assert len(docs) == 2
        assert "doc-001" in docs
        assert "doc-002" in docs
        assert "doc-003" not in docs

    def test_get_entity_documents_invalid_id(self):
        """Invalid entity_id should return empty set."""
        graph = EntityGraph()
        graph.add_document("doc-001", "John Smith here.")

        docs = graph.get_entity_documents(9999)
        assert docs == set()

    def test_get_stats(self):
        """Should return correct graph statistics."""
        graph = EntityGraph()

        # Empty graph
        stats = graph.get_stats()
        assert stats["total_entities"] == 0
        assert stats["total_edges"] == 0
        assert stats["total_mentions"] == 0

        # Add some documents
        graph.add_document("doc-001", "John Smith and Mary Johnson.")
        graph.add_document("doc-002", "John Smith again.")

        stats = graph.get_stats()
        assert stats["total_entities"] == 2  # John, Mary
        assert stats["total_edges"] == 3  # 2 from doc-001, 1 from doc-002
        assert stats["total_mentions"] == 3


class TestComplexScenario:
    """Test complex real-world scenario."""

    def test_multi_document_graph(self):
        """Complex scenario with multiple documents and entities."""
        graph = EntityGraph()

        # Document 1: News article
        graph.add_document(
            "doc-001",
            "John Smith, CEO of Microsoft Corp, announced new features. "
            "Contact: john@microsoft.com. Visit https://microsoft.com"
        )

        # Document 2: Another mention
        graph.add_document(
            "doc-002",
            "John Smith and Mary Johnson spoke at the conference in California."
        )

        # Document 3: Follow-up
        graph.add_document(
            "doc-003",
            "Microsoft Corp released a statement. John Smith confirmed."
        )

        entities = graph.get_entity_summary()
        stats = graph.get_stats()

        # Verify deduplication worked
        john_entities = [e for e in entities if e["value"] == "John Smith"]
        assert len(john_entities) == 1
        assert john_entities[0]["mentions"] == 3
        assert john_entities[0]["doc_count"] == 3

        msft_entities = [e for e in entities if e["value"] == "Microsoft Corp"]
        assert len(msft_entities) == 1
        assert msft_entities[0]["mentions"] == 2
        assert msft_entities[0]["doc_count"] == 2

        # Check statistics
        assert stats["total_entities"] >= 5  # At least: John, Mary, MSFT, email, URL
        assert stats["total_edges"] >= 9


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
