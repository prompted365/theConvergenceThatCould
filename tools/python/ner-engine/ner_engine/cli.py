"""
NER Engine Command-Line Interface

Processes CSV documents through the Named Entity Recognition pipeline
and exports results to structured CSV files.

Usage:
    python -m ner_engine.cli input.csv output_dir/

Input CSV Requirements:
    - Required columns: uuid, content
    - Optional columns: created_at, friendlyName, any metadata

Output Files:
    - ner_entities_summary.csv: Entity aggregation
    - ner_doc_entity_edges.csv: Document-entity relationships
    - ner_top_person_instances.csv: Evidence snippets

Examples:
    # Process documents with progress output
    python -m ner_engine.cli data.csv results/ --verbose

    # Extract top 100 entities
    python -m ner_engine.cli data.csv results/ --top-n 100
"""

import argparse
import sys
from pathlib import Path

try:
    import pandas as pd
except ImportError:
    print("Error: pandas is required. Install with: pip install pandas")
    sys.exit(1)

from ner_engine.graph import EntityGraph
from ner_engine.export import (
    export_entity_summary,
    export_doc_entity_edges,
    export_top_instances
)


def main():
    """Main CLI entry point."""
    parser = argparse.ArgumentParser(
        description='NER Engine: Extract and classify named entities from documents',
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  %(prog)s data.csv output/
  %(prog)s data.csv output/ --verbose
  %(prog)s data.csv output/ --top-n 50 --focus-classes PERSON ORG
        """
    )

    parser.add_argument(
        'input_csv',
        help='Input CSV with uuid and content columns'
    )

    parser.add_argument(
        'output_dir',
        help='Output directory for result CSVs'
    )

    parser.add_argument(
        '--top-n',
        type=int,
        default=25,
        help='Number of top entities to export (default: 25)'
    )

    parser.add_argument(
        '--focus-classes',
        nargs='+',
        default=['PERSON', 'ORG', 'HANDLE'],
        help='Entity classes to focus on for top instances (default: PERSON ORG HANDLE)'
    )

    parser.add_argument(
        '--verbose', '-v',
        action='store_true',
        help='Show progress'
    )

    args = parser.parse_args()

    # Validate input file
    input_path = Path(args.input_csv)
    if not input_path.exists():
        print(f"Error: Input file not found: {args.input_csv}")
        return 1

    # Create output directory
    output_dir = Path(args.output_dir)
    try:
        output_dir.mkdir(parents=True, exist_ok=True)
    except Exception as e:
        print(f"Error: Could not create output directory: {e}")
        return 1

    # Read input CSV
    if args.verbose:
        print(f"Reading {args.input_csv}...")

    try:
        df = pd.read_csv(args.input_csv)
    except Exception as e:
        print(f"Error reading CSV file: {e}")
        return 1

    # Validate required columns
    if 'uuid' not in df.columns:
        print("Error: Input CSV must have 'uuid' column")
        return 1

    if 'content' not in df.columns:
        print("Error: Input CSV must have 'content' column")
        return 1

    # Process documents
    if args.verbose:
        print(f"Processing {len(df)} documents...")

    graph = EntityGraph()
    documents = {}

    for idx, row in df.iterrows():
        uuid = row['uuid']
        content = row.get('content', '')

        # Handle NaN/empty content gracefully
        if pd.isna(content):
            content = ''
        else:
            content = str(content)

        # Build metadata dict from all other columns
        metadata = {}
        for col in df.columns:
            if col not in ['uuid', 'content']:
                value = row[col]
                if not pd.isna(value):
                    metadata[col] = value

        # Store document for context extraction
        documents[uuid] = {
            'content': content,
            **metadata
        }

        # Add to graph
        graph.add_document(uuid, content, metadata)

        # Progress reporting
        if args.verbose and (idx + 1) % 100 == 0:
            print(f"  Processed {idx + 1}/{len(df)} documents")

    # Final progress report
    if args.verbose:
        stats = graph.get_stats()
        print(f"\nExtracted {stats['total_entities']} unique entities")
        print(f"Total mentions: {stats['total_mentions']}")
        print(f"Created {stats['total_edges']} document-entity relationships")
        print(f"\nExporting results to {output_dir}/...")

    # Export results
    try:
        # Export entity summary
        summary_path = output_dir / 'ner_entities_summary.csv'
        export_entity_summary(graph, str(summary_path))
        if args.verbose:
            print(f"  ✓ {summary_path.name}")

        # Export edges
        edges_path = output_dir / 'ner_doc_entity_edges.csv'
        export_doc_entity_edges(graph, str(edges_path))
        if args.verbose:
            print(f"  ✓ {edges_path.name}")

        # Export top instances
        instances_path = output_dir / 'ner_top_person_instances.csv'
        export_top_instances(
            graph,
            documents,
            str(instances_path),
            top_n=args.top_n,
            focus_classes=set(args.focus_classes)
        )
        if args.verbose:
            print(f"  ✓ {instances_path.name}")

        print(f"\n✅ Complete! Results saved to {output_dir}/")
        return 0

    except Exception as e:
        print(f"\nError during export: {e}")
        import traceback
        traceback.print_exc()
        return 1


if __name__ == '__main__':
    sys.exit(main())
