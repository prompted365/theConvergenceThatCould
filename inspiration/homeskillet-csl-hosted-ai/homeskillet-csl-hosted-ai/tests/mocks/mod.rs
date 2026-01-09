//! Mock implementations for London School TDD

use async_trait::async_trait;
use std::collections::HashMap;
use parking_lot::RwLock;
use anyhow::Result;

/// Mock WebSocket connection for testing
pub struct MockWebSocketConnection {
    pub messages: RwLock<Vec<String>>,
    pub connected: RwLock<bool>,
}

impl MockWebSocketConnection {
    pub fn new() -> Self {
        Self {
            messages: RwLock::new(Vec::new()),
            connected: RwLock::new(false),
        }
    }
    
    pub fn connect(&self) {
        *self.connected.write() = true;
    }
    
    pub fn disconnect(&self) {
        *self.connected.write() = false;
    }
    
    pub fn send(&self, msg: String) {
        if *self.connected.read() {
            self.messages.write().push(msg);
        }
    }
    
    pub fn received_messages(&self) -> Vec<String> {
        self.messages.read().clone()
    }
}

/// Mock GitHub API client
pub struct MockGitHubClient {
    pub device_codes: RwLock<HashMap<String, String>>,
    pub access_tokens: RwLock<HashMap<String, String>>,
    pub user_data: RwLock<HashMap<String, serde_json::Value>>,
}

impl MockGitHubClient {
    pub fn new() -> Self {
        Self {
            device_codes: RwLock::new(HashMap::new()),
            access_tokens: RwLock::new(HashMap::new()),
            user_data: RwLock::new(HashMap::new()),
        }
    }
    
    pub async fn start_device_flow(&self, client_id: &str) -> Result<(String, String)> {
        let device_code = format!("mock_device_{}", uuid::Uuid::new_v4());
        let user_code = "MOCK-CODE".to_string();
        
        self.device_codes.write().insert(device_code.clone(), client_id.to_string());
        
        Ok((device_code, user_code))
    }
    
    pub async fn poll_for_token(&self, device_code: &str) -> Result<Option<String>> {
        if self.device_codes.read().contains_key(device_code) {
            let token = format!("mock_token_{}", uuid::Uuid::new_v4());
            self.access_tokens.write().insert(token.clone(), device_code.to_string());
            Ok(Some(token))
        } else {
            Ok(None)
        }
    }
}

/// Mock QoQ manifest generator
pub struct MockQoQGenerator {
    pub manifest_data: RwLock<serde_json::Value>,
    pub generation_count: RwLock<usize>,
}

impl MockQoQGenerator {
    pub fn new() -> Self {
        let default_manifest = serde_json::json!({
            "version": "0.2.0",
            "repo": {"root": ".", "hash": "mock:abcd1234"},
            "tree": [
                {"id": "file:src/main.rs", "kind": "file", "size": 1024},
                {"id": "dir:tests", "kind": "dir"}
            ],
            "symbols": [
                {"id": "sym:src/main.rs#main", "file": "src/main.rs", "export": "main"}
            ],
            "flows": [
                {"from": "file:src/main.rs", "to": "tokio", "edge": "imports"}
            ],
            "contracts": [],
            "status": {"generatedAt": chrono::Utc::now().to_rfc3339()}
        });
        
        Self {
            manifest_data: RwLock::new(default_manifest),
            generation_count: RwLock::new(0),
        }
    }
    
    pub fn generate(&self) -> serde_json::Value {
        *self.generation_count.write() += 1;
        self.manifest_data.read().clone()
    }
    
    pub fn set_manifest(&self, data: serde_json::Value) {
        *self.manifest_data.write() = data;
    }
}

/// Mock HostedAI client
pub struct MockHostedAiClient {
    pub allocations: RwLock<HashMap<String, MockGpuAllocation>>,
    pub responses: RwLock<HashMap<String, String>>,
}

#[derive(Clone)]
pub struct MockGpuAllocation {
    pub id: String,
    pub tflops: u64,
    pub vram_mb: u64,
    pub active: bool,
}

impl MockHostedAiClient {
    pub fn new() -> Self {
        Self {
            allocations: RwLock::new(HashMap::new()),
            responses: RwLock::new(HashMap::new()),
        }
    }
    
    pub async fn allocate_gpu(&self, tflops: u64, vram_mb: u64) -> Result<String> {
        let id = format!("mock_gpu_{}", uuid::Uuid::new_v4());
        let allocation = MockGpuAllocation {
            id: id.clone(),
            tflops,
            vram_mb,
            active: true,
        };
        
        self.allocations.write().insert(id.clone(), allocation);
        Ok(id)
    }
    
    pub async fn inference(&self, allocation_id: &str, prompt: &str) -> Result<String> {
        if let Some(allocation) = self.allocations.read().get(allocation_id) {
            if allocation.active {
                let response = format!("Mock response for: {}", prompt);
                self.responses.write().insert(allocation_id.to_string(), response.clone());
                return Ok(response);
            }
        }
        anyhow::bail!("Invalid or inactive allocation")
    }
    
    pub async fn release(&self, allocation_id: &str) -> Result<()> {
        if let Some(mut allocations) = self.allocations.write().get_mut(allocation_id) {
            allocations.active = false;
            Ok(())
        } else {
            anyhow::bail!("Allocation not found")
        }
    }
}

/// Mock WASM classifier
pub struct MockWasmClassifier {
    pub classifications: RwLock<Vec<(String, serde_json::Value)>>,
}

impl MockWasmClassifier {
    pub fn new() -> Self {
        Self {
            classifications: RwLock::new(Vec::new()),
        }
    }
    
    pub fn classify(&self, text: &str) -> serde_json::Value {
        let result = serde_json::json!({
            "category": if text.contains("code") { "code" } else { "general" },
            "complexity": "moderate",
            "confidence": 0.85
        });
        
        self.classifications.write().push((text.to_string(), result.clone()));
        result
    }
}