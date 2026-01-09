use qqmap::*;
use serde::{Serialize, Deserialize};
use chrono::{DateTime, Utc};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

/// Snapshot of engine state for testing
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EngineSnapshot {
    pub generation: u64,
    pub nfs: Option<NFS>,
    pub signals: Vec<TradeSignal>,
    pub mint_event: Option<MintEvent>,
    pub ucoin_supply: f64,
    pub ucoin_reserves: f64,
    pub ucoin_rate: f64,
    pub telemetry_tick_count: usize,
    pub telemetry_context_count: usize,
}

/// Test adapter that wraps the engine for deterministic testing
pub struct EngineAdapter {
    pub engine: Engine,
    pub start_time: Instant,
}

impl EngineAdapter {
    /// Create new adapter with deterministic configuration
    pub fn new_deterministic(seed: u64, symbol: &str) -> Self {
        let cfg = EngineCfg {
            mutation_rate: 0.01,
            seed,
            symbol: symbol.to_string(),
        };
        
        Self {
            engine: Engine::new(cfg),
            start_time: Instant::now(),
        }
    }
    
    /// Inject market tick and measure processing time
    pub fn inject_market_tick(&mut self, tick: MarketTick) -> Duration {
        let start = Instant::now();
        self.engine.telemetry.push_tick(tick);
        start.elapsed()
    }
    
    /// Inject lexical context and measure processing time
    pub fn inject_lexical_context(&mut self, context: LexicalContext) -> Duration {
        let start = Instant::now();
        self.engine.telemetry.push_context(context);
        start.elapsed()
    }
    
    /// Run engine cycle and measure processing time
    pub fn cycle(&mut self) -> Duration {
        let start = Instant::now();
        self.engine.cycle();
        start.elapsed()
    }
    
    /// Get snapshot of current engine state
    pub fn snapshot(&self) -> EngineSnapshot {
        let state = &self.engine.state;
        EngineSnapshot {
            generation: state.generation,
            nfs: state.last_nfs,
            signals: state.last_signals.clone(),
            mint_event: state.last_mint.clone(),
            ucoin_supply: self.engine.ucoin_buf.current_supply,
            ucoin_reserves: self.engine.ucoin_buf.reserves,
            ucoin_rate: self.engine.ucoin_buf.usd_rate,
            telemetry_tick_count: self.engine.telemetry.ticks.len(),
            telemetry_context_count: self.engine.telemetry.contexts.len(),
        }
    }
    
    /// Get latest price for symbol
    pub fn latest_price(&self, symbol: &str) -> Option<f64> {
        self.engine.telemetry.latest_price(symbol)
    }
    
    /// Get uptime duration
    pub fn uptime(&self) -> Duration {
        self.start_time.elapsed()
    }
}