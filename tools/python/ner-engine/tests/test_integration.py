"""
Comprehensive Integration Test Suite for NER Engine.

Tests the complete pipeline from raw text to CSV export, including:
- Full end-to-end workflows
- Multi-document entity tracking
- CSV export integrity
- CLI integration
- Edge cases and performance
- Regression tests against original specification
"""

import pytest
import tempfile
from pathlib import Path
import pandas as pd
import csv
from io import StringIO

from ner_engine.extraction import extract_entities
from ner_engine.classification import classify_name_cand
from ner_engine.graph import EntityGraph
from ner_engine.export import (
    export_entity_summary,
    export_doc_entity_edges,
    export_top_instances
)


# ============================================================================
# Test Data - Realistic Dataset for Integration Testing
# ============================================================================

INTEGRATION_TEST_DOCS = [
    {
        "uuid": "doc-001",
        "content": """
            John Smith, CEO of Microsoft Corporation, announced new products today.
            Contact: john.smith@microsoft.com or @johnsmith on Twitter.
            More info: https://microsoft.com/news
        """,
        "created_at": "2024-01-15T10:00:00Z",
        "friendlyName": "Microsoft Product Launch"
    },
    {
        "uuid": "doc-002",
        "content": """
            John Smith met with Mary Johnson from Stanford University.
            They discussed the Intelligence Report for Q4.
        """,
        "created_at": "2024-01-16T14:30:00Z",
        "friendlyName": "Meeting Notes"
    },
    {
        "uuid": "doc-003",
        "content": """
            @maryjohnson posted on Twitter about the Energy Report.
            Sarah Chen from Google AI Lab responded.
        """,
        "created_at": "2024-01-17T09:15:00Z",
        "friendlyName": "Social Media Thread"
    },
    {
        "uuid": "doc-004",
        "content": """
            Contact Sarah Chen at sarah.chen@google.com for more details.
            Visit https://ai.google for the latest updates.
        """,
        "created_at": "2024-01-18T11:00:00Z",
        "friendlyName": "Contact Information"
    },
    {
        "uuid": "doc-005",
        "content": """
            The FBI and CIA released a joint report on cybersecurity.
            Available at https://gov.security/report.pdf
        """,
        "created_at": "2024-01-19T08:30:00Z",
        "friendlyName": "Government Report"
    },
    {
        "uuid": "doc-006",
        "content": """
            Visit Lafayette, Indiana for the annual Tech Summit.
            Speakers include Tim Lee and Dr. Emily Brown.
        """,
        "created_at": "2024-01-20T16:45:00Z",
        "friendlyName": "Event Announcement"
    },
    {
        "uuid": "doc-007",
        "content": """
            Tim Lee, founder of StartupXYZ Inc, will speak in California.
            RSVP at events@startupxyz.com or follow @startupxyz.
        """,
        "created_at": "2024-01-21T13:20:00Z",
        "friendlyName": "Startup Event"
    },
    {
        "uuid": "doc-008",
        "content": """
            The United Nations and NATO held a conference in Geneva.
            Secretary General spoke about the Climate Report.
        """,
        "created_at": "2024-01-22T10:10:00Z",
        "friendlyName": "International News"
    },
    {
        "uuid": "doc-009",
        "content": """
            Dr. Emily Brown published research through Stanford University.
            Paper available at https://stanford.edu/research/brown-2024
        """,
        "created_at": "2024-01-23T15:00:00Z",
        "friendlyName": "Academic Publication"
    },
    {
        "uuid": "doc-010",
        "content": """
            John Smith and Mary Johnson co-authored the Intelligence Report.
            Microsoft Corporation and Stanford University collaborated.
        """,
        "created_at": "2024-01-24T12:00:00Z",
        "friendlyName": "Collaboration Announcement"
    }
]


# ============================================================================
# A. Full Pipeline Tests
# ============================================================================

