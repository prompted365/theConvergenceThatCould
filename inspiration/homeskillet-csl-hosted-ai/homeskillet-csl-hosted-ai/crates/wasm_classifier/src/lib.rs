use wasm_bindgen::prelude::*;
use serde::{Serialize, Deserialize};

#[derive(Serialize, Deserialize, Debug)]
struct Classification {
    category: String,
    complexity: String,
    confidence: f32,
}

/// Simple heuristic classifier that runs in WASM (browser/edge).
/// It mirrors the router categories used by the Rust orchestrator.
#[wasm_bindgen]
pub fn classify_task(text: &str) -> String {
    let lower = text.to_lowercase();
    
    // More sophisticated classification with confidence scores
    let (category, complexity, confidence) = if lower.contains("summarize") || lower.contains("summary") || lower.contains("tldr") {
        ("summary", "simple", 0.9)
    } else if lower.contains("extract") || lower.contains("list") || lower.contains("find all") {
        ("extraction", "simple", 0.85)
    } else if lower.contains("classify") || lower.contains("categorize") || lower.contains("what type") {
        ("classification", "simple", 0.85)
    } else if lower.contains("code") || lower.contains("function") || lower.contains("implement") || lower.contains("bug") || lower.contains("fix") {
        if lower.contains("complex") || lower.contains("architecture") || lower.contains("design pattern") {
            ("code", "complex", 0.8)
        } else {
            ("code", "moderate", 0.85)
        }
    } else if lower.contains("design") || lower.contains("strategy") || lower.contains("plan") || lower.contains("architect") {
        ("reasoning", "complex", 0.8)
    } else if lower.contains("reason") || lower.contains("why") || lower.contains("explain") || lower.contains("analyze") {
        ("reasoning", "moderate", 0.75)
    } else if lower.contains("create") || lower.contains("write") || lower.contains("generate") {
        ("creative", "moderate", 0.7)
    } else {
        // Default fallback
        ("classification", "simple", 0.5)
    };
    
    let result = Classification {
        category: category.to_string(),
        complexity: complexity.to_string(),
        confidence,
    };
    
    serde_json::to_string(&result).unwrap_or_else(|_| {
        r#"{"category":"classification","complexity":"simple","confidence":0.0}"#.to_string()
    })
}

/// Get version information for the WASM module
#[wasm_bindgen]
pub fn get_version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}

/// Initialize the WASM module (called once on load)
#[wasm_bindgen(start)]
pub fn init() {
    // Set panic hook for better error messages in browser console
    #[cfg(feature = "console_error_panic_hook")]
    console_error_panic_hook::set_once();
}

#[cfg(test)]
mod tests {
    use super::*;
    
    #[test]
    fn test_classify_summary() {
        let result = classify_task("Please summarize this document");
        assert!(result.contains("summary"));
        assert!(result.contains("simple"));
    }
    
    #[test]
    fn test_classify_code() {
        let result = classify_task("Fix the bug in this function");
        assert!(result.contains("code"));
    }
    
    #[test]
    fn test_classify_reasoning() {
        let result = classify_task("Design a strategy for scaling the system");
        assert!(result.contains("reasoning"));
        assert!(result.contains("complex"));
    }
}
