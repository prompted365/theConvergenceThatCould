use ndarray::Array1;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HygieneConfig {
    pub threshold: f32,
    pub cycle_interval_ms: u64,
}

pub trait HygieneCycle {
    fn score(&self, activity: &Array1<f32>) -> f32;
    fn accept(&self, score: f32, cfg: &HygieneConfig) -> bool {
        score >= cfg.threshold
    }
}

pub struct MeanHygiene;
impl HygieneCycle for MeanHygiene {
    fn score(&self, activity: &Array1<f32>) -> f32 {
        activity.mean().unwrap_or(0.0)
    }
}
