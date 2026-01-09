//! Stdio transport for MCP

use anyhow::Result;
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader, BufWriter};
use std::sync::Arc;
use tracing::{debug, error, info};

use crate::{McpServer, ConnectionInfo, TransportType};

/// Stdio transport implementation
pub struct StdioTransport {
    server: Arc<McpServer>,
}

impl StdioTransport {
    pub fn new(server: Arc<McpServer>) -> Self {
        Self { server }
    }
    
    /// Run the stdio transport
    pub async fn run(&self) -> Result<()> {
        let stdin = tokio::io::stdin();
        let stdout = tokio::io::stdout();
        
        let mut reader = BufReader::new(stdin);
        let mut writer = BufWriter::new(stdout);
        
        // Add stdio connection
        let conn_id = uuid::Uuid::new_v4().to_string();
        self.server.add_connection(ConnectionInfo {
            id: conn_id.clone(),
            transport: TransportType::Stdio,
            capabilities: vec![], // Will be set on initialize
        });
        
        info!("Stdio transport started");
        
        // Read lines from stdin
        let mut line = String::new();
        loop {
            line.clear();
            match reader.read_line(&mut line).await {
                Ok(0) => {
                    // EOF
                    info!("Stdin closed, shutting down");
                    break;
                }
                Ok(_) => {
                    let trimmed = line.trim();
                    if trimmed.is_empty() {
                        continue;
                    }
                    
                    debug!("Received: {}", trimmed);
                    
                    // Process request
                    match self.server.handle_request(trimmed.to_string()).await {
                        Ok(response) => {
                            debug!("Sending: {}", response);
                            writer.write_all(response.as_bytes()).await?;
                            writer.write_all(b"\n").await?;
                            writer.flush().await?;
                        }
                        Err(e) => {
                            error!("Error handling request: {}", e);
                            // Send error response
                            let error_response = serde_json::json!({
                                "jsonrpc": "2.0",
                                "id": null,
                                "error": {
                                    "code": -32603,
                                    "message": format!("Internal error: {}", e)
                                }
                            });
                            writer.write_all(error_response.to_string().as_bytes()).await?;
                            writer.write_all(b"\n").await?;
                            writer.flush().await?;
                        }
                    }
                }
                Err(e) => {
                    error!("Error reading from stdin: {}", e);
                    break;
                }
            }
        }
        
        // Remove connection
        self.server.remove_connection(&conn_id);
        
        Ok(())
    }
}