//! ubiquity-quiver: quiver representation with arrows and activations

use ndarray::{Array2, Array1, Axis};
use serde::{Serialize, Deserialize};
use ubiquity_kernel::{NodeId, ArrowId, Result, UbiqError};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum Activation {
    Linear,
    Relu,
    Tanh,
}

impl Activation {
    fn apply(&self, v: &Array1<f32>) -> Array1<f32> {
        match self {
            Activation::Linear => v.clone(),
            Activation::Relu => v.mapv(|x| x.max(0.0)),
            Activation::Tanh => v.mapv(|x| x.tanh()),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Node {
    pub id: NodeId,
    pub dim: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Arrow {
    pub id: ArrowId,
    pub src: NodeId,
    pub dst: NodeId,
    pub w: Array2<f32>,
    pub b: Option<Array1<f32>>,
    pub act: Activation,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Quiver {
    pub nodes: Vec<Node>,
    pub arrows: Vec<Arrow>,
}

impl Quiver {
    pub fn forward(&self, inputs: &[(NodeId, Array1<f32>)]) -> Result<Vec<(NodeId, Array1<f32>)>> {
        // naive forward: single pass by arrow order; for DAGs, topological order works
        let mut state = std::collections::HashMap::<NodeId, Array1<f32>>::new();
        for (id, v) in inputs.iter() { state.insert(*id, v.clone()); }
        for a in &self.arrows {
            let x = state.get(&a.src).ok_or_else(|| UbiqError::Graph(format!("missing src {:?}", a.src)))?;
            if x.len() != a.w.shape()[1] {
                return Err(UbiqError::Dim(format!("arrow {:?} expected {}, got {}", a.id, a.w.shape()[1], x.len())));
            }
            let mut y = a.w.dot(x);
            if let Some(b) = &a.b { y = &y + b; }
            let y = a.act.apply(&y);
            state.insert(a.dst, y);
        }
        Ok(self.nodes.iter().filter_map(|n| state.get(&n.id).map(|v| (n.id, v.clone()))).collect())
    }
}
