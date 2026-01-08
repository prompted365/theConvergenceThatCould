//! Covenant pattern implementation - agreements about work to be done

use std::collections::HashMap;
use serde::{Serialize, Deserialize};
use uuid::Uuid;
use chrono::{DateTime, Utc};
use anyhow::Result;

/// A covenant represents an agreement about work to be done
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Covenant {
    pub id: Uuid,
    pub title: String,
    pub description: String,
    pub reality_state: RealityState,
    pub target_state: TargetState,
    pub metadata: HashMap<String, serde_json::Value>,
    pub created_at: DateTime<Utc>,
}

/// Current state of the system
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RealityState {
    pub repositories: Vec<String>,
    pub tools: Vec<String>,
    pub capabilities: Vec<String>,
    pub blockers: Vec<String>,
    pub metrics: HashMap<String, f64>,
}

/// Desired future state
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TargetState {
    pub required_capabilities: Vec<String>,
    pub desired_tools: Vec<String>,
    pub success_criteria: Vec<Criterion>,
    pub timeline: Option<Timeline>,
}

/// Success criterion
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Criterion {
    pub name: String,
    pub description: String,
    pub measurable: bool,
    pub target_value: Option<serde_json::Value>,
}

/// Timeline for completion
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Timeline {
    pub start: DateTime<Utc>,
    pub end: DateTime<Utc>,
    pub milestones: Vec<Milestone>,
}

/// Project milestone
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Milestone {
    pub name: String,
    pub due_date: DateTime<Utc>,
    pub description: String,
}

/// Builder for creating covenants
pub struct CovenantBuilder {
    title: String,
    description: String,
    reality_state: Option<RealityState>,
    target_state: Option<TargetState>,
    metadata: HashMap<String, serde_json::Value>,
}

impl CovenantBuilder {
    pub fn new(title: impl Into<String>, description: impl Into<String>) -> Self {
        Self {
            title: title.into(),
            description: description.into(),
            reality_state: None,
            target_state: None,
            metadata: HashMap::new(),
        }
    }

    pub fn reality_state(mut self, state: RealityState) -> Self {
        self.reality_state = Some(state);
        self
    }

    pub fn target_state(mut self, state: TargetState) -> Self {
        self.target_state = Some(state);
        self
    }

    pub fn metadata(mut self, key: impl Into<String>, value: impl Serialize) -> Self {
        if let Ok(json_value) = serde_json::to_value(value) {
            self.metadata.insert(key.into(), json_value);
        }
        self
    }

    pub fn build(self) -> Covenant {
        Covenant {
            id: Uuid::new_v4(),
            title: self.title,
            description: self.description,
            reality_state: self.reality_state.unwrap_or_default(),
            target_state: self.target_state.unwrap_or_default(),
            metadata: self.metadata,
            created_at: Utc::now(),
        }
    }
}

impl Default for RealityState {
    fn default() -> Self {
        Self {
            repositories: Vec::new(),
            tools: Vec::new(),
            capabilities: Vec::new(),
            blockers: Vec::new(),
            metrics: HashMap::new(),
        }
    }
}

impl Default for TargetState {
    fn default() -> Self {
        Self {
            required_capabilities: Vec::new(),
            desired_tools: Vec::new(),
            success_criteria: Vec::new(),
            timeline: None,
        }
    }
}

impl Covenant {
    /// Check if covenant has been achieved
    pub fn is_achieved(&self, current_state: &RealityState) -> bool {
        // Check if all required capabilities are present
        for required in &self.target_state.required_capabilities {
            if !current_state.capabilities.contains(required) {
                return false;
            }
        }

        // Check if all desired tools are available
        for tool in &self.target_state.desired_tools {
            if !current_state.tools.contains(tool) {
                return false;
            }
        }

        true
    }

    /// Calculate progress percentage
    pub fn progress(&self, current_state: &RealityState) -> f64 {
        let total_requirements =
            self.target_state.required_capabilities.len() +
            self.target_state.desired_tools.len();

        if total_requirements == 0 {
            return 100.0;
        }

        let mut achieved = 0;

        for capability in &self.target_state.required_capabilities {
            if current_state.capabilities.contains(capability) {
                achieved += 1;
            }
        }

        for tool in &self.target_state.desired_tools {
            if current_state.tools.contains(tool) {
                achieved += 1;
            }
        }

        (achieved as f64 / total_requirements as f64) * 100.0
    }
}