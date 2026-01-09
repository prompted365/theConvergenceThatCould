"""
Test suite for NER Engine CLI.

Tests argument parsing, file validation, and integration workflow.
"""

import pytest
import tempfile
from pathlib import Path
import pandas as pd
import sys

from ner_engine.cli import main


class TestCLIArgumentParsing:
    """Test command-line argument parsing."""

    def test_help_message(self, monkeypatch, capsys):
        """Test --help flag displays usage information."""
        monkeypatch.setattr(sys, 'argv', ['cli.py', '--help'])

        with pytest.raises(SystemExit) as exc_info:
            main()

        assert exc_info.value.code == 0
        captured = capsys.readouterr()
        assert 'NER Engine' in captured.out
        assert 'input_csv' in captured.out
        assert 'output_dir' in captured.out


class TestFileValidation:
    """Test input file validation."""

    def test_input_file_not_found(self, monkeypatch, capsys):
        """Test error when input file doesn't exist."""
        monkeypatch.setattr(
            sys,
            'argv',
            ['cli.py', 'nonexistent.csv', 'output/']
        )

        result = main()

        assert result == 1
        captured = capsys.readouterr()
        assert 'Input file not found' in captured.out

    def test_missing_uuid_column(self, monkeypatch, capsys):
        """Test error when CSV is missing 'uuid' column."""
        with tempfile.NamedTemporaryFile(mode='w', suffix='.csv', delete=False) as f:
            f.write("content,author\n")
            f.write("Some text,John Doe\n")
            temp_path = f.name

        try:
            with tempfile.TemporaryDirectory() as output_dir:
                monkeypatch.setattr(
                    sys,
                    'argv',
                    ['cli.py', temp_path, output_dir]
                )

                result = main()

                assert result == 1
                captured = capsys.readouterr()
                assert "must have 'uuid' column" in captured.out
        finally:
            Path(temp_path).unlink()

    def test_missing_content_column(self, monkeypatch, capsys):
        """Test error when CSV is missing 'content' column."""
        with tempfile.NamedTemporaryFile(mode='w', suffix='.csv', delete=False) as f:
            f.write("uuid,author\n")
            f.write("doc-001,John Doe\n")
            temp_path = f.name

        try:
            with tempfile.TemporaryDirectory() as output_dir:
                monkeypatch.setattr(
                    sys,
                    'argv',
                    ['cli.py', temp_path, output_dir]
                )

                result = main()

                assert result == 1
                captured = capsys.readouterr()
                assert "must have 'content' column" in captured.out
        finally:
            Path(temp_path).unlink()