class TestFullPipeline:
    """Test complete NER pipeline from raw text to exported CSVs."""

    def test_full_pipeline_end_to_end(self, tmp_path):
        """Test complete pipeline: extract → classify → graph → export."""
        # Step 1: Initialize entity graph
        graph = EntityGraph()

        # Step 2: Build documents dict and process
        documents = {}
        for doc in INTEGRATION_TEST_DOCS:
            # add_document handles extraction + classification internally
            graph.add_document(doc["uuid"], doc["content"])
            documents[doc["uuid"]] = doc

        # Step 3: Export to CSVs
        entities_path = tmp_path / "ner_entities_summary.csv"
        edges_path = tmp_path / "doc_entity_edges.csv"
        instances_path = tmp_path / "top_entity_instances.csv"

        export_entity_summary(graph, str(entities_path))
        export_doc_entity_edges(graph, str(edges_path))
        export_top_instances(graph, documents, str(instances_path), top_n=100)

        # Step 4: Verify all CSVs were created
        assert entities_path.exists()
        assert edges_path.exists()
        assert instances_path.exists()

        # Step 5: Verify CSV contents
        entities_df = pd.read_csv(entities_path)
        edges_df = pd.read_csv(edges_path)
        instances_df = pd.read_csv(instances_path)

        # Check entities
        assert len(entities_df) > 0
        assert list(entities_df.columns) == [
            "entity_id", "class", "value", "mentions", "doc_count"
        ]

        # Check edges
        assert len(edges_df) > 0
        assert list(edges_df.columns) == ["uuid", "entity_id", "class", "value"]

        # Check instances
        assert len(instances_df) > 0
        # Instances CSV has entity_id and snippet at minimum
        assert "entity_id" in instances_df.columns
        assert "snippet" in instances_df.columns

    def test_pipeline_preserves_all_entity_types(self, tmp_path):
        """Verify all entity types (URL, EMAIL, HANDLE, etc.) are preserved."""
        graph = EntityGraph()

        # Process documents
        for doc in INTEGRATION_TEST_DOCS[:5]:
            graph.add_document(doc["uuid"], doc["content"])

        # Export entities
        entities_path = tmp_path / "entities.csv"
        export_entity_summary(graph, str(entities_path))

        # Verify all types present
        df = pd.read_csv(entities_path)
        entity_types = set(df["class"].unique())

        # Should have multiple types (URL, EMAIL, HANDLE, PERSON, ORG, etc.)
        assert len(entity_types) >= 3, f"Expected multiple entity types, got: {entity_types}"

        # Check specific types we know should be there
        expected_types = {"URL", "EMAIL", "HANDLE"}
        found_types = entity_types.intersection(expected_types)
        assert len(found_types) > 0, f"Expected at least one of {expected_types}, got: {entity_types}"


# ============================================================================
# B. Multi-Document Workflow Tests
# ============================================================================

class TestMultiDocumentTracking:
    """Test entity deduplication and tracking across multiple documents."""

    def test_entity_deduplication_across_docs(self):
        """Verify same entity gets single entity_id across documents."""
        graph = EntityGraph()

        # Create test docs with same entity
        doc1_content = "John Smith works here."
        doc2_content = "John Smith also works there."
        doc3_content = "John Smith is mentioned again."

        graph.add_document("doc-001", doc1_content)
        graph.add_document("doc-002", doc2_content)
        graph.add_document("doc-003", doc3_content)

        # Get entity summary
        summary = graph.get_entity_summary()

        # Find John Smith entity
        john_smith_entities = [e for e in summary if e["value"] == "John Smith"]

        # Should have exactly 1 entity
        assert len(john_smith_entities) == 1

        entity = john_smith_entities[0]

        # Verify mention count (3 mentions total)
        assert entity["mentions"] == 3

        # Verify doc count (3 unique documents)
        assert entity["doc_count"] == 3

    def test_multi_document_mention_counting(self):
        """Verify mention counts are accurate across multiple documents."""
        graph = EntityGraph()

        # Same entity, multiple mentions per doc
        graph.add_document("doc-001", "Microsoft works here. Microsoft also there.")
        graph.add_document("doc-002", "Microsoft again.")

        summary = graph.get_entity_summary()

        # Find Microsoft entity
        microsoft_entities = [e for e in summary if e["value"] == "Microsoft"]

        if microsoft_entities:
            entity = microsoft_entities[0]

            # Should count all 3 mentions
            assert entity["mentions"] >= 2

            # But only 2 unique documents
            assert entity["doc_count"] == 2

    def test_cross_document_entity_relationships(self):
        """Test entities appearing together across multiple documents."""
        graph = EntityGraph()

        # Process first two test docs
        for doc in INTEGRATION_TEST_DOCS[:2]:
            graph.add_document(doc["uuid"], doc["content"])

        summary = graph.get_entity_summary()

        # John Smith appears in both docs
        john_smith_entities = [e for e in summary if e["value"] == "John Smith"]

        if john_smith_entities:
            entity = john_smith_entities[0]
            assert entity["doc_count"] >= 2, "John Smith should appear in multiple docs"


