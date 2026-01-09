
pub mod traits;
pub mod agents;

#[cfg(test)]
mod tests {
    use super::traits::{Agent, ConstraintGuard, AgentOutput, AgentContext};

    struct Dummy;
    impl Agent for Dummy {
        fn name(&self) -> &'static str { "Dummy" }
        fn tick(&mut self, ctx: &AgentContext) -> AgentOutput {
            AgentOutput { content: format!("ok:{}", ctx.intent), verified: true }
        }
    }

    #[test]
    fn agent_contract() {
        let mut a = Dummy;
        let ctx = AgentContext { intent: "hello".into(), heartbeat_ms: 0, claims: vec![] };
        let out = a.tick(&ctx);
        assert!(out.verified);
        assert!(out.content.contains("hello"));
    }

    #[test]
    fn constraints_guard() {
        let guard = ConstraintGuard { max_depth: 3, max_agents: 9, enable_trip_on_silence: true };
        assert!(guard.max_depth >= 1);
        assert!(guard.enable_trip_on_silence);
    }
}
