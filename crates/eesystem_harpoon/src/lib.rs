//! EESystem Harpoon — Rust-driven podcast pipeline orchestrator with compiled compliance.
//!
//! Uses Boris Strike Patterns for parallel phase execution and Aho-Corasick
//! EpitaphGuard for compiled FDA compliance enforcement.

pub mod compliance;
pub mod config;
pub mod pipeline;
pub mod winch;

pub use compliance::{ComplianceViolation, EpitaphGuard, Severity};
pub use config::EpisodeConfig;
pub use pipeline::PipelinePhase;
pub use winch::{EESystemWinch, EpisodeResult};
