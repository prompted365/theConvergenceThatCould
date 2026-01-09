//! QQ-Map (Pivot) — Perception-Protein mapping engine
//!
//! Key modules:
//! - perception: motif registry (OR6A2/TAS2R38/OR7D4/TRPV1/FOXP2 analogs)
//! - nfs: Narrative Folding Signature (spread_speed, consensus_elasticity, stability_half_life)
//! - telemetry: lexical & market ingestion
//! - actors: amplifier_hunter, consensus_breaker, tolerance_escalator, cadence_mimic
//! - ucoin: UCoin policy + minting gates
//! - engine: orchestrates ingestion → NFS → actors → policy

pub mod perception;
pub mod nfs;
pub mod telemetry;
pub mod actors;
pub mod ucoin;
pub mod engine;
pub mod time;
pub mod rng;

pub use perception::*;
pub use nfs::*;
pub use telemetry::*;
pub use actors::*;
pub use ucoin::*;
pub use engine::*;
pub use time::*;
pub use rng::*;

pub mod coherence;
pub mod dna;
