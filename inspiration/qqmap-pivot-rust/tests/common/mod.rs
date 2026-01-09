// Common test utilities for QQMap comprehensive testing
use std::env;
use once_cell::sync::Lazy;

pub mod adapter;
pub mod generators;
pub mod metrics;
pub mod assertions;
pub mod sys;
pub mod harness;
pub mod report;
pub mod dtrace;

/// Test configuration from environment variables
pub struct TestConfig {
    pub seed: u64,
    pub test_output_dir: String,
    pub log_level: String,
    pub max_concurrency: usize,
    pub tick_rate_hz: f64,
    pub duration_sec: u64,
    pub orchestrator_enabled: bool,
    pub long_run_enabled: bool,
    pub perf_allow_regression: bool,
}

pub static TEST_CONFIG: Lazy<TestConfig> = Lazy::new(|| {
    TestConfig {
        seed: env::var("QQMAP_SEED")
            .unwrap_or_else(|_| "42".to_string())
            .parse()
            .unwrap_or(42),
        test_output_dir: env::var("QQMAP_TEST_OUT")
            .unwrap_or_else(|_| "target/qqmap-test-runs".to_string()),
        log_level: env::var("QQMAP_TEST_LOG")
            .unwrap_or_else(|_| "info".to_string()),
        max_concurrency: env::var("QQMAP_MAX_CONCURRENCY")
            .unwrap_or_else(|_| num_cpus::get().to_string())
            .parse()
            .unwrap_or(num_cpus::get()),
        tick_rate_hz: env::var("QQMAP_TICK_RATE_HZ")
            .unwrap_or_else(|_| "100.0".to_string())
            .parse()
            .unwrap_or(100.0),
        duration_sec: env::var("QQMAP_DURATION_SEC")
            .unwrap_or_else(|_| "60".to_string())
            .parse()
            .unwrap_or(60),
        orchestrator_enabled: env::var("QQMAP_ORCHESTRATOR").is_ok(),
        long_run_enabled: env::var("QQMAP_LONG_RUN").is_ok(),
        perf_allow_regression: env::var("QQMAP_PERF_ALLOW_REGRESSION").is_ok(),
    }
});

/// Initialize tracing for tests
pub fn init_tracing() {
    use tracing_subscriber::{fmt, EnvFilter};
    
    let filter = EnvFilter::try_from_default_env()
        .or_else(|_| EnvFilter::try_new(&TEST_CONFIG.log_level))
        .unwrap();
        
    let _ = fmt()
        .with_env_filter(filter)
        .with_test_writer()
        .try_init();
}

/// Create timestamped test output directory
pub fn create_test_output_dir(test_name: &str) -> std::io::Result<std::path::PathBuf> {
    use std::fs;
    use chrono::Utc;
    
    let timestamp = Utc::now().format("%Y%m%d_%H%M%S");
    let dir = std::path::PathBuf::from(&TEST_CONFIG.test_output_dir)
        .join(format!("{}_{}", timestamp, test_name));
    
    fs::create_dir_all(&dir)?;
    Ok(dir)
}