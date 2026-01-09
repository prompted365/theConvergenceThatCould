"""
Core entity extraction module for Boris NER Engine.

Provides deterministic, regex-based entity extraction without classification.
Extracts URLs, emails, handles, and capitalized sequences from text.
"""

import re
from typing import List, Tuple


# Common words to filter out from capitalized sequences
STOP_SINGLE = {
    "The", "A", "An", "And", "Or", "But", "If", "Then", "Else",
    "This", "That", "These", "Those", "It", "Its", "I", "We", "You", "He", "She", "They",
    "Daily", "Weekly", "Monthly", "Report", "Brief", "Intelligence",
    "Version", "Model", "Executive",
    "February", "March", "April", "May", "June", "July", "August",
    "September", "October", "November", "December",
    "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun",
    "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday",
    "Section", "Part", "Phase", "Table", "Figure", "Source", "Notes",
    "Insight", "Insights"
}


def normalize_value(v: str) -> str:
    """
    Normalize a string value by stripping whitespace and collapsing spaces.

    Args:
        v: String value to normalize

    Returns:
        Normalized string with leading/trailing whitespace removed
        and multiple spaces collapsed to single space
    """
    if not v:
        return ""
    # Strip leading/trailing whitespace and collapse multiple spaces
    return re.sub(r'\s+', ' ', v.strip())


def extract_entities(text: str) -> List[Tuple[str, str]]:
    """
    Extract entities from text using regex patterns.

    Extracts:
    - URLs (https?://...)
    - Emails (user@domain.com)
    - Handles (@username)
    - Capitalized sequences (potential names/organizations)

    Args:
        text: Input text to extract entities from

    Returns:
        List of (entity_type, value) tuples where entity_type is one of:
        - "URL"
        - "EMAIL"
        - "HANDLE"
        - "NAME_CAND" (name candidate for later classification)
    """
    if not text or not isinstance(text, str):
        return []

    entities = []

    # Extract URLs
    url_pattern = r'https?://[^\s)>\]]+'
    for match in re.finditer(url_pattern, text):
        entities.append(("URL", normalize_value(match.group(0))))

    # Extract emails
    email_pattern = r'[\w\.-]+@[\w\.-]+\.\w+'
    for match in re.finditer(email_pattern, text):
        entities.append(("EMAIL", normalize_value(match.group(0))))

    # Extract handles (Twitter-style @username)
    # Ensure @ is not preceded by a word character
    handle_pattern = r'(?<!\w)@([A-Za-z0-9_]{2,})'
    for match in re.finditer(handle_pattern, text):
        # Store with @ prefix
        entities.append(("HANDLE", "@" + match.group(1)))

    # Extract capitalized sequences (2-4 tokens)
    # Token pattern: capitalized word or acronym, optionally followed by 's
    token_pattern = r"(?:[A-Z][a-z]+|[A-Z]{2,})(?:['']s)?"

    # Find sequences of 2-4 consecutive capitalized tokens
    # Use word boundaries to ensure we don't match mid-word
    sequence_pattern = rf'\b({token_pattern}(?:\s+{token_pattern}){{1,3}})\b'

    for match in re.finditer(sequence_pattern, text):
        sequence = match.group(1)
        tokens = sequence.split()

        # Filter out sequences where ALL tokens are in STOP_SINGLE
        if not all(token in STOP_SINGLE for token in tokens):
            entities.append(("NAME_CAND", normalize_value(sequence)))

    return entities
