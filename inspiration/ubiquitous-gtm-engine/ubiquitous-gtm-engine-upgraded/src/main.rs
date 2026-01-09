mod api;
mod auth;
mod db;
mod models;
mod config_loader;
mod triggers;
mod slack;

use anyhow::Result;
use axum::{routing::{get, post}, Router};
use tower_http::cors::{Any, CorsLayer};
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};
use std::net::SocketAddr;

#[tokio::main]
async fn main() -> Result<()> {
    dotenvy::dotenv().ok();
    tracing_subscriber::registry()
        .with(tracing_subscriber::EnvFilter::from_default_env())
        .with(tracing_subscriber::fmt::layer())
        .init();

    let pool = db::init_sqlite().await?;
    db::run_migrations(&pool).await?;

    let app_state = api::AppState::new(pool).await?;

    let cors = CorsLayer::very_permissive()
        .allow_origin(Any)
        .allow_headers(Any)
        .allow_methods(Any);

    let app = Router::new()
        .route("/", get(api::ui_index))
        .route("/api/health", get(api::health))
        .route("/api/kpis", get(api::get_kpis).post(api::set_kpi))
        .route("/api/events", post(api::post_event))
        .route("/api/ingest/:partner", post(api::ingest_partner))
        .route("/api/milestones", get(api::get_milestones))
        .route("/api/milestones/evaluate", post(api::evaluate_milestones))
        .route("/api/graph", get(api::get_graph))
        .with_state(app_state)
        .layer(cors);

    let addr = SocketAddr::from(([127,0,0,1], 8080));
    tracing::info!("listening on http://{addr}");
    axum::serve(tokio::net::TcpListener::bind(addr).await?, app).await?;
    Ok(())
}
