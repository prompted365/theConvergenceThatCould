"""
Basic tests for the NER extraction module.
"""

from ner_engine.extraction import extract_entities, normalize_value


def test_normalize_value():
    """Test value normalization."""
    assert normalize_value("  hello  world  ") == "hello world"
    assert normalize_value("test") == "test"
    assert normalize_value("") == ""
    assert normalize_value("  ") == ""
    print("✓ normalize_value tests passed")


def test_url_extraction():
    """Test URL extraction."""
    text = "Visit https://example.com and http://test.org for more info."
    entities = extract_entities(text)
    urls = [e for e in entities if e[0] == "URL"]
    assert len(urls) == 2
    assert ("URL", "https://example.com") in urls
    assert ("URL", "http://test.org") in urls
    print("✓ URL extraction tests passed")


def test_email_extraction():
    """Test email extraction."""
    text = "Contact john@example.com or jane.doe@test-domain.co.uk"
    entities = extract_entities(text)
    emails = [e for e in entities if e[0] == "EMAIL"]
    assert len(emails) == 2
    assert ("EMAIL", "john@example.com") in emails
    assert ("EMAIL", "jane.doe@test-domain.co.uk") in emails
    print("✓ Email extraction tests passed")


def test_handle_extraction():
    """Test handle extraction."""
    text = "Follow @johnsmith and @jane_doe123 on Twitter. Email: user@example.com"
    entities = extract_entities(text)
    handles = [e for e in entities if e[0] == "HANDLE"]
    assert len(handles) == 2
    assert ("HANDLE", "@johnsmith") in handles
    assert ("HANDLE", "@jane_doe123") in handles
    # Ensure @ in email isn't treated as handle
    assert ("HANDLE", "@example") not in handles
    print("✓ Handle extraction tests passed")


def test_capitalized_sequences():
    """Test capitalized sequence extraction."""
    text = "John Smith works at Microsoft Corp. The Daily Brief is published weekly."
    entities = extract_entities(text)
    names = [e for e in entities if e[0] == "NAME_CAND"]

    # Should extract these
    assert ("NAME_CAND", "John Smith") in names
    assert ("NAME_CAND", "Microsoft Corp") in names

    # Should NOT extract "The Daily" or "Daily Brief" (filtered by STOP_SINGLE)
    name_values = [e[1] for e in names]
    assert "The Daily" not in name_values
    print("✓ Capitalized sequence tests passed")


def test_stop_single_filtering():
    """Test that STOP_SINGLE filtering works."""
    text = "The Report says Executive Brief Monthly Intelligence Daily."
    entities = extract_entities(text)
    names = [e for e in entities if e[0] == "NAME_CAND"]

    # None of these should be extracted (all stop words)
    name_values = [e[1] for e in names]
    assert "The Report" not in name_values
    assert "Executive Brief" not in name_values
    assert "Monthly Intelligence" not in name_values
    print("✓ STOP_SINGLE filtering tests passed")


def test_edge_cases():
    """Test edge cases."""
    # Empty text
    assert extract_entities("") == []

    # None input
    assert extract_entities(None) == []

    # Special characters
    text = "Test!!! @@@user ### https://test.com"
    entities = extract_entities(text)
    urls = [e for e in entities if e[0] == "URL"]
    assert len(urls) == 1

    # Only lowercase text
    text = "this is all lowercase text"
    entities = extract_entities(text)
    names = [e for e in entities if e[0] == "NAME_CAND"]
    assert len(names) == 0

    print("✓ Edge case tests passed")


def test_full_example():
    """Test full example from requirements."""
    text = """
    John Smith works at Microsoft Corp. Contact him at john@example.com
    or @johnsmith. Visit https://example.com for more info.
    """

    entities = extract_entities(text)

    # Verify we got all expected entities
    assert ("NAME_CAND", "John Smith") in entities
    assert ("NAME_CAND", "Microsoft Corp") in entities
    assert ("EMAIL", "john@example.com") in entities
    assert ("HANDLE", "@johnsmith") in entities
    assert ("URL", "https://example.com") in entities

    print("✓ Full example test passed")


def run_all_tests():
    """Run all tests."""
    print("\nRunning extraction module tests...\n")
    test_normalize_value()
    test_url_extraction()
    test_email_extraction()
    test_handle_extraction()
    test_capitalized_sequences()
    test_stop_single_filtering()
    test_edge_cases()
    test_full_example()
    print("\n✅ All tests passed!")


if __name__ == "__main__":
    run_all_tests()
