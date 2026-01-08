"""
Comprehensive tests for the Boris NER Classification Engine.

Tests all classification types, edge cases, and helper functions.
"""

import sys
from pathlib import Path

# Add parent directory to path for imports
sys.path.insert(0, str(Path(__file__).parent.parent))

from ner_engine.classification import (
    classify_name_cand,
    normalize_for_classification,
    is_titlecase_pattern,
    ORG_HINTS,
    PLACE_HINTS,
    META_END
)


def test_normalize_for_classification():
    """Test normalization of values for classification."""
    # Basic normalization
    assert normalize_for_classification("John Smith") == ["John", "Smith"]
    assert normalize_for_classification("Single") == ["Single"]

    # Possessive removal
    assert normalize_for_classification("John's Company") == ["John", "Company"]
    assert normalize_for_classification("Microsoft's") == ["Microsoft"]
    assert normalize_for_classification("James's Office") == ["James", "Office"]

    # Multiple spaces
    assert normalize_for_classification("John  Smith") == ["John", "Smith"]

    # Empty string
    assert normalize_for_classification("") == []

    # Whitespace only
    assert normalize_for_classification("   ") == []

    print("✅ test_normalize_for_classification passed")


def test_is_titlecase_pattern():
    """Test titlecase pattern detection for person names."""
    # Standard titlecase
    assert is_titlecase_pattern("John") == True
    assert is_titlecase_pattern("Mary") == True
    assert is_titlecase_pattern("Smith") == True

    # Short uppercase (initials, suffixes)
    assert is_titlecase_pattern("T") == True
    assert is_titlecase_pattern("JR") == True
    assert is_titlecase_pattern("III") == True
    assert is_titlecase_pattern("S") == True

    # Not titlecase
    assert is_titlecase_pattern("JOHN") == False  # All caps, length > 3
    assert is_titlecase_pattern("NASA") == False  # All caps, length > 3
    assert is_titlecase_pattern("john") == False  # All lowercase
    assert is_titlecase_pattern("jOHN") == False  # Wrong case

    # Edge cases
    assert is_titlecase_pattern("") == False
    assert is_titlecase_pattern("A") == True

    print("✅ test_is_titlecase_pattern passed")


def test_classify_person():
    """Test classification of PERSON entities."""
    # Standard 2-word names
    assert classify_name_cand("John Smith") == "PERSON"
    assert classify_name_cand("Mary Jane") == "PERSON"
    assert classify_name_cand("Bob Jones") == "PERSON"

    # 3-word names
    assert classify_name_cand("Mary Jane Doe") == "PERSON"
    assert classify_name_cand("John Paul Jones") == "PERSON"

    # Names with initials
    assert classify_name_cand("Tim S") == "PERSON"
    assert classify_name_cand("J Smith") == "PERSON"
    assert classify_name_cand("John T Smith") == "PERSON"

    # Single word should not be PERSON (default to NAME)
    assert classify_name_cand("John") == "NAME"

    # More than 3 words should not be PERSON
    assert classify_name_cand("John Paul George Ringo") == "NAME"

    # Mixed case should not be PERSON
    assert classify_name_cand("John SMITH") == "NAME"

    print("✅ test_classify_person passed")


def test_classify_org():
    """Test classification of ORG entities."""
    # Organizations with hints
    assert classify_name_cand("Microsoft Corp") == "ORG"
    assert classify_name_cand("Acme Inc") == "ORG"
    assert classify_name_cand("Tech Company") == "ORG"
    assert classify_name_cand("University Labs") == "ORG"
    assert classify_name_cand("Research Institute") == "ORG"
    assert classify_name_cand("AI Systems") == "ORG"

    # All-caps (acronyms)
    assert classify_name_cand("NASA") == "ORG"
    assert classify_name_cand("FBI") == "ORG"
    assert classify_name_cand("CIA") == "ORG"
    assert classify_name_cand("IBM") == "ORG"

    # Government agencies
    assert classify_name_cand("DOJ") == "ORG"
    assert classify_name_cand("SEC") == "ORG"

    # Mixed with ORG hints
    assert classify_name_cand("Johnson & Co") == "ORG"

    print("✅ test_classify_org passed")


def test_classify_place():
    """Test classification of PLACE entities."""
    # US states and cities
    assert classify_name_cand("California") == "PLACE"
    assert classify_name_cand("Indiana") == "PLACE"
    assert classify_name_cand("Indianapolis") == "PLACE"
    assert classify_name_cand("Lafayette") == "PLACE"
    assert classify_name_cand("Anaheim") == "PLACE"

    # Multi-word places
    assert classify_name_cand("United States") == "PLACE"

    # Countries
    assert classify_name_cand("Venezuela") == "PLACE"

    # Place hints take precedence
    assert classify_name_cand("California Tech") == "PLACE"  # PLACE before ORG

    print("✅ test_classify_place passed")


