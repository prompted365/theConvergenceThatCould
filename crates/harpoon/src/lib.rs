//! Harpoon — Domain-agnostic Aho-Corasick strike engine with compiled compliance scanning.
//!
//! Uses Boris Strike Patterns for parallel phase execution and Aho-Corasick
//! EpitaphGuard for compiled compliance enforcement. Loads composable pattern
//! modules from `compliance-modules/` at runtime for any client or domain.

pub mod compliance;
pub mod config;
pub mod module;
pub mod pipeline;
pub mod winch;

pub use compliance::{ComplianceViolation, EpitaphGuard, Severity};
pub use config::EpisodeConfig;
pub use module::{CompositeGuard, ModuleRegistry, ModuleSeverity, PatternMatch, PatternModule, ScanResult};
pub use pipeline::PipelinePhase;
pub use winch::{EESystemWinch, EpisodeResult};
