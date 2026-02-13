//! The Winch — Boris Strike Integration orchestrator.
//!
//! Builds a StrikePlan from pipeline phases and manages execution
//! through tokio subprocesses with Boris-compatible reporting.

use std::time::{Duration, Instant};

use anyhow::{bail, Result};
use homeskillet_boris::strike::{CableState, StrikeResult};
use homeskillet_boris::{BorisConfig, BorisMode, CovenantBuilder, HomeSkilletBoris};
use tracing::{error, info, warn};
use uuid::Uuid;

use crate::compliance::{ComplianceViolation, EpitaphGuard};
use crate::config::EpisodeConfig;
use crate::pipeline::{self, build_parallel_strike_plan, PipelinePhase};

/// Result of a full episode pipeline execution.
#[derive(Debug, Clone)]
pub struct EpisodeResult {
    pub episode_id: String,
    pub success: bool,
    pub execution_time_ms: u128,
    pub phases_completed: Vec<PipelinePhase>,
    pub phases_failed: Vec<(PipelinePhase, String)>,
    pub compliance_warnings: Vec<ComplianceViolation>,
    pub quarantined: bool,
}

/// The core orchestrator — manages pipeline execution and compliance gating.
pub struct EESystemWinch {
    guard: EpitaphGuard,
    #[allow(dead_code)]
    boris: HomeSkilletBoris,
}

impl EESystemWinch {
    pub fn new(config: &EpisodeConfig) -> Self {
        let guard = if let Some(ref cfg_path) = config.compliance_config {
            EpitaphGuard::from_config(cfg_path).unwrap_or_else(|e| {
                warn!("Failed to load compliance config: {}. Using defaults.", e);
                EpitaphGuard::new()
            })
        } else {
            EpitaphGuard::new()
        };

        let boris_config = BorisConfig {
            mode: BorisMode::Constructor,
            cadence_enabled: true,
            tempo_bpm: 120,
            ..Default::default()
        };
        let boris = HomeSkilletBoris::new(boris_config);

        Self { guard, boris }
    }

