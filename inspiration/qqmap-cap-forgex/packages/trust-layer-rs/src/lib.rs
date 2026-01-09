use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BacktestIn {
    pub methodology: String,    // scientific|emotional|mixed
    pub stake: f64,
    pub metrics: HashMap<String, f64>, // e.g., {"sharpe":1.2,"dd":0.12}
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TrustOut {
    pub t_sci: f64,
    pub t_emo: f64,
    pub t: f64,
    pub alpha: f64,
}

/// Compute scientific trust metric from backtest metrics.
fn scientific_score(metrics: &HashMap<String, f64>) -> f64 {
    let sharpe = *metrics.get("sharpe").unwrap_or(&0.0);
    let dd = *metrics.get("dd").unwrap_or(&0.0); // max drawdown (0..1)
    let ci_width = *metrics.get("ci_width").unwrap_or(&0.2); // smaller is better
    let sharpe_term = (sharpe / 3.0).clamp(0.0, 1.0);
    let dd_term = (1.0 - dd).clamp(0.0, 1.0);
    let ci_term = (1.0 - ci_width).clamp(0.0, 1.0);
    0.5 * sharpe_term + 0.3 * dd_term + 0.2 * ci_term
}

/// Emotional trust as function of stake comfort and consistency proxy.
fn emotional_score(stake: f64, metrics: &HashMap<String, f64>) -> f64 {
    let comfort = (stake / 20000.0).clamp(0.0, 0.3); // higher stake implies more commitment
    let consistency = *metrics.get("consistency").unwrap_or(&0.6);
    (0.4 + comfort) * 0.5 + consistency * 0.5
}

/// Unified trust with alpha weighting (investor-chosen).
pub fn score(input: BacktestIn) -> TrustOut {
    let t_sci = scientific_score(&input.metrics);
    let t_emo = emotional_score(input.stake, &input.metrics);
    let alpha = match input.methodology.as_str() {
        "scientific" => 0.7,
        "emotional" => 0.3,
        _ => 0.5,
    };
    let t = (alpha * t_sci + (1.0 - alpha) * t_emo).clamp(0.0, 1.0);
    TrustOut { t_sci, t_emo, t, alpha }
}
