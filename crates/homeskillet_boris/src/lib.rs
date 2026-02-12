//! HomeSkilletBoris v1.0.0 - Anchored orchestration layer for operationTorque

pub mod mode;
pub mod covenant;
pub mod fusion;
pub mod strike;
pub mod cadence;
pub mod boundary;
pub mod state;
pub mod errors;
pub mod context;

#[cfg(feature = "wasm")]
pub mod wasm;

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
pub use context::{BorisContextCoordinator, ContextCoordinationResult, ContextCoordinatorConfig};

// Re-export key types for convenience
pub use fusion::{Fragment, FusionResult};
pub use strike::{StrikeResult, StrikePlan};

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
    state: Arc<RwLock<BorisState>>,
}

impl HomeSkilletBoris {
    pub fn new(config: BorisConfig) -> Self {
        let id = Uuid::new_v4();
        Self {
            id,
            mode: Arc::new(RwLock::new(config.mode.clone())),
            config,
            state: Arc::new(RwLock::new(BorisState::new(id))),
        }
    }

    /// Main async execution entry point for HomeSkilletBoris
    ///
    /// This method orchestrates mission execution through the appropriate mode pattern:
    /// - Constructor: Uses Strike pattern for parallel building
    /// - Infrastructure: Uses Fusion pattern for fragment processing
    /// - Governor: Uses Covenant pattern for monitoring
    /// - Hybrid: Spawns child executors for mixed mode execution
    ///
    /// The execution follows the 4/4 cadence rhythm if enabled:
    /// 1. Design (Red) - Define the problem and create covenant
    /// 2. Implement (Green) - Execute the solution
    /// 3. Verify (Refactor) - Validate and optimize
    /// 4. Evolve (Learn) - Monitor and adapt
    ///
    /// # Arguments
    /// * `mission` - The mission to execute with requirements and configuration
    ///
    /// # Returns
    /// * `Ok(MissionResult)` - Successful execution with metrics and results
    /// * `Err(anyhow::Error)` - Execution failure with error details
    ///
    /// # Example
    /// ```no_run
    /// use homeskillet_boris::{HomeSkilletBoris, BorisConfig, Mission};
    /// use uuid::Uuid;
    ///
    /// # async fn example() -> anyhow::Result<()> {
    /// let config = BorisConfig::default();
    /// let boris = HomeSkilletBoris::new(config);
    ///
    /// let mission = Mission {
    ///     id: Uuid::new_v4(),
    ///     title: "Build API".to_string(),
    ///     description: "Build REST API with authentication".to_string(),
    ///     requires_building: true,
    ///     requires_processing: false,
    ///     requires_governance: false,
    ///     is_complex: false,
    /// };
    ///
    /// let result = boris.execute_mission(mission).await?;
    /// println!("Mission completed: {}", result.success);
    /// # Ok(())
    /// # }
    /// ```
    pub async fn execute_mission(&self, mission: Mission) -> Result<MissionResult> {
        tracing::info!(
            "Starting mission execution: {} (mode: {:?})",
            mission.title,
            self.config.mode
        );

        // Record execution start
        let mission_id = {
            let mut state = self.state.write();
            state.record_execution_start(mission.id, self.config.mode)
        };

        // Start cadence if enabled
        let cadence = if self.config.cadence_enabled {
            let conductor = CadenceConductor::new(self.config.tempo_bpm);
            conductor.start_rhythm().await?;
            Some(conductor)
        } else {
            None
        };

        // Execute based on mode
        let result = match self.config.mode {
            BorisMode::Constructor => {
                self.execute_constructor_mode(&mission, cadence.as_ref()).await
            }
            BorisMode::Infrastructure => {
                self.execute_infrastructure_mode(&mission, cadence.as_ref()).await
            }
            BorisMode::Governor => {
                self.execute_governor_mode(&mission, cadence.as_ref()).await
            }
            BorisMode::Hybrid => {
                self.execute_hybrid_mode(&mission, cadence.as_ref()).await
            }
        };

        // Complete cadence if enabled
        if let Some(conductor) = cadence {
            conductor.complete_rhythm().await?;
        }

        // Record execution completion
        match &result {
            Ok(mission_result) => {
                let mut state = self.state.write();
                state.record_execution_complete(mission_id, mission_result.success, None);
                tracing::info!(
                    "Mission execution completed successfully: {}",
                    mission.title
                );
            }
            Err(e) => {
                let mut state = self.state.write();
                state.record_execution_complete(mission_id, false, Some(e.to_string()));
                tracing::error!(
                    "Mission execution failed: {} - {}",
                    mission.title,
                    e
                );
            }
        }

        result
    }

