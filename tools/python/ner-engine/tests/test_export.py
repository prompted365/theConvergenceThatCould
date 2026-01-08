"""
Tests for Boris NER CSV Export Utilities.

Tests cover:
- Entity summary export (columns, sorting, empty graphs)
- Edge export (format, ordering)
- Snippet extraction (exact match, case-insensitive, window size)
- Top instances export (filtering, limiting, snippet generation)
"""

import os
import tempfile
import pandas as pd
import pytest
from ner_engine.graph import EntityGraph
from ner_engine.export import (
    get_snippet,
    export_entity_summary,
    export_doc_entity_edges,
    export_top_instances
)


class TestGetSnippet:
    """Test snippet extraction function."""

    def test_exact_match(self):
        """Test exact phrase match with window."""
        text = "The quick brown fox jumps over the lazy dog in the park"
        snippet = get_snippet(text, "fox", window=10)
        assert "brown fox jumps" in snippet
        assert snippet.startswith("...")
        assert snippet.endswith("...")

    def test_case_insensitive_match(self):
        """Test case-insensitive fallback."""
        text = "The Quick Brown FOX Jumps Over"
        snippet = get_snippet(text, "fox", window=10)
        assert "FOX" in snippet
        assert "Brown FOX Jumps" in snippet

    def test_window_size(self):
        """Test different window sizes."""
        text = "A" * 50 + "TARGET" + "B" * 50

        # Small window
        snippet = get_snippet(text, "TARGET", window=5)
        assert "AAAAA" in snippet
        assert "BBBBB" in snippet

        # Large window
        snippet = get_snippet(text, "TARGET", window=20)
        assert len([c for c in snippet if c == 'A']) >= 20
        assert len([c for c in snippet if c == 'B']) >= 20

    def test_phrase_at_beginning(self):
        """Test phrase at start of text."""
        text = "START is at the beginning of this text"
        snippet = get_snippet(text, "START", window=10)
        assert not snippet.startswith("...")
        assert "START is at" in snippet

    def test_phrase_at_end(self):
        """Test phrase at end of text."""
        text = "This text ends with END"
        snippet = get_snippet(text, "END", window=10)
        assert not snippet.endswith("...")
        assert "with END" in snippet

    def test_phrase_not_found(self):
        """Test when phrase doesn't exist."""
        text = "This is some text without the target phrase"
        snippet = get_snippet(text, "NOTFOUND", window=10)
        # Should return truncated beginning
        assert len(snippet) > 0
        assert "This is some text" in snippet

    def test_newline_replacement(self):
        """Test that newlines are replaced with spaces."""
        text = "Line one\nLine two\nTarget phrase\nLine four"
        snippet = get_snippet(text, "Target phrase", window=15)
        assert "\n" not in snippet
        assert "Line two" in snippet
        assert "Line four" in snippet

    def test_whitespace_collapse(self):
        """Test that multiple spaces are collapsed."""
        text = "Text    with     lots      of    spaces    around    TARGET    here"
        snippet = get_snippet(text, "TARGET", window=20)
        assert "    " not in snippet
        assert "around TARGET here" in snippet

    def test_empty_inputs(self):
        """Test edge cases with empty inputs."""
        assert get_snippet("", "phrase") == ""
        assert get_snippet("text", "") == ""
        assert get_snippet("", "") == ""

    def test_multi_word_phrase(self):
        """Test matching multi-word phrases."""
        text = "John Smith works at Microsoft Corp in Seattle"
        snippet = get_snippet(text, "Microsoft Corp", window=15)
        assert "Microsoft Corp" in snippet
        assert "works at" in snippet
        assert "in Seattle" in snippet