    /// Execute the full episode pipeline.
    pub async fn execute_episode(&self, config: &EpisodeConfig) -> Result<EpisodeResult> {
        let start = Instant::now();
        let mut phases_completed = Vec::new();
        let mut phases_failed: Vec<(PipelinePhase, String)> = Vec::new();

        info!(
            "Starting episode pipeline: {} ({})",
            config.episode_id, config.title
        );

        // 1. Create Covenant for this episode (used for Boris reporting)
        let _covenant = CovenantBuilder::new(
            &format!("EESystem EP {}", config.episode_id),
            &format!("Produce episode: {}", config.title),
        )
        .metadata("strict_compliance", config.strict_compliance)
        .build();

        // 2. Sequential phases: Narrative → Audio → Video
        for phase in pipeline::EARLY_SEQUENTIAL {
            match self.fire_python_worker(config, phase).await {
                Ok(()) => {
                    info!("Phase {:?} completed", phase);
                    phases_completed.push(*phase);
                }
                Err(e) => {
                    error!("Phase {:?} failed: {}", phase, e);
                    // Retry once
                    warn!("Retrying phase {:?}", phase);
                    match self.fire_python_worker(config, phase).await {
                        Ok(()) => phases_completed.push(*phase),
                        Err(retry_err) => {
                            phases_failed.push((*phase, retry_err.to_string()));
                            return Ok(EpisodeResult {
                                episode_id: config.episode_id.clone(),
                                success: false,
                                execution_time_ms: start.elapsed().as_millis(),
                                phases_completed,
                                phases_failed,
                                compliance_warnings: vec![],
                                quarantined: false,
                            });
                        }
                    }
                }
            }
        }

        // 3. Parallel strike: B-roll + Carousels (via tokio::join!)
        let strike_result = self.run_parallel_strike(config).await;
        match strike_result {
            Ok(result) => {
                if result.failed_targets.is_empty() {
                    phases_completed.push(PipelinePhase::BrollGeneration);
                    phases_completed.push(PipelinePhase::CarouselGeneration);
                } else {
                    for (id, reason) in &result.failed_targets {
                        error!("Parallel target {} failed: {}", id, reason);
                    }
                    if result.successful_targets.len() >= 1 {
                        phases_completed.push(PipelinePhase::BrollGeneration);
                    }
                    if result.successful_targets.len() >= 2 {
                        phases_completed.push(PipelinePhase::CarouselGeneration);
                    }
                }
            }
            Err(e) => {
                phases_failed.push((PipelinePhase::BrollGeneration, e.to_string()));
                phases_failed.push((
                    PipelinePhase::CarouselGeneration,
                    "parallel strike aborted".into(),
                ));
            }
        }

        // 4. Sequential: FFmpeg → Social Copy
        for phase in pipeline::LATE_SEQUENTIAL {
            match self.fire_python_worker(config, phase).await {
                Ok(()) => {
                    info!("Phase {:?} completed", phase);
                    phases_completed.push(*phase);
                }
                Err(e) => {
                    error!("Phase {:?} failed: {}", phase, e);
                    phases_failed.push((*phase, e.to_string()));
                }
            }
        }

        // 5. COMPLIANCE GATE: EpitaphGuard scans ALL generated text
        let output_dir = config.episode_output_dir();
        info!("Running compliance scan on {}", output_dir.display());

        let (quarantined, compliance_warnings) = if output_dir.exists() {
            match self.guard.verify_directory(&output_dir) {
                Ok(warnings) => {
                    if config.strict_compliance && !warnings.is_empty() {
                        warn!(
                            "Strict compliance: {} warnings found, quarantining",
                            warnings.len()
                        );
                        self.quarantine(config).await;
                        (true, warnings)
                    } else {
                        for w in &warnings {
                            warn!("Compliance warning: '{}' at pos {}", w.term, w.position);
                        }
                        (false, warnings)
                    }
                }
                Err(e) => {
                    error!("CRITICAL compliance violation: {}", e);
                    self.quarantine(config).await;
                    (true, vec![])
                }
            }
        } else {
            info!("Output directory not found (dry run?), skipping compliance scan");
            (false, vec![])
        };

        let success = phases_failed.is_empty() && !quarantined;
        info!(
            "Episode {} {}: {}ms, {} phases OK, {} failed, quarantined={}",
            config.episode_id,
            if success { "COMPLETE" } else { "FAILED" },
            start.elapsed().as_millis(),
            phases_completed.len(),
            phases_failed.len(),
            quarantined,
        );

        Ok(EpisodeResult {
            episode_id: config.episode_id.clone(),
            success,
            execution_time_ms: start.elapsed().as_millis(),
            phases_completed,
            phases_failed,
            compliance_warnings,
            quarantined,
        })
    }

    /// Fire a Python script as a tokio subprocess with timeout.
    async fn fire_python_worker(
        &self,
        config: &EpisodeConfig,
        phase: &PipelinePhase,
    ) -> Result<()> {
        let script = phase.script_path(&config.pipeline_dir);
        let timeout = Duration::from_secs(phase.timeout_secs());

        info!(
            "Firing phase {:?}: {} (timeout: {}s)",
            phase,
            script.display(),
            phase.timeout_secs()
        );

        let output = tokio::time::timeout(
            timeout,
            tokio::process::Command::new(&config.python_bin)
                .arg(&script)
                .arg(&config.episode_id)
                .current_dir(&config.pipeline_dir)
                .output(),
        )
        .await
        .map_err(|_| {
            anyhow::anyhow!(
                "Phase {:?} timed out after {}s",
                phase,
                phase.timeout_secs()
            )
        })?
        .map_err(|e| anyhow::anyhow!("Phase {:?} spawn failed: {}", phase, e))?;

        if !output.status.success() {
            bail!(
                "Phase {:?} failed (exit {}): {}",
                phase,
                output.status.code().unwrap_or(-1),
                String::from_utf8_lossy(&output.stderr)
            );
        }

        Ok(())
    }

