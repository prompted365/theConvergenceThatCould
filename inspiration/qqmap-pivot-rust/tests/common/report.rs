use std::fs;
use std::path::Path;
use crate::common::harness::{ScenarioResult, ScenarioConfig};
use crate::common::metrics::TestMetrics;
use serde::{Serialize, Deserialize};

/// Comprehensive test report
#[derive(Debug, Serialize, Deserialize)]
pub struct TestReport {
    pub summary: ReportSummary,
    pub scenarios: Vec<ScenarioReport>,
    pub recommendations: Vec<String>,
    pub timestamp: String,
    pub environment: EnvironmentInfo,
}

/// High-level summary of test results
#[derive(Debug, Serialize, Deserialize)]
pub struct ReportSummary {
    pub total_scenarios: usize,
    pub successful_scenarios: usize,
    pub failed_scenarios: usize,
    pub total_events_processed: u64,
    pub total_duration_seconds: f64,
    pub overall_throughput_eps: f64,
    pub average_latency_p95_micros: u64,
    pub peak_memory_usage_mb: f64,
    pub average_cpu_usage_percent: f64,
    pub health_score: f64, // 0-100
}

/// Report for a single scenario
#[derive(Debug, Serialize, Deserialize)]
pub struct ScenarioReport {
    pub name: String,
    pub success: bool,
    pub metrics: TestMetrics,
    pub violations: Vec<String>,
    pub engine_behavior: EngineBehaviorAnalysis,
}

/// Analysis of engine behavior during scenario
#[derive(Debug, Serialize, Deserialize)]
pub struct EngineBehaviorAnalysis {
    pub nfs_stability: f64,          // variance in NFS values
    pub signal_diversity: f64,        // variance in signal strengths
    pub policy_reactivity: f64,      // rate of policy changes
    pub mint_efficiency: f64,        // ratio of successful mints
    pub processing_consistency: f64, // latency coefficient of variation
}

/// Environment and system information
#[derive(Debug, Serialize, Deserialize)]
pub struct EnvironmentInfo {
    pub os: String,
    pub cpu_cores: usize,
    pub total_memory_gb: f64,
    pub rust_version: String,
    pub test_config: TestConfigInfo,
}

/// Test configuration snapshot
#[derive(Debug, Serialize, Deserialize)]
pub struct TestConfigInfo {
    pub seed: u64,
    pub max_concurrency: usize,
    pub tick_rate_hz: f64,
    pub duration_sec: u64,
}

/// Report generator
pub struct ReportGenerator;

impl ReportGenerator {
    /// Generate comprehensive report from scenario results
    pub fn generate_report(results: Vec<ScenarioResult>) -> TestReport {
        let summary = Self::generate_summary(&results);
        let scenarios: Vec<ScenarioReport> = results.into_iter()
            .map(|result| Self::generate_scenario_report(result))
            .collect();
        let recommendations = Self::generate_recommendations(&scenarios);
        let environment = Self::gather_environment_info();
        
        TestReport {
            summary,
            scenarios,
            recommendations,
            timestamp: chrono::Utc::now().format("%Y-%m-%d %H:%M:%S UTC").to_string(),
            environment,
        }
    }
    
