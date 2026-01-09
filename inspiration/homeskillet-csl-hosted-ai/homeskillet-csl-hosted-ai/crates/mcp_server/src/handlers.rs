//! Handlers for MCP operations

use anyhow::{Result, anyhow};
use serde_json::Value;
use std::sync::Arc;

use harpoon_bridge::{
    UnifiedOrchestrator, UnifiedRequest, DeploymentTarget,
};
use resources::sampling::{SamplingMethod, sample_from_array};

/// Handle tool calls
pub fn handle_tool_call(
    tool_name: &str,
    arguments: Value,
    orchestrator: Arc<UnifiedOrchestrator>,
) -> Result<Value> {
    match tool_name {
        "mlx.classify" => handle_classify(arguments, orchestrator),
        "mlx.inference" => handle_inference(arguments, orchestrator),
        "github.create_pr" => handle_create_pr(arguments, orchestrator),
        "github.analyze_repo" => handle_analyze_repo(arguments, orchestrator),
        "qoq.index" => handle_qoq_index(arguments),
        "qoq.status" => handle_qoq_status(),
        "qoq.locate" => handle_qoq_locate(arguments),
        "covenant.evaluate" => handle_covenant_evaluate(arguments),
        _ => Err(anyhow!("Unknown tool: {}", tool_name)),
    }
}

/// Handle resource reads
pub fn handle_resource_read(
    uri: &str,
    orchestrator: Arc<UnifiedOrchestrator>,
) -> Result<Value> {
    // Parse URI scheme
    let parts: Vec<&str> = uri.split("://").collect();
    if parts.len() != 2 {
        return Err(anyhow!("Invalid resource URI: {}", uri));
    }
    
    match parts[0] {
        "covenant" => handle_covenant_resource(parts[1], orchestrator),
        "strike" => handle_strike_resource(parts[1], orchestrator),
        "agents" => handle_agents_resource(parts[1], orchestrator),
        _ => Err(anyhow!("Unknown resource scheme: {}", parts[0])),
    }
}

/// Handle sampling requests
pub fn handle_sampling(
    data: Value,
    method: crate::protocol::SamplingMethodParam,
    _orchestrator: Arc<UnifiedOrchestrator>,
) -> Result<Value> {
    // Convert to sampling method
    let sampling_method = match method {
        crate::protocol::SamplingMethodParam::Uniform { count } => {
            SamplingMethod::Uniform { count }
        }
        crate::protocol::SamplingMethodParam::EdgeCases => {
            SamplingMethod::EdgeCases
        }
        crate::protocol::SamplingMethodParam::Probabilistic { weights } => {
            SamplingMethod::Probabilistic { distribution: weights }
        }
    };
    
    // Extract array from data
    let array = data.as_array()
        .ok_or_else(|| anyhow!("Data must be an array"))?;
    
    // Perform sampling
    let samples = sample_from_array(array, &sampling_method)?;
    
    Ok(Value::Array(samples))
}

// Tool handlers

fn handle_classify(args: Value, orchestrator: Arc<UnifiedOrchestrator>) -> Result<Value> {
    let text = args.get("text")
        .and_then(|t| t.as_str())
        .ok_or_else(|| anyhow!("Missing 'text' parameter"))?;
    
    let deployment = args.get("deployment")
        .and_then(|d| d.as_str())
        .and_then(|d| match d {
            "native" => Some(DeploymentTarget::Native),
            "hosted_ai" => Some(DeploymentTarget::HostedAI),
            _ => None,
        })
        .unwrap_or(DeploymentTarget::Native);
    
    // Use tokio runtime to call async function
    let rt = tokio::runtime::Handle::current();
    let result = rt.block_on(async {
        let request = UnifiedRequest {
            text: text.to_string(),
            covenant_id: None,
            fragment_context: None,
            deployment,
        };
        
        orchestrator.process(request).await
    })?;
    
    Ok(serde_json::json!({
        "is_complex": result.classification.is_complex,
        "reasoning": result.classification.reasoning,
        "confidence": result.classification.confidence,
        "deployment_used": result.deployment_used,
    }))
}

fn handle_inference(args: Value, orchestrator: Arc<UnifiedOrchestrator>) -> Result<Value> {
    let prompt = args.get("prompt")
        .and_then(|p| p.as_str())
        .ok_or_else(|| anyhow!("Missing 'prompt' parameter"))?;
    
    let deployment = args.get("deployment")
        .and_then(|d| d.as_str())
        .and_then(|d| match d {
            "native" => Some(DeploymentTarget::Native),
            "hosted_ai" => Some(DeploymentTarget::HostedAI),
            _ => None,
        })
        .unwrap_or(DeploymentTarget::Native);
    
    let rt = tokio::runtime::Handle::current();
    let result = rt.block_on(async {
        let request = UnifiedRequest {
            text: prompt.to_string(),
            covenant_id: None,
            fragment_context: None,
            deployment,
        };
        
        orchestrator.process(request).await
    })?;
    
    if let Some(inference) = result.inference_result {
        Ok(serde_json::json!({
            "text": inference.text,
            "model_used": inference.model_used,
            "deployment_used": result.deployment_used,
        }))
    } else {
        Ok(serde_json::json!({
            "text": "No inference needed for simple query",
            "model_used": "gemma-270m",
            "deployment_used": result.deployment_used,
        }))
    }
}