class TestCLIIntegration:
    """Integration tests for full CLI workflow."""

    def test_basic_processing(self, monkeypatch):
        """Test basic document processing with sample CSV."""
        # Create sample CSV
        sample_data = pd.DataFrame({
            'uuid': ['doc-001', 'doc-002', 'doc-003'],
            'content': [
                'John Smith works at Microsoft Corp',
                'Mary Johnson met with Tim Lee at Google',
                'Alice @wonderland posted about Bob Chen'
            ],
            'created_at': ['2024-01-15', '2024-01-16', '2024-01-17'],
            'friendlyName': ['Daily Brief', 'Weekly Report', 'Social Post']
        })

        with tempfile.NamedTemporaryFile(mode='w', suffix='.csv', delete=False) as f:
            sample_data.to_csv(f.name, index=False)
            temp_csv = f.name

        try:
            with tempfile.TemporaryDirectory() as output_dir:
                monkeypatch.setattr(
                    sys,
                    'argv',
                    ['cli.py', temp_csv, output_dir]
                )

                result = main()

                assert result == 0

                # Check output files exist
                output_path = Path(output_dir)
                assert (output_path / 'ner_entities_summary.csv').exists()
                assert (output_path / 'ner_doc_entity_edges.csv').exists()
                assert (output_path / 'ner_top_person_instances.csv').exists()

                # Validate entity summary
                summary_df = pd.read_csv(output_path / 'ner_entities_summary.csv')
                assert 'entity_id' in summary_df.columns
                assert 'class' in summary_df.columns
                assert 'value' in summary_df.columns
                assert 'mentions' in summary_df.columns
                assert 'doc_count' in summary_df.columns
                assert len(summary_df) > 0

                # Validate edges
                edges_df = pd.read_csv(output_path / 'ner_doc_entity_edges.csv')
                assert 'uuid' in edges_df.columns
                assert 'entity_id' in edges_df.columns
                assert len(edges_df) > 0

                # Validate top instances
                instances_df = pd.read_csv(output_path / 'ner_top_person_instances.csv')
                assert 'entity_id' in instances_df.columns
                assert 'entity' in instances_df.columns
                assert 'class' in instances_df.columns

        finally:
            Path(temp_csv).unlink()

    def test_verbose_output(self, monkeypatch, capsys):
        """Test verbose mode shows progress information."""
        sample_data = pd.DataFrame({
            'uuid': ['doc-001'],
            'content': ['John Smith works at Microsoft']
        })

        with tempfile.NamedTemporaryFile(mode='w', suffix='.csv', delete=False) as f:
            sample_data.to_csv(f.name, index=False)
            temp_csv = f.name

        try:
            with tempfile.TemporaryDirectory() as output_dir:
                monkeypatch.setattr(
                    sys,
                    'argv',
                    ['cli.py', temp_csv, output_dir, '--verbose']
                )

                result = main()

                assert result == 0
                captured = capsys.readouterr()
                assert 'Reading' in captured.out
                assert 'Processing' in captured.out
                assert 'Extracted' in captured.out
                assert 'Complete!' in captured.out

        finally:
            Path(temp_csv).unlink()

    def test_custom_top_n(self, monkeypatch):
        """Test custom --top-n parameter."""
        sample_data = pd.DataFrame({
            'uuid': [f'doc-{i:03d}' for i in range(10)],
            'content': [
                f'Person {i} and Person {i+1} met'
                for i in range(10)
            ]
        })

        with tempfile.NamedTemporaryFile(mode='w', suffix='.csv', delete=False) as f:
            sample_data.to_csv(f.name, index=False)
            temp_csv = f.name

        try:
            with tempfile.TemporaryDirectory() as output_dir:
                monkeypatch.setattr(
                    sys,
                    'argv',
                    ['cli.py', temp_csv, output_dir, '--top-n', '5']
                )

                result = main()

                assert result == 0

                # Check that instances file respects top-n limit
                output_path = Path(output_dir)
                instances_df = pd.read_csv(
                    output_path / 'ner_top_person_instances.csv'
                )
                # Each entity may have multiple instances (up to 10 docs)
                # So we check unique entity_ids instead
                unique_entities = instances_df['entity_id'].nunique()
                assert unique_entities <= 5

        finally:
            Path(temp_csv).unlink()

    def test_custom_focus_classes(self, monkeypatch):
        """Test custom --focus-classes parameter."""
        sample_data = pd.DataFrame({
            'uuid': ['doc-001'],
            'content': ['John Smith works at Microsoft Corp']
        })

        with tempfile.NamedTemporaryFile(mode='w', suffix='.csv', delete=False) as f:
            sample_data.to_csv(f.name, index=False)
            temp_csv = f.name

        try:
            with tempfile.TemporaryDirectory() as output_dir:
                monkeypatch.setattr(
                    sys,
                    'argv',
                    ['cli.py', temp_csv, output_dir, '--focus-classes', 'PERSON']
                )

                result = main()

                assert result == 0

        finally:
            Path(temp_csv).unlink()

    def test_empty_content_handling(self, monkeypatch):
        """Test graceful handling of empty/NaN content."""
        sample_data = pd.DataFrame({
            'uuid': ['doc-001', 'doc-002', 'doc-003'],
            'content': ['John Smith', None, '']  # Mix of valid, NaN, empty
        })

        with tempfile.NamedTemporaryFile(mode='w', suffix='.csv', delete=False) as f:
            sample_data.to_csv(f.name, index=False)
            temp_csv = f.name

        try:
            with tempfile.TemporaryDirectory() as output_dir:
                monkeypatch.setattr(
                    sys,
                    'argv',
                    ['cli.py', temp_csv, output_dir]
                )

                result = main()

                # Should succeed without crashing
                assert result == 0

        finally:
            Path(temp_csv).unlink()

    def test_output_directory_creation(self, monkeypatch):
        """Test automatic output directory creation with parents."""
        sample_data = pd.DataFrame({
            'uuid': ['doc-001'],
            'content': ['John Smith']
        })

        with tempfile.NamedTemporaryFile(mode='w', suffix='.csv', delete=False) as f:
            sample_data.to_csv(f.name, index=False)
            temp_csv = f.name

        try:
            with tempfile.TemporaryDirectory() as base_dir:
                # Nested directory that doesn't exist
                output_dir = Path(base_dir) / 'nested' / 'output' / 'results'

                monkeypatch.setattr(
                    sys,
                    'argv',
                    ['cli.py', temp_csv, str(output_dir)]
                )

                result = main()

                assert result == 0
                assert output_dir.exists()
                assert (output_dir / 'ner_entities_summary.csv').exists()

        finally:
            Path(temp_csv).unlink()


class TestProgressReporting:
    """Test progress reporting functionality."""

    def test_progress_every_100_docs(self, monkeypatch, capsys):
        """Test progress is shown every 100 documents."""
        # Create 250 documents
        sample_data = pd.DataFrame({
            'uuid': [f'doc-{i:04d}' for i in range(250)],
            'content': [f'Person {i}' for i in range(250)]
        })

        with tempfile.NamedTemporaryFile(mode='w', suffix='.csv', delete=False) as f:
            sample_data.to_csv(f.name, index=False)
            temp_csv = f.name

        try:
            with tempfile.TemporaryDirectory() as output_dir:
                monkeypatch.setattr(
                    sys,
                    'argv',
                    ['cli.py', temp_csv, output_dir, '--verbose']
                )

                result = main()

                assert result == 0
                captured = capsys.readouterr()
                # Should show progress at 100 and 200
                assert 'Processed 100/' in captured.out
                assert 'Processed 200/' in captured.out

        finally:
            Path(temp_csv).unlink()


if __name__ == '__main__':
    pytest.main([__file__, '-v'])
