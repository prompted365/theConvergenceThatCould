//! MCP CLI for stdio transport

use anyhow::Result;
use clap::Parser;
use std::sync::Arc;
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tracing::{info, error};

use engine_pymlx::PythonMlxEngine;
use harpoon_bridge::UnifiedOrchestrator;
use orchestrator::{HostedAiConfig, InferenceEngine};

// Create a wrapper that implements InferenceEngine
struct EngineWrapper {
    engine: PythonMlxEngine,
}

impl EngineWrapper {
    fn new(engine: PythonMlxEngine) -> Self {
        Self { engine }
    }
}

impl InferenceEngine for EngineWrapper {
    fn generate(&self, prompt: &str, opts: orchestrator::GenOptions) -> anyhow::Result<String> {
        let engine_opts = engine_pymlx::GenOptions {
            max_tokens: opts.max_tokens,
            temperature: opts.temperature,
            top_p: opts.top_p,
        };
        self.engine.generate(prompt, engine_opts)
    }
}
use mcp_server::{McpServer, transport::{stdio::StdioTransport, websocket::WebSocketTransport}};

#[derive(Parser, Debug)]
#[command(name = "mcp-cli")]
#[command(about = "Model Context Protocol CLI for Unified Orchestrator")]
struct Args {
    /// Path to configuration file
    #[arg(short, long, env = "MCP_CONFIG")]
    config: Option<String>,
    
    /// Enable verbose logging
    #[arg(short, long)]
    verbose: bool,
    
    /// Use HostedAI deployment
    #[arg(long, env = "MCP_HOSTED_AI")]
    hosted_ai: bool,
    
    /// HostedAI API URL
    #[arg(long, env = "HOSTED_AI_URL")]
    hosted_ai_url: Option<String>,
    
    /// HostedAI API key
    #[arg(long, env = "HOSTED_AI_API_KEY")]
    hosted_ai_key: Option<String>,
    
    /// HostedAI pool ID
    #[arg(long, env = "HOSTED_AI_POOL", default_value = "default")]
    hosted_ai_pool: String,
    
    /// Transport to use (stdio or websocket)
    #[arg(long, default_value = "stdio")]
    transport: String,
    
    /// WebSocket bind address (for websocket transport)
    #[arg(long, default_value = "127.0.0.1:3002")]
    ws_addr: String,
}

#[tokio::main]
async fn main() -> Result<()> {
    let args = Args::parse();
    
    // Initialize logging
    let log_level = if args.verbose { "debug" } else { "info" };
    tracing_subscriber::fmt()
        .with_env_filter(format!("mcp_server={},harpoon_bridge={}", log_level, log_level))
        .init();
    
    info!("Starting MCP CLI server");
    
    // Create orchestrator
    let hosted_config = if args.hosted_ai {
        if let (Some(url), Some(key)) = (args.hosted_ai_url, args.hosted_ai_key) {
            Some(HostedAiConfig {
                base_url: url,
                api_key: key,
                pool: args.hosted_ai_pool,
                overcommit: true,
                max_retries: 3,
                timeout_secs: 30,
            })
        } else {
            error!("HostedAI mode requires --hosted-ai-url and --hosted-ai-key");
            return Err(anyhow::anyhow!("Missing HostedAI configuration"));
        }
    } else {
        None
    };
    
    // Create MLX engine (with default repo)
    let python_engine = PythonMlxEngine::new("microsoft/DialoGPT-medium")?;
    let mlx_engine = Arc::new(EngineWrapper::new(python_engine));
    
    // Create unified orchestrator
    let orchestrator = Arc::new(UnifiedOrchestrator::new(mlx_engine, hosted_config)?);
    
    // Create MCP server
    let server = Arc::new(McpServer::new(orchestrator)?);
    
    // Run the selected transport
    match args.transport.as_str() {
        "stdio" => {
            info!("MCP server ready on stdio transport");
            let transport = StdioTransport::new(server.clone());
            transport.run().await?;
        }
        "websocket" => {
            info!("Starting MCP server on WebSocket transport at {}", args.ws_addr);
            let transport = WebSocketTransport::new(server.clone(), &args.ws_addr).await?;
            transport.run().await?;
        }
        _ => {
            error!("Unknown transport: {}", args.transport);
            return Err(anyhow::anyhow!("Unknown transport"));
        }
    }
    
    Ok(())
}

/// Example client for testing
#[allow(dead_code)]
async fn example_client() -> Result<()> {
    use tokio::process::Command;
    use tokio::io::AsyncWriteExt;
    
    let mut child = Command::new("mcp-cli")
        .stdin(std::process::Stdio::piped())
        .stdout(std::process::Stdio::piped())
        .spawn()?;
    
    let mut stdin = child.stdin.take().unwrap();
    let stdout = child.stdout.take().unwrap();
    
    // Send initialize request
    let init_request = r#"{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocol_version":"2025-03-26","capabilities":["tools","resources"],"client_info":{"name":"test","version":"1.0"}}}"#;
    stdin.write_all(init_request.as_bytes()).await?;
    stdin.write_all(b"\n").await?;
    
    // Read response
    let mut reader = BufReader::new(stdout);
    let mut response = String::new();
    reader.read_line(&mut response).await?;
    
    println!("Response: {}", response);
    
    Ok(())
}