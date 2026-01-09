//! MCP CLI for stdio transport

use anyhow::Result;
use clap::Parser;
use std::sync::Arc;
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tracing::{info, error, debug};

use engine_pymlx::EnginePyMlx;
use harpoon_bridge::{UnifiedOrchestrator, HostedAIConfig};
use mcp_server::{McpServer, transport::stdio::StdioTransport};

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
            Some(HostedAIConfig {
                base_url: url,
                api_key: key,
                pool_id: args.hosted_ai_pool,
                enable_overcommit: true,
            })
        } else {
            error!("HostedAI mode requires --hosted-ai-url and --hosted-ai-key");
            return Err(anyhow::anyhow!("Missing HostedAI configuration"));
        }
    } else {
        None
    };
    
    // Create MLX engine
    let mlx_engine = Arc::new(EnginePyMlx::new()?);
    
    // Create unified orchestrator
    let orchestrator = Arc::new(UnifiedOrchestrator::new(mlx_engine, hosted_config)?);
    
    // Create MCP server
    let server = Arc::new(McpServer::new(orchestrator)?);
    
    // Create stdio transport
    let transport = StdioTransport::new(server.clone());
    
    info!("MCP server ready on stdio transport");
    
    // Run the transport
    transport.run().await?;
    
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