    /// Execute B-roll + Carousel generation in parallel via tokio::join.
    async fn run_parallel_strike(&self, config: &EpisodeConfig) -> Result<StrikeResult> {
        let start = Instant::now();
        let covenant_id = Uuid::new_v4();
        let plan = build_parallel_strike_plan(config, covenant_id);

        info!("Launching parallel strike: B-roll + Carousels");

        let broll_config = config.clone();
        let carousel_config = config.clone();

        let (broll_result, carousel_result) = tokio::join!(
            async {
                let phase = PipelinePhase::BrollGeneration;
                let script = phase.script_path(&broll_config.pipeline_dir);
                let timeout = Duration::from_secs(phase.timeout_secs());
                tokio::time::timeout(
                    timeout,
                    tokio::process::Command::new(&broll_config.python_bin)
                        .arg(&script)
                        .arg(&broll_config.episode_id)
                        .current_dir(&broll_config.pipeline_dir)
                        .output(),
                )
                .await
            },
            async {
                let phase = PipelinePhase::CarouselGeneration;
                let script = phase.script_path(&carousel_config.pipeline_dir);
                let timeout = Duration::from_secs(phase.timeout_secs());
                tokio::time::timeout(
                    timeout,
                    tokio::process::Command::new(&carousel_config.python_bin)
                        .arg(&script)
                        .arg(&carousel_config.episode_id)
                        .current_dir(&carousel_config.pipeline_dir)
                        .output(),
                )
                .await
            }
        );

        let mut successful = Vec::new();
        let mut failed = Vec::new();

        // Process B-roll result
        let broll_id = plan.targets[0].id;
        match broll_result {
            Ok(Ok(output)) if output.status.success() => successful.push(broll_id),
            Ok(Ok(output)) => failed.push((
                broll_id,
                format!(
                    "exit {}: {}",
                    output.status.code().unwrap_or(-1),
                    String::from_utf8_lossy(&output.stderr)
                ),
            )),
            Ok(Err(e)) => failed.push((broll_id, format!("spawn: {}", e))),
            Err(_) => failed.push((broll_id, "timeout".into())),
        }

        // Process Carousel result
        let carousel_id = plan.targets[1].id;
        match carousel_result {
            Ok(Ok(output)) if output.status.success() => successful.push(carousel_id),
            Ok(Ok(output)) => failed.push((
                carousel_id,
                format!(
                    "exit {}: {}",
                    output.status.code().unwrap_or(-1),
                    String::from_utf8_lossy(&output.stderr)
                ),
            )),
            Ok(Err(e)) => failed.push((carousel_id, format!("spawn: {}", e))),
            Err(_) => failed.push((carousel_id, "timeout".into())),
        }

        let mut cable_states = std::collections::HashMap::new();
        for (k, _) in &plan.cables {
            let state = if failed.is_empty() {
                CableState::Completed
            } else {
                CableState::Failed
            };
            cable_states.insert(k.clone(), state);
        }

        Ok(StrikeResult {
            run_id: Uuid::new_v4(),
            covenant_id,
            successful_targets: successful,
            failed_targets: failed,
            cable_states,
            execution_time_ms: start.elapsed().as_millis(),
        })
    }

    /// Quarantine an episode by renaming its output directory.
    async fn quarantine(&self, config: &EpisodeConfig) {
        let output_dir = config.episode_output_dir();
        let quarantine_dir = output_dir.with_extension("QUARANTINED");
        if output_dir.exists() {
            if let Err(e) = tokio::fs::rename(&output_dir, &quarantine_dir).await {
                error!("Failed to quarantine {}: {}", output_dir.display(), e);
            } else {
                warn!(
                    "QUARANTINED: {} → {}",
                    output_dir.display(),
                    quarantine_dir.display()
                );
            }
        }
    }

    /// Run a standalone compliance scan (no pipeline execution).
    pub fn scan_path(&self, path: &std::path::Path) -> Result<Vec<ComplianceViolation>> {
        if path.is_dir() {
            self.guard.verify_directory(path)
        } else {
            self.guard.verify_file(path)
        }
    }
}