    /// Strike pattern for parallel execution
    async fn execute_constructor_mode(
        &self,
        mission: &Mission,
        cadence: Option<&CadenceConductor>,
    ) -> Result<MissionResult> {
        tracing::info!(
            "Executing Constructor mode (Strike-dominant) for mission: {}",
            mission.title
        );

        let start = std::time::Instant::now();

        // Phase 1: Design - Create covenant
        if let Some(conductor) = cadence {
            conductor.sync_to_beat(cadence::Beat::One, cadence::Phase::Design).await?;
        }

        let covenant = CovenantBuilder::new(&mission.title, &mission.description)
            .metadata("requires_building", mission.requires_building)
            .build();

        tracing::debug!("Created covenant: {}", covenant.id);

        // Phase 2: Implement - Plan strike
        if let Some(conductor) = cadence {
            conductor.advance_beat().await?;
        }

        let strike_executor = StrikeExecutor::new();
        let strike_plan = strike_executor.plan_strike(&covenant)?;

        tracing::debug!(
            "Planned strike with {} targets",
            strike_plan.targets.len()
        );

        // Phase 3: Verify - Execute strike
        if let Some(conductor) = cadence {
            conductor.advance_beat().await?;
        }

        let strike_result = strike_executor.execute_strike(strike_plan).await?;

        tracing::info!(
            "Strike completed: {} successful, {} failed targets",
            strike_result.successful_targets.len(),
            strike_result.failed_targets.len()
        );

        // Phase 4: Evolve - Monitor and learn
        if let Some(conductor) = cadence {
            conductor.advance_beat().await?;
        }

        let success = strike_result.failed_targets.is_empty();
        let execution_time = start.elapsed().as_millis();

        Ok(MissionResult {
            mission_id: mission.id,
            success,
            execution_time_ms: execution_time,
            mode: BorisMode::Constructor,
            covenant_id: Some(covenant.id),
            strike_result: Some(strike_result),
            fusion_result: None,
            children_spawned: 0,
        })
    }

    /// Fusion pattern for fragment processing
    async fn execute_infrastructure_mode(
        &self,
        mission: &Mission,
        cadence: Option<&CadenceConductor>,
    ) -> Result<MissionResult> {
        tracing::info!(
            "Executing Infrastructure mode (Fusion-dominant) for mission: {}",
            mission.title
        );

        let start = std::time::Instant::now();

        // Phase 1: Design - Create covenant and fragments
        if let Some(conductor) = cadence {
            conductor.sync_to_beat(cadence::Beat::One, cadence::Phase::Design).await?;
        }

        let covenant = CovenantBuilder::new(&mission.title, &mission.description)
            .metadata("requires_processing", mission.requires_processing)
            .build();

        // Create fragments from mission description
        let fragments = self.create_fragments_from_mission(mission)?;

        tracing::debug!(
            "Created {} fragments for processing",
            fragments.len()
        );

        // Phase 2: Implement - Process fragments
        if let Some(conductor) = cadence {
            conductor.advance_beat().await?;
        }

        let fusion_orchestrator = FusionOrchestrator::new();
        let fusion_result = fusion_orchestrator.process_fragments(fragments).await?;

        tracing::info!(
            "Fusion completed: {} fragments absorbed, {} anchors created",
            fusion_result.absorbed_count,
            fusion_result.anchors.len()
        );

        // Phase 3: Verify - Check hygiene scores
        if let Some(conductor) = cadence {
            conductor.advance_beat().await?;
        }

        let hygiene_threshold = 0.7;
        let success = fusion_result
            .hygiene_score
            .map(|score| score >= hygiene_threshold)
            .unwrap_or(false);

        if let Some(score) = fusion_result.hygiene_score {
            tracing::debug!("Overall hygiene score: {:.2}", score);
        }

        // Phase 4: Evolve - Monitor and adapt
        if let Some(conductor) = cadence {
            conductor.advance_beat().await?;
        }

        let execution_time = start.elapsed().as_millis();

        Ok(MissionResult {
            mission_id: mission.id,
            success,
            execution_time_ms: execution_time,
            mode: BorisMode::Infrastructure,
            covenant_id: Some(covenant.id),
            strike_result: None,
            fusion_result: Some(fusion_result),
            children_spawned: 0,
        })
    }