class TestExportEntitySummary:
    """Test entity summary CSV export."""

    def test_basic_export(self):
        """Test basic entity summary export."""
        graph = EntityGraph()
        graph.add_document("doc-1", "John Smith works at Microsoft")
        graph.add_document("doc-2", "John Smith and Jane Doe at Microsoft Corp")

        with tempfile.NamedTemporaryFile(mode='w', delete=False, suffix='.csv') as f:
            output_path = f.name

        try:
            export_entity_summary(graph, output_path)

            # Read and verify CSV
            df = pd.read_csv(output_path)

            # Check columns
            assert list(df.columns) == ["entity_id", "class", "value", "mentions", "doc_count"]

            # Check content
            assert len(df) > 0

            # Verify sorting by mentions (descending)
            mentions = df["mentions"].tolist()
            assert mentions == sorted(mentions, reverse=True)

            # Verify data types
            assert df["entity_id"].dtype == "int64"
            assert df["mentions"].dtype == "int64"
            assert df["doc_count"].dtype == "int64"

        finally:
            os.unlink(output_path)

    def test_empty_graph(self):
        """Test export with empty graph."""
        graph = EntityGraph()

        with tempfile.NamedTemporaryFile(mode='w', delete=False, suffix='.csv') as f:
            output_path = f.name

        try:
            export_entity_summary(graph, output_path)

            # Read and verify CSV
            df = pd.read_csv(output_path)

            # Should have correct columns but no rows
            assert list(df.columns) == ["entity_id", "class", "value", "mentions", "doc_count"]
            assert len(df) == 0

        finally:
            os.unlink(output_path)

    def test_mention_sorting(self):
        """Test that entities are sorted by mentions descending."""
        graph = EntityGraph()

        # Add docs with different mention counts
        # Alice appears 3 times
        graph.add_document("doc-1", "Alice Smith works here. Alice Smith is great. Alice Smith leads the team.")
        # Bob appears 2 times
        graph.add_document("doc-2", "Bob Jones joined us. Bob Jones is new.")
        # Charlie appears 1 time
        graph.add_document("doc-3", "Charlie Brown arrived today.")

        with tempfile.NamedTemporaryFile(mode='w', delete=False, suffix='.csv') as f:
            output_path = f.name

        try:
            export_entity_summary(graph, output_path)
            df = pd.read_csv(output_path)

            # Verify we have at least some entities
            if len(df) >= 2:
                # Verify sorted by mentions (descending)
                mentions = df["mentions"].tolist()
                assert mentions == sorted(mentions, reverse=True)

        finally:
            os.unlink(output_path)


class TestExportDocEntityEdges:
    """Test document-entity edge CSV export."""

    def test_basic_export(self):
        """Test basic edge export."""
        graph = EntityGraph()
        graph.add_document("doc-1", "John Smith works at Microsoft")
        graph.add_document("doc-2", "Jane Doe at Google")

        with tempfile.NamedTemporaryFile(mode='w', delete=False, suffix='.csv') as f:
            output_path = f.name

        try:
            export_doc_entity_edges(graph, output_path)

            # Read and verify CSV
            df = pd.read_csv(output_path)

            # Check columns
            assert list(df.columns) == ["uuid", "entity_id", "class", "value"]

            # Check content
            assert len(df) > 0

            # Verify UUIDs
            assert "doc-1" in df["uuid"].values
            assert "doc-2" in df["uuid"].values

            # Verify data types
            assert df["entity_id"].dtype == "int64"

        finally:
            os.unlink(output_path)

    def test_empty_graph(self):
        """Test edge export with empty graph."""
        graph = EntityGraph()

        with tempfile.NamedTemporaryFile(mode='w', delete=False, suffix='.csv') as f:
            output_path = f.name

        try:
            export_doc_entity_edges(graph, output_path)

            # Read and verify CSV
            df = pd.read_csv(output_path)

            # Should have correct columns but no rows
            assert list(df.columns) == ["uuid", "entity_id", "class", "value"]
            assert len(df) == 0

        finally:
            os.unlink(output_path)

    def test_multiple_entities_per_doc(self):
        """Test document with multiple entities creates multiple edges."""
        graph = EntityGraph()
        graph.add_document("doc-1", "John Smith and Jane Doe work at Microsoft Corp")

        with tempfile.NamedTemporaryFile(mode='w', delete=False, suffix='.csv') as f:
            output_path = f.name

        try:
            export_doc_entity_edges(graph, output_path)
            df = pd.read_csv(output_path)

            # Should have multiple edges for doc-1
            doc1_edges = df[df["uuid"] == "doc-1"]
            assert len(doc1_edges) > 1

        finally:
            os.unlink(output_path)


