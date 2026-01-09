//! ubiquity-equiv: group actions and equivariance tests

use ndarray::{Array1, Array2};
use ubiquity_kernel::Result;

pub trait GroupAction {
    /// Acts on a vector (input space)
    fn act(&self, x: &Array1<f32>) -> Array1<f32>;
}

/// Simple SO(2) rotation by angle theta on 2D vectors
pub struct SO2 { pub theta: f32 }
impl GroupAction for SO2 {
    fn act(&self, x: &Array1<f32>) -> Array1<f32> {
        assert_eq!(x.len(), 2);
        let (c, s) = (self.theta.cos(), self.theta.sin());
        let r = Array2::from_shape_vec((2,2), vec![c,-s,s,c]).unwrap();
        r.dot(x)
    }
}

/// Check equivariance: f(g·x) == rho(g)·f(x) up to tolerance
pub fn check_equivariance<F, G>(f: F, rho: G, g: &dyn GroupAction, x: &Array1<f32>, tol: f32) -> bool
where
    F: Fn(&Array1<f32>) -> Array1<f32>,
    G: Fn(&Array1<f32>) -> Array1<f32>,
{
    let lhs = f(&g.act(x));
    let rhs = rho(&f(x));
    let diff = &lhs - &rhs;
    diff.mapv(|v| v.abs()).sum() <= tol
}
