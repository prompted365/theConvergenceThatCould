//! Harpoon CLI — Domain-agnostic compliance strike engine.

use std::path::PathBuf;

use anyhow::Result;
use clap::Parser;
use tracing_subscriber::EnvFilter;

use harpoon::compliance::EpitaphGuard;
use harpoon::config::EpisodeConfig;
use harpoon::module::{CompositeGuard, ModuleRegistry};
use harpoon::winch::EESystemWinch;

#[derive(Parser)]
#[command(
    name = "harpoon",
    about = "Domain-agnostic Aho-Corasick strike engine with compiled compliance scanning"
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

    /// Scan files using composable module registry
    ModuleScan {
        /// Path to file or directory to scan
        #[arg(long)]
        path: Option<PathBuf>,

        /// Path to compliance-modules directory
        #[arg(long, default_value = "../../compliance-modules")]
        modules_dir: PathBuf,

        /// Only load modules from this domain (plus always_on modules)
        #[arg(long)]
        domain: Option<String>,

        /// Comma-separated specific module IDs to load (plus always_on modules)
        #[arg(long, value_delimiter = ',')]
        modules: Option<Vec<String>>,

        /// List available modules and exit
        #[arg(long)]
        list_modules: bool,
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

        Cli::ModuleScan {
            path,
            modules_dir,
            domain,
            modules,
            list_modules,
        } => {
            let registry = ModuleRegistry::discover(&modules_dir)?;

            if list_modules {
                println!("Available modules in {}:", modules_dir.display());
                println!("{:<20} {:<25} {:<10} {}", "ID", "DOMAIN", "ALWAYS_ON", "DESCRIPTION");
                println!("{}", "-".repeat(80));
                for m in registry.modules() {
                    println!(
                        "{:<20} {:<25} {:<10} {}",
                        m.id,
                        m.domain,
                        if m.always_on { "yes" } else { "no" },
                        m.description
                    );
                }
                return Ok(());
            }

            let path = match path {
                Some(p) => p,
                None => {
                    eprintln!("Error: --path is required when not using --list-modules");
                    std::process::exit(1);
                }
            };

            let selected = registry.select(
                domain.as_deref(),
                modules.as_deref(),
            );

            if selected.is_empty() {
                eprintln!("No modules selected. Check --domain or --modules flags.");
                std::process::exit(1);
            }

            let guard = CompositeGuard::from_modules(&selected)?;

            println!(
                "Scanning {} with {} modules: [{}]",
                path.display(),
                guard.modules_applied().len(),
                guard.modules_applied().join(", ")
            );

            let result = if path.is_dir() {
                guard.scan_directory(&path)?
            } else {
                guard.scan_file(&path)?
            };

            // Print critical matches
            if !result.critical.is_empty() {
                println!(
                    "\nCRITICAL: {} hard-block violations",
                    result.critical.len()
                );
                for m in &result.critical {
                    println!(
                        "  [{}] '{}' at pos {} (module: {}, domain: {}) — \"{}\"",
                        m.severity, m.term, m.position, m.module_id, m.domain, m.context
                    );
                }
            }

            // Print warnings
            if !result.warnings.is_empty() {
                println!("\nWARNINGS: {} soft flags", result.warnings.len());
                for m in &result.warnings {
                    println!(
                        "  [{}] '{}' at pos {} (module: {}, domain: {}) — \"{}\"",
                        m.severity, m.term, m.position, m.module_id, m.domain, m.context
                    );
                }
            }

            // Print detections
            if !result.detections.is_empty() {
                println!("\nDETECTIONS: {} informational matches", result.detections.len());
                for m in &result.detections {
                    println!(
                        "  [{}] '{}' at pos {} (module: {}, domain: {}) — \"{}\"",
                        m.severity, m.term, m.position, m.module_id, m.domain, m.context
                    );
                }
            }

            if result.critical.is_empty() && result.warnings.is_empty() && result.detections.is_empty() {
                println!("CLEAN: No matches found in {}", path.display());
            }

            if result.blocked {
                std::process::exit(2);
            }
        }
    }

    Ok(())
}
