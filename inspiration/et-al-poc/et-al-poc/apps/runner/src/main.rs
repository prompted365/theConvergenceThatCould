use anyhow::Result;
use clap::Parser;
use orchestrator::ResourceOrchestrator;
use std::path::PathBuf;

#[derive(Parser, Debug)]
#[command(name="et-al runner")]
struct Args {
    #[arg(long)]
    config: PathBuf,
    #[arg(long)]
    hosted: PathBuf,
    /// Optional path to a harpoon markdown dump (used in phase 4)
    #[arg(long)]
    dump: Option<PathBuf>,
}

fn main() -> Result<()> {
    let args = Args::parse();
    let mut orch = ResourceOrchestrator::new(&args.config, &args.hosted)?;
    let dump = if let Some(p) = args.dump {
        Some(std::fs::read_to_string(p)?)
    } else {
        None
    };
    orch.run(dump.as_deref())?;
    Ok(())
}
