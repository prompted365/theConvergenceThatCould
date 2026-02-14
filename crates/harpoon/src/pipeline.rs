//! Pipeline phase definitions — maps EESystem production phases to Boris StrikeTargets.
//!
//! Parallelization map:
//! ```text
//! Phase 1 (Narrative) → Phase 2 (Audio) → Phase 3 (Video)
//!                                              │
//! Phase 4a (B-roll)  ─── parallel ─── Phase 4b (Carousels)
//!                           │
//!                     Phase 5 (FFmpeg)
//!                           │
//!                     Phase 6 (Social Copy)
//!                           │
//!                     Phase 7 (Compliance) ← EpitaphGuard HARD GATE
//! ```

use homeskillet_boris::strike::{
    ActionType, Cable, CableState, CableType, StrikeAction, StrikePlan, StrikeTarget, TargetRole,
};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use uuid::Uuid;

use crate::config::EpisodeConfig;

/// The 8 phases of the EESystem podcast production pipeline.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum PipelinePhase {
    /// Phase 1: transcript → script
    NarrativeExtraction,
    /// Phase 2: TTS audio generation
    AudioGeneration,
    /// Phase 3: 16:9, 9:16, 1:1 video generation
    VideoGeneration,
    /// Phase 4a: Veo 3.0 B-roll clips (parallel)
    BrollGeneration,
    /// Phase 4b: Gemini carousel image generation (parallel)
    CarouselGeneration,
    /// Phase 5: FFmpeg format compositing
    FfmpegCompositing,
    /// Phase 6: 54-platform social copy generation
    SocialCopyGeneration,
    /// Phase 7: EpitaphGuard compliance review
    ComplianceReview,
}

impl PipelinePhase {
    /// Convert to a Boris StrikeTarget.
    pub fn to_strike_target(&self, config: &EpisodeConfig) -> StrikeTarget {
        let (name, role) = match self {
            Self::BrollGeneration => ("broll_generation".to_string(), TargetRole::Satellite),
            Self::CarouselGeneration => {
                ("carousel_generation".to_string(), TargetRole::Satellite)
            }
            other => (format!("{:?}", other).to_lowercase(), TargetRole::Anchor),
        };

        let action = StrikeAction {
            id: Uuid::new_v4(),
            action_type: ActionType::ExecuteCommand,
            payload: serde_json::json!({
                "phase": format!("{:?}", self),
                "episode_id": config.episode_id,
                "script": self.script_path(&config.pipeline_dir).display().to_string(),
                "timeout_secs": self.timeout_secs(),
            }),
        };

        StrikeTarget {
            id: Uuid::new_v4(),
            name,
            role,
            repository: Some(config.pipeline_dir.display().to_string()),
            actions: vec![action],
        }
    }

    /// Get the Python script path for this phase.
    pub fn script_path(&self, pipeline_dir: &Path) -> PathBuf {
        let script = match self {
            Self::NarrativeExtraction => "scripts/narrative_extraction.py",
            Self::AudioGeneration => "scripts/audio_generation.py",
            Self::VideoGeneration => "scripts/video_generation.py",
            Self::BrollGeneration => "scripts/broll_generation.py",
            Self::CarouselGeneration => "scripts/carousel_generation.py",
            Self::FfmpegCompositing => "scripts/ffmpeg_compositing.py",
            Self::SocialCopyGeneration => "scripts/social_copy_generation.py",
            Self::ComplianceReview => "scripts/compliance_review.py",
        };
        pipeline_dir.join(script)
    }

    /// Timeout in seconds for this phase.
    pub fn timeout_secs(&self) -> u64 {
        match self {
            Self::NarrativeExtraction => 300,  // 5 min
            Self::AudioGeneration => 600,      // 10 min
            Self::VideoGeneration => 1800,     // 30 min
            Self::BrollGeneration => 1200,     // 20 min
            Self::CarouselGeneration => 600,   // 10 min
            Self::FfmpegCompositing => 900,    // 15 min
            Self::SocialCopyGeneration => 600, // 10 min
            Self::ComplianceReview => 60,      // 1 min (Rust, fast)
        }
    }
}

/// Build a Boris StrikePlan for the parallel phases (4a + 4b).
pub fn build_parallel_strike_plan(config: &EpisodeConfig, covenant_id: Uuid) -> StrikePlan {
    let broll = PipelinePhase::BrollGeneration.to_strike_target(config);
    let carousel = PipelinePhase::CarouselGeneration.to_strike_target(config);

    let cable_id = format!("sync_{}_{}", broll.id, carousel.id);
    let mut cables = HashMap::new();
    cables.insert(
        cable_id,
        Cable {
            from: broll.id,
            to: carousel.id,
            cable_type: CableType::Synchronization,
            state: CableState::Pending,
        },
    );

    // Both execute simultaneously — order doesn't matter for parallel targets.
    let execution_order = vec![broll.id, carousel.id];
    let targets = vec![broll, carousel];

    StrikePlan {
        id: Uuid::new_v4(),
        covenant_id,
        targets,
        cables,
        execution_order,
    }
}

/// The sequential phase groups in execution order.
pub const EARLY_SEQUENTIAL: &[PipelinePhase] = &[
    PipelinePhase::NarrativeExtraction,
    PipelinePhase::AudioGeneration,
    PipelinePhase::VideoGeneration,
];

pub const LATE_SEQUENTIAL: &[PipelinePhase] = &[
    PipelinePhase::FfmpegCompositing,
    PipelinePhase::SocialCopyGeneration,
];
