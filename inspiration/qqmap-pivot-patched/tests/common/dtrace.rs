use std::collections::hash_map::DefaultHasher;
use std::hash::{Hash, Hasher};

/// Determinism trace for comparing execution paths across runs
pub struct DetTrace {
    hasher: DefaultHasher,
    counter: u64,
}

impl DetTrace {
    /// Create new determinism tracer
    pub fn new() -> Self {
        Self {
            hasher: DefaultHasher::new(),
            counter: 0,
        }
    }
    
    /// Feed a floating point value into the trace
    pub fn feed_f64(&mut self, v: f64) {
        self.counter += 1;
        v.to_bits().hash(&mut self.hasher);
        self.counter.hash(&mut self.hasher);
    }
    
    /// Feed an integer value into the trace
    pub fn feed_u64(&mut self, v: u64) {
        self.counter += 1;
        v.hash(&mut self.hasher);
        self.counter.hash(&mut self.hasher);
    }
    
    /// Feed a string into the trace
    pub fn feed_str(&mut self, s: &str) {
        self.counter += 1;
        s.hash(&mut self.hasher);
        self.counter.hash(&mut self.hasher);
    }
    
    /// Feed an NFS state into the trace
    pub fn feed_nfs(&mut self, nfs: &qqmap::NFS) {
        self.feed_f64(nfs.spread_speed);
        self.feed_f64(nfs.consensus_elasticity);
        self.feed_f64(nfs.stability_half_life);
    }
    
    /// Feed trade signals into the trace
    pub fn feed_signals(&mut self, signals: &[qqmap::TradeSignal]) {
        self.feed_u64(signals.len() as u64);
        for signal in signals {
            self.feed_str(&signal.actor_id);
            self.feed_f64(signal.strength);
            self.feed_f64(signal.expected_horizon_s);
        }
    }
    
    /// Feed UCoin state into the trace
    pub fn feed_ucoin_state(&mut self, supply: f64, reserves: f64, rate: f64) {
        self.feed_f64(supply);
        self.feed_f64(reserves);
        self.feed_f64(rate);
    }
    
    /// Get the final hash digest
    pub fn finish(&self) -> u64 {
        self.hasher.finish()
    }
    
    /// Get the number of values fed into the trace
    pub fn count(&self) -> u64 {
        self.counter
    }
}

impl Default for DetTrace {
    fn default() -> Self {
        Self::new()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    
    #[test]
    fn test_det_trace_deterministic() {
        let mut trace1 = DetTrace::new();
        let mut trace2 = DetTrace::new();
        
        // Feed identical values
        trace1.feed_f64(1.23456);
        trace1.feed_u64(42);
        trace1.feed_str("test");
        
        trace2.feed_f64(1.23456);
        trace2.feed_u64(42);
        trace2.feed_str("test");
        
        assert_eq!(trace1.finish(), trace2.finish());
        assert_eq!(trace1.count(), trace2.count());
    }
    
    #[test]
    fn test_det_trace_different_values() {
        let mut trace1 = DetTrace::new();
        let mut trace2 = DetTrace::new();
        
        trace1.feed_f64(1.23456);
        trace2.feed_f64(1.23457); // Slightly different
        
        assert_ne!(trace1.finish(), trace2.finish());
    }
    
    #[test]
    fn test_det_trace_order_sensitive() {
        let mut trace1 = DetTrace::new();
        let mut trace2 = DetTrace::new();
        
        // Different order should produce different hashes
        trace1.feed_f64(1.0);
        trace1.feed_f64(2.0);
        
        trace2.feed_f64(2.0);
        trace2.feed_f64(1.0);
        
        assert_ne!(trace1.finish(), trace2.finish());
    }
}