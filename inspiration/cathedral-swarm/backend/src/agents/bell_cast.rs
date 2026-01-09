
use crate::traits::{Agent, AgentContext, AgentOutput};
pub struct BellCastAgent;
impl Agent for BellCastAgent {
    fn name(&self) -> &'static str { "BellCastAgent" }
    fn tick(&mut self, ctx: &AgentContext) -> AgentOutput {
        AgentOutput { content: format!("broadcast:{}", ctx.intent), verified: true }
    }
}
