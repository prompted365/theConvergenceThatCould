//! Context coordination module for HomeSkilletBoris via casial-core integration.
//!
//! This module provides consciousness-aware context coordination for Boris missions
//! by wrapping the [`casial-core`](https://crates.io/crates/casial-core) substrate engine.
//!
//! # Feature Gating
//!
//! The full casial-core integration is gated behind the `casial` Cargo feature:
//!
//! ```toml
//! [dependencies]
//! homeskillet_boris = { version = "1.0", features = ["casial"] }
//! ```
//!
//! When the `casial` feature is **not** enabled, a lightweight stub implementation
//! is provided that passes through mission context without casial coordination.
//! This ensures the crate compiles and operates correctly in all configurations,
//! including WASM targets.
//!
//! # Architecture
//!
//! `BorisContextCoordinator` bridges Boris mission orchestration (Covenant/Fusion/Strike)
//! with casial-core's paradox-resilient context management. Each Boris `BorisMode` maps
//! to a distinct coordination strategy:
//!
//! - **Constructor** (Strike-dominant) -> high paradox tolerance, building-focused context
//! - **Infrastructure** (Fusion-dominant) -> medium tolerance, processing-focused context
//! - **Governor** (Covenant-dominant) -> low tolerance, governance-focused context
//! - **Hybrid** -> adaptive tolerance, multi-perception context
//!
//! # Example
//!
//! ```no_run
//! use homeskillet_boris::context::BorisContextCoordinator;
//! use homeskillet_boris::{Mission, BorisMode};
//! use uuid::Uuid;
//!
//! let coordinator = BorisContextCoordinator::new();
//! let mission = Mission {
//!     id: Uuid::new_v4(),
//!     title: "Deploy API".to_string(),
//!     description: "Deploy REST API to production".to_string(),
//!     requires_building: true,
//!     requires_processing: false,
//!     requires_governance: true,
//!     is_complex: false,
//! };
//!
//! let result = coordinator.coordinate_mission(&mission, BorisMode::Constructor);
//! assert!(result.is_ok());
//! ```

use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::mode::BorisMode;
use crate::Mission;

// ─── Coordination result types (always available) ────────────────────────────

/// Result of context coordination for a Boris mission.
///
/// Contains the coordination outcome including any injected context,
/// paradox detection results, and metadata about the coordination process.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ContextCoordinationResult {
    /// Unique identifier for this coordination event.
    pub coordination_id: Uuid,

    /// The mission that was coordinated.
    pub mission_id: Uuid,

    /// The Boris mode used during coordination.
    pub mode: BorisMode,

    /// Whether context coordination was successfully applied.
    pub applied: bool,

    /// Context content injected by the coordination engine.
    pub injected_context: String,

    /// Number of paradoxes detected during coordination.
    pub paradoxes_detected: usize,

    /// Names of coordination rules that were activated.
    pub activated_rules: Vec<String>,

    /// The paradox tolerance level that was used (0.0 to 1.0).
    pub paradox_tolerance: f64,

    /// Whether the casial-core engine was used (vs. stub fallback).
    pub casial_engine_active: bool,
}

/// Configuration for the Boris context coordinator.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ContextCoordinatorConfig {
    /// Base paradox tolerance (0.0 = strict, 1.0 = permissive).
    /// Each BorisMode adjusts this value further.
    pub base_paradox_tolerance: f64,

    /// Maximum character budget for injected context.
    pub context_char_limit: Option<usize>,

    /// Whether to record coordination history.
    pub record_history: bool,
}

impl Default for ContextCoordinatorConfig {
    fn default() -> Self {
        Self {
            base_paradox_tolerance: 0.5,
            context_char_limit: Some(10_000),
            record_history: true,
        }
    }
}

// ─── Mode-specific paradox tolerance mapping ─────────────────────────────────

