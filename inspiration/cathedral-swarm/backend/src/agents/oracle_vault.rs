
use crate::traits::{Agent, AgentContext, AgentOutput};
pub struct OracleVaultAgent;

impl Agent for OracleVaultAgent {
    fn name(&self) -> &'static str { "OracleVaultAgent" }
    fn tick(&mut self, ctx: &AgentContext) -> AgentOutput {
        AgentOutput { content: format!("memory:{}", ctx.intent), verified: true }
    }
}
