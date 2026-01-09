//! Integration tests for WASM classifier

use wasm_bindgen_test::*;

wasm_bindgen_test_configure!(run_in_browser);

#[wasm_bindgen_test]
fn test_classify_summary_task() {
    let result = wasm_classifier::classify_task("Please summarize this document");
    let classification: serde_json::Value = serde_json::from_str(&result).unwrap();
    
    assert_eq!(classification["category"], "summary");
    assert_eq!(classification["complexity"], "simple");
    assert!(classification["confidence"].as_f64().unwrap() > 0.8);
}

#[wasm_bindgen_test]
fn test_classify_code_task() {
    let result = wasm_classifier::classify_task("Fix the bug in the authentication function");
    let classification: serde_json::Value = serde_json::from_str(&result).unwrap();
    
    assert_eq!(classification["category"], "code");
    assert_eq!(classification["complexity"], "moderate");
}

#[wasm_bindgen_test]
fn test_classify_complex_reasoning() {
    let result = wasm_classifier::classify_task("Design a strategy for scaling our microservices architecture");
    let classification: serde_json::Value = serde_json::from_str(&result).unwrap();
    
    assert_eq!(classification["category"], "reasoning");
    assert_eq!(classification["complexity"], "complex");
}

#[wasm_bindgen_test]
fn test_classify_with_confidence() {
    // Test various inputs and check confidence scores
    let test_cases = vec![
        ("summarize this text", "summary", 0.9),
        ("extract all email addresses", "extraction", 0.85),
        ("why did this happen?", "reasoning", 0.75),
        ("create a new component", "creative", 0.7),
        ("random text here", "classification", 0.5),
    ];
    
    for (input, expected_category, min_confidence) in test_cases {
        let result = wasm_classifier::classify_task(input);
        let classification: serde_json::Value = serde_json::from_str(&result).unwrap();
        
        assert_eq!(classification["category"], expected_category);
        assert!(
            classification["confidence"].as_f64().unwrap() >= min_confidence,
            "Confidence too low for '{}': expected >= {}, got {}",
            input, min_confidence, classification["confidence"]
        );
    }
}

#[wasm_bindgen_test]
fn test_get_version() {
    let version = wasm_classifier::get_version();
    assert_eq!(version, "0.1.0");
}

#[test]
fn test_wasm_build() {
    use std::path::Path;
    
    // Check that WASM build artifacts exist
    let pkg_dir = Path::new("crates/wasm_classifier/pkg");
    
    // Note: This test assumes the WASM has been built
    // In CI, you'd run `make build-wasm` before tests
    if pkg_dir.exists() {
        assert!(pkg_dir.join("wasm_classifier_bg.wasm").exists());
        assert!(pkg_dir.join("wasm_classifier.js").exists());
        assert!(pkg_dir.join("wasm_classifier.d.ts").exists());
    } else {
        eprintln!("WASM not built - run 'make build-wasm' to test");
    }
}