/// Returns the paradox tolerance adjustment for each Boris mode.
///
/// Strike-dominant modes (Constructor) tolerate more paradoxes because
/// they deal with building new things where ambiguity is expected.
/// Covenant-dominant modes (Governor) are stricter because governance
/// requires consistency.
fn mode_tolerance_adjustment(mode: BorisMode) -> f64 {
    match mode {
        BorisMode::Constructor => 0.3,     // High tolerance: building involves ambiguity
        BorisMode::Infrastructure => 0.1,  // Medium: processing needs some flexibility
        BorisMode::Governor => -0.2,       // Low: governance demands consistency
        BorisMode::Hybrid => 0.15,         // Adaptive: balanced for mixed workloads
    }
}

/// Returns a human-readable coordination strategy name for each mode.
fn mode_strategy_name(mode: BorisMode) -> &'static str {
    match mode {
        BorisMode::Constructor => "strike-build-context",
        BorisMode::Infrastructure => "fusion-process-context",
        BorisMode::Governor => "covenant-govern-context",
        BorisMode::Hybrid => "hybrid-adaptive-context",
    }
}

// ═══════════════════════════════════════════════════════════════════════════════
// Full casial-core implementation (when the `casial` feature is enabled)
// ═══════════════════════════════════════════════════════════════════════════════

#[cfg(feature = "casial")]
mod inner {
    use super::*;
    use casial_core::{
        CasialEngine, CasialMission, CoordinationRequest, BudgetConfiguration,
    };
    use std::collections::HashMap;
    use std::sync::Arc;
    use parking_lot::RwLock;

    /// Boris context coordinator backed by the casial-core engine.
    ///
    /// Wraps `casial_core::CasialEngine` to provide consciousness-aware
    /// context coordination for Boris mission orchestration.
    pub struct BorisContextCoordinator {
        engine: Arc<RwLock<CasialEngine>>,
        config: ContextCoordinatorConfig,
        coordination_count: Arc<RwLock<usize>>,
    }

    impl BorisContextCoordinator {
        /// Create a new coordinator with default configuration.
        pub fn new() -> Self {
            Self::with_config(ContextCoordinatorConfig::default())
        }

        /// Create a new coordinator with the given configuration.
        pub fn with_config(config: ContextCoordinatorConfig) -> Self {
            let engine = CasialEngine::new();
            Self {
                engine: Arc::new(RwLock::new(engine)),
                config,
                coordination_count: Arc::new(RwLock::new(0)),
            }
        }

        /// Load a Boris mission into the casial engine for context coordination.
        ///
        /// Translates a Boris `Mission` into a `CasialMission` and loads it
        /// into the underlying engine. This should be called before
        /// `coordinate_mission` for best results, but is not strictly required.
        pub fn load_boris_mission(&self, mission: &Mission) -> anyhow::Result<()> {
            let now = chrono::Utc::now();

            let budgets = BudgetConfiguration {
                global_char_limit: self.config.context_char_limit,
                per_tool_limits: Default::default(),
                perception_quotas: Default::default(),
                paradox_overhead: self.config.base_paradox_tolerance,
            };

            let casial_mission = CasialMission {
                id: mission.id.to_string(),
                name: mission.title.clone(),
                description: mission.description.clone(),
                templates: Vec::new(),
                rules: Vec::new(),
                perceptions: Vec::new(),
                budgets,
                created_at: now,
                updated_at: now,
            };

            let engine = self.engine.read();
            engine.load_mission(casial_mission)
                .map_err(|e| anyhow::anyhow!("Failed to load mission into casial engine: {}", e))
        }