    /// Covenant monitoring
    async fn execute_governor_mode(
        &self,
        mission: &Mission,
        cadence: Option<&CadenceConductor>,
    ) -> Result<MissionResult> {
        tracing::info!(
            "Executing Governor mode (Covenant-dominant) for mission: {}",
            mission.title
        );

        let start = std::time::Instant::now();

        // Phase 1: Design - Create covenant with reality and target states
        if let Some(conductor) = cadence {
            conductor.sync_to_beat(cadence::Beat::One, cadence::Phase::Design).await?;
        }

        let reality_state = covenant::RealityState::default();
        let target_state = covenant::TargetState::default();

        let covenant = CovenantBuilder::new(&mission.title, &mission.description)
            .reality_state(reality_state.clone())
            .target_state(target_state)
            .metadata("requires_governance", mission.requires_governance)
            .build();

        tracing::debug!("Created governance covenant: {}", covenant.id);

        // Phase 2: Implement - Monitor reality state
        if let Some(conductor) = cadence {
            conductor.advance_beat().await?;
        }

        // Simulate monitoring - in production would query actual state
        let current_state = self.monitor_reality_state().await?;

        // Phase 3: Verify - Check covenant achievement
        if let Some(conductor) = cadence {
            conductor.advance_beat().await?;
        }

        let is_achieved = covenant.is_achieved(&current_state);
        let progress = covenant.progress(&current_state);

        tracing::info!(
            "Covenant progress: {:.1}%, achieved: {}",
            progress,
            is_achieved
        );

        // Phase 4: Evolve - Adapt based on progress
        if let Some(conductor) = cadence {
            conductor.advance_beat().await?;
        }

        let execution_time = start.elapsed().as_millis();

        Ok(MissionResult {
            mission_id: mission.id,
            success: is_achieved,
            execution_time_ms: execution_time,
            mode: BorisMode::Governor,
            covenant_id: Some(covenant.id),
            strike_result: None,
            fusion_result: None,
            children_spawned: 0,
        })
    }

    /// Spawn children for mixed modes
    async fn execute_hybrid_mode(
        &self,
        mission: &Mission,
        cadence: Option<&CadenceConductor>,
    ) -> Result<MissionResult> {
        tracing::info!(
            "Executing Hybrid mode (mixed patterns) for mission: {}",
            mission.title
        );

        let start = std::time::Instant::now();
        let mut children_spawned = 0;

        // Phase 1: Design - Analyze mission and plan hybrid execution
        if let Some(conductor) = cadence {
            conductor.sync_to_beat(cadence::Beat::One, cadence::Phase::Design).await?;
        }

        let covenant = CovenantBuilder::new(&mission.title, &mission.description)
            .metadata("is_complex", mission.is_complex)
            .build();

        tracing::debug!("Created hybrid covenant: {}", covenant.id);

        // Determine which sub-modes to execute
        let needs_building = mission.requires_building;
        let needs_processing = mission.requires_processing;
        let needs_governance = mission.requires_governance;

        // Phase 2: Implement - Spawn child executors
        if let Some(conductor) = cadence {
            conductor.advance_beat().await?;
        }

        // Execute children - parallel on native, sequential on WASM
        #[cfg(not(target_arch = "wasm32"))]
        let mut tasks = Vec::new();

        let mut results = Vec::new();

        // Spawn constructor child if needed
        if needs_building {
            let child_config = BorisConfig {
                mode: BorisMode::Constructor,
                boundaries: self.config.boundaries.clone(),
                cadence_enabled: false, // Children don't need their own cadence
                tempo_bpm: self.config.tempo_bpm,
            };
            let child = HomeSkilletBoris::new(child_config);

            #[cfg(not(target_arch = "wasm32"))]
            {
                let mission_clone = mission.clone();
                tasks.push(tokio::spawn(async move {
                    child.execute_constructor_mode(&mission_clone, None).await
                }));
            }

            #[cfg(target_arch = "wasm32")]
            {
                let result = child.execute_constructor_mode(mission, None).await;
                results.push(result);
            }

            children_spawned += 1;
            tracing::debug!("Spawned Constructor child");
        }

        // Spawn infrastructure child if needed
        if needs_processing {
            let child_config = BorisConfig {
                mode: BorisMode::Infrastructure,
                boundaries: self.config.boundaries.clone(),
                cadence_enabled: false,
                tempo_bpm: self.config.tempo_bpm,
            };
            let child = HomeSkilletBoris::new(child_config);

            #[cfg(not(target_arch = "wasm32"))]
            {
                let mission_clone = mission.clone();
                tasks.push(tokio::spawn(async move {
                    child.execute_infrastructure_mode(&mission_clone, None).await
                }));
            }

            #[cfg(target_arch = "wasm32")]
            {
                let result = child.execute_infrastructure_mode(mission, None).await;
                results.push(result);
            }

            children_spawned += 1;
            tracing::debug!("Spawned Infrastructure child");
        }

        // Spawn governor child if needed
        if needs_governance {
            let child_config = BorisConfig {
                mode: BorisMode::Governor,
                boundaries: self.config.boundaries.clone(),
                cadence_enabled: false,
                tempo_bpm: self.config.tempo_bpm,
            };
            let child = HomeSkilletBoris::new(child_config);

            #[cfg(not(target_arch = "wasm32"))]
            {
                let mission_clone = mission.clone();
                tasks.push(tokio::spawn(async move {
                    child.execute_governor_mode(&mission_clone, None).await
                }));
            }

            #[cfg(target_arch = "wasm32")]
            {
                let result = child.execute_governor_mode(mission, None).await;
                results.push(result);
            }

            children_spawned += 1;
            tracing::debug!("Spawned Governor child");
        }

        // Phase 3: Verify - Wait for all children to complete
        if let Some(conductor) = cadence {
            conductor.advance_beat().await?;
        }

        let mut all_successful = true;

        #[cfg(not(target_arch = "wasm32"))]
        {
            let mut results_vec = Vec::new();
            for task in tasks {
                match task.await {
                    Ok(Ok(result)) => {
                        all_successful &= result.success;
                        results_vec.push(result);
                    }
                    Ok(Err(e)) => {
                        all_successful = false;
                        tracing::error!("Child execution failed: {}", e);
                    }
                    Err(e) => {
                        all_successful = false;
                        tracing::error!("Child task panicked: {}", e);
                    }
                }
            }
            #[allow(unused_assignments)]
            {
                results = results_vec;
            }
        }

        #[cfg(target_arch = "wasm32")]
        {
            for result in &results {
                match result {
                    Ok(res) => {
                        all_successful &= res.success;
                    }
                    Err(e) => {
                        all_successful = false;
                        tracing::error!("Child execution failed: {}", e);
                    }
                }
            }
        }

        tracing::info!(
            "Hybrid execution: {} children spawned, all successful: {}",
            children_spawned,
            all_successful
        );

        // Record child spawns in state
        {
            let mut state = self.state.write();
            for _ in 0..children_spawned {
                state.record_child_spawn();
            }
        }

        // Phase 4: Evolve - Aggregate results and learn
        if let Some(conductor) = cadence {
            conductor.advance_beat().await?;
        }

        let execution_time = start.elapsed().as_millis();

        Ok(MissionResult {
            mission_id: mission.id,
            success: all_successful,
            execution_time_ms: execution_time,
            mode: BorisMode::Hybrid,
            covenant_id: Some(covenant.id),
            strike_result: None,
            fusion_result: None,
            children_spawned,
        })
    }

