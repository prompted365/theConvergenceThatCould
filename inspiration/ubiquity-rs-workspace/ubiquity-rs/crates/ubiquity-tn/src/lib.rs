//! ubiquity-tn: tensor-network style helpers (skeleton)

use ndarray::{Array2, Array1};
use ubiquity_kernel::{Result, UbiqError};

/// Low-rank factorization placeholder (replace with SVD when available)
pub fn low_rank_factorize(w: &Array2<f32>, r: usize) -> Result<(Array2<f32>, Array2<f32>)> {
    let (m, n) = (w.shape()[0], w.shape()[1]);
    if r == 0 || r > m.min(n) { return Err(UbiqError::Dim("invalid rank".into())); }
    // naive split: take first r rows/cols as a placeholder
    let u = w.slice(ndarray::s![.., 0..r]).to_owned();
    let v_t = w.slice(ndarray::s![0..r, ..]).to_owned();
    Ok((u, v_t))
}

/// Apply factorized layers: y = (U @ (V^T x))
pub fn apply_factorized(u: &Array2<f32>, v_t: &Array2<f32>, x: &Array1<f32>) -> Array1<f32> {
    let tmp = v_t.dot(x);
    u.dot(&tmp)
}