        /// Coordinate context for a Boris mission using the casial-core engine.
        ///
        /// This is the primary entry point for context coordination. It:
        /// 1. Computes mode-specific paradox tolerance
        /// 2. Builds a `CoordinationRequest` from the Boris mission
        /// 3. Executes coordination through the casial engine
        /// 4. Returns a `ContextCoordinationResult` with the outcome
        pub fn coordinate_mission(
            &self,
            mission: &Mission,
            mode: BorisMode,
        ) -> anyhow::Result<ContextCoordinationResult> {
            let tolerance = (self.config.base_paradox_tolerance
                + mode_tolerance_adjustment(mode))
                .clamp(0.0, 1.0);

            let strategy = mode_strategy_name(mode);

            let mut environment = HashMap::new();
            environment.insert("boris_mode".to_string(), mode.to_string());
            environment.insert("strategy".to_string(), strategy.to_string());
            environment.insert("mission_id".to_string(), mission.id.to_string());
            environment.insert(
                "requires_building".to_string(),
                mission.requires_building.to_string(),
            );
            environment.insert(
                "requires_processing".to_string(),
                mission.requires_processing.to_string(),
            );
            environment.insert(
                "requires_governance".to_string(),
                mission.requires_governance.to_string(),
            );

            let request = CoordinationRequest {
                tool_name: format!("boris_{}", strategy),
                tool_args: serde_json::json!({
                    "mission_title": mission.title,
                    "mission_description": mission.description,
                    "mode": format!("{:?}", mode),
                    "is_complex": mission.is_complex,
                }),
                environment: environment.into_iter().collect(),
                project_path: None,
                active_perceptions: Vec::new(),
                paradox_tolerance: tolerance,
            };

            let engine = self.engine.read();
            let result = engine.coordinate(request)
                .map_err(|e| anyhow::anyhow!("Casial coordination failed: {}", e))?;

            // Increment coordination counter
            {
                let mut count = self.coordination_count.write();
                *count += 1;
            }

            Ok(ContextCoordinationResult {
                coordination_id: Uuid::new_v4(),
                mission_id: mission.id,
                mode,
                applied: result.applied,
                injected_context: result.injected_content,
                paradoxes_detected: result.paradoxes_detected.len(),
                activated_rules: result.activated_rules,
                paradox_tolerance: tolerance,
                casial_engine_active: true,
            })
        }

        /// Get the number of coordinations performed.
        pub fn coordination_count(&self) -> usize {
            *self.coordination_count.read()
        }

        /// Get paradox reports from the casial engine.
        pub fn get_paradox_reports(&self) -> Vec<String> {
            let engine = self.engine.read();
            engine
                .get_paradox_registry()
                .into_iter()
                .map(|r| format!("{:?}", r))
                .collect()
        }

        /// Get coordination history from the casial engine.
        pub fn get_coordination_history(&self) -> Vec<String> {
            let engine = self.engine.read();
            engine
                .get_coordination_history()
                .into_iter()
                .map(|r| format!("applied={}, rules={:?}", r.applied, r.activated_rules))
                .collect()
        }
    }

    impl Default for BorisContextCoordinator {
        fn default() -> Self {
            Self::new()
        }
    }
}

// ═══════════════════════════════════════════════════════════════════════════════
// Stub implementation (when the `casial` feature is NOT enabled)
// ═══════════════════════════════════════════════════════════════════════════════

#[cfg(not(feature = "casial"))]
mod inner {
    use super::*;

    /// Boris context coordinator (stub implementation).
    ///
    /// This is the fallback coordinator used when the `casial` feature is not enabled.
    /// It provides the same API surface but without actual casial-core coordination.
    /// Mission context passes through without paradox detection or context injection.
    ///
    /// To enable full casial-core integration, add the `casial` feature:
    /// ```toml
    /// homeskillet_boris = { version = "1.0", features = ["casial"] }
    /// ```
    pub struct BorisContextCoordinator {
        config: ContextCoordinatorConfig,
        coordination_count: std::sync::atomic::AtomicUsize,
    }

    impl BorisContextCoordinator {
        /// Create a new stub coordinator with default configuration.
        pub fn new() -> Self {
            Self::with_config(ContextCoordinatorConfig::default())
        }

