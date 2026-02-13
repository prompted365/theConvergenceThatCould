//! Episode configuration and path management.

use serde::{Deserialize, Serialize};
use std::path::PathBuf;

/// Configuration for a single episode pipeline run.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EpisodeConfig {
    /// Episode identifier (e.g. "ep24_detox_salt_baths")
    pub episode_id: String,
    /// Episode title for display/logging
    pub title: String,
    /// Path to eesystem-podcast-pipeline-prod root
    pub pipeline_dir: PathBuf,
    /// Path to Python binary (venv)
    pub python_bin: PathBuf,
    /// Output directory for generated assets
    pub output_dir: PathBuf,
    /// Enable strict compliance (block on warnings too)
    pub strict_compliance: bool,
    /// Optional path to custom compliance terms config
    pub compliance_config: Option<PathBuf>,
}

impl EpisodeConfig {
    /// Derive the episode output directory.
    pub fn episode_output_dir(&self) -> PathBuf {
        self.output_dir.join(&self.episode_id)
    }

    /// Build a config from CLI arguments with sensible defaults.
    pub fn from_args(
        episode_id: String,
        pipeline_dir: PathBuf,
        strict_compliance: bool,
        compliance_config: Option<PathBuf>,
    ) -> Self {
        let output_dir = pipeline_dir.join("studio").join("episodes");
        let python_bin = pipeline_dir.join(".venv").join("bin").join("python3");
        let title = episode_id.replace('_', " ");

        Self {
            episode_id,
            title,
            pipeline_dir,
            python_bin,
            output_dir,
            strict_compliance,
            compliance_config,
        }
    }
}
