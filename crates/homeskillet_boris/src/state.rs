//! State management for HomeSkilletBoris

use std::collections::VecDeque;
use serde::{Serialize, Deserialize};
use uuid::Uuid;
use chrono::{DateTime, Utc};

use crate::mode::BorisMode;

/// State of a Boris instance
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BorisState {
    pub id: Uuid,
    pub created_at: DateTime<Utc>,
    pub transitions: VecDeque<ModeTransition>,
    pub execution_history: VecDeque<ExecutionRecord>,
    pub metrics: StateMetrics,
}

/// Record of a mode transition
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModeTransition {
    pub from: BorisMode,
    pub to: BorisMode,
    pub timestamp: DateTime<Utc>,
    pub reason: Option<String>,
}

/// Record of an execution
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExecutionRecord {
    pub mission_id: Uuid,
    pub mode: BorisMode,
    pub started_at: DateTime<Utc>,
    pub completed_at: Option<DateTime<Utc>>,
    pub success: bool,
    pub error: Option<String>,
}

/// Metrics about the Boris instance
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StateMetrics {
    pub total_executions: usize,
    pub successful_executions: usize,
    pub failed_executions: usize,
    pub total_transitions: usize,
    pub children_spawned: usize,
    pub average_execution_time_ms: Option<u128>,
}

impl BorisState {
    pub fn new(id: Uuid) -> Self {
        Self {
            id,
            created_at: Utc::now(),
            transitions: VecDeque::with_capacity(100),
            execution_history: VecDeque::with_capacity(1000),
            metrics: StateMetrics::default(),
        }
    }

    /// Save a mode transition
    pub fn save_transition(&mut self, from: BorisMode, to: BorisMode) {
        let transition = ModeTransition {
            from,
            to,
            timestamp: Utc::now(),
            reason: None,
        };

        self.transitions.push_back(transition);
        self.metrics.total_transitions += 1;

        // Keep only last 100 transitions
        while self.transitions.len() > 100 {
            self.transitions.pop_front();
        }
    }

    /// Record an execution start
    pub fn record_execution_start(&mut self, mission_id: Uuid, mode: BorisMode) -> Uuid {
        let record = ExecutionRecord {
            mission_id,
            mode,
            started_at: Utc::now(),
            completed_at: None,
            success: false,
            error: None,
        };

        self.execution_history.push_back(record);
        self.metrics.total_executions += 1;

        // Keep only last 1000 executions
        while self.execution_history.len() > 1000 {
            self.execution_history.pop_front();
        }

        mission_id
    }

    /// Record an execution completion
    pub fn record_execution_complete(
        &mut self,
        mission_id: Uuid,
        success: bool,
        error: Option<String>
    ) {
        // Find the execution record
        if let Some(record) = self.execution_history
            .iter_mut()
            .rev()
            .find(|r| r.mission_id == mission_id)
        {
            record.completed_at = Some(Utc::now());
            record.success = success;
            record.error = error;

            // Update metrics
            if success {
                self.metrics.successful_executions += 1;
            } else {
                self.metrics.failed_executions += 1;
            }

            // Update average execution time
            if let Some(completed_at) = record.completed_at {
                let duration_ms = (completed_at - record.started_at)
                    .num_milliseconds() as u128;

                self.metrics.average_execution_time_ms = match self.metrics.average_execution_time_ms {
                    None => Some(duration_ms),
                    Some(avg) => {
                        let total = self.metrics.successful_executions + self.metrics.failed_executions;
                        Some((avg * (total - 1) as u128 + duration_ms) / total as u128)
                    }
                };
            }
        }
    }

    /// Record a child spawn
    pub fn record_child_spawn(&mut self) {
        self.metrics.children_spawned += 1;
    }

    /// Get success rate
    pub fn success_rate(&self) -> f64 {
        if self.metrics.total_executions == 0 {
            return 0.0;
        }

        (self.metrics.successful_executions as f64 / self.metrics.total_executions as f64) * 100.0
    }

    /// Get recent executions
    pub fn recent_executions(&self, count: usize) -> Vec<&ExecutionRecord> {
        self.execution_history
            .iter()
            .rev()
            .take(count)
            .collect()
    }

    /// Get recent transitions
    pub fn recent_transitions(&self, count: usize) -> Vec<&ModeTransition> {
        self.transitions
            .iter()
            .rev()
            .take(count)
            .collect()
    }
}

impl Default for StateMetrics {
    fn default() -> Self {
        Self {
            total_executions: 0,
            successful_executions: 0,
            failed_executions: 0,
            total_transitions: 0,
            children_spawned: 0,
            average_execution_time_ms: None,
        }
    }
}