        /// Create a new stub coordinator with the given configuration.
        pub fn with_config(config: ContextCoordinatorConfig) -> Self {
            Self {
                config,
                coordination_count: std::sync::atomic::AtomicUsize::new(0),
            }
        }

        /// Stub: no-op when casial feature is disabled.
        pub fn load_boris_mission(&self, _mission: &Mission) -> anyhow::Result<()> {
            tracing::debug!(
                "casial-core not enabled; skipping mission load (enable the 'casial' feature)"
            );
            Ok(())
        }

        /// Coordinate context for a Boris mission (stub passthrough).
        ///
        /// Returns a successful result with no injected context and no paradox detection.
        /// The coordination metadata still reflects the mode-specific tolerance calculation
        /// so that callers can inspect the intended behavior.
        pub fn coordinate_mission(
            &self,
            mission: &Mission,
            mode: BorisMode,
        ) -> anyhow::Result<ContextCoordinationResult> {
            let tolerance = (self.config.base_paradox_tolerance
                + mode_tolerance_adjustment(mode))
                .clamp(0.0, 1.0);

            self.coordination_count
                .fetch_add(1, std::sync::atomic::Ordering::Relaxed);

            tracing::debug!(
                "Stub context coordination for mission '{}' (mode={:?}, tolerance={:.2}). \
                 Enable the 'casial' feature for full paradox-resilient coordination.",
                mission.title,
                mode,
                tolerance,
            );

            Ok(ContextCoordinationResult {
                coordination_id: Uuid::new_v4(),
                mission_id: mission.id,
                mode,
                applied: false,
                injected_context: String::new(),
                paradoxes_detected: 0,
                activated_rules: Vec::new(),
                paradox_tolerance: tolerance,
                casial_engine_active: false,
            })
        }

        /// Get the number of coordinations performed.
        pub fn coordination_count(&self) -> usize {
            self.coordination_count
                .load(std::sync::atomic::Ordering::Relaxed)
        }

        /// Stub: returns empty list when casial feature is disabled.
        pub fn get_paradox_reports(&self) -> Vec<String> {
            Vec::new()
        }

        /// Stub: returns empty list when casial feature is disabled.
        pub fn get_coordination_history(&self) -> Vec<String> {
            Vec::new()
        }
    }

    impl Default for BorisContextCoordinator {
        fn default() -> Self {
            Self::new()
        }
    }
}

// Re-export the coordinator from whichever implementation is active
pub use inner::BorisContextCoordinator;

