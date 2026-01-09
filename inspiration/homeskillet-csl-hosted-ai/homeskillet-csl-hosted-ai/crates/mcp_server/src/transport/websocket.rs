//! WebSocket transport for MCP

use anyhow::Result;
use futures_util::{SinkExt, StreamExt};
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::Mutex;
use tokio_tungstenite::{accept_async, tungstenite::Message};
use tracing::{error, info};

use crate::{McpServer, ConnectionInfo, TransportType};

/// WebSocket transport implementation for MCP
pub struct WebSocketTransport {
    server: Arc<McpServer>,
    listener: TcpListener,
    sessions: Arc<Mutex<Vec<WebSocketSession>>>,
}

struct WebSocketSession {
    id: String,
    stream: Arc<Mutex<tokio_tungstenite::WebSocketStream<TcpStream>>>,
}

impl WebSocketTransport {
    pub async fn new(server: Arc<McpServer>, addr: &str) -> Result<Self> {
        let listener = TcpListener::bind(addr).await?;
        info!("WebSocket MCP server listening on: {}", addr);
        
        Ok(Self {
            server,
            listener,
            sessions: Arc::new(Mutex::new(Vec::new())),
        })
    }
    
    /// Run the WebSocket transport
    pub async fn run(&self) -> Result<()> {
        loop {
            let (stream, peer_addr) = self.listener.accept().await?;
            info!("New WebSocket connection from: {}", peer_addr);
            
            let sessions = self.sessions.clone();
            let server = self.server.clone();
            
            tokio::spawn(async move {
                match accept_async(stream).await {
                    Ok(ws_stream) => {
                        let session_id = uuid::Uuid::new_v4().to_string();
                        let session = WebSocketSession {
                            id: session_id.clone(),
                            stream: Arc::new(Mutex::new(ws_stream)),
                        };
                        
                        // Add connection to server
                        server.add_connection(ConnectionInfo {
                            id: session_id.clone(),
                            transport: TransportType::WebSocket,
                            capabilities: vec![],
                        });
                        
                        let session_stream = session.stream.clone();
                        sessions.lock().await.push(session);
                        
                        info!("WebSocket session established: {}", session_id);
                        
                        // Handle messages for this session
                        let server_clone = server.clone();
                        let sessions_clone = sessions.clone();
                        Self::handle_session(session_id, session_stream, server_clone, sessions_clone).await;
                    }
                    Err(e) => {
                        error!("WebSocket handshake failed: {}", e);
                    }
                }
            });
        }
    }

    async fn handle_session(
        session_id: String,
        stream: Arc<Mutex<tokio_tungstenite::WebSocketStream<TcpStream>>>,
        server: Arc<McpServer>,
        sessions: Arc<Mutex<Vec<WebSocketSession>>>,
    ) {
        loop {
            let mut stream_guard = stream.lock().await;
            match stream_guard.next().await {
                Some(Ok(Message::Text(text))) => {
                    drop(stream_guard); // Release lock before processing
                    
                    // Process the request
                    match server.handle_request(text).await {
                        Ok(response) => {
                            let mut stream_guard = stream.lock().await;
                            if let Err(e) = stream_guard.send(Message::Text(response)).await {
                                error!("Failed to send response: {}", e);
                                break;
                            }
                        }
                        Err(e) => {
                            error!("Request handling error: {}", e);
                            let error_response = serde_json::json!({
                                "jsonrpc": "2.0",
                                "error": {
                                    "code": -32603,
                                    "message": format!("Internal error: {}", e)
                                }
                            });
                            
                            let mut stream_guard = stream.lock().await;
                            if let Err(e) = stream_guard.send(Message::Text(error_response.to_string())).await {
                                error!("Failed to send error response: {}", e);
                                break;
                            }
                        }
                    }
                }
                Some(Ok(Message::Close(_))) => {
                    info!("WebSocket session {} closed", session_id);
                    break;
                }
                Some(Ok(Message::Ping(data))) => {
                    if let Err(e) = stream_guard.send(Message::Pong(data)).await {
                        error!("Failed to send pong: {}", e);
                        break;
                    }
                }
                Some(Err(e)) => {
                    error!("WebSocket error for session {}: {}", session_id, e);
                    break;
                }
                None => {
                    info!("WebSocket stream ended for session {}", session_id);
                    break;
                }
                _ => {} // Ignore other message types
            }
        }
        
        // Clean up session
        sessions.lock().await.retain(|s| s.id != session_id);
        server.remove_connection(&session_id);
    }
}

/// QoQ-specific WebSocket handlers
pub mod qoq_handlers {
    use super::*;
    use std::path::Path;
    
    #[derive(Serialize, Deserialize)]
    pub struct QoQManifest {
        pub version: String,
        pub repo: serde_json::Value,
        pub tree: Vec<serde_json::Value>,
        pub symbols: Vec<serde_json::Value>,
        pub flows: Vec<serde_json::Value>,
        pub contracts: Vec<serde_json::Value>,
        pub status: serde_json::Value,
    }
    
    pub async fn load_manifest() -> Result<QoQManifest> {
        let manifest_path = Path::new("qoq.manifest.json");
        if manifest_path.exists() {
            let content = tokio::fs::read_to_string(manifest_path).await?;
            Ok(serde_json::from_str(&content)?)
        } else {
            Ok(QoQManifest {
                version: "0".to_string(),
                repo: serde_json::json!({}),
                tree: vec![],
                symbols: vec![],
                flows: vec![],
                contracts: vec![],
                status: serde_json::json!({"generatedAt": null}),
            })
        }
    }
    
    pub async fn refresh_manifest() -> Result<()> {
        use tokio::process::Command;
        
        let output = Command::new("python")
            .arg("scripts/qoq_emit.py")
            .output()
            .await?;
            
        if !output.status.success() {
            anyhow::bail!("QoQ manifest generation failed");
        }
        
        Ok(())
    }
}