    /// Generate high-level summary
    fn generate_summary(results: &[ScenarioResult]) -> ReportSummary {
        let total_scenarios = results.len();
        let successful_scenarios = results.iter().filter(|r| r.success).count();
        let failed_scenarios = total_scenarios - successful_scenarios;
        
        let total_events_processed: u64 = results.iter()
            .map(|r| r.metrics.events_processed)
            .sum();
        
        let total_duration_seconds: f64 = results.iter()
            .map(|r| r.metrics.duration_seconds)
            .sum();
            
        let overall_throughput_eps = if total_duration_seconds > 0.0 {
            total_events_processed as f64 / total_duration_seconds
        } else {
            0.0
        };
        
        let average_latency_p95_micros = if !results.is_empty() {
            results.iter().map(|r| r.metrics.processing_latency_p95_micros).sum::<u64>() / results.len() as u64
        } else {
            0
        };
        
        let peak_memory_usage_mb = results.iter()
            .map(|r| r.metrics.memory_rss_peak_mb)
            .fold(0.0, f64::max);
            
        let average_cpu_usage_percent = if !results.is_empty() {
            results.iter().map(|r| r.metrics.cpu_usage_percent).sum::<f64>() / results.len() as f64
        } else {
            0.0
        };
        
        // Health score: weighted combination of success rate, performance, and resource usage
        let success_rate = successful_scenarios as f64 / total_scenarios.max(1) as f64;
        let performance_score = if average_latency_p95_micros > 0 {
            (1000000.0 / average_latency_p95_micros as f64).min(1.0) // Higher is better, cap at 1.0
        } else {
            1.0
        };
        let resource_score = (1.0 - (average_cpu_usage_percent / 100.0).min(1.0)); // Lower CPU usage is better
        
        let health_score = (0.5 * success_rate + 0.3 * performance_score + 0.2 * resource_score) * 100.0;
        
        ReportSummary {
            total_scenarios,
            successful_scenarios,
            failed_scenarios,
            total_events_processed,
            total_duration_seconds,
            overall_throughput_eps,
            average_latency_p95_micros,
            peak_memory_usage_mb,
            average_cpu_usage_percent,
            health_score,
        }
    }
    
    /// Generate report for a single scenario
    fn generate_scenario_report(result: ScenarioResult) -> ScenarioReport {
        let engine_behavior = Self::analyze_engine_behavior(&result);
        
        let mut violations = result.performance_violations;
        violations.extend(result.resource_violations);
        
        ScenarioReport {
            name: result.config.name,
            success: result.success,
            metrics: result.metrics,
            violations,
            engine_behavior,
        }
    }
    
    /// Analyze engine behavior patterns
    fn analyze_engine_behavior(result: &ScenarioResult) -> EngineBehaviorAnalysis {
        // NFS stability: measure variance in spread_speed and consensus_elasticity
        let nfs_values: Vec<_> = result.snapshots.iter()
            .filter_map(|s| s.nfs.as_ref())
            .collect();
            
        let nfs_stability = if nfs_values.len() > 1 {
            let spread_variance = Self::calculate_variance(
                &nfs_values.iter().map(|nfs| nfs.spread_speed).collect::<Vec<_>>()
            );
            let elasticity_variance = Self::calculate_variance(
                &nfs_values.iter().map(|nfs| nfs.consensus_elasticity).collect::<Vec<_>>()
            );
            1.0 - (spread_variance + elasticity_variance) / 2.0 // Higher is more stable
        } else {
            1.0
        };
        
        // Signal diversity: measure variance in signal strengths
        let all_signal_strengths: Vec<f64> = result.snapshots.iter()
            .flat_map(|s| &s.signals)
            .map(|sig| sig.strength)
            .collect();
            
        let signal_diversity = Self::calculate_variance(&all_signal_strengths);
        
        // Policy reactivity: count UCoin rate changes
        let rate_changes = result.snapshots.windows(2)
            .filter(|pair| (pair[1].ucoin_rate - pair[0].ucoin_rate).abs() > 1e-9)
            .count() as f64;
        let policy_reactivity = rate_changes / result.snapshots.len().max(1) as f64;
        
        // Mint efficiency: ratio of cycles with mint events to cycles with positive NFS
        let mint_events = result.snapshots.iter()
            .filter(|s| s.mint_event.is_some())
            .count() as f64;
        let positive_nfs_cycles = result.snapshots.iter()
            .filter(|s| s.nfs.map_or(false, |nfs| nfs.spread_speed > 0.5))
            .count() as f64;
        let mint_efficiency = if positive_nfs_cycles > 0.0 {
            mint_events / positive_nfs_cycles
        } else {
            0.0
        };
        
        // Processing consistency: coefficient of variation in latency
        let processing_consistency = 1.0 - (result.metrics.processing_latency_p95_micros as f64 
            / result.metrics.processing_latency_p50_micros.max(1) as f64 - 1.0).min(1.0);
        
        EngineBehaviorAnalysis {
            nfs_stability,
            signal_diversity,
            policy_reactivity,
            mint_efficiency,
            processing_consistency,
        }
    }
    
