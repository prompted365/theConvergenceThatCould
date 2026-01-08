//! Error types for HomeSkilletBoris

use thiserror::Error;

/// Boris-specific errors
#[derive(Error, Debug)]
pub enum BorisError {
    #[error("Spawn not permitted in current boundaries")]
    SpawnNotPermitted,

    #[error("Maximum number of children reached")]
    MaxChildrenReached,

    #[error("Mode transition not allowed: {from} -> {to}")]
    InvalidModeTransition { from: String, to: String },

    #[error("Covenant validation failed: {reason}")]
    CovenantValidationFailed { reason: String },

    #[error("Strike execution failed: {reason}")]
    StrikeExecutionFailed { reason: String },

    #[error("Fusion processing failed: {reason}")]
    FusionProcessingFailed { reason: String },

    #[error("Cadence synchronization failed: {reason}")]
    CadenceSyncFailed { reason: String },

    #[error("Boundary violation: {violation}")]
    BoundaryViolation { violation: String },

    #[error("State corruption detected: {details}")]
    StateCorruption { details: String },

    #[error("Child communication failed: {child_id}")]
    ChildCommunicationFailed { child_id: String },

    #[error("Parent communication failed")]
    ParentCommunicationFailed,

    #[error("Mission analysis failed: {reason}")]
    MissionAnalysisFailed { reason: String },

    #[error("Resource exhausted: {resource}")]
    ResourceExhausted { resource: String },

    #[error("Timeout exceeded: {operation}")]
    TimeoutExceeded { operation: String },

    #[error("Not implemented: {feature}")]
    NotImplemented { feature: String },

    #[error("Configuration error: {message}")]
    ConfigurationError { message: String },

    #[error("IO error: {source}")]
    IoError {
        #[from]
        source: std::io::Error,
    },

    #[error("Serialization error: {source}")]
    SerializationError {
        #[from]
        source: serde_json::Error,
    },

    #[error("Other error: {message}")]
    Other { message: String },
}

/// Result type alias for Boris operations
pub type BorisResult<T> = Result<T, BorisError>;

impl BorisError {
    /// Check if error is recoverable
    pub fn is_recoverable(&self) -> bool {
        match self {
            Self::TimeoutExceeded { .. } |
            Self::ChildCommunicationFailed { .. } |
            Self::CadenceSyncFailed { .. } => true,
            _ => false,
        }
    }

    /// Check if error is a boundary violation
    pub fn is_boundary_violation(&self) -> bool {
        matches!(self,
            Self::BoundaryViolation { .. } |
            Self::SpawnNotPermitted |
            Self::MaxChildrenReached
        )
    }

    /// Check if error is a state issue
    pub fn is_state_issue(&self) -> bool {
        matches!(self,
            Self::StateCorruption { .. } |
            Self::InvalidModeTransition { .. }
        )
    }
}