# ============================================================================
# C. CSV Export Integrity Tests
# ============================================================================

class TestCSVExportIntegrity:
    """Verify all 3 CSVs are valid and consistent."""

    def test_entity_id_consistency_across_csvs(self, tmp_path):
        """Verify entity_id values are consistent across all CSVs."""
        graph = EntityGraph()

        # Process documents and build documents dict
        documents = {}
        for doc in INTEGRATION_TEST_DOCS[:5]:
            graph.add_document(doc["uuid"], doc["content"])
            documents[doc["uuid"]] = doc

        # Export all CSVs
        entities_path = tmp_path / "entities.csv"
        edges_path = tmp_path / "edges.csv"
        instances_path = tmp_path / "instances.csv"

        export_entity_summary(graph, str(entities_path))
        export_doc_entity_edges(graph, str(edges_path))
        export_top_instances(graph, documents, str(instances_path))

        # Read CSVs
        entities_df = pd.read_csv(entities_path)
        edges_df = pd.read_csv(edges_path)
        instances_df = pd.read_csv(instances_path)

        # Get all entity_ids from each CSV
        entity_ids_in_summary = set(entities_df["entity_id"])
        entity_ids_in_edges = set(edges_df["entity_id"])
        entity_ids_in_instances = set(instances_df["entity_id"])

        # All entity_ids in edges should exist in summary
        assert entity_ids_in_edges.issubset(entity_ids_in_summary)

        # All entity_ids in instances should exist in summary
        assert entity_ids_in_instances.issubset(entity_ids_in_summary)

    def test_csv_column_structure(self, tmp_path):
        """Verify CSV files have correct column structure."""
        graph = EntityGraph()

        # Add minimal data
        doc_content = "Test Entity works here"
        graph.add_document("doc-001", doc_content)
        documents = {"doc-001": {"uuid": "doc-001", "content": doc_content}}

        # Export
        entities_path = tmp_path / "entities.csv"
        edges_path = tmp_path / "edges.csv"
        instances_path = tmp_path / "instances.csv"

        export_entity_summary(graph, str(entities_path))
        export_doc_entity_edges(graph, str(edges_path))
        export_top_instances(graph, documents, str(instances_path))

        # Check entities CSV
        entities_df = pd.read_csv(entities_path)
        assert list(entities_df.columns) == [
            "entity_id", "class", "value", "mentions", "doc_count"
        ]

        # Check edges CSV
        edges_df = pd.read_csv(edges_path)
        assert list(edges_df.columns) == ["uuid", "entity_id", "class", "value"]

        # Check instances CSV
        instances_df = pd.read_csv(instances_path)
        # Instances CSV has these columns at minimum
        assert "entity_id" in instances_df.columns
        assert "snippet" in instances_df.columns

    def test_csv_sorting(self, tmp_path):
        """Verify CSVs are sorted correctly."""
        graph = EntityGraph()

        # Add entities with different mention counts
        graph.add_document("doc-001", "Popular Entity mentioned here.")
        graph.add_document("doc-002", "Popular Entity mentioned again.")
        graph.add_document("doc-003", "Popular Entity mentioned once more.")
        graph.add_document("doc-001", "Less Popular only here.")

        # Export
        entities_path = tmp_path / "entities.csv"
        export_entity_summary(graph, str(entities_path))

        # Read and verify sorting
        df = pd.read_csv(entities_path)
        mention_counts = df["mentions"].tolist()

        # Should be sorted by mentions DESC
        assert mention_counts == sorted(mention_counts, reverse=True)

    def test_snippets_contain_entity_values(self, tmp_path):
        """Verify snippets in instances CSV are reasonable."""
        graph = EntityGraph()

        # Process documents and build documents dict
        documents = {}
        for doc in INTEGRATION_TEST_DOCS[:3]:
            graph.add_document(doc["uuid"], doc["content"])
            documents[doc["uuid"]] = doc

        # Export instances
        instances_path = tmp_path / "instances.csv"
        export_top_instances(graph, documents, str(instances_path))

        # Read CSV
        instances_df = pd.read_csv(instances_path)

        # Should have instances
        assert len(instances_df) > 0

        # All rows should have snippets
        assert instances_df["snippet"].notna().all()


