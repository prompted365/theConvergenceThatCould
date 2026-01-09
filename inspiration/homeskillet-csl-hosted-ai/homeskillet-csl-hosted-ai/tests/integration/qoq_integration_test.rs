//! Integration tests for QoQ manifest system

use std::path::Path;
use std::process::Command;
use serde_json::Value;

#[test]
fn test_qoq_manifest_generation() {
    // Run the QoQ generation script
    let output = Command::new("python")
        .arg("scripts/qoq_emit.py")
        .output()
        .expect("Failed to run qoq_emit.py");
    
    assert!(output.status.success(), "QoQ generation failed: {}", 
        String::from_utf8_lossy(&output.stderr));
    
    // Check the manifest was created
    let manifest_path = Path::new("qoq.manifest.json");
    assert!(manifest_path.exists(), "Manifest file not created");
    
    // Parse and validate the manifest
    let manifest_content = std::fs::read_to_string(manifest_path)
        .expect("Failed to read manifest");
    let manifest: Value = serde_json::from_str(&manifest_content)
        .expect("Failed to parse manifest JSON");
    
    // Validate required fields
    assert_eq!(manifest["version"].as_str().unwrap(), "0.2.0");
    assert!(manifest["repo"].is_object());
    assert!(manifest["tree"].is_array());
    assert!(manifest["symbols"].is_array());
    assert!(manifest["flows"].is_array());
    assert!(manifest["status"].is_object());
    
    // Check that we have some content
    let tree = manifest["tree"].as_array().unwrap();
    assert!(!tree.is_empty(), "Tree should not be empty");
    
    let symbols = manifest["symbols"].as_array().unwrap();
    assert!(!symbols.is_empty(), "Symbols should not be empty");
}

#[test]
fn test_qoq_symbol_extraction() {
    // Create a test file with known symbols
    let test_dir = tempfile::tempdir().unwrap();
    let test_file = test_dir.path().join("test.rs");
    
    std::fs::write(&test_file, r#"
pub fn test_function() {
    println!("Hello");
}

pub struct TestStruct {
    field: String,
}
"#).unwrap();
    
    // Run QoQ on the test directory
    let output = Command::new("python")
        .arg("scripts/qoq_emit.py")
        .arg(test_dir.path())
        .output()
        .expect("Failed to run qoq_emit.py");
    
    assert!(output.status.success());
    
    // Read the generated manifest
    let manifest_path = test_dir.path().join("qoq.manifest.json");
    let manifest_content = std::fs::read_to_string(manifest_path)
        .expect("Failed to read manifest");
    let manifest: Value = serde_json::from_str(&manifest_content)
        .expect("Failed to parse manifest");
    
    // Check that our symbols were extracted
    let symbols = manifest["symbols"].as_array().unwrap();
    let symbol_names: Vec<&str> = symbols.iter()
        .filter_map(|s| s["export"].as_str())
        .collect();
    
    assert!(symbol_names.contains(&"test_function"));
    assert!(symbol_names.contains(&"TestStruct"));
}

#[test]
fn test_pre_commit_hook() {
    use std::os::unix::fs::PermissionsExt;
    
    // Check that pre-commit config exists
    let pre_commit_config = Path::new(".pre-commit-config.yaml");
    assert!(pre_commit_config.exists(), "Pre-commit config missing");
    
    // Check that QoQ script is executable
    let qoq_script = Path::new("scripts/qoq_emit.py");
    assert!(qoq_script.exists(), "QoQ script missing");
    
    let metadata = std::fs::metadata(qoq_script).unwrap();
    let permissions = metadata.permissions();
    assert!(permissions.mode() & 0o111 != 0, "QoQ script not executable");
}