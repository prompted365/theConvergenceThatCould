use serde::{Serialize, Deserialize};
use indexmap::IndexMap;

pub type NodeId = u32;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Edge { pub u: NodeId, pub v: NodeId, pub w: f64 } // non-negative

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Layer {
    pub id: String,
    pub nodes: Vec<NodeId>,
    pub edges: Vec<Edge>,
    #[serde(skip)]
    pub adj: Option<IndexMap<NodeId, Vec<(NodeId, f64)>>>,
}

impl Layer {
    pub fn build_adj(&mut self) {
        let mut m: IndexMap<NodeId, Vec<(NodeId, f64)>> = IndexMap::default();
        for &n in &self.nodes { m.entry(n).or_default(); }
        for e in &self.edges {
            if e.w < 0.0 { continue; } // guard against negative weights
            m.entry(e.u).or_default().push((e.v, e.w));
        }
        self.adj = Some(m);
    }
    #[inline]
    pub fn neighbors(&self, u: NodeId) -> &[(NodeId, f64)] {
        if let Some(adj) = &self.adj {
            if let Some(v) = adj.get(&u) { return v; }
        }
        &[]
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct FrontierKey { pub dist: f64, pub hops: u32, pub node: NodeId }

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct Frontier { pub keys: Vec<FrontierKey> }

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct Completed { pub nodes: Vec<NodeId> }
