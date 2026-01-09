mod routes;
mod types;
mod metrics;

use axum::{routing::post, Router, response::IntoResponse};
use std::net::SocketAddr;
use std::sync::atomic::AtomicI64;
use routes::*;

#[derive(Clone)]
pub struct AppState {
    pub last_trust_score: std::sync::Arc<AtomicI64>,
}

#[tokio::main]
async fn main() {
    let state = AppState { last_trust_score: std::sync::Arc::new(AtomicI64::new(0)) };

    let app = Router::new()
        .route("/foreman/rate", post(rate_decision))
        .route("/foreman/coordinate", post(coordinate))
        .route("/foreman/mint", post(mint))
        .route("/metrics", axum::routing::get(|| async { metrics::render().into_response() }))
        .with_state(state);

    let addr = SocketAddr::from(([0, 0, 0, 0], 8080));
    println!("✅ Qwen Foreman listening on http://{addr}");
    axum::Server::bind(&addr).serve(app.into_make_service()).await.unwrap();
}
