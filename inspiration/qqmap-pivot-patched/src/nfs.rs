use serde::{Serialize, Deserialize};

/// Narrative Folding Signature — predicted dynamics for narrative propagation
#[derive(Debug, Clone, Copy, Serialize, Deserialize, Default)]
pub struct NFS {
    /// speed of narrative spread (0..1)
    pub spread_speed: f64,
    /// elasticity of consensus (how likely split resolves; 0 brittle .. 1 elastic)
    pub consensus_elasticity: f64,
    /// half-life of stability (how long the consensus holds), seconds (scaled)
    pub stability_half_life: f64,
}

impl NFS {
    pub fn bounded() -> Self {
        Self { spread_speed: 0.0, consensus_elasticity: 0.0, stability_half_life: 0.0 }
    }
}
