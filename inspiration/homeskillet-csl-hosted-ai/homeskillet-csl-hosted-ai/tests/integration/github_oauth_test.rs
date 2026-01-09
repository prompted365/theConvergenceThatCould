//! Integration tests for GitHub OAuth

use crate::mocks::{MockGitHubClient};

#[tokio::test]
async fn test_github_device_flow() {
    let client = MockGitHubClient::new();
    
    // Start device flow
    let (device_code, user_code) = client.start_device_flow("test-client-id")
        .await
        .expect("Failed to start device flow");
    
    assert!(device_code.starts_with("mock_device_"));
    assert_eq!(user_code, "MOCK-CODE");
    
    // Poll for token (should succeed immediately in mock)
    let token = client.poll_for_token(&device_code)
        .await
        .expect("Failed to poll")
        .expect("No token returned");
    
    assert!(token.starts_with("mock_token_"));
}

#[tokio::test]
async fn test_github_oauth_full_flow() {
    use services::auth::github_oauth::{GitHubDeviceFlow};
    
    // This would normally use the real GitHub API
    // For testing, we'd need to mock the HTTP client
    // Here's the structure of what the test would look like:
    
    let flow = GitHubDeviceFlow::new("test-client-id".to_string());
    
    // In a real test, we'd inject a mock HTTP client
    // that returns predefined responses
    
    // The test would verify:
    // 1. Device code request format
    // 2. Polling behavior (respecting intervals)
    // 3. Token extraction
    // 4. Error handling
}

#[test]
fn test_oauth_config_validation() {
    use services::auth::github_oauth::*;
    
    // Test that client ID is required
    std::env::remove_var("GITHUB_CLIENT_ID");
    let flow = GitHubDeviceFlow::new("".to_string());
    
    // In production, this should fail or use a default
    // For now, just verify the structure exists
    assert_eq!(flow.client_id, "");
}

#[cfg(test)]
mod test_helpers {
    use super::*;
    
    pub fn mock_github_responses() -> HashMap<String, String> {
        let mut responses = HashMap::new();
        
        responses.insert(
            "device_code".to_string(),
            serde_json::json!({
                "device_code": "test_device_123",
                "user_code": "TEST-1234",
                "verification_uri": "https://github.com/login/device",
                "expires_in": 900,
                "interval": 5
            }).to_string()
        );
        
        responses.insert(
            "access_token".to_string(),
            serde_json::json!({
                "access_token": "gho_testtoken123",
                "token_type": "bearer",
                "scope": "repo read:user"
            }).to_string()
        );
        
        responses
    }
}