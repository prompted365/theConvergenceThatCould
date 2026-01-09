//! ubiquity-hyperquiver: multilinear hyperedges

use ndarray::{Array1, Array2};
use ubiquity_kernel::UbiqError;

/// k-ary hyperedge modeled as multilinear map via tensor folding (naive)
pub struct HyperEdge {
    pub dims: Vec<usize>,   // input dims for each leg
    pub out_dim: usize,
    pub weights: Vec<Array2<f32>>, // simple chain of bilinear projections for demo
}

impl HyperEdge {
    pub fn apply(&self, inputs: &[Array1<f32>]) -> Result<Array1<f32>, UbiqError> {
        if inputs.len() != self.dims.len() { return Err(UbiqError::Dim("arity mismatch".into())); }
        // Fold inputs through chained bilinear maps (placeholder)
        let mut acc = inputs[0].clone();
        for (i, w) in self.weights.iter().enumerate() {
            if i+1 >= inputs.len() { break; }
            let next = &inputs[i+1];
            // concatenate [acc | next] and project
            let mut cat = Array1::<f32>::zeros(acc.len() + next.len());
            cat.slice_mut(ndarray::s![..acc.len()]).assign(&acc);
            cat.slice_mut(ndarray::s![acc.len()..]).assign(next);
            acc = w.dot(&cat);
        }
        Ok(acc)
    }
}
