
use serde::{Serialize, Deserialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum RegistryOp {
    Deposit,
    Recover,
    Remove,
    Redeploy,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Partition {
    pub id: usize,
    pub motif_id: String,       // "{motif}:{feature}"
    pub weight_snapshot: f64,   // last committed value
    pub last_op: RegistryOp,
    pub hot: bool,              // hot vs cold partition
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DnaCassetteLayer {
    pub partitions: Vec<Partition>,
}

impl DnaCassetteLayer {
    pub fn from_registry(registry: &crate::perception::PerceptionMotifRegistry) -> Self {
        let mut partitions = Vec::new();
        let mut pid = 0usize;
        for m in &registry.motifs {
            for (k, v) in &m.weights {
                partitions.push(Partition {
                    id: pid,
                    motif_id: format!("{}:{}", m.id, k),
                    weight_snapshot: *v,
                    last_op: RegistryOp::Deposit,
                    hot: true,
                });
                pid += 1;
            }
        }
        Self { partitions }
    }

    pub fn operate(&mut self, motif_key: &str, op: RegistryOp, value: Option<f64>) {
        if let Some(p) = self.partitions.iter_mut().find(|p| p.motif_id == motif_key) {
            match op {
                RegistryOp::Deposit | RegistryOp::Redeploy => {
                    if let Some(v) = value { p.weight_snapshot = v; }
                }
                RegistryOp::Recover => { /* no-op */ }
                RegistryOp::Remove => { p.weight_snapshot = 0.0; }
            }
            p.last_op = op;
        }
    }
}