    // Helper methods

    fn create_fragments_from_mission(&self, mission: &Mission) -> Result<Vec<fusion::Fragment>> {
        // Split mission description into fragments
        let words = mission.description.split_whitespace().collect::<Vec<_>>();
        let chunk_size = 10;

        let mut fragments = Vec::new();

        for (idx, chunk) in words.chunks(chunk_size).enumerate() {
            fragments.push(fusion::Fragment {
                id: Uuid::new_v4(),
                content: chunk.join(" "),
                source: format!("mission_{}", mission.id),
                dependencies: Vec::new(),
                metadata: serde_json::json!({
                    "chunk_index": idx,
                    "mission_id": mission.id.to_string(),
                }),
            });
        }

        // If no fragments created, create at least one
        if fragments.is_empty() {
            fragments.push(fusion::Fragment {
                id: Uuid::new_v4(),
                content: mission.description.clone(),
                source: format!("mission_{}", mission.id),
                dependencies: Vec::new(),
                metadata: serde_json::json!({
                    "mission_id": mission.id.to_string(),
                }),
            });
        }

        Ok(fragments)
    }

    async fn monitor_reality_state(&self) -> Result<covenant::RealityState> {
        // In production, would query actual system state
        // For now, return a default state
        Ok(covenant::RealityState::default())
    }

    /// Get current Boris state
    pub fn get_state(&self) -> BorisState {
        self.state.read().clone()
    }

    /// Get current mode
    pub fn get_mode(&self) -> BorisMode {
        *self.mode.read()
    }

    /// Get Boris ID
    pub fn id(&self) -> Uuid {
        self.id
    }
}

