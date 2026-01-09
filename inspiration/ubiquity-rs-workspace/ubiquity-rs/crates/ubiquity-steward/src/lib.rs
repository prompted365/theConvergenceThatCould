//! ubiquity-steward: steward ring rotation (VRF-like placeholder)

use rand::{SeedableRng, Rng};
use rand::rngs::StdRng;
use serde::{Serialize, Deserialize};
use sha2::{Sha256, Digest};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Steward { pub id: String, pub weight: u64 }

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StewardRing { pub members: Vec<Steward> }

impl StewardRing {
    pub fn rotate(&self, seed: u64, m_of_n: usize) -> Vec<Steward> {
        let mut rng = StdRng::seed_from_u64(seed);
        let mut indices: Vec<usize> = (0..self.members.len()).collect();
        indices.shuffle(&mut rng);
        indices.into_iter().take(m_of_n).map(|i| self.members[i].clone()).collect()
    }

    pub fn vrf_challenge(&self, context: &[u8]) -> [u8; 32] {
        let mut hasher = Sha256::new();
        hasher.update(context);
        hasher.finalize().into()
    }
}
