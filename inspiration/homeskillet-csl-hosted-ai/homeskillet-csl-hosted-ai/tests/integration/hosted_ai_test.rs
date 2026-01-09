//! Integration tests for HostedAI connector

use orchestrator::hosted_ai::{HostedAiConfig, HostedAiConnector};

#[tokio::test]
async fn test_hosted_ai_gpu_allocation() {
    let config = HostedAiConfig {
        base_url: "https://api.test.hosted-ai.com".to_string(),
        api_key: "test-key-12345".to_string(),
        pool: "test-pool".to_string(),
        overcommit: true,
    };
    
    let connector = HostedAiConnector::new(config);
    
    // Request GPU allocation
    let allocation_id = connector.request_vgpu(50, 4096).await
        .expect("Failed to allocate GPU");
    
    assert!(!allocation_id.is_empty());
    
    // Check allocation exists
    let allocation = connector.get_allocation(&allocation_id);
    assert!(allocation.is_some());
    
    // List allocations
    let allocations = connector.list_allocations();
    assert_eq!(allocations.len(), 1);
    assert!(allocations.contains(&allocation_id));
    
    // Release allocation
    connector.release(&allocation_id).await
        .expect("Failed to release GPU");
    
    // Verify released
    assert!(connector.get_allocation(&allocation_id).is_none());
}

#[tokio::test]
async fn test_hosted_ai_inference() {
    let config = HostedAiConfig {
        base_url: "https://api.test.hosted-ai.com".to_string(),
        api_key: "test-key-12345".to_string(),
        pool: "inference-pool".to_string(),
        overcommit: false,
    };
    
    let connector = HostedAiConnector::new(config);
    
    // Allocate GPU
    let allocation_id = connector.request_vgpu(100, 8192).await.unwrap();
    
    // Perform inference
    let result = connector.inference(&allocation_id, "Test prompt", 100).await
        .expect("Inference failed");
    
    assert!(result.contains("Test prompt"));
    
    // Clean up
    connector.release(&allocation_id).await.unwrap();
}

#[tokio::test]
async fn test_multiple_allocations() {
    let config = HostedAiConfig {
        base_url: "https://api.test.hosted-ai.com".to_string(),
        api_key: "test-key".to_string(),
        pool: "multi-gpu-pool".to_string(),
        overcommit: true,
    };
    
    let connector = HostedAiConnector::new(config);
    
    // Allocate multiple GPUs
    let mut allocation_ids = vec![];
    for i in 0..3 {
        let id = connector.request_vgpu(30 + i * 10, 2048 * (i + 1)).await.unwrap();
        allocation_ids.push(id);
    }
    
    // Verify all allocations exist
    assert_eq!(connector.list_allocations().len(), 3);
    
    // Release all
    for id in allocation_ids {
        connector.release(&id).await.unwrap();
    }
    
    assert_eq!(connector.list_allocations().len(), 0);
}

#[test]
fn test_hosted_ai_config_serialization() {
    let config = HostedAiConfig {
        base_url: "https://api.hosted-ai.com".to_string(),
        api_key: "secret-key".to_string(),
        pool: "production".to_string(),
        overcommit: false,
    };
    
    // Serialize
    let json = serde_json::to_string(&config).unwrap();
    assert!(json.contains("base_url"));
    assert!(json.contains("api_key"));
    assert!(json.contains("pool"));
    assert!(json.contains("overcommit"));
    
    // Deserialize
    let config2: HostedAiConfig = serde_json::from_str(&json).unwrap();
    assert_eq!(config.base_url, config2.base_url);
    assert_eq!(config.pool, config2.pool);
}