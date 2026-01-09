use axum::{Json, extract::State};
use serde_json::json;
use crate::types::*;
use crate::AppState;
use trust_layer_rs::{BacktestIn, score};
use ucoin_mint_policy::{MintInputs, compute};
use std::collections::HashMap;
use crate::metrics::{MINT_EVENTS, AGENT_LATENCY};

pub async fn rate_decision(State(state): State<AppState>) -> Json<serde_json::Value> {
    let rate = {
        // very simple demo: base 1.0 with tiny drift based on last trust
        let t = state.last_trust_score.load(std::sync::atomic::Ordering::Relaxed) as f64 / 1000.0;
        (1.0 + (t * 0.05)).clamp(0.95, 1.10)
    };
    Json(json!({
        "rate_usd": rate,
        "ubiqlabel": { "intent": "rate-decision" }
    }))
}

pub async fn coordinate(Json(req): Json<CoordinateReq>) -> Json<serde_json::Value> {
    // In a real system we'd pick shards; here we reply with a plausible plan
    let agents = 18usize;
    let execution = "windows: 3-15ms; velocity: ~220 tps";
    Json(json!({
        "agents": agents, "pattern": req.pattern_id, "execution": execution
    }))
}

pub async fn mint(State(state): State<AppState>) -> Json<MintResp> {
    // Simulate trust scoring from a recent scientific run
    let mut metrics = HashMap::new();
    metrics.insert("sharpe".to_string(), 1.2);
    metrics.insert("dd".to_string(), 0.12);
    let bt = BacktestIn { methodology: "scientific".into(), stake: 5000.0, metrics };
    let t_out = score(bt);

    state.last_trust_score.store((t_out.t * 1000.0) as i64, std::sync::atomic::Ordering::Relaxed);

    let inputs = MintInputs {
        opportunities_sum: 800.0,
        confidence: 0.82,
        trust: t_out.t,
        k: 0.10,
        tau: 0.70,
        reserves_share: 0.20,
    };
    let out = compute(inputs);

    MINT_EVENTS.inc();
    AGENT_LATENCY.observe(6.2);

    Json(MintResp {
        minted: (out.mint_amount * 100.0).round() / 100.0,
        confidence: 0.82,
        reserves_add: (out.reserves_add * 100.0).round() / 100.0,
        ubiqlabel: json!({"intent":"mint","anchor_prev":"⟨h_{t-1},⊥₀⟩","anchor_next":"⟨h_t,⊥₀⟩"}),
    })
}