    /// Calculate variance of a dataset
    fn calculate_variance(data: &[f64]) -> f64 {
        if data.len() < 2 {
            return 0.0;
        }
        
        let mean = data.iter().sum::<f64>() / data.len() as f64;
        let variance = data.iter()
            .map(|x| (x - mean).powi(2))
            .sum::<f64>() / (data.len() - 1) as f64;
        variance
    }
    
    /// Generate actionable recommendations
    fn generate_recommendations(scenarios: &[ScenarioReport]) -> Vec<String> {
        let mut recommendations = Vec::new();
        
        // Performance recommendations
        let high_latency_scenarios: Vec<_> = scenarios.iter()
            .filter(|s| s.metrics.processing_latency_p95_micros > 15000)
            .collect();
            
        if !high_latency_scenarios.is_empty() {
            recommendations.push(format!(
                "High latency detected in {} scenarios. Consider optimizing NFS computation and actor processing pipelines.",
                high_latency_scenarios.len()
            ));
        }
        
        // Memory recommendations
        let high_memory_growth: Vec<_> = scenarios.iter()
            .filter(|s| s.metrics.memory_growth_mb > 100.0)
            .collect();
            
        if !high_memory_growth.is_empty() {
            recommendations.push(format!(
                "High memory growth in {} scenarios. Review telemetry buffer management and actor state cleanup.",
                high_memory_growth.len()
            ));
        }
        
        // Engine behavior recommendations
        let low_diversity_scenarios: Vec<_> = scenarios.iter()
            .filter(|s| s.engine_behavior.signal_diversity < 0.1)
            .collect();
            
        if !low_diversity_scenarios.is_empty() {
            recommendations.push(format!(
                "Low signal diversity in {} scenarios. Consider tuning actor risk and momentum parameters.",
                low_diversity_scenarios.len()
            ));
        }
        
        // Success rate recommendations
        let failed_count = scenarios.iter().filter(|s| !s.success).count();
        if failed_count > 0 {
            recommendations.push(format!(
                "{} scenarios failed. Review violation details and adjust performance thresholds if appropriate.",
                failed_count
            ));
        }
        
        if recommendations.is_empty() {
            recommendations.push("All scenarios performed within expected bounds. Engine appears healthy.".to_string());
        }
        
        recommendations
    }
    
    /// Gather environment information
    fn gather_environment_info() -> EnvironmentInfo {
        use crate::common::TEST_CONFIG;
        
        EnvironmentInfo {
            os: std::env::consts::OS.to_string(),
            cpu_cores: num_cpus::get(),
            total_memory_gb: 16.0, // Simplified - could use sysinfo for real value
            rust_version: "1.75+".to_string(), // Simplified 
            test_config: TestConfigInfo {
                seed: TEST_CONFIG.seed,
                max_concurrency: TEST_CONFIG.max_concurrency,
                tick_rate_hz: TEST_CONFIG.tick_rate_hz,
                duration_sec: TEST_CONFIG.duration_sec,
            },
        }
    }
    
    /// Write report to files in multiple formats
    pub fn write_report(report: &TestReport, output_dir: &Path) -> std::io::Result<()> {
        fs::create_dir_all(output_dir)?;
        
        // JSON report for machine processing
        let json_content = serde_json::to_string_pretty(report)?;
        fs::write(output_dir.join("report.json"), json_content)?;
        
        // CSV summary for spreadsheets
        Self::write_csv_summary(report, &output_dir.join("summary.csv"))?;
        
        // Markdown report for humans
        Self::write_markdown_report(report, &output_dir.join("report.md"))?;
        
        Ok(())
    }
    
