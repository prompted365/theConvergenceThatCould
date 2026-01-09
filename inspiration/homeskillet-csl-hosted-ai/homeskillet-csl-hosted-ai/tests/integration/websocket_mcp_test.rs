//! Integration tests for WebSocket MCP server

use tokio::time::{sleep, Duration};
use tokio_tungstenite::{connect_async, tungstenite::Message};
use futures_util::{SinkExt, StreamExt};
use serde_json::json;
use std::sync::Arc;

#[tokio::test]
async fn test_websocket_connection() {
    // Start a test MCP server
    let server = start_test_server().await;
    
    // Connect to the WebSocket
    let (ws_stream, _) = connect_async("ws://127.0.0.1:13002/mcp")
        .await
        .expect("Failed to connect");
    
    let (mut write, mut read) = ws_stream.split();
    
    // Send initialization message
    let init_msg = json!({
        "jsonrpc": "2.0",
        "id": "1",
        "method": "initialize",
        "params": {
            "protocolVersion": "2025-03-26",
            "capabilities": ["tools"],
            "clientInfo": {
                "name": "test-client",
                "version": "1.0.0"
            }
        }
    });
    
    write.send(Message::Text(init_msg.to_string())).await.unwrap();
    
    // Read response
    if let Some(Ok(Message::Text(response))) = read.next().await {
        let resp: serde_json::Value = serde_json::from_str(&response).unwrap();
        assert_eq!(resp["jsonrpc"], "2.0");
        assert_eq!(resp["id"], "1");
        assert!(resp["result"]["protocolVersion"].is_string());
    } else {
        assert!(false, "No response received from WebSocket server");
    }
    
    // Cleanup
    server.shutdown().await;
}

#[tokio::test]
async fn test_qoq_tools() {
    let server = start_test_server().await;
    let (ws_stream, _) = connect_async("ws://127.0.0.1:13002/mcp").await.unwrap();
    let (mut write, mut read) = ws_stream.split();
    
    // Initialize first
    let init_msg = json!({
        "jsonrpc": "2.0",
        "id": "1",
        "method": "initialize",
        "params": {
            "protocolVersion": "2025-03-26",
            "capabilities": ["tools"]
        }
    });
    write.send(Message::Text(init_msg.to_string())).await.unwrap();
    let _ = read.next().await; // Consume init response
    
    // List tools
    let list_tools_msg = json!({
        "jsonrpc": "2.0",
        "id": "2",
        "method": "tools/list"
    });
    write.send(Message::Text(list_tools_msg.to_string())).await.unwrap();
    
    if let Some(Ok(Message::Text(response))) = read.next().await {
        let resp: serde_json::Value = serde_json::from_str(&response).unwrap();
        let tools = resp["result"]["tools"].as_array().unwrap();
        
        // Check that QoQ tools are present
        let tool_names: Vec<&str> = tools.iter()
            .filter_map(|t| t["name"].as_str())
            .collect();
        
        assert!(tool_names.contains(&"qoq.index"));
        assert!(tool_names.contains(&"qoq.status"));
        assert!(tool_names.contains(&"qoq.locate"));
    }
    
    // Test QoQ index tool
    let call_qoq_msg = json!({
        "jsonrpc": "2.0",
        "id": "3",
        "method": "tools/call",
        "params": {
            "name": "qoq.index",
            "arguments": {"refresh": false}
        }
    });
    write.send(Message::Text(call_qoq_msg.to_string())).await.unwrap();
    
    if let Some(Ok(Message::Text(response))) = read.next().await {
        let resp: serde_json::Value = serde_json::from_str(&response).unwrap();
        assert!(resp["result"]["version"].is_string());
        assert!(resp["result"]["tree"].is_array());
    }
    
    server.shutdown().await;
}

#[tokio::test]
async fn test_concurrent_sessions() {
    let server = start_test_server().await;
    
    // Create multiple concurrent connections
    let mut handles = vec![];
    
    for i in 0..5 {
        let handle = tokio::spawn(async move {
            let (ws_stream, _) = connect_async("ws://127.0.0.1:13002/mcp").await.unwrap();
            let (mut write, mut read) = ws_stream.split();
            
            // Send a unique message
            let msg = json!({
                "jsonrpc": "2.0",
                "id": format!("client-{}", i),
                "method": "initialize",
                "params": {"protocolVersion": "2025-03-26"}
            });
            
            write.send(Message::Text(msg.to_string())).await.unwrap();
            
            // Verify response
            if let Some(Ok(Message::Text(response))) = read.next().await {
                let resp: serde_json::Value = serde_json::from_str(&response).unwrap();
                assert_eq!(resp["id"], format!("client-{}", i));
            }
        });
        
        handles.push(handle);
    }
    
    // Wait for all clients
    for handle in handles {
        handle.await.unwrap();
    }
    
    server.shutdown().await;
}

// Helper to start test server
async fn start_test_server() -> TestServer {
    use engine_pymlx::EnginePyMlx;
    use harpoon_bridge::UnifiedOrchestrator;
    use mcp_server::{McpServer, transport::websocket::WebSocketTransport};
    
    // Create test orchestrator
    let mlx_engine = Arc::new(EnginePyMlx::new().unwrap());
    let orchestrator = Arc::new(UnifiedOrchestrator::new(mlx_engine, None).unwrap());
    let server = Arc::new(McpServer::new(orchestrator).unwrap());
    
    // Start WebSocket transport on test port
    let transport = WebSocketTransport::new(server.clone(), "127.0.0.1:13002").await.unwrap();
    
    let shutdown = Arc::new(tokio::sync::Notify::new());
    let shutdown_clone = shutdown.clone();
    
    tokio::spawn(async move {
        tokio::select! {
            _ = transport.run() => {}
            _ = shutdown_clone.notified() => {}
        }
    });
    
    // Give server time to start
    sleep(Duration::from_millis(100)).await;
    
    TestServer { shutdown }
}

struct TestServer {
    shutdown: Arc<tokio::sync::Notify>,
}

impl TestServer {
    async fn shutdown(self) {
        self.shutdown.notify_one();
        sleep(Duration::from_millis(100)).await;
    }
}