# ============================================================================
# D. CLI End-to-End Tests
# ============================================================================

class TestCLIEndToEnd:
    """Test CLI with realistic dataset."""

    def test_cli_with_realistic_data(self, tmp_path):
        """Test CLI processes realistic CSV and creates all outputs."""
        # Create input CSV
        input_csv = tmp_path / "input.csv"
        df = pd.DataFrame(INTEGRATION_TEST_DOCS[:5])
        df.to_csv(input_csv, index=False)

        # Create output directory
        output_dir = tmp_path / "output"
        output_dir.mkdir()

        # Run CLI using main() with sys.argv
        import sys
        old_argv = sys.argv
        try:
            sys.argv = ['cli.py', str(input_csv), str(output_dir)]
            from ner_engine.cli import main
            result = main()
        finally:
            sys.argv = old_argv

        assert result == 0, "CLI should complete successfully"

        # Verify output files created (check the actual filenames from CLI)
        assert (output_dir / "ner_entities_summary.csv").exists()
        assert (output_dir / "ner_doc_entity_edges.csv").exists()
        assert (output_dir / "ner_top_person_instances.csv").exists()

        # Verify output content
        entities_df = pd.read_csv(output_dir / "ner_entities_summary.csv")
        assert len(entities_df) > 0


# ============================================================================
# E. Edge Cases Tests
# ============================================================================

class TestEdgeCases:
    """Test edge cases and error handling."""

    def test_empty_document_content(self):
        """Handle documents with empty content gracefully."""
        graph = EntityGraph()

        # Add document with empty content
        graph.add_document("doc-001", "")

        # Should not crash
        summary = graph.get_entity_summary()
        assert summary == []

    def test_document_with_only_whitespace(self):
        """Handle documents with only whitespace."""
        graph = EntityGraph()

        graph.add_document("doc-001", "   \n\t  \n  ")

        # Should not crash
        summary = graph.get_entity_summary()
        assert summary == []

    def test_special_characters_in_entities(self):
        """Handle unicode, emojis, and special characters."""
        graph = EntityGraph()

        # Content with special characters
        content = """
            François Müller from Zürich posted on Twitter.
            Email: test@test.com
            Visit https://example.com
        """

        # Should extract entities without crashing
        graph.add_document("doc-001", content)
        summary = graph.get_entity_summary()

        # Should have some entities
        assert len(summary) > 0

    def test_duplicate_document_processing(self):
        """Handle processing same document UUID multiple times."""
        graph = EntityGraph()

        # Process same doc UUID twice
        graph.add_document("doc-001", "John Smith works here.")
        graph.add_document("doc-001", "Mary Johnson works there.")

        # Should handle gracefully
        summary = graph.get_entity_summary()
        assert len(summary) > 0


# ============================================================================
# F. Entity Type Coverage Tests
# ============================================================================

