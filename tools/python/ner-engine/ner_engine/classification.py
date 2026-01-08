"""
Boris NER Classification Engine.

Provides heuristic-based classification of NAME_CAND entities into:
- PERSON: Individual names
- ORG: Organizations, agencies, companies
- PLACE: Geographic locations
- CONCEPT: Abstract concepts, categories, metadata
- NAME: Default/unclassified

Classification uses extensible hint lists for domain adaptation.
"""

from typing import List

# Extensible hint lists - add domain-specific terms as needed

ORG_HINTS = {
    "LLC", "Inc", "INC", "Ltd", "LTD", "Corp", "CORP", "Corporation",
    "Company", "Co", "AI", "System", "Systems", "Show",
    "University", "Dept", "Department", "Agency",
    "Center", "Centers", "Foundation", "Institute",
    "Labs", "Lab", "Network", "Committee",
    "Court", "FBI", "DOJ", "SEC", "IRS", "CIA", "UN", "NATO"
}

PLACE_HINTS = {
    "Indiana", "Indianapolis", "Lafayette", "Anaheim",
    "California", "Venezuela", "Scottsdale", "Illinois",
    "Danville", "USA", "United", "States"
}

META_END = {
    "Score", "Activity", "Action", "Value", "Edition",
    "Energy", "Report", "Brief", "Intelligence", "Version",
    "Model", "Summary", "Tuning", "Year"
}


def normalize_for_classification(value: str) -> List[str]:
    """
    Normalize a value for classification analysis.

    Removes possessives ('s, 's) and splits into words.

    Args:
        value: The entity value to normalize

    Returns:
        List of normalized words

    Example:
        >>> normalize_for_classification("John's Company")
        ['John', 'Company']
    """
    # Remove possessives
    normalized = value.replace("'s", "").replace("'s", "")
    # Split on whitespace
    words = normalized.split()
    return words


def is_titlecase_pattern(word: str) -> bool:
    """
    Check if a word matches the titlecase pattern for person names.

    A word is considered titlecase if:
    - First character is uppercase, rest are lowercase
    - OR: All uppercase and length <= 3 (e.g., "T", "JR", "III")

    Args:
        word: The word to check

    Returns:
        True if word matches titlecase pattern

    Example:
        >>> is_titlecase_pattern("John")
        True
        >>> is_titlecase_pattern("T")
        True
        >>> is_titlecase_pattern("JOHN")
        False
    """
    if not word:
        return False

    # Check for short all-uppercase (initials, suffixes)
    if word.isupper() and len(word) <= 3:
        return True

    # Check for standard titlecase (First letter upper, rest lower)
    if len(word) == 1:
        return word.isupper()

    return word[0].isupper() and word[1:].islower()


def classify_name_cand(value: str) -> str:
    """
    Classify a NAME_CAND entity using heuristic rules.

    Classification logic (in order):
    1. Normalize: Remove possessives, split into words
    2. Empty check: If no words, return "NAME"
    3. PLACE check: If any word in PLACE_HINTS → "PLACE"
    4. META check: If last word in META_END → "CONCEPT"
    5. ORG check: If any word in ORG_HINTS OR all words uppercase → "ORG"
    6. PERSON heuristic: If 2-3 words, all titlecase pattern → "PERSON"
    7. Default: return "NAME"

    Args:
        value: The entity value to classify

    Returns:
        Classification label: "PERSON", "ORG", "PLACE", "CONCEPT", or "NAME"

    Example:
        >>> classify_name_cand("John Smith")
        'PERSON'
        >>> classify_name_cand("Microsoft Corp")
        'ORG'
        >>> classify_name_cand("California")
        'PLACE'
        >>> classify_name_cand("Intelligence Report")
        'CONCEPT'
        >>> classify_name_cand("NASA")
        'ORG'
    """
    # Step 1: Normalize
    words = normalize_for_classification(value)

    # Step 2: Empty check
    if not words:
        return "NAME"

    # Step 3: PLACE check - any word in PLACE_HINTS
    for word in words:
        if word in PLACE_HINTS:
            return "PLACE"

    # Step 4: META check - last word in META_END (before ORG check for specificity)
    if words[-1] in META_END:
        return "CONCEPT"

    # Step 5: ORG check - any word in ORG_HINTS OR all words uppercase
    for word in words:
        if word in ORG_HINTS:
            return "ORG"

    # Check if all words are uppercase (acronyms, org abbreviations)
    if all(word.isupper() for word in words):
        return "ORG"

    # Step 6: PERSON heuristic - 2-3 words, all titlecase pattern
    if 2 <= len(words) <= 3:
        if all(is_titlecase_pattern(word) for word in words):
            return "PERSON"

    # Step 7: Default
    return "NAME"
