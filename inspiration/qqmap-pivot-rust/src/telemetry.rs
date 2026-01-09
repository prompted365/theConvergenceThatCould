use serde::{Deserialize, Serialize};
use chrono::{DateTime, Utc};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LexicalContext {
    pub id: String,
    pub timestamp: DateTime<Utc>,
    pub text: String,
    pub cadence_bpm: f64,      // crude cadence estimate from syllable rate
    pub pitch_var: f64,        // proxy for prosody range
    pub controversy_score: f64,// simple classifier output [0,1]
    pub bitterness_score: f64, // semantic 'bitter' cue presence [0,1]
    pub heat_score: f64,       // 'spicy/edge' cues [0,1]
    pub audience_split: f64,   // inferred split [0,1]
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MarketTick {
    pub ts: DateTime<Utc>,
    pub symbol: String,
    pub price: f64,
    pub volume: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct Telemetry {
    pub contexts: Vec<LexicalContext>,
    pub ticks: Vec<MarketTick>,
}

impl Telemetry {
    pub fn push_context(&mut self, ctx: LexicalContext) { self.contexts.push(ctx); }
    pub fn push_tick(&mut self, t: MarketTick) { self.ticks.push(t); }

    pub fn latest_price(&self, symbol: &str) -> Option<f64> {
        self.ticks.iter().rev().find(|t| t.symbol == symbol).map(|t| t.price)
    }
}