fn handle_create_pr(_args: Value, _orchestrator: Arc<UnifiedOrchestrator>) -> Result<Value> {
    // This would integrate with actual GitHub API
    Ok(serde_json::json!({
        "pr_url": "https://github.com/example/repo/pull/123",
        "pr_number": 123,
    }))
}

fn handle_analyze_repo(_args: Value, _orchestrator: Arc<UnifiedOrchestrator>) -> Result<Value> {
    // This would analyze actual repository
    Ok(serde_json::json!({
        "languages": {
            "rust": 60.5,
            "python": 30.2,
            "typescript": 9.3,
        },
        "structure": {
            "directories": ["src", "tests", "docs"],
            "key_files": ["Cargo.toml", "README.md"],
            "has_tests": true,
            "has_ci": true,
        },
        "metadata": {
            "stars": 42,
            "forks": 7,
            "issues": 3,
            "last_commit": "2024-01-15T10:30:00Z",
            "topics": ["ai", "orchestration"],
        },
        "intent_signal": 0.85,
    }))
}

// Resource handlers

fn handle_covenant_resource(path: &str, _orchestrator: Arc<UnifiedOrchestrator>) -> Result<Value> {
    match path {
        "list" => {
            // List active covenants
            Ok(serde_json::json!({
                "covenants": [
                    {
                        "id": "cov-12345678",
                        "title": "Transform Legacy Services",
                        "status": "active",
                        "created_at": "2024-01-15T09:00:00Z",
                    }
                ]
            }))
        }
        _ => Err(anyhow!("Unknown covenant resource: {}", path)),
    }
}

fn handle_strike_resource(path: &str, _orchestrator: Arc<UnifiedOrchestrator>) -> Result<Value> {
    match path {
        "status" => {
            // Get strike status
            Ok(serde_json::json!({
                "strikes": [
                    {
                        "id": "strike-87654321",
                        "covenant_id": "cov-12345678",
                        "status": "in_progress",
                        "pr_count": 5,
                        "success_count": 3,
                    }
                ]
            }))
        }
        _ => Err(anyhow!("Unknown strike resource: {}", path)),
    }
}

fn handle_agents_resource(path: &str, _orchestrator: Arc<UnifiedOrchestrator>) -> Result<Value> {
    match path {
        "topology" => {
            // Get agent topology
            Ok(serde_json::json!({
                "architects": 1,
                "foremen": 3,
                "workers": 12,
                "connections": [
                    {
                        "from": "architect-1",
                        "to": "foreman-1",
                        "type": "delegation",
                    },
                    {
                        "from": "foreman-1",
                        "to": ["worker-1", "worker-2", "worker-3"],
                        "type": "task_distribution",
                    }
                ],
            }))
        }
        _ => Err(anyhow!("Unknown agents resource: {}", path)),
    }
}

// QoQ handlers

fn handle_qoq_index(args: Value) -> Result<Value> {
    use crate::transport::websocket::qoq_handlers;
    
    let refresh = args.get("refresh")
        .and_then(|r| r.as_bool())
        .unwrap_or(false);
    
    // Use tokio runtime to call async function
    let rt = tokio::runtime::Handle::current();
    let result = rt.block_on(async {
        if refresh {
            qoq_handlers::refresh_manifest().await?;
        }
        qoq_handlers::load_manifest().await
    })?;
    
    Ok(serde_json::to_value(result)?)
}

fn handle_qoq_status() -> Result<Value> {
    use crate::transport::websocket::qoq_handlers;
    
    let rt = tokio::runtime::Handle::current();
    let manifest = rt.block_on(async {
        qoq_handlers::load_manifest().await
    })?;
    
    Ok(manifest.status)
}

fn handle_qoq_locate(args: Value) -> Result<Value> {
    use crate::transport::websocket::qoq_handlers;
    
    let query = args.get("query")
        .and_then(|q| q.as_str())
        .unwrap_or("")
        .to_lowercase();
    
    let rt = tokio::runtime::Handle::current();
    let manifest = rt.block_on(async {
        qoq_handlers::load_manifest().await
    })?;
    
    let hits: Vec<_> = manifest.symbols
        .into_iter()
        .filter(|symbol| {
            if let Some(export) = symbol.get("export").and_then(|e| e.as_str()) {
                if export.to_lowercase().contains(&query) {
                    return true;
                }
            }
            if let Some(file) = symbol.get("file").and_then(|f| f.as_str()) {
                if file.to_lowercase().contains(&query) {
                    return true;
                }
            }
            false
        })
        .collect();
    
    Ok(serde_json::json!({ "hits": hits }))
}

fn handle_covenant_evaluate(args: Value) -> Result<Value> {
    use crate::transport::websocket::qoq_handlers;
    
    let rt = tokio::runtime::Handle::current();
    let manifest = rt.block_on(async {
        qoq_handlers::load_manifest().await
    })?;
    
    let target = args.get("target").cloned();
    
    Ok(serde_json::json!({
        "ok": true,
        "target": target,
        "counts": {
            "files": manifest.tree.len(),
            "symbols": manifest.symbols.len(),
            "flows": manifest.flows.len(),
        }
    }))
}