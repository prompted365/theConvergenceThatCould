use serde::{Serialize, Deserialize};
use rand::prelude::*;
use crate::nfs::NFS;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum ActorKind {
    AmplifierHunter,
    ConsensusBreaker,
    ToleranceEscalator,
    CadenceMimic,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StrategyActor {
    pub id: String,
    pub kind: ActorKind,
    pub risk: f64,        // 0..1
    pub momentum: f64,    // 0..1
    pub size: f64,        // position scalar
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TradeSignal {
    pub actor_id: String,
    pub strength: f64,     // -1..+1
    pub expected_horizon_s: f64,
}

impl StrategyActor {
    pub fn react(&self, nfs: &NFS, rng: &mut StdRng) -> TradeSignal {
        use ActorKind::*;
        let base = match self.kind {
            AmplifierHunter => nfs.spread_speed * nfs.consensus_elasticity,
            ConsensusBreaker => (1.0 - nfs.consensus_elasticity) * (nfs.spread_speed + 0.1),
            ToleranceEscalator => nfs.spread_speed * 0.5 + (nfs.stability_half_life / 3600.0).min(1.0) * 0.5,
            CadenceMimic => nfs.consensus_elasticity * 0.6 + nfs.spread_speed * 0.4,
        };

        let noise: f64 = rng.gen_range(-0.05..0.05);
        let strength = ((base * (self.momentum + 0.2)) - (self.risk * 0.1) + noise).clamp(-1.0, 1.0);

        TradeSignal {
            actor_id: self.id.clone(),
            strength,
            expected_horizon_s: (nfs.stability_half_life * (1.0 + self.momentum)).max(60.0),
        }
    }
}
