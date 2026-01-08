//! HomeSkilletBoris v1.0.0 - Anchored orchestration layer for operationTorque

pub mod mode;
pub mod covenant;
pub mod fusion;
pub mod strike;
pub mod cadence;
pub mod boundary;
pub mod state;
pub mod errors;

use std::sync::Arc;
use parking_lot::RwLock;
use dashmap::DashMap;
use uuid::Uuid;
use serde::{Serialize, Deserialize};
use anyhow::Result;

pub use mode::BorisMode;
pub use boundary::BorisBoundary;
pub use covenant::{Covenant, CovenantBuilder};
pub use fusion::FusionOrchestrator;
pub use strike::StrikeExecutor;
pub use cadence::CadenceConductor;
pub use state::BorisState;
pub use errors::BorisError;

/// Mission type for Boris execution
#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct Mission {
    pub id: uuid::Uuid,
    pub title: String,
    pub description: String,
    pub requires_building: bool,
    pub requires_processing: bool,
    pub requires_governance: bool,
    pub is_complex: bool,
}

/// Configuration for HomeSkilletBoris
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BorisConfig {
    pub mode: BorisMode,
    pub boundaries: BorisBoundary,
    pub cadence_enabled: bool,
    pub tempo_bpm: u32,
}

impl Default for BorisConfig {
    fn default() -> Self {
        Self {
            mode: BorisMode::Governor,
            boundaries: BorisBoundary::default(),
            cadence_enabled: true,
            tempo_bpm: 120,
        }
    }
}

/// Main HomeSkilletBoris orchestrator
pub struct HomeSkilletBoris {
    id: Uuid,
    mode: Arc<RwLock<BorisMode>>,
    config: BorisConfig,
}

impl HomeSkilletBoris {
    pub fn new(config: BorisConfig) -> Self {
        Self {
            id: Uuid::new_v4(),
            mode: Arc::new(RwLock::new(config.mode.clone())),
            config,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_boris_creation() {
        let config = BorisConfig::default();
        let boris = HomeSkilletBoris::new(config);
        assert!(!boris.id.is_nil());
    }
}
