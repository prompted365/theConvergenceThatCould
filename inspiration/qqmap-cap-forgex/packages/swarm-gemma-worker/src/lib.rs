use wasm_bindgen::prelude::*;
use serde::{Serialize, Deserialize};

#[derive(Serialize, Deserialize)]
pub struct TickInput { pub residues: Vec<f64>, pub market_type: String }

#[derive(Serialize, Deserialize)]
pub struct SwarmSignal { pub signal: f64, pub latency: u32 }

#[wasm_bindgen]
pub fn run_tick(input: &str) -> String {
    let parsed: TickInput = serde_json::from_str(input).unwrap_or(TickInput{ residues: vec![], market_type: "tick".into()});
    // toy signal: avg absolute residue, bounded
    let avg = if parsed.residues.is_empty() { 0.0 } else { parsed.residues.iter().map(|x| x.abs()).sum::<f64>() / parsed.residues.len() as f64 };
    let sig = (avg * 1.3).clamp(0.0, 1.0);
    let resp = SwarmSignal { signal: sig, latency: 9 };
    serde_json::to_string(&resp).unwrap()
}
