//! ubiquity-bridge: classical ↔ Hilbert feature maps (Random Fourier Features)

use ndarray::{Array1, Array2, Array};
use rand::{Rng, SeedableRng};
use rand::rngs::StdRng;
use serde::{Serialize, Deserialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RffKernel {
    pub out_dim: usize,
    pub sigma: f32,
    pub seed: u64,
    pub w: Array2<f32>,
    pub b: Array1<f32>,
}

impl RffKernel {
    pub fn new(in_dim: usize, out_dim: usize, sigma: f32, seed: u64) -> Self {
        let mut rng = StdRng::seed_from_u64(seed);
        let w = Array2::from_shape_fn((out_dim, in_dim), |_| {
            let z: f32 = rng.sample::<f32, _>(rand::distributions::StandardNormal);
            z / sigma
        });
        let b = Array1::from_shape_fn(out_dim, |_| rng.gen::<f32>() * std::f32::consts::TAU);
        Self { out_dim, sigma, seed, w, b }
    }

    /// φ(x) = sqrt(2/D) cos(Wx + b)
    pub fn lift(&self, x: &Array1<f32>) -> Array1<f32> {
        let proj = self.w.dot(x) + &self.b;
        proj.mapv(|t| ((t).cos()) * (2.0f32 / self.out_dim as f32).sqrt())
    }
}
