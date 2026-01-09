use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MintInputs {
    pub opportunities_sum: f64,   // Σ ucoin_mint_opportunity_i
    pub confidence: f64,          // 0..1
    pub trust: f64,               // unified T 0..1
    pub k: f64,                   // scale knob (default 0.10)
    pub tau: f64,                 // trust floor (default 0.70)
    pub reserves_share: f64,      // 0.2
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MintOutputs {
    pub mint_amount: f64,
    pub reserves_add: f64,
    pub g_t: f64,
}

pub fn compute(inputs: MintInputs) -> MintOutputs {
    let g_t = if inputs.trust < inputs.tau {
        0.0
    } else {
        (inputs.trust - inputs.tau) / (1.0 - inputs.tau)
    }.clamp(0.0, 1.0);

    let mint_amount = inputs.k * inputs.opportunities_sum * inputs.confidence * g_t;
    let reserves_add = inputs.reserves_share * mint_amount;

    MintOutputs { mint_amount, reserves_add, g_t }
}
