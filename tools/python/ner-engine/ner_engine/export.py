"""
Boris NER CSV Export Utilities.

Exports entity graphs to CSV formats:
- Entity summary: entity_id, class, value, mentions, doc_count
- Doc-entity edges: uuid, entity_id, class, value
- Top instances: Evidence rows with snippets showing entity context
"""

import re
from typing import Dict, List, Set, Optional
import pandas as pd
from .graph import EntityGraph


def get_snippet(text: str, phrase: str, window: int = 90) -> str:
    """
    Extract context snippet around a phrase occurrence.

    Finds phrase in text (with case-insensitive fallback) and extracts
    window characters before and after the match. Cleans up whitespace
    and replaces newlines with spaces.

    Args:
        text: Full text to search in
        phrase: Phrase to find
        window: Number of characters to include before/after (default: 90)

    Returns:
        Context snippet with ellipsis if truncated

    Example:
        >>> text = "The quick brown fox jumps over the lazy dog"
        >>> get_snippet(text, "fox", window=10)
        '...brown fox jumps...'
    """
    if not text or not phrase:
        return ""

    # Try exact match first
    pos = text.find(phrase)
    phrase_len = len(phrase)

    # Fallback to case-insensitive match
    if pos == -1:
        match = re.search(re.escape(phrase), text, re.IGNORECASE)
        if match:
            pos = match.start()
            phrase_len = len(match.group())
        else:
            # Phrase not found - return truncated beginning
            snippet = text[:window * 2]
            snippet = re.sub(r'\s+', ' ', snippet)
            return snippet.strip() + "..." if len(text) > window * 2 else snippet.strip()

    # Extract window around match
    start = max(0, pos - window)
    end = min(len(text), pos + phrase_len + window)

    snippet = text[start:end]

    # Clean up whitespace
    snippet = re.sub(r'\n', ' ', snippet)
    snippet = re.sub(r'\s+', ' ', snippet)
    snippet = snippet.strip()

    # Add ellipsis if truncated
    prefix = "..." if start > 0 else ""
    suffix = "..." if end < len(text) else ""

    return prefix + snippet + suffix


def export_entity_summary(graph: EntityGraph, output_path: str) -> None:
    """
    Export entity summary to CSV.

    Creates CSV with columns: entity_id, class, value, mentions, doc_count
    Sorted by mentions descending (most mentioned entities first).

    Args:
        graph: EntityGraph instance with processed documents
        output_path: Path to write CSV file

    Example:
        >>> graph = EntityGraph()
        >>> graph.add_document("doc-1", "John Smith works at Microsoft")
        >>> export_entity_summary(graph, "entities.csv")
    """
    # Get entity summary from graph
    entities = graph.get_entity_summary()

    if not entities:
        # Create empty CSV with correct columns
        df = pd.DataFrame(columns=["entity_id", "class", "value", "mentions", "doc_count"])
        df.to_csv(output_path, index=False)
        return

    # Convert to DataFrame and sort by mentions
    df = pd.DataFrame(entities)
    df = df.sort_values("mentions", ascending=False)

    # Ensure correct column order
    df = df[["entity_id", "class", "value", "mentions", "doc_count"]]

    # Write to CSV
    df.to_csv(output_path, index=False)


def export_doc_entity_edges(graph: EntityGraph, output_path: str) -> None:
    """
    Export document-entity edges to CSV.

    Creates CSV with columns: uuid, entity_id, class, value
    Preserves insertion order from graph.

    Args:
        graph: EntityGraph instance with processed documents
        output_path: Path to write CSV file

    Example:
        >>> graph = EntityGraph()
        >>> graph.add_document("doc-1", "John Smith works at Microsoft")
        >>> export_doc_entity_edges(graph, "edges.csv")
    """
    # Get edges from graph
    edges = graph.get_edges()

    if not edges:
        # Create empty CSV with correct columns
        df = pd.DataFrame(columns=["uuid", "entity_id", "class", "value"])
        df.to_csv(output_path, index=False)
        return

    # Convert to DataFrame
    df = pd.DataFrame(edges)

    # Ensure correct column order
    df = df[["uuid", "entity_id", "class", "value"]]

    # Write to CSV
    df.to_csv(output_path, index=False)


def export_top_instances(
    graph: EntityGraph,
    documents: Dict[str, Dict],
    output_path: str,
    top_n: int = 25,
    focus_classes: Optional[Set[str]] = None
) -> None:
    """
    Export top entity instances with evidence snippets.

    Creates CSV showing where top entities appear in documents.
    For each top entity (by mention count), finds up to 10 documents
    and extracts context snippets.

    CSV columns: entity_id, entity, class, uuid, created_at, friendlyName, snippet

    Args:
        graph: EntityGraph instance with processed documents
        documents: Dict mapping uuid -> {content, created_at, friendlyName, ...}
        output_path: Path to write CSV file
        top_n: Number of top entities to include (default: 25)
        focus_classes: Set of entity classes to include (default: PERSON, ORG, HANDLE)

    Example:
        >>> graph = EntityGraph()
        >>> documents = {
        ...     "doc-1": {
        ...         "content": "John Smith works at Microsoft Corp.",
        ...         "created_at": "2024-01-15",
        ...         "friendlyName": "Daily Brief"
        ...     }
        ... }
        >>> graph.add_document("doc-1", documents["doc-1"]["content"])
        >>> export_top_instances(graph, documents, "top_instances.csv", top_n=10)
    """
    # Default focus classes
    if focus_classes is None:
        focus_classes = {"PERSON", "ORG", "HANDLE"}

    # Get entities filtered by class
    all_entities = graph.get_entity_summary()
    filtered_entities = [
        e for e in all_entities
        if e['class'] in focus_classes
    ]

    if not filtered_entities:
        # Create empty CSV with correct columns
        df = pd.DataFrame(columns=[
            "entity_id", "entity", "class", "uuid",
            "created_at", "friendlyName", "snippet"
        ])
        df.to_csv(output_path, index=False)
        return

    # Sort by mentions and take top N
    top_entities = sorted(
        filtered_entities,
        key=lambda x: x['mentions'],
        reverse=True
    )[:top_n]

    # Build instances list
    instances = []

    for entity in top_entities:
        entity_id = entity['entity_id']
        entity_value = entity['value']
        entity_class = entity['class']

        # Find documents containing this entity (up to 10)
        doc_uuids = graph.get_entity_documents(entity_id)

        for uuid in list(doc_uuids)[:10]:
            # Skip if document not in provided documents dict
            if uuid not in documents:
                continue

            doc_data = documents[uuid]

            # Extract content and metadata
            content = doc_data.get('content', '')
            created_at = doc_data.get('created_at', '')
            friendly_name = doc_data.get('friendlyName', '')

            # Get snippet showing entity in context
            snippet = get_snippet(content, entity_value, window=90)

            # Build instance record
            instances.append({
                'entity_id': entity_id,
                'entity': entity_value,
                'class': entity_class,
                'uuid': uuid,
                'created_at': created_at,
                'friendlyName': friendly_name[:140] if friendly_name else '',
                'snippet': snippet[:260] if snippet else ''
            })

    # Convert to DataFrame and write CSV
    df = pd.DataFrame(instances)

    # Ensure correct column order
    df = df[[
        'entity_id', 'entity', 'class', 'uuid',
        'created_at', 'friendlyName', 'snippet'
    ]]

    df.to_csv(output_path, index=False)