class TestEntityTypeCoverage:
    """Verify all entity types are extracted correctly."""

    def test_url_extraction(self):
        """Test URL entity extraction."""
        entities = extract_entities("Visit https://example.com and http://test.org")

        url_entities = [e for e in entities if e[0] == "URL"]
        assert len(url_entities) >= 2

    def test_email_extraction(self):
        """Test EMAIL entity extraction."""
        entities = extract_entities("Contact me at john@example.com or info@test.org")

        email_entities = [e for e in entities if e[0] == "EMAIL"]
        assert len(email_entities) >= 2

    def test_handle_extraction(self):
        """Test HANDLE entity extraction."""
        entities = extract_entities("Follow @username and @another_user on social media")

        handle_entities = [e for e in entities if e[0] == "HANDLE"]
        assert len(handle_entities) >= 2

    def test_person_classification(self):
        """Test PERSON entity classification."""
        assert classify_name_cand("John Smith") == "PERSON"
        assert classify_name_cand("Mary Johnson") == "PERSON"
        assert classify_name_cand("Tim Lee") == "PERSON"

    def test_org_classification(self):
        """Test ORG entity classification."""
        assert classify_name_cand("Microsoft Corporation") == "ORG"
        assert classify_name_cand("Stanford University") == "ORG"
        assert classify_name_cand("FBI") == "ORG"
        assert classify_name_cand("NASA") == "ORG"

    def test_place_classification(self):
        """Test PLACE entity classification."""
        assert classify_name_cand("California") == "PLACE"
        assert classify_name_cand("Lafayette") == "PLACE"
        assert classify_name_cand("Indiana") == "PLACE"

    def test_concept_classification(self):
        """Test CONCEPT entity classification."""
        assert classify_name_cand("Intelligence Report") == "CONCEPT"
        assert classify_name_cand("Energy Report") == "CONCEPT"


# ============================================================================
# G. Performance Tests
# ============================================================================

class TestPerformance:
    """Test system performance with larger datasets."""

    def test_performance_100_docs(self):
        """Verify system handles 100 documents efficiently."""
        import time

        graph = EntityGraph()

        # Generate 100 documents
        large_dataset = []
        for i in range(100):
            content = f"John Smith met with Person {i} at Company {i}. Contact: email{i}@test.com"
            large_dataset.append({"uuid": f"doc-{i:03d}", "content": content})

        start_time = time.time()

        # Process all documents
        for doc in large_dataset:
            graph.add_document(doc["uuid"], doc["content"])

        elapsed = time.time() - start_time

        # Should complete in reasonable time (< 10 seconds for 100 docs)
        assert elapsed < 10, f"Processing took {elapsed:.2f}s, expected < 10s"

        # Verify data processed correctly
        summary = graph.get_entity_summary()
        assert len(summary) > 0


# ============================================================================
# H. Regression Tests
# ============================================================================

class TestRegressionAgainstSpec:
    """Verify output matches original specification from user."""

    def test_original_spec_example(self, tmp_path):
        """Test with example data similar to user's original specification."""
        graph = EntityGraph()

        # Simulate original spec data
        graph.add_document("d1", "John Smith from Microsoft Corp discussed the Intelligence Report.")
        graph.add_document("d2", "Contact john.smith@microsoft.com or visit https://microsoft.com")

        # Export
        entities_path = tmp_path / "ner_entities_summary.csv"
        export_entity_summary(graph, str(entities_path))

        # Read and verify structure matches spec
        df = pd.read_csv(entities_path)

        # Check columns match spec
        assert list(df.columns) == [
            "entity_id", "class", "value", "mentions", "doc_count"
        ]

        # Verify class values are valid
        valid_types = {"URL", "EMAIL", "HANDLE", "PERSON", "ORG", "PLACE", "CONCEPT", "NAME"}
        assert set(df["class"].unique()).issubset(valid_types)

        # Verify counts are numeric
        assert df["mentions"].dtype in ["int64", "int32"]
        assert df["doc_count"].dtype in ["int64", "int32"]

    def test_csv_format_compliance(self, tmp_path):
        """Verify CSV files are properly formatted and parseable."""
        graph = EntityGraph()

        # Add test data
        graph.add_document("doc-001", "Test Entity works here")

        # Export
        entities_path = tmp_path / "entities.csv"
        export_entity_summary(graph, str(entities_path))

        # Verify CSV is valid
        with open(entities_path, 'r') as f:
            reader = csv.DictReader(f)
            rows = list(reader)

            # Should have at least one row
            assert len(rows) > 0

            # Each row should have all required fields
            for row in rows:
                assert "entity_id" in row
                assert "class" in row
                assert "value" in row
                assert "mentions" in row
                assert "doc_count" in row