class TestExportTopInstances:
    """Test top entity instances with snippets export."""

    def test_basic_export(self):
        """Test basic top instances export."""
        graph = EntityGraph()
        documents = {
            "doc-1": {
                "content": "John Smith works at Microsoft Corp in Seattle.",
                "created_at": "2024-01-15",
                "friendlyName": "Daily Brief"
            },
            "doc-2": {
                "content": "Meeting with John Smith scheduled for tomorrow.",
                "created_at": "2024-01-16",
                "friendlyName": "Calendar Event"
            }
        }

        for uuid, doc_data in documents.items():
            graph.add_document(uuid, doc_data["content"])

        with tempfile.NamedTemporaryFile(mode='w', delete=False, suffix='.csv') as f:
            output_path = f.name

        try:
            export_top_instances(graph, documents, output_path, top_n=10)

            # Read and verify CSV
            df = pd.read_csv(output_path)

            # Check columns
            expected_cols = ["entity_id", "entity", "class", "uuid",
                           "created_at", "friendlyName", "snippet"]
            assert list(df.columns) == expected_cols

            # Check content
            assert len(df) > 0

            # Verify snippets contain entity values
            for _, row in df.iterrows():
                # Snippet should contain the entity (case-insensitive)
                assert row["entity"].lower() in row["snippet"].lower()

        finally:
            os.unlink(output_path)

    def test_focus_classes_filter(self):
        """Test that focus_classes filters correctly."""
        graph = EntityGraph()
        documents = {
            "doc-1": {
                "content": "John Smith at john@example.com works at Microsoft Corp",
                "created_at": "2024-01-15",
                "friendlyName": "Contact Info"
            }
        }

        graph.add_document("doc-1", documents["doc-1"]["content"])

        with tempfile.NamedTemporaryFile(mode='w', delete=False, suffix='.csv') as f:
            output_path = f.name

        try:
            # Export only PERSON entities
            export_top_instances(
                graph,
                documents,
                output_path,
                top_n=25,
                focus_classes={"PERSON"}
            )

            df = pd.read_csv(output_path)

            # Should only have PERSON entities
            assert all(df["class"] == "PERSON")
            assert "EMAIL" not in df["class"].values

        finally:
            os.unlink(output_path)

    def test_top_n_limit(self):
        """Test that top_n limits results correctly."""
        graph = EntityGraph()
        documents = {}

        # Create docs with many different people
        for i in range(50):
            uuid = f"doc-{i}"
            content = f"Person{i} is mentioned here multiple times. Person{i} works hard."
            documents[uuid] = {
                "content": content,
                "created_at": "2024-01-15",
                "friendlyName": f"Doc {i}"
            }
            graph.add_document(uuid, content)

        with tempfile.NamedTemporaryFile(mode='w', delete=False, suffix='.csv') as f:
            output_path = f.name

        try:
            # Request top 10
            export_top_instances(graph, documents, output_path, top_n=10)

            df = pd.read_csv(output_path)

            # Should have at most 10 unique entities
            unique_entities = df["entity_id"].nunique()
            assert unique_entities <= 10

        finally:
            os.unlink(output_path)

    def test_max_10_docs_per_entity(self):
        """Test that each entity has at most 10 document instances."""
        graph = EntityGraph()
        documents = {}

        # Create 20 docs all mentioning same person
        for i in range(20):
            uuid = f"doc-{i}"
            content = "John Smith is mentioned in this document."
            documents[uuid] = {
                "content": content,
                "created_at": f"2024-01-{i+1:02d}",
                "friendlyName": f"Doc {i}"
            }
            graph.add_document(uuid, content)

        with tempfile.NamedTemporaryFile(mode='w', delete=False, suffix='.csv') as f:
            output_path = f.name

        try:
            export_top_instances(graph, documents, output_path, top_n=25)

            df = pd.read_csv(output_path)

            # Count instances for each entity
            for entity_id in df["entity_id"].unique():
                entity_instances = df[df["entity_id"] == entity_id]
                assert len(entity_instances) <= 10

        finally:
            os.unlink(output_path)

    def test_missing_metadata(self):
        """Test handling of missing created_at and friendlyName."""
        graph = EntityGraph()
        documents = {
            "doc-1": {
                "content": "John Smith works here."
                # No created_at or friendlyName
            }
        }

        graph.add_document("doc-1", documents["doc-1"]["content"])

        with tempfile.NamedTemporaryFile(mode='w', delete=False, suffix='.csv') as f:
            output_path = f.name

        try:
            export_top_instances(graph, documents, output_path, top_n=25)

            df = pd.read_csv(output_path)

            # Should still export, with empty metadata
            assert len(df) > 0
            # NaN values are expected for missing metadata

        finally:
            os.unlink(output_path)

    def test_empty_graph(self):
        """Test export with empty graph."""
        graph = EntityGraph()
        documents = {}

        with tempfile.NamedTemporaryFile(mode='w', delete=False, suffix='.csv') as f:
            output_path = f.name

        try:
            export_top_instances(graph, documents, output_path, top_n=25)

            df = pd.read_csv(output_path)

            # Should have correct columns but no rows
            expected_cols = ["entity_id", "entity", "class", "uuid",
                           "created_at", "friendlyName", "snippet"]
            assert list(df.columns) == expected_cols
            assert len(df) == 0

        finally:
            os.unlink(output_path)

    def test_snippet_length_limits(self):
        """Test that snippets and friendlyName are truncated correctly."""
        graph = EntityGraph()
        documents = {
            "doc-1": {
                "content": "A" * 1000 + " John Smith " + "B" * 1000,
                "created_at": "2024-01-15",
                "friendlyName": "X" * 200  # Very long name
            }
        }

        graph.add_document("doc-1", documents["doc-1"]["content"])

        with tempfile.NamedTemporaryFile(mode='w', delete=False, suffix='.csv') as f:
            output_path = f.name

        try:
            export_top_instances(graph, documents, output_path, top_n=25)

            df = pd.read_csv(output_path)

            # Check length limits
            assert all(len(str(fn)) <= 140 for fn in df["friendlyName"])
            assert all(len(str(s)) <= 260 for s in df["snippet"])

        finally:
            os.unlink(output_path)

    def test_missing_documents(self):
        """Test when graph references documents not in documents dict."""
        graph = EntityGraph()

        # Add document to graph
        graph.add_document("doc-1", "John Smith works here.")
        graph.add_document("doc-2", "Jane Doe is another person.")

        # But only provide doc-1 in documents dict
        documents = {
            "doc-1": {
                "content": "John Smith works here.",
                "created_at": "2024-01-15",
                "friendlyName": "Doc 1"
            }
        }

        with tempfile.NamedTemporaryFile(mode='w', delete=False, suffix='.csv') as f:
            output_path = f.name

        try:
            export_top_instances(graph, documents, output_path, top_n=25)

            df = pd.read_csv(output_path)

            # Should only have instances from doc-1
            assert all(df["uuid"] == "doc-1")
            assert "doc-2" not in df["uuid"].values

        finally:
            os.unlink(output_path)


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