/// Result of mission execution
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MissionResult {
    pub mission_id: Uuid,
    pub success: bool,
    pub execution_time_ms: u128,
    pub mode: BorisMode,
    pub covenant_id: Option<Uuid>,
    pub strike_result: Option<strike::StrikeResult>,
    pub fusion_result: Option<fusion::FusionResult>,
    pub children_spawned: usize,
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

    #[tokio::test]
    async fn test_execute_constructor_mode() {
        let config = BorisConfig {
            mode: BorisMode::Constructor,
            boundaries: BorisBoundary::default(),
            cadence_enabled: false,
            tempo_bpm: 120,
        };

        let boris = HomeSkilletBoris::new(config);
        let mission = Mission {
            id: Uuid::new_v4(),
            title: "Test Constructor Mission".to_string(),
            description: "Test building infrastructure".to_string(),
            requires_building: true,
            requires_processing: false,
            requires_governance: false,
            is_complex: false,
        };

        let result = boris.execute_mission(mission).await;
        assert!(result.is_ok());
        let result = result.unwrap();
        assert_eq!(result.mode, BorisMode::Constructor);
        assert!(result.covenant_id.is_some());
        assert!(result.strike_result.is_some());
    }

    #[tokio::test]
    async fn test_execute_infrastructure_mode() {
        let config = BorisConfig {
            mode: BorisMode::Infrastructure,
            boundaries: BorisBoundary::default(),
            cadence_enabled: false,
            tempo_bpm: 120,
        };

        let boris = HomeSkilletBoris::new(config);
        let mission = Mission {
            id: Uuid::new_v4(),
            title: "Test Infrastructure Mission".to_string(),
            description: "Test fragment processing with multiple words to create fragments".to_string(),
            requires_building: false,
            requires_processing: true,
            requires_governance: false,
            is_complex: false,
        };

        let result = boris.execute_mission(mission).await;
        assert!(result.is_ok());
        let result = result.unwrap();
        assert_eq!(result.mode, BorisMode::Infrastructure);
        assert!(result.covenant_id.is_some());
        assert!(result.fusion_result.is_some());
    }

    #[tokio::test]
    async fn test_execute_governor_mode() {
        let config = BorisConfig {
            mode: BorisMode::Governor,
            boundaries: BorisBoundary::default(),
            cadence_enabled: false,
            tempo_bpm: 120,
        };

        let boris = HomeSkilletBoris::new(config);
        let mission = Mission {
            id: Uuid::new_v4(),
            title: "Test Governor Mission".to_string(),
            description: "Test covenant monitoring".to_string(),
            requires_building: false,
            requires_processing: false,
            requires_governance: true,
            is_complex: false,
        };

        let result = boris.execute_mission(mission).await;
        assert!(result.is_ok());
        let result = result.unwrap();
        assert_eq!(result.mode, BorisMode::Governor);
        assert!(result.covenant_id.is_some());
    }

    #[tokio::test]
    async fn test_execute_hybrid_mode() {
        let config = BorisConfig {
            mode: BorisMode::Hybrid,
            boundaries: BorisBoundary::default(),
            cadence_enabled: false,
            tempo_bpm: 120,
        };

        let boris = HomeSkilletBoris::new(config);
        let mission = Mission {
            id: Uuid::new_v4(),
            title: "Test Hybrid Mission".to_string(),
            description: "Test mixed mode execution with child spawning".to_string(),
            requires_building: true,
            requires_processing: true,
            requires_governance: true,
            is_complex: true,
        };

        let result = boris.execute_mission(mission).await;
        assert!(result.is_ok());
        let result = result.unwrap();
        assert_eq!(result.mode, BorisMode::Hybrid);
        assert!(result.covenant_id.is_some());
        assert_eq!(result.children_spawned, 3);

        // Verify state was updated
        let state = boris.get_state();
        assert_eq!(state.metrics.children_spawned, 3);
    }

    #[tokio::test]
    async fn test_execute_with_cadence() {
        let config = BorisConfig {
            mode: BorisMode::Constructor,
            boundaries: BorisBoundary::default(),
            cadence_enabled: true,
            tempo_bpm: 240, // Fast tempo for testing
        };

        let boris = HomeSkilletBoris::new(config);
        let mission = Mission {
            id: Uuid::new_v4(),
            title: "Test Cadence Mission".to_string(),
            description: "Test execution with musical cadence".to_string(),
            requires_building: true,
            requires_processing: false,
            requires_governance: false,
            is_complex: false,
        };

        let result = boris.execute_mission(mission).await;
        assert!(result.is_ok());
    }

    #[test]
    fn test_state_tracking() {
        let config = BorisConfig::default();
        let boris = HomeSkilletBoris::new(config);

        let state = boris.get_state();
        assert_eq!(state.metrics.total_executions, 0);
        assert_eq!(state.metrics.successful_executions, 0);
        assert_eq!(state.metrics.failed_executions, 0);
    }
}
