//! EESystem Harpoon CLI — Rust-driven pipeline orchestrator.

use std::path::PathBuf;

use anyhow::Result;
use clap::Parser;
use tracing_subscriber::EnvFilter;

use eesystem_harpoon::compliance::EpitaphGuard;
use eesystem_harpoon::config::EpisodeConfig;
use eesystem_harpoon::winch::EESystemWinch;

#[derive(Parser)]
#[command(
    name = "eesystem_harpoon",
    about = "Rust-driven EESystem podcast pipeline orchestrator with compiled compliance"
)]
enum Cli {
    /// Execute full episode pipeline
    Winch {
        /// Episode identifier (e.g. "ep24_detox_salt_baths")
        #[arg(long)]
        episode: String,

        /// Path to eesystem-podcast-pipeline-prod root
        #[arg(long)]
        pipeline_dir: PathBuf,

        /// Enable strict compliance (block on warnings too)
        #[arg(long, default_value = "false")]
        strict_compliance: bool,

        /// Path to custom compliance terms JSON config
        #[arg(long)]
        compliance_config: Option<PathBuf>,
    },

    /// Scan files for compliance violations only (no pipeline execution)
    Scan {
        /// Path to file or directory to scan
        #[arg(long)]
        path: PathBuf,

        /// Path to custom compliance terms JSON config
        #[arg(long)]
        compliance_config: Option<PathBuf>,
    },
}

#[tokio::main]
async fn main() -> Result<()> {
    // Initialize tracing
    tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("info")),
        )
        .init();

    let cli = Cli::parse();

    match cli {
        Cli::Winch {
            episode,
            pipeline_dir,
            strict_compliance,
            compliance_config,
        } => {
            let config =
                EpisodeConfig::from_args(episode, pipeline_dir, strict_compliance, compliance_config);
            let winch = EESystemWinch::new(&config);
            let result = winch.execute_episode(&config).await?;

            if result.quarantined {
                eprintln!(
                    "QUARANTINED: Episode {} has been quarantined due to compliance violations.",
                    result.episode_id
                );
                std::process::exit(2);
            } else if !result.success {
                eprintln!("FAILED: Episode {} pipeline failed.", result.episode_id);
                for (phase, reason) in &result.phases_failed {
                    eprintln!("  {:?}: {}", phase, reason);
                }
                std::process::exit(1);
            } else {
                println!(
                    "SUCCESS: Episode {} complete in {}ms",
                    result.episode_id, result.execution_time_ms
                );
                if !result.compliance_warnings.is_empty() {
                    println!(
                        "  {} compliance warnings (non-blocking):",
                        result.compliance_warnings.len()
                    );
                    for w in &result.compliance_warnings {
                        println!("    - '{}' at pos {}", w.term, w.position);
                    }
                }
            }
        }

        Cli::Scan {
            path,
            compliance_config,
        } => {
            let guard = if let Some(ref cfg_path) = compliance_config {
                EpitaphGuard::from_config(cfg_path)?
            } else {
                EpitaphGuard::new()
            };

            let result = if path.is_dir() {
                guard.verify_directory(&path)
            } else {
                guard.verify_file(&path)
            };

            match result {
                Ok(warnings) => {
                    if warnings.is_empty() {
                        println!(
                            "CLEAN: No compliance violations found in {}",
                            path.display()
                        );
                    } else {
                        println!(
                            "WARNINGS: {} compliance warnings in {}",
                            warnings.len(),
                            path.display()
                        );
                        for w in &warnings {
                            println!(
                                "  [{:?}] '{}' at pos {} — \"{}\"",
                                w.severity, w.term, w.position, w.context
                            );
                        }
                    }
                }
                Err(e) => {
                    eprintln!("CRITICAL VIOLATION: {}", e);
                    std::process::exit(2);
                }
            }
        }
    }

    Ok(())
}
