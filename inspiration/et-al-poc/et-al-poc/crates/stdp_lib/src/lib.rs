use ndarray::{Array1, Array2};

/// Spike-Timing Dependent Plasticity parameters
#[derive(Clone, Copy, Debug)]
pub struct Stdp {
    pub tau_plus: f32,
    pub tau_minus: f32,
    pub a_plus: f32,
    pub a_minus: f32,
}

impl Stdp {
    pub fn new(tau_plus: f32, tau_minus: f32, a_plus: f32, a_minus: f32) -> Self {
        Self { tau_plus, tau_minus, a_plus, a_minus }
    }

    /// Update weights given pre/post "spikes" (here: real vectors).
    /// Pure-Rust path by default; optional C-FFI available via feature flag.
    pub fn update_weights(&self, pre: &Array1<f32>, post: &Array1<f32>, weights: &mut Array2<f32>) {
        #[cfg(feature = "c-ffi")]
        {
            // Safety: ensure contiguous and lengths match
            assert_eq!(weights.nrows(), pre.len());
            assert_eq!(weights.ncols(), post.len());
            unsafe {
                ffi_bridge::stdp_update(
                    pre.as_ptr(),
                    post.as_ptr(),
                    weights.as_mut_ptr(),
                    pre.len() as i32, 
                    self.tau_plus,
                    self.tau_minus,
                    self.a_plus,
                    self.a_minus,
                );
            }
            return;
        }

        // Fallback: simple asymmetric rule (scalar loop)
        let n = pre.len();
        let m = post.len();
        assert_eq!(weights.nrows(), n);
        assert_eq!(weights.ncols(), m);

        for i in 0..n {
            for j in 0..m {
                let dt = post[j] - pre[i];
                let delta = if dt > 0.0 {
                    self.a_plus * (-dt / self.tau_plus).exp()
                } else {
                    -self.a_minus * ( dt / self.tau_minus).exp()
                };
                weights[[i, j]] += delta;
            }
        }
    }
}
