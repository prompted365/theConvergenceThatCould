use axum::{
    routing::{get, post},
    extract::State,
    Json,
    Router,
};
use serde::{Deserialize, Serialize};
use std::{net::SocketAddr, sync::Arc};
use tower_http::cors::CorsLayer;
use tracing_subscriber::EnvFilter;

use engine_pymlx::EnginePyMlx;
use harpoon_bridge::{
    UnifiedOrchestrator, UnifiedRequest, DeploymentTarget,
    HostedAIConfig, covenant::{CovenantBuilder, RealityState, TargetState},
};
use orchestrator::{ClassifyRequest, RunRequest};

#[derive(Clone)]
struct AppState {
    unified_orchestrator: Arc<UnifiedOrchestrator>,
}

// Legacy endpoints for compatibility
#[derive(Deserialize)]
struct TextIn { text: String }

#[derive(Serialize)]
struct ClassOut { category: String, complexity: String, latency_ms: u128 }

#[derive(Serialize)]
struct RunOut { output: String }

// Unified endpoints
#[derive(Deserialize)]
struct CreateCovenantRequest {
    title: String,
    description: String,
    reality_state: RealityState,
    target_state: TargetState,
}

#[derive(Serialize)]
struct CreateCovenantResponse {
    covenant_id: String,
}

#[derive(Deserialize)]
struct ExecuteStrikeRequest {
    covenant_id: String,
    target_repos: Vec<String>,
}

#[derive(Serialize)]
struct HealthResponse {
    status: String,
    deployment_modes: Vec<String>,
    version: String,
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter(EnvFilter::from_default_env())
        .init();

    // Load configuration
    let mut cfg_loader = config::Config::builder();
    
    // Check for config file
    let user_cfg = dirs_next::home_dir()
        .map(|h| h.join(".orchestrator").join("config.yaml"))
        .filter(|p| p.exists());
    
    if let Some(p) = user_cfg {
        tracing::info!("Loading config from {:?}", p);
        cfg_loader = cfg_loader.add_source(config::File::from(p));
    }
    
    // Load environment variables with ORCHESTRATOR_ prefix
    cfg_loader = cfg_loader.add_source(
        config::Environment::with_prefix("ORCHESTRATOR")
            .separator("__")
    );
    
    let settings = cfg_loader.build()?;
    
    // Check for HostedAI configuration
    let hosted_config = if let (Ok(base_url), Ok(api_key), Ok(pool_id)) = (
        settings.get_string("hosted_ai.base_url"),
        settings.get_string("hosted_ai.api_key"),
        settings.get_string("hosted_ai.pool"),
    ) {
        Some(HostedAIConfig {
            base_url,
            api_key,
            pool_id,
            enable_overcommit: settings.get_bool("hosted_ai.overcommit").unwrap_or(true),
        })
    } else {
        None
    };

    // Create MLX engine
    let mlx_engine = Arc::new(EnginePyMlx::new()?);
    
    // Create unified orchestrator
    let unified_orchestrator = Arc::new(
        UnifiedOrchestrator::new(mlx_engine, hosted_config)?
    );
    
    let app_state = AppState {
        unified_orchestrator,
    };

    let app = Router::new()
        // Health endpoint
        .route("/health", get(health))
        
        // Legacy MLX endpoints
        .route("/classify", post(classify_legacy))
        .route("/run", post(run_legacy))
        
        // Unified endpoints
        .route("/v2/process", post(process_unified))
        .route("/v2/covenant", post(create_covenant))
        .route("/v2/strike", post(execute_strike))
        
        // Add CORS support
        .layer(CorsLayer::permissive())
        .with_state(app_state);

    let addr: SocketAddr = "0.0.0.0:8080".parse()?;
    tracing::info!("Unified Orchestrator listening on {}", addr);
    
    let listener = tokio::net::TcpListener::bind(addr).await?;
    axum::serve(listener, app.into_make_service()).await?;
    
    Ok(())
}

async fn health() -> Json<HealthResponse> {
    Json(HealthResponse {
        status: "healthy".to_string(),
        deployment_modes: vec!["native".to_string(), "hosted_ai".to_string()],
        version: env!("CARGO_PKG_VERSION").to_string(),
    })
}

async fn classify_legacy(
    State(state): State<AppState>,
    Json(input): Json<TextIn>,
) -> Result<Json<ClassOut>, (axum::http::StatusCode, String)> {
    let start = std::time::Instant::now();
    
    let req = ClassifyRequest {
        text: input.text,
        max_length: Some(1000),
    };
    
    let result = state.unified_orchestrator.mlx_orchestrator()
        .classify(req)
        .await
        .map_err(|e| (axum::http::StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
    
    Ok(Json(ClassOut {
        category: result.category,
        complexity: format!("{:.2}", result.complexity),
        latency_ms: start.elapsed().as_millis(),
    }))
}

async fn run_legacy(
    State(state): State<AppState>,
    Json(input): Json<TextIn>,
) -> Result<Json<RunOut>, (axum::http::StatusCode, String)> {
    let req = RunRequest {
        text: input.text,
        max_tokens: Some(512),
        temperature: Some(0.7),
    };
    
    let result = state.unified_orchestrator.mlx_orchestrator()
        .run(req)
        .await
        .map_err(|e| (axum::http::StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
    
    Ok(Json(RunOut {
        output: result.text,
    }))
}

async fn process_unified(
    State(state): State<AppState>,
    Json(request): Json<UnifiedRequest>,
) -> Result<Json<harpoon_bridge::UnifiedResponse>, (axum::http::StatusCode, String)> {
    let result = state.unified_orchestrator
        .process(request)
        .await
        .map_err(|e| (axum::http::StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
    
    Ok(Json(result))
}

async fn create_covenant(
    State(state): State<AppState>,
    Json(request): Json<CreateCovenantRequest>,
) -> Result<Json<CreateCovenantResponse>, (axum::http::StatusCode, String)> {
    let builder = CovenantBuilder::new(request.title, request.description)
        .reality_state(request.reality_state)
        .target_state(request.target_state);
    
    let covenant_id = state.unified_orchestrator
        .create_covenant(builder)
        .await
        .map_err(|e| (axum::http::StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
    
    Ok(Json(CreateCovenantResponse { covenant_id }))
}

async fn execute_strike(
    State(state): State<AppState>,
    Json(request): Json<ExecuteStrikeRequest>,
) -> Result<Json<harpoon_bridge::strike::StrikeResult>, (axum::http::StatusCode, String)> {
    let result = state.unified_orchestrator
        .execute_strike(&request.covenant_id, request.target_repos)
        .await
        .map_err(|e| (axum::http::StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
    
    Ok(Json(result))
}

// Extension to provide mlx_orchestrator access for legacy endpoints
impl UnifiedOrchestrator {
    fn mlx_orchestrator(&self) -> &orchestrator::Orchestrator {
        &self.mlx_orchestrator
    }
}