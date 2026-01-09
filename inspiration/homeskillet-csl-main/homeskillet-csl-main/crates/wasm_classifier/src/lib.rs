use wasm_bindgen::prelude::*;
use serde::{Serialize};

#[derive(Serialize)]
struct Classification { category: String, complexity: String }

/// Simple heuristic classifier that runs in WASM (browser/edge).
/// It mirrors the router categories used by the Rust orchestrator.
#[wasm_bindgen]
pub fn classify_task(text: &str) -> String {
    let lower = text.to_lowercase();
    let (category, complexity) = if lower.contains("summarize") || lower.contains("summary") {
        ("summary".to_string(), "simple".to_string())
    } else if lower.contains("extract") || lower.contains("list") {
        ("extraction".to_string(), "simple".to_string())
    } else if lower.contains("code") || lower.contains("function") || lower.contains("bug") {
        ("code".to_string(), "moderate".to_string())
    } else if lower.contains("design") || lower.contains("strategy") || lower.contains("reason") {
        ("reasoning".to_string(), "complex".to_string())
    } else {
        ("classification".to_string(), "simple".to_string())
    };
    serde_json::to_string(&Classification { category, complexity }).unwrap()
}