def test_classify_concept():
    """Test classification of CONCEPT entities."""
    # Metadata endings
    assert classify_name_cand("Intelligence Report") == "CONCEPT"
    assert classify_name_cand("Energy Score") == "CONCEPT"
    assert classify_name_cand("Activity Summary") == "CONCEPT"
    assert classify_name_cand("Data Version") == "CONCEPT"
    assert classify_name_cand("Performance Brief") == "CONCEPT"

    # Single word concepts
    assert classify_name_cand("Report") == "CONCEPT"
    assert classify_name_cand("Score") == "CONCEPT"
    assert classify_name_cand("Model") == "CONCEPT"

    # Multi-word concepts
    assert classify_name_cand("Advanced Energy") == "CONCEPT"
    assert classify_name_cand("New Edition") == "CONCEPT"

    print("✅ test_classify_concept passed")


def test_classify_default_name():
    """Test classification of default NAME entities."""
    # Single words (not in any hint list)
    assert classify_name_cand("Something") == "NAME"
    assert classify_name_cand("Random") == "NAME"

    # Mixed case that doesn't match patterns
    assert classify_name_cand("someThingCamelCase") == "NAME"

    # Numbers
    assert classify_name_cand("12345") == "NAME"

    # Empty after normalization
    assert classify_name_cand("") == "NAME"

    # Special characters only
    assert classify_name_cand("!!!") == "NAME"

    print("✅ test_classify_default_name passed")


def test_edge_cases():
    """Test edge cases and boundary conditions."""
    # Empty string
    assert classify_name_cand("") == "NAME"

    # Whitespace only
    assert classify_name_cand("   ") == "NAME"

    # Possessives
    assert classify_name_cand("John's") == "NAME"  # Single word after normalization
    assert classify_name_cand("Microsoft's Corp") == "ORG"  # ORG hint remains

    # Numbers mixed with words
    assert classify_name_cand("Boeing 747") == "NAME"

    # Punctuation (note: "Smith," is still titlecase pattern, so this is PERSON)
    assert classify_name_cand("Smith John") == "PERSON"  # Standard 2-word name

    # Very long names
    assert classify_name_cand("One Two Three Four Five") == "NAME"

    print("✅ test_edge_cases passed")


def test_precedence_order():
    """Test that classification precedence works correctly."""
    # PLACE before META
    assert classify_name_cand("California Score") == "PLACE"  # PLACE hint wins

    # PLACE before ORG
    assert classify_name_cand("California Systems") == "PLACE"  # PLACE hint wins

    # META before ORG
    assert classify_name_cand("Intelligence Report") == "CONCEPT"  # META_END wins over ORG

    # ORG before PERSON
    assert classify_name_cand("John Corp") == "ORG"  # ORG hint wins

    # ORG (all caps) before PERSON
    assert classify_name_cand("JOHN SMITH") == "ORG"  # All caps = ORG

    # CONCEPT before PERSON
    assert classify_name_cand("John Report") == "CONCEPT"  # META_END wins

    print("✅ test_precedence_order passed")


def test_extensibility():
    """Test that hint lists are extensible."""
    # Add custom ORG hint
    ORG_HINTS.add("Anthropic")
    assert classify_name_cand("Anthropic AI") == "ORG"

    # Add custom PLACE hint
    PLACE_HINTS.add("Mars")
    assert classify_name_cand("Mars Colony") == "PLACE"

    # Add custom META hint
    META_END.add("Dashboard")
    assert classify_name_cand("Analytics Dashboard") == "CONCEPT"

    # Clean up
    ORG_HINTS.discard("Anthropic")
    PLACE_HINTS.discard("Mars")
    META_END.discard("Dashboard")

    print("✅ test_extensibility passed")


def test_real_world_examples():
    """Test with real-world entity examples."""
    # People
    assert classify_name_cand("Donald Trump") == "PERSON"
    assert classify_name_cand("Elon Musk") == "PERSON"
    assert classify_name_cand("Taylor Swift") == "PERSON"

    # Organizations
    assert classify_name_cand("OpenAI") == "NAME"  # Not in hints, single word
    assert classify_name_cand("Microsoft Corporation") == "ORG"
    assert classify_name_cand("Stanford University") == "ORG"

    # Places
    # Note: "New York" not in PLACE_HINTS, classified as PERSON (2 titlecase words)
    assert classify_name_cand("Indianapolis Indiana") == "PLACE"
    assert classify_name_cand("California") == "PLACE"

    # Concepts
    assert classify_name_cand("Climate Report") == "CONCEPT"
    assert classify_name_cand("AI Model") == "CONCEPT"

    print("✅ test_real_world_examples passed")


def run_all_tests():
    """Run all classification tests."""
    print("\n" + "="*60)
    print("Running Boris NER Classification Engine Tests")
    print("="*60 + "\n")

    test_normalize_for_classification()
    test_is_titlecase_pattern()
    test_classify_person()
    test_classify_org()
    test_classify_place()
    test_classify_concept()
    test_classify_default_name()
    test_edge_cases()
    test_precedence_order()
    test_extensibility()
    test_real_world_examples()

    print("\n" + "="*60)
    print("✅ All classification tests passed!")
    print("="*60 + "\n")


if __name__ == "__main__":
    run_all_tests()