// ─── Tests ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_coordinator_creation() {
        let coordinator = BorisContextCoordinator::new();
        assert_eq!(coordinator.coordination_count(), 0);
    }

    #[test]
    fn test_coordinator_with_config() {
        let config = ContextCoordinatorConfig {
            base_paradox_tolerance: 0.8,
            context_char_limit: Some(5000),
            record_history: false,
        };
        let coordinator = BorisContextCoordinator::with_config(config);
        assert_eq!(coordinator.coordination_count(), 0);
    }

    #[test]
    fn test_coordinate_constructor_mission() {
        let coordinator = BorisContextCoordinator::new();
        let mission = Mission {
            id: Uuid::new_v4(),
            title: "Build API".to_string(),
            description: "Build a REST API".to_string(),
            requires_building: true,
            requires_processing: false,
            requires_governance: false,
            is_complex: false,
        };

        let result = coordinator
            .coordinate_mission(&mission, BorisMode::Constructor)
            .expect("coordination should succeed");

        assert_eq!(result.mode, BorisMode::Constructor);
        assert_eq!(result.mission_id, mission.id);
        // Constructor has +0.3 adjustment from base 0.5 = 0.8
        assert!((result.paradox_tolerance - 0.8).abs() < 0.01);
        assert_eq!(coordinator.coordination_count(), 1);
    }

    #[test]
    fn test_coordinate_governor_mission() {
        let coordinator = BorisContextCoordinator::new();
        let mission = Mission {
            id: Uuid::new_v4(),
            title: "Monitor Systems".to_string(),
            description: "Govern infrastructure".to_string(),
            requires_building: false,
            requires_processing: false,
            requires_governance: true,
            is_complex: false,
        };

        let result = coordinator
            .coordinate_mission(&mission, BorisMode::Governor)
            .expect("coordination should succeed");

        assert_eq!(result.mode, BorisMode::Governor);
        // Governor has -0.2 adjustment from base 0.5 = 0.3
        assert!((result.paradox_tolerance - 0.3).abs() < 0.01);
    }

    #[test]
    fn test_coordinate_hybrid_mission() {
        let coordinator = BorisContextCoordinator::new();
        let mission = Mission {
            id: Uuid::new_v4(),
            title: "Complex Deployment".to_string(),
            description: "Multi-mode deployment".to_string(),
            requires_building: true,
            requires_processing: true,
            requires_governance: true,
            is_complex: true,
        };

        let result = coordinator
            .coordinate_mission(&mission, BorisMode::Hybrid)
            .expect("coordination should succeed");

        assert_eq!(result.mode, BorisMode::Hybrid);
        // Hybrid has +0.15 adjustment from base 0.5 = 0.65
        assert!((result.paradox_tolerance - 0.65).abs() < 0.01);
    }

    #[test]
    fn test_load_mission_succeeds() {
        let coordinator = BorisContextCoordinator::new();
        let mission = Mission {
            id: Uuid::new_v4(),
            title: "Test Mission".to_string(),
            description: "Test".to_string(),
            requires_building: false,
            requires_processing: false,
            requires_governance: false,
            is_complex: false,
        };

        assert!(coordinator.load_boris_mission(&mission).is_ok());
    }

    #[test]
    fn test_mode_tolerance_adjustments() {
        // Verify the tolerance mapping is consistent
        assert!(mode_tolerance_adjustment(BorisMode::Constructor) > 0.0);
        assert!(mode_tolerance_adjustment(BorisMode::Infrastructure) > 0.0);
        assert!(mode_tolerance_adjustment(BorisMode::Governor) < 0.0);
        assert!(mode_tolerance_adjustment(BorisMode::Hybrid) > 0.0);
    }

    #[test]
    fn test_tolerance_clamping() {
        // Very high base tolerance should clamp to 1.0
        let config = ContextCoordinatorConfig {
            base_paradox_tolerance: 0.95,
            context_char_limit: None,
            record_history: false,
        };
        let coordinator = BorisContextCoordinator::with_config(config);
        let mission = Mission {
            id: Uuid::new_v4(),
            title: "Test".to_string(),
            description: "Test".to_string(),
            requires_building: true,
            requires_processing: false,
            requires_governance: false,
            is_complex: false,
        };

        let result = coordinator
            .coordinate_mission(&mission, BorisMode::Constructor)
            .expect("should succeed");

        // 0.95 + 0.3 = 1.25, clamped to 1.0
        assert!((result.paradox_tolerance - 1.0).abs() < 0.01);
    }

    #[test]
    fn test_empty_paradox_reports() {
        let coordinator = BorisContextCoordinator::new();
        assert!(coordinator.get_paradox_reports().is_empty());
    }

    #[test]
    fn test_empty_coordination_history() {
        let coordinator = BorisContextCoordinator::new();
        assert!(coordinator.get_coordination_history().is_empty());
    }

    #[test]
    fn test_multiple_coordinations_increment_count() {
        let coordinator = BorisContextCoordinator::new();
        let mission = Mission {
            id: Uuid::new_v4(),
            title: "Test".to_string(),
            description: "Test".to_string(),
            requires_building: false,
            requires_processing: false,
            requires_governance: false,
            is_complex: false,
        };

        for _ in 0..5 {
            coordinator
                .coordinate_mission(&mission, BorisMode::Governor)
                .expect("should succeed");
        }

        assert_eq!(coordinator.coordination_count(), 5);
    }
}
