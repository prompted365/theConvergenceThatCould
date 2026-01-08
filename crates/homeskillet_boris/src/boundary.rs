//! Boundary system for operational constraints

use std::collections::HashSet;
use serde::{Serialize, Deserialize};
use anyhow::Result;

/// Operational boundaries for Boris instances
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BorisBoundary {
    pub target: BoundaryTarget,
    pub scope: BoundaryScope,
    pub permissions: Permissions,
}

/// Target of the boundary
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum BoundaryTarget {
    Within,   // Operating within existing infrastructure
    Without,  // Operating outside existing infrastructure
    Around,   // Operating around (orchestrating) infrastructure
    Through,  // Operating through (transforming) infrastructure
    Nested,   // Operating in nested context
}

/// Scope of operations
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BoundaryScope {
    pub repositories: Option<HashSet<String>>,
    pub tools: Option<HashSet<String>>,
    pub pipelines: Option<HashSet<String>>,
    pub ventures: Option<HashSet<String>>,
}

/// Permissions within boundaries
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Permissions {
    pub can_read: bool,
    pub can_write: bool,
    pub can_execute: bool,
    pub can_spawn: bool,
    pub can_network: bool,
    pub can_modify_infrastructure: bool,
}

impl Default for BorisBoundary {
    fn default() -> Self {
        Self {
            target: BoundaryTarget::Within,
            scope: BoundaryScope::default(),
            permissions: Permissions::default(),
        }
    }
}

impl Default for BoundaryScope {
    fn default() -> Self {
        Self {
            repositories: None,
            tools: None,
            pipelines: None,
            ventures: None,
        }
    }
}

impl Default for Permissions {
    fn default() -> Self {
        Self {
            can_read: true,
            can_write: false,
            can_execute: false,
            can_spawn: false,
            can_network: false,
            can_modify_infrastructure: false,
        }
    }
}

impl BorisBoundary {
    /// Create boundaries for a sub-covenant
    pub fn for_sub_covenant(covenant: &crate::covenant::Covenant) -> Self {
        Self {
            target: BoundaryTarget::Nested,
            scope: BoundaryScope {
                repositories: Some(
                    covenant.reality_state.repositories
                        .iter()
                        .cloned()
                        .collect()
                ),
                tools: Some(
                    covenant.reality_state.tools
                        .iter()
                        .cloned()
                        .collect()
                ),
                pipelines: None,
                ventures: None,
            },
            permissions: Permissions {
                can_read: true,
                can_write: true,
                can_execute: true,
                can_spawn: false,
                can_network: true,
                can_modify_infrastructure: false,
            },
        }
    }

    /// Check if spawning is permitted
    pub fn can_spawn(&self) -> bool {
        self.permissions.can_spawn
    }

    /// Validate a mission against boundaries
    pub fn validate_mission(&self, mission: &crate::Mission) -> Result<()> {
        // Check if mission requires permissions we don't have
        if mission.requires_building && !self.permissions.can_write {
            return Err(anyhow::anyhow!("Mission requires write permission"));
        }

        if mission.requires_processing && !self.permissions.can_execute {
            return Err(anyhow::anyhow!("Mission requires execute permission"));
        }

        if mission.requires_governance && !self.permissions.can_modify_infrastructure {
            return Err(anyhow::anyhow!("Mission requires infrastructure modification permission"));
        }

        Ok(())
    }

    /// Constrain boundaries for a child
    pub fn constrain(&self, requested: &BorisBoundary) -> BorisBoundary {
        BorisBoundary {
            target: requested.target,
            scope: self.constrain_scope(&requested.scope),
            permissions: self.constrain_permissions(&requested.permissions),
        }
    }

    fn constrain_scope(&self, requested: &BoundaryScope) -> BoundaryScope {
        BoundaryScope {
            repositories: Self::intersect_sets(
                &self.scope.repositories,
                &requested.repositories
            ),
            tools: Self::intersect_sets(
                &self.scope.tools,
                &requested.tools
            ),
            pipelines: Self::intersect_sets(
                &self.scope.pipelines,
                &requested.pipelines
            ),
            ventures: Self::intersect_sets(
                &self.scope.ventures,
                &requested.ventures
            ),
        }
    }

    fn constrain_permissions(&self, requested: &Permissions) -> Permissions {
        Permissions {
            can_read: self.permissions.can_read && requested.can_read,
            can_write: self.permissions.can_write && requested.can_write,
            can_execute: self.permissions.can_execute && requested.can_execute,
            can_spawn: self.permissions.can_spawn && requested.can_spawn,
            can_network: self.permissions.can_network && requested.can_network,
            can_modify_infrastructure: self.permissions.can_modify_infrastructure
                && requested.can_modify_infrastructure,
        }
    }

    fn intersect_sets(
        parent: &Option<HashSet<String>>,
        requested: &Option<HashSet<String>>
    ) -> Option<HashSet<String>> {
        match (parent, requested) {
            (None, None) => None,
            (Some(p), None) => Some(p.clone()),
            (None, Some(r)) => Some(r.clone()),
            (Some(p), Some(r)) => {
                let intersection: HashSet<String> = p.intersection(r).cloned().collect();
                if intersection.is_empty() {
                    None
                } else {
                    Some(intersection)
                }
            }
        }
    }
}

impl BoundaryTarget {
    /// Get a description of this boundary target
    pub fn description(&self) -> &'static str {
        match self {
            Self::Within => "Operating within existing infrastructure",
            Self::Without => "Operating outside existing infrastructure",
            Self::Around => "Orchestrating infrastructure from outside",
            Self::Through => "Transforming infrastructure as it passes through",
            Self::Nested => "Operating in a nested context with parent",
        }
    }
}