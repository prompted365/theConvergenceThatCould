//! MCP (Model Context Protocol) Server Implementation
//! 
//! Provides both stdio and HTTP transports for the unified orchestrator

use anyhow::Result;
use serde::{Deserialize, Serialize};
use jsonrpc_core::{IoHandler, Params, Value, Error as RpcError};
use jsonrpc_derive::rpc;
use std::sync::Arc;
use parking_lot::RwLock;

use harpoon_bridge::UnifiedOrchestrator;
use resources::REGISTRY;

pub mod transport;
pub mod handlers;
pub mod protocol;


/// MCP Server state
pub struct McpServer {
    orchestrator: Arc<UnifiedOrchestrator>,
    handler: IoHandler,
    connections: Arc<RwLock<Vec<ConnectionInfo>>>,
}

/// Information about connected clients
#[derive(Debug, Clone)]
pub struct ConnectionInfo {
    pub id: String,
    pub transport: TransportType,
    pub capabilities: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum TransportType {
    Stdio,
    Http,
    WebSocket,
}

/// MCP RPC trait defining available methods
#[rpc]
pub trait McpRpc {
    /// Initialize connection
    #[rpc(name = "initialize")]
    fn initialize(&self, params: Params) -> Result<Value, RpcError>;
    
    /// List available tools
    #[rpc(name = "tools/list")]
    fn list_tools(&self) -> Result<Value, RpcError>;
    
    /// Call a tool
    #[rpc(name = "tools/call")]
    fn call_tool(&self, params: Params) -> Result<Value, RpcError>;
    
    /// List available resources
    #[rpc(name = "resources/list")]
    fn list_resources(&self) -> Result<Value, RpcError>;
    
    /// Read a resource
    #[rpc(name = "resources/read")]
    fn read_resource(&self, params: Params) -> Result<Value, RpcError>;
    
    /// List available prompts
    #[rpc(name = "prompts/list")]
    fn list_prompts(&self) -> Result<Value, RpcError>;
    
    /// Get a prompt
    #[rpc(name = "prompts/get")]
    fn get_prompt(&self, params: Params) -> Result<Value, RpcError>;
    
    /// Sample from outputs (agent-to-agent communication)
    #[rpc(name = "sampling/sample")]
    fn sample(&self, params: Params) -> Result<Value, RpcError>;
}

impl McpServer {
    pub fn new(orchestrator: Arc<UnifiedOrchestrator>) -> Result<Self> {
        let mut handler = IoHandler::new();
        let connections = Arc::new(RwLock::new(Vec::new()));
        
        // Create RPC implementation
        let rpc_impl = McpRpcImpl {
            orchestrator: orchestrator.clone(),
            connections: connections.clone(),
        };
        
        // Add RPC methods
        handler.extend_with(rpc_impl.to_delegate());
        
        Ok(Self {
            orchestrator,
            handler,
            connections,
        })
    }
    
    /// Process a JSON-RPC request
    pub async fn handle_request(&self, request: String) -> Result<String> {
        let response = self.handler.handle_request(&request).await;
        response.ok_or_else(|| anyhow::anyhow!("No response generated"))
    }
    
    /// Add a new connection
    pub fn add_connection(&self, info: ConnectionInfo) {
        self.connections.write().push(info);
    }
    
    /// Remove a connection
    pub fn remove_connection(&self, id: &str) {
        self.connections.write().retain(|c| c.id != id);
    }
}

/// RPC implementation
struct McpRpcImpl {
    orchestrator: Arc<UnifiedOrchestrator>,
    connections: Arc<RwLock<Vec<ConnectionInfo>>>,
}

impl McpRpc for McpRpcImpl {
    fn initialize(&self, params: Params) -> Result<Value, RpcError> {
        let init_params: protocol::InitializeParams = params.parse()
            .map_err(|e| RpcError::invalid_params(format!("Invalid params: {}", e)))?;
        
        // TODO: Connection tracking would be implemented here
        // Currently not needed for basic MCP functionality
        
        Ok(serde_json::json!({
            "protocolVersion": "2025-03-26",
            "capabilities": {
                "tools": true,
                "resources": true,
                "prompts": true,
                "sampling": true,
            },
            "serverInfo": {
                "name": "unified-orchestrator",
                "version": env!("CARGO_PKG_VERSION"),
            }
        }))
    }
    
    fn list_tools(&self) -> Result<Value, RpcError> {
        let tools: Vec<_> = vec![
            serde_json::json!({
                "name": "mlx.classify",
                "description": "Classify text complexity and category",
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "text": {"type": "string"},
                        "deployment": {"type": "string", "enum": ["native", "hosted_ai"]}
                    },
                    "required": ["text"]
                }
            }),
            serde_json::json!({
                "name": "mlx.inference",
                "description": "Run inference on text",
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "prompt": {"type": "string"},
                        "deployment": {"type": "string", "enum": ["native", "hosted_ai"]}
                    },
                    "required": ["prompt"]
                }
            })
        ];
        
        Ok(serde_json::json!({ "tools": tools }))
    }
    
    fn call_tool(&self, params: Params) -> Result<Value, RpcError> {
        let call_params: protocol::ToolCallParams = params.parse()
            .map_err(|e| RpcError::invalid_params(format!("Invalid params: {}", e)))?;
        
        // Route to appropriate handler based on tool name
        let result = handlers::handle_tool_call(
            &call_params.name,
            call_params.arguments,
            self.orchestrator.clone(),
        );
        
        match result {
            Ok(output) => Ok(output),
            Err(_e) => Err(RpcError::invalid_request()),
        }
    }
    
    fn list_resources(&self) -> Result<Value, RpcError> {
        Ok(serde_json::json!({
            "resources": [
                {
                    "uri": "covenant://list",
                    "name": "Active Covenants",
                    "description": "List of active covenants",
                    "mimeType": "application/json",
                },
                {
                    "uri": "strike://status",
                    "name": "Strike Status",
                    "description": "Current strike operations status",
                    "mimeType": "application/json",
                },
                {
                    "uri": "agents://topology",
                    "name": "Agent Topology",
                    "description": "Current agent hierarchy and connections",
                    "mimeType": "application/json",
                }
            ]
        }))
    }
    
    fn read_resource(&self, params: Params) -> Result<Value, RpcError> {
        let read_params: protocol::ResourceReadParams = params.parse()
            .map_err(|e| RpcError::invalid_params(format!("Invalid params: {}", e)))?;
        
        // Route to appropriate handler based on URI scheme
        let content = handlers::handle_resource_read(
            &read_params.uri,
            self.orchestrator.clone(),
        );
        
        match content {
            Ok(data) => Ok(serde_json::json!({
                "contents": [{
                    "uri": read_params.uri,
                    "mimeType": "application/json",
                    "content": data,
                }]
            })),
            Err(_e) => Err(RpcError::invalid_request()),
        }
    }
    
    fn list_prompts(&self) -> Result<Value, RpcError> {
        let prompts: Vec<_> = vec![
            serde_json::json!({
                "name": "covenant.creation",
                "description": "Create a new covenant",
                "arguments": ["title", "description", "rules"]
            }),
            serde_json::json!({
                "name": "strike.delegation",
                "description": "Delegate a strike operation",
                "arguments": ["target", "instructions", "agent_type"]
            })
        ];
        
        Ok(serde_json::json!({ "prompts": prompts }))
    }
    
    fn get_prompt(&self, params: Params) -> Result<Value, RpcError> {
        let get_params: protocol::PromptGetParams = params.parse()
            .map_err(|e| RpcError::invalid_params(format!("Invalid params: {}", e)))?;
        
        let prompt = REGISTRY.get_prompt(&get_params.name)
            .ok_or_else(|| RpcError::invalid_params("Prompt not found"))?;
        
        // Render with provided arguments
        let rendered = resources::render_prompt(&prompt, get_params.arguments)
            .map_err(|_e| RpcError::invalid_request())?;
        
        Ok(serde_json::json!({
            "messages": [{
                "role": "user",
                "content": rendered,
            }]
        }))
    }
    
    fn sample(&self, params: Params) -> Result<Value, RpcError> {
        let sample_params: protocol::SamplingParams = params.parse()
            .map_err(|e| RpcError::invalid_params(format!("Invalid params: {}", e)))?;
        
        // Perform sampling based on strategy
        let samples = handlers::handle_sampling(
            sample_params.data,
            sample_params.method,
            self.orchestrator.clone(),
        );
        
        match samples {
            Ok(sampled) => Ok(serde_json::json!({ "samples": sampled })),
            Err(_e) => Err(RpcError::invalid_request()),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    
    #[tokio::test]
    async fn test_mcp_server_creation() {
        // Would need mock orchestrator
    }
}