
use crate::traits::{Agent, AgentContext, AgentOutput};
pub struct MycelialPulseAgent;
impl Agent for MycelialPulseAgent {
    fn name(&self) -> &'static str { "MycelialPulseAgent" }
    fn tick(&mut self, ctx: &AgentContext) -> AgentOutput {
        AgentOutput { content: "rebalance".into(), verified: true }
    }
}
