//! Musical cadence implementation - 4/4 rhythm coordination

use std::sync::Arc;
use parking_lot::RwLock;
use serde::{Serialize, Deserialize};
use anyhow::Result;

/// Cadence conductor for musical rhythm coordination
pub struct CadenceConductor {
    tempo_bpm: u32,
    state: Arc<RwLock<CadenceState>>,
}

/// Internal cadence state
struct CadenceState {
    current_beat: Beat,
    current_measure: u32,
    current_phase: Phase,
    is_playing: bool,
}

/// Beat in the measure (1-4 for 4/4 time)
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum Beat {
    One = 1,
    Two = 2,
    Three = 3,
    Four = 4,
}

/// Development phase aligned with musical beats
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum Phase {
    /// Beat 1: Design (Red - Define the problem)
    Design,

    /// Beat 2: Implement (Green - Build solution)
    Implement,

    /// Beat 3: Verify (Refactor - Validate & optimize)
    Verify,

    /// Beat 4: Evolve (Learn & adapt)
    Evolve,
}

impl CadenceConductor {
    pub fn new(tempo_bpm: u32) -> Self {
        Self {
            tempo_bpm,
            state: Arc::new(RwLock::new(CadenceState {
                current_beat: Beat::One,
                current_measure: 1,
                current_phase: Phase::Design,
                is_playing: false,
            })),
        }
    }

    /// Start the rhythm
    pub async fn start_rhythm(&self) -> Result<()> {
        let mut state = self.state.write();
        state.is_playing = true;
        state.current_beat = Beat::One;
        state.current_phase = Phase::Design;

        tracing::info!(
            "Starting musical cadence at {} BPM",
            self.tempo_bpm
        );

        Ok(())
    }

    /// Complete the rhythm
    pub async fn complete_rhythm(&self) -> Result<()> {
        let mut state = self.state.write();
        state.is_playing = false;

        tracing::info!("Completed musical cadence");
        Ok(())
    }

    /// Advance to the next beat
    pub async fn advance_beat(&self) -> Result<(Beat, Phase)> {
        let mut state = self.state.write();

        if !state.is_playing {
            return Ok((state.current_beat, state.current_phase));
        }

        // Advance beat
        state.current_beat = match state.current_beat {
            Beat::One => Beat::Two,
            Beat::Two => Beat::Three,
            Beat::Three => Beat::Four,
            Beat::Four => {
                // Complete measure, advance to next
                state.current_measure += 1;
                Beat::One
            }
        };

        // Update phase based on beat
        state.current_phase = Self::phase_for_beat(state.current_beat);

        tracing::debug!(
            "Advanced to beat {} ({}), measure {}",
            state.current_beat as u8,
            state.current_phase,
            state.current_measure
        );

        Ok((state.current_beat, state.current_phase))
    }

    /// Sync to a specific beat and phase
    pub async fn sync_to_beat(&self, beat: Beat, phase: Phase) -> Result<()> {
        let mut state = self.state.write();
        state.current_beat = beat;
        state.current_phase = phase;

        tracing::debug!("Synced to beat {} ({})", beat as u8, phase);
        Ok(())
    }

    /// Get current rhythm state
    pub fn get_state(&self) -> RhythmState {
        let state = self.state.read();
        RhythmState {
            beat: state.current_beat,
            measure: state.current_measure,
            phase: state.current_phase,
            tempo_bpm: self.tempo_bpm,
            is_playing: state.is_playing,
        }
    }

    /// Check if a phase transition is happening
    pub fn is_phase_transition(&self) -> bool {
        let state = self.state.read();
        // Transition happens on every beat in our 4/4 system
        state.is_playing
    }

    /// Get milliseconds per beat
    pub fn ms_per_beat(&self) -> u32 {
        60_000 / self.tempo_bpm
    }

    // Private methods

    fn phase_for_beat(beat: Beat) -> Phase {
        match beat {
            Beat::One => Phase::Design,
            Beat::Two => Phase::Implement,
            Beat::Three => Phase::Verify,
            Beat::Four => Phase::Evolve,
        }
    }
}

/// Public rhythm state
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RhythmState {
    pub beat: Beat,
    pub measure: u32,
    pub phase: Phase,
    pub tempo_bpm: u32,
    pub is_playing: bool,
}

impl std::fmt::Display for Phase {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Phase::Design => write!(f, "Design (Red)"),
            Phase::Implement => write!(f, "Implement (Green)"),
            Phase::Verify => write!(f, "Verify (Refactor)"),
            Phase::Evolve => write!(f, "Evolve (Learn)"),
        }
    }
}

impl Phase {
    /// Get the color associated with this phase
    pub fn color(&self) -> &'static str {
        match self {
            Phase::Design => "Red",
            Phase::Implement => "Green",
            Phase::Verify => "Blue",
            Phase::Evolve => "Purple",
        }
    }

    /// Get a description of what happens in this phase
    pub fn description(&self) -> &'static str {
        match self {
            Phase::Design => "Define problems, sketch solutions, write tests",
            Phase::Implement => "Build solution, make tests pass",
            Phase::Verify => "Refactor, optimize, validate quality",
            Phase::Evolve => "Learn from results, adapt strategy",
        }
    }
}