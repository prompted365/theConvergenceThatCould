
use serde::{Serialize, Deserialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AgentContext {
    pub intent: String,
    pub heartbeat_ms: u64,
    pub claims: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AgentOutput {
    pub content: String,
    pub verified: bool,
}

pub trait Agent {
    fn name(&self) -> &'static str;
    fn tick(&mut self, ctx: &AgentContext) -> AgentOutput;
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ConstraintGuard {
    pub max_depth: u8,
    pub max_agents: u8,
    pub enable_trip_on_silence: bool,
}

impl ConstraintGuard {
    pub fn within_bounds(&self, depth: u8, agents: u8) -> bool {
        depth <= self.max_depth && agents <= self.max_agents
    }
}
