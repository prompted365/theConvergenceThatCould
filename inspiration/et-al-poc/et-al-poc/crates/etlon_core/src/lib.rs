use ndarray::{Array1, Array2, Axis};

/// EtlonNetwork: simple layered network with Hebbian update
pub struct EtlonNetwork {
    pub layers: Vec<Array2<f32>>,
    pub ltp_trace: Option<Array2<f32>>,
}

impl EtlonNetwork {
    pub fn new(input_dim: usize, hidden_dims: &[usize], output_dim: usize) -> Self {
        let mut dims = vec![input_dim];
        dims.extend_from_slice(hidden_dims);
        dims.push(output_dim);

        let mut layers = Vec::with_capacity(dims.len() - 1);
        for win in dims.windows(2) {
            let (a, b) = (win[0], win[1]);
            // zero-init weights (POC); prod would randomize small
            layers.push(Array2::<f32>::zeros((a, b)));
        }
        Self { layers, ltp_trace: None }
    }

    /// Forward pass: linear activations (POC); replace with nonlinearity if desired.
    pub fn forward(&self, input: &Array1<f32>) -> Array1<f32> {
        let mut act = input.clone();
        for w in &self.layers {
            // act (n) -> (1,n) dot (n,m) = (1,m)
            let mut out = Array1::<f32>::zeros(w.len_of(Axis(1)));
            for j in 0..w.len_of(Axis(1)) {
                let mut s = 0.0;
                for i in 0..w.len_of(Axis(0)) {
                    s += act[i] * w[[i, j]];
                }
                out[j] = s;
            }
            act = out;
        }
        act
    }

    /// Hebbian update on the last layer: ΔW = η * pre ⊗ post
    pub fn hebbian_update(&mut self, pre: &Array1<f32>, post: &Array1<f32>, lr: f32) {
        if let Some(last) = self.layers.last_mut() {
            let (n, m) = (last.len_of(Axis(0)), last.len_of(Axis(1)));
            assert_eq!(pre.len(), n, "pre length must match last layer rows");
            assert_eq!(post.len(), m, "post length must match last layer cols");

            for i in 0..n {
                for j in 0..m {
                    last[[i, j]] += lr * pre[i] * post[j];
                }
            }
        }
    }
}
