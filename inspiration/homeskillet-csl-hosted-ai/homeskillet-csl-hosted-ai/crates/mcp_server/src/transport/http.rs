//! HTTP transport with SSE support for MCP

use anyhow::Result;
use axum::{
    extract::State,
    http::StatusCode,
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use serde::{Serialize, Deserialize};
use std::sync::Arc;
use tower_http::cors::CorsLayer;
use tracing::{debug, error, info};

use crate::{McpServer, ConnectionInfo, TransportType};

/// HTTP transport configuration
#[derive(Clone)]
pub struct HttpTransport {
    server: Arc<McpServer>,
}

impl HttpTransport {
    pub fn new(server: Arc<McpServer>) -> Self {
        Self { server }
    }
    
    /// Create the router
    pub fn router(&self) -> Router {
        Router::new()
        // TODO: Fix axum version conflicts between orchestrator (0.6) and mcp_server (0.7)
        // .route("/mcp", post(handle_post).get(handle_sse))
            .route("/health", get(handle_health))
            .layer(CorsLayer::permissive())
            .with_state(self.clone())
    }
    
    /// Run the HTTP server
    pub async fn run(&self, addr: std::net::SocketAddr) -> Result<()> {
        let app = self.router();
        
        info!("HTTP transport listening on {}", addr);
        
        let listener = tokio::net::TcpListener::bind(addr).await?;
        axum::serve(listener, app).await?;
        
        Ok(())
    }
}

/// Request/response for batch processing
#[derive(Serialize, Deserialize)]
struct McpBatch {
    #[serde(flatten)]
    requests: serde_json::Value,
}

/// Health check response
async fn handle_health() -> Json<serde_json::Value> {
    Json(serde_json::json!({
        "status": "healthy",
        "transport": "http",
        "protocol": "mcp-2025-03-26"
    }))
}

/// Handle POST requests
async fn handle_post(
    State(transport): State<HttpTransport>,
    Json(batch): Json<McpBatch>,
) -> Result<Response, StatusCode> {
    let request_str = serde_json::to_string(&batch.requests)
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    
    debug!("HTTP POST request: {}", request_str);
    
    // Check if we need SSE based on requests
    let needs_sse = check_needs_sse(&batch.requests);
    
    if needs_sse {
        // For now, return an error indicating SSE is not yet implemented
        Ok(Json(serde_json::json!({
            "jsonrpc": "2.0",
            "id": null,
            "error": {
                "code": -32601,
                "message": "Server-sent events not yet implemented"
            }
        })).into_response())
    } else {
        // Return JSON response
        match transport.server.handle_request(request_str).await {
            Ok(response) => Ok(Json(
                serde_json::from_str::<serde_json::Value>(&response)
                    .unwrap_or_else(|_| serde_json::json!({"error": "Invalid response"}))
            ).into_response()),
            Err(e) => {
                error!("Error handling request: {}", e);
                Ok(Json(serde_json::json!({
                    "jsonrpc": "2.0",
                    "id": null,
                    "error": {
                        "code": -32603,
                        "message": format!("Internal error: {}", e)
                    }
                })).into_response())
            }
        }
    }
}

/// Handle GET requests for SSE (placeholder)
async fn handle_sse(
    State(transport): State<HttpTransport>,
) -> Json<serde_json::Value> {
    let conn_id = uuid::Uuid::new_v4().to_string();
    
    // Add connection
    transport.server.add_connection(ConnectionInfo {
        id: conn_id.clone(),
        transport: TransportType::Http,
        capabilities: vec!["streaming".to_string()],
    });
    
    Json(serde_json::json!({
        "jsonrpc": "2.0",
        "id": null,
        "error": {
            "code": -32601,
            "message": "Server-sent events not yet implemented"
        }
    }))
}

/// Check if request needs SSE
fn check_needs_sse(requests: &serde_json::Value) -> bool {
    // Check if any request has streaming enabled or multiple requests
    if let Some(arr) = requests.as_array() {
        return arr.len() > 1;
    }
    
    // Check for streaming flag
    if let Some(obj) = requests.as_object() {
        if let Some(params) = obj.get("params").and_then(|p| p.as_object()) {
            if let Some(stream) = params.get("stream").and_then(|s| s.as_bool()) {
                return stream;
            }
        }
    }
    
    false
}

