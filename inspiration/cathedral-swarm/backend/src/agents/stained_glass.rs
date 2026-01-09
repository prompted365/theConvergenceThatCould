
use crate::traits::{Agent, AgentContext, AgentOutput};
pub struct StainedGlassAgent;
impl Agent for StainedGlassAgent {
    fn name(&self) -> &'static str { "StainedGlassAgent" }
    fn tick(&mut self, ctx: &AgentContext) -> AgentOutput {
        AgentOutput { content: format!("perspectives:{}|alt", ctx.intent), verified: true }
    }
}
