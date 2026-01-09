use serde::{Serialize, Deserialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UCoinBuffer {
    pub current_supply: f64,
    pub reserves: f64,
    pub usd_rate: f64,
    pub stability_dampening: f64, // 0..1 fraction of shock damped
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UCoinPolicy {
    pub elasticity_nudge_threshold: f64, // trigger when consensus fracture exceeds this
    pub realized_gap_threshold: f64,     // trigger when NFS->realized gap exceeds this
    pub mint_gate_fidelity: f64,         // backtest→live fidelity min
    pub last_rate_decision: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MintEvent {
    pub pattern_id: String,
    pub amount: f64,
    pub confidence: f64,
}

impl UCoinBuffer {
    pub fn new() -> Self {
        Self { current_supply: 1_000_000.0, reserves: 200_000.0, usd_rate: 1.0, stability_dampening: 0.6 }
    }
}

impl UCoinPolicy {
    pub fn new() -> Self {
        Self {
            elasticity_nudge_threshold: 0.2,
            realized_gap_threshold: 0.15,
            mint_gate_fidelity: 0.7,
            last_rate_decision: None,
        }
    }

    /// decide a new rate based on consensus elasticity and realized gap
    pub fn decide_rate(&mut self, buffer: &mut UCoinBuffer, consensus_elasticity: f64, realized_gap: f64) -> f64 {
        let mut rate = buffer.usd_rate;
        if (1.0 - consensus_elasticity) > self.elasticity_nudge_threshold {
            rate *= 0.985; // slight easing when fracture is high
        }
        if realized_gap > self.realized_gap_threshold {
            rate *= 1.015; // tighten when model underestimates volatility
        }
        buffer.usd_rate = rate;
        self.last_rate_decision = Some(rate);
        rate
    }

    /// conservative mint based on pattern confidence and verified fidelity
    pub fn mint(&self, buffer: &mut UCoinBuffer, pattern_id: &str, confidence: f64, fidelity: f64) -> Option<MintEvent> {
        if fidelity < self.mint_gate_fidelity { return None; }
        let amount = (confidence * 1000.0).max(50.0);
        buffer.current_supply += amount;
        buffer.reserves += amount * 0.2;
        Some(MintEvent { pattern_id: pattern_id.into(), amount, confidence })
    }
}
