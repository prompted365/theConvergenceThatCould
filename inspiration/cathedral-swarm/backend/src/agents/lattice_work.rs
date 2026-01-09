
use crate::traits::{Agent, AgentContext, AgentOutput};
pub struct LatticeWorkAgent;
impl Agent for LatticeWorkAgent {
    fn name(&self) -> &'static str { "LatticeWorkAgent" }
    fn tick(&mut self, ctx: &AgentContext) -> AgentOutput {
        AgentOutput { content: format!("compose:{}", ctx.intent), verified: true }
    }
}
