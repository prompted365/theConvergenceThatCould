
use crate::traits::{Agent, AgentContext, AgentOutput, ConstraintGuard};
pub struct FlyingButtressAgent { pub guard: ConstraintGuard }
impl Agent for FlyingButtressAgent {
    fn name(&self) -> &'static str { "FlyingButtressAgent" }
    fn tick(&mut self, ctx: &AgentContext) -> AgentOutput {
        let ok = self.guard.within_bounds(2, 7);
        AgentOutput { content: format!("constrained:{} ok={}", ctx.intent, ok), verified: ok }
    }
}
