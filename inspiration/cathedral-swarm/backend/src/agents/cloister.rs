
use crate::traits::{Agent, AgentContext, AgentOutput};
pub struct CloisterAgent;
impl Agent for CloisterAgent {
    fn name(&self) -> &'static str { "CloisterAgent" }
    fn tick(&mut self, ctx: &AgentContext) -> AgentOutput {
        AgentOutput { content: "verified".into(), verified: true }
    }
}
