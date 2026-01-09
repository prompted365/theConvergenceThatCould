//! ubiquity-bench: small harnesses that align with reviewer benchmarks

use ndarray::{Array2, Array1};
use rand::{SeedableRng, Rng};
use rand::rngs::StdRng;

pub fn equivariance_demo() -> bool {
    use ubiquity_equiv::{SO2, check_equivariance};
    let f = |x: &Array1<f32>| x.clone(); // identity
    let rho = |y: &Array1<f32>| y.clone(); // trivial rep
    let g = SO2 { theta: std::f32::consts::FRAC_PI_2 };
    let x = Array1::from_vec(vec![1.0, 0.0]);
    check_equivariance(f, rho, &g, &x, 1e-5)
}

pub fn tn_compress_demo() -> (usize, usize) {
    use ubiquity_tn::low_rank_factorize;
    let mut rng = StdRng::seed_from_u64(42);
    let (m, n) = (64, 64);
    let w = Array2::from_shape_fn((m, n), |_| rng.gen::<f32>());
    let (u, v_t) = low_rank_factorize(&w, 8).unwrap();
    (u.shape()[1], v_t.shape()[0])
}
