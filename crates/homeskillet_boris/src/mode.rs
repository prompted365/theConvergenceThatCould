//! Boris operational modes

use serde::{Serialize, Deserialize};

/// Operational modes for HomeSkilletBoris
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum BorisMode {
    /// Building new infrastructure (Strike-dominant)
    Constructor,

    /// Operating AS infrastructure (Fusion-dominant)
    Infrastructure,

    /// Governing existing infrastructure (Covenant-dominant)
    Governor,

    /// Multiple modes simultaneously
    Hybrid,
}

impl BorisMode {
    /// Check if this mode allows spawning children
    pub fn can_spawn(&self) -> bool {
        matches!(self, Self::Governor | Self::Hybrid)
    }

    /// Check if this mode allows parallel execution
    pub fn supports_parallel(&self) -> bool {
        matches!(self, Self::Constructor | Self::Hybrid)
    }

    /// Check if this mode requires covenant
    pub fn requires_covenant(&self) -> bool {
        true // All modes start with covenant
    }

    /// Get the dominant pattern for this mode
    pub fn dominant_pattern(&self) -> &'static str {
        match self {
            Self::Constructor => "Strike",
            Self::Infrastructure => "Fusion",
            Self::Governor => "Covenant",
            Self::Hybrid => "Mixed",
        }
    }
}

impl Default for BorisMode {
    fn default() -> Self {
        Self::Governor
    }
}

impl std::fmt::Display for BorisMode {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{:?}", self)
    }
}