    /// Write CSV summary
    fn write_csv_summary(report: &TestReport, path: &Path) -> std::io::Result<()> {
        use std::io::Write;
        
        let mut file = fs::File::create(path)?;
        
        // Header
        writeln!(file, "scenario,success,events_processed,duration_seconds,throughput_eps,p95_latency_micros,memory_growth_mb,cpu_usage_percent")?;
        
        // Data rows
        for scenario in &report.scenarios {
            writeln!(file, "{},{},{},{},{},{},{},{}",
                scenario.name,
                scenario.success,
                scenario.metrics.events_processed,
                scenario.metrics.duration_seconds,
                scenario.metrics.events_per_second,
                scenario.metrics.processing_latency_p95_micros,
                scenario.metrics.memory_growth_mb,
                scenario.metrics.cpu_usage_percent
            )?;
        }
        
        Ok(())
    }
    
    /// Write Markdown report
    fn write_markdown_report(report: &TestReport, path: &Path) -> std::io::Result<()> {
        use std::io::Write;
        
        let mut file = fs::File::create(path)?;
        
        writeln!(file, "# QQMap Engine Test Report")?;
        writeln!(file, "")?;
        writeln!(file, "**Generated:** {}", report.timestamp)?;
        writeln!(file, "**Environment:** {} with {} CPU cores", report.environment.os, report.environment.cpu_cores)?;
        writeln!(file, "")?;
        
        // Summary
        writeln!(file, "## Summary")?;
        writeln!(file, "")?;
        writeln!(file, "| Metric | Value |")?;
        writeln!(file, "|--------|-------|")?;
        writeln!(file, "| Health Score | {:.1}/100 |", report.summary.health_score)?;
        writeln!(file, "| Scenarios | {}/{} successful |", report.summary.successful_scenarios, report.summary.total_scenarios)?;
        writeln!(file, "| Total Events | {} |", report.summary.total_events_processed)?;
        writeln!(file, "| Throughput | {:.1} events/sec |", report.summary.overall_throughput_eps)?;
        writeln!(file, "| P95 Latency | {} µs |", report.summary.average_latency_p95_micros)?;
        writeln!(file, "| Peak Memory | {:.1} MB |", report.summary.peak_memory_usage_mb)?;
        writeln!(file, "")?;
        
        // Scenarios
        writeln!(file, "## Scenario Results")?;
        writeln!(file, "")?;
        for scenario in &report.scenarios {
            let status = if scenario.success { "✅ PASS" } else { "❌ FAIL" };
            writeln!(file, "### {} {}", scenario.name, status)?;
            writeln!(file, "")?;
            writeln!(file, "- Events processed: {}", scenario.metrics.events_processed)?;
            writeln!(file, "- Throughput: {:.1} events/sec", scenario.metrics.events_per_second)?;
            writeln!(file, "- P95 Latency: {} µs", scenario.metrics.processing_latency_p95_micros)?;
            writeln!(file, "- Memory growth: {:.1} MB", scenario.metrics.memory_growth_mb)?;
            writeln!(file, "- NFS stability: {:.3}", scenario.engine_behavior.nfs_stability)?;
            writeln!(file, "- Signal diversity: {:.3}", scenario.engine_behavior.signal_diversity)?;
            
            if !scenario.violations.is_empty() {
                writeln!(file, "")?;
                writeln!(file, "**Violations:**")?;
                for violation in &scenario.violations {
                    writeln!(file, "- {}", violation)?;
                }
            }
            writeln!(file, "")?;
        }
        
        // Recommendations
        writeln!(file, "## Recommendations")?;
        writeln!(file, "")?;
        for (i, rec) in report.recommendations.iter().enumerate() {
            writeln!(file, "{}. {}", i + 1, rec)?;
        }
        
        Ok(())
    }
}