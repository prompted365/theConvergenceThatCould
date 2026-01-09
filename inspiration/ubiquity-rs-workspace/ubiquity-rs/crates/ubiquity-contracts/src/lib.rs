//! ubiquity-contracts: value contracts as functors over quivers

use serde::{Serialize, Deserialize};
use ubiquity_quiver::Quiver;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum ContractKind { Spawn, Completion, Collaboration, Innovation }

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Contract {
    pub kind: ContractKind,
    pub metadata: serde_json::Value,
}

pub trait ContractFunctor {
    fn apply(&self, q: &Quiver, contract: &Contract) -> Quiver;
}
