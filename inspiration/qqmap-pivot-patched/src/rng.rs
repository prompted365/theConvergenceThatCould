use rand::{RngCore, SeedableRng};
use rand::rngs::StdRng;

/// SplitMix64 finalizer for stable hash mixing
#[inline]
fn mix64(mut x: u64) -> u64 {
    x ^= x >> 30; 
    x = x.wrapping_mul(0xbf58476d1ce4e5b9);
    x ^= x >> 27; 
    x = x.wrapping_mul(0x94d049bb133111eb);
    x ^ (x >> 31)
}

/// Factory for creating deterministic RNG streams
pub struct RngFactory {
    master: StdRng,
}

impl RngFactory {
    /// Create RNG factory from master seed
    pub fn from_seed(seed: u64) -> Self {
        Self { 
            master: StdRng::seed_from_u64(seed) 
        }
    }
    
    /// Create a deterministic RNG stream for a specific component and tick
    /// 
    /// # Arguments
    /// * `stable_id` - Stable identifier for the component (e.g., actor index)
    /// * `tick` - Current simulation tick for temporal determinism
    pub fn stream_for(&mut self, stable_id: u64, tick: u64) -> StdRng {
        let base = self.master.next_u64();
        let id_mixed = mix64(stable_id.wrapping_mul(0x9e3779b97f4a7c15));
        let tick_mixed = mix64(tick);
        let final_seed = mix64(base ^ id_mixed ^ tick_mixed);
        
        StdRng::seed_from_u64(final_seed)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use rand::Rng;
    
    #[test]
    fn test_rng_factory_deterministic() {
        let mut factory1 = RngFactory::from_seed(42);
        let mut factory2 = RngFactory::from_seed(42);
        
        let mut rng1 = factory1.stream_for(1, 100);
        let mut rng2 = factory2.stream_for(1, 100);
        
        // Same seed, ID, and tick should produce identical streams
        for _ in 0..10 {
            assert_eq!(rng1.gen::<f64>(), rng2.gen::<f64>());
        }
    }
    
    #[test]
    fn test_rng_factory_different_streams() {
        let mut factory = RngFactory::from_seed(42);
        
        let mut rng1 = factory.stream_for(1, 100);
        let mut rng2 = factory.stream_for(2, 100); // Different ID
        let mut rng3 = factory.stream_for(1, 101); // Different tick
        
        // Different parameters should produce different values
        let val1 = rng1.gen::<f64>();
        let val2 = rng2.gen::<f64>();
        let val3 = rng3.gen::<f64>();
        
        assert_ne!(val1, val2);
        assert_ne!(val1, val3);
        assert_ne!(val2, val3);
    }
}