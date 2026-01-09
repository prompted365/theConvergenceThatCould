mod common;

use common::*;
use common::harness::{TestHarness, ScenarioConfig};
use common::report::{ReportGenerator};
use serial_test::serial;
use std::path::PathBuf;

/// Comprehensive integration test suite for QQMap engine
#[test]
#[serial]
fn test_qqmap_comprehensive_scenarios() {
    init_tracing();
    
    println!("🚀 Starting QQMap Comprehensive Engine Test Suite");
    println!("Configuration: seed={}, concurrency={}, tick_rate={}Hz", 
             TEST_CONFIG.seed, TEST_CONFIG.max_concurrency, TEST_CONFIG.tick_rate_hz);
    
    let mut harness = TestHarness::new();
    
    // Execute all standard scenarios
    let results = harness.execute_all_standard_scenarios();
    
    // Generate comprehensive report
    let report = ReportGenerator::generate_report(results);
    
    // Create output directory for this run
    let output_dir = create_test_output_dir("comprehensive_scenarios")
        .expect("Failed to create output directory");
    
    // Write report artifacts
    ReportGenerator::write_report(&report, &output_dir)
        .expect("Failed to write report");
    
    println!("\n📊 Test Results Summary:");
    println!("  Health Score: {:.1}/100", report.summary.health_score);
    println!("  Scenarios: {}/{} successful", 
             report.summary.successful_scenarios, report.summary.total_scenarios);
    println!("  Total Events: {}", report.summary.total_events_processed);
    println!("  Throughput: {:.1} events/sec", report.summary.overall_throughput_eps);
    println!("  P95 Latency: {} µs", report.summary.average_latency_p95_micros);
    println!("  Peak Memory: {:.1} MB", report.summary.peak_memory_usage_mb);
    
    println!("\n📁 Reports written to: {}", output_dir.display());
    println!("  - report.md (human-readable)");
    println!("  - report.json (machine-readable)"); 
    println!("  - summary.csv (spreadsheet)");
    
    // Print detailed scenario results
    println!("\n🎯 Scenario Details:");
    for scenario in &report.scenarios {
        let status = if scenario.success { "✅ PASS" } else { "❌ FAIL" };
        println!("  {} {}", scenario.name, status);
        println!("    Events: {}, Throughput: {:.1} eps, P95: {} µs, Memory: +{:.1} MB", 
                 scenario.metrics.events_processed,
                 scenario.metrics.events_per_second,
                 scenario.metrics.processing_latency_p95_micros,
                 scenario.metrics.memory_growth_mb);
        
        if !scenario.violations.is_empty() {
            println!("    Violations:");
            for violation in &scenario.violations {
                println!("      - {}", violation);
            }
        }
    }
    
    // Print recommendations
    if !report.recommendations.is_empty() {
        println!("\n💡 Recommendations:");
        for (i, rec) in report.recommendations.iter().enumerate() {
            println!("  {}. {}", i + 1, rec);
        }
    }
    
    // Assert overall health
    let min_health_score = if TEST_CONFIG.perf_allow_regression { 50.0 } else { 60.0 };
    assert!(report.summary.health_score >= min_health_score,
            "Engine health score {:.1} below threshold {:.1}. Check report for details.",
            report.summary.health_score, min_health_score);
    
    // Assert no critical failures
    let critical_failure_count = report.scenarios.iter()
        .filter(|s| !s.success && s.metrics.errors > 0)
        .count();
        
    assert_eq!(critical_failure_count, 0,
               "Critical failures detected in {} scenarios", critical_failure_count);
    
    println!("\n✅ QQMap Engine Test Suite Complete");
}

/// Test individual crypto volatility scenario in detail
#[test]
#[serial] 
fn test_crypto_volatility_scenario() {
    init_tracing();
    
    println!("🚀 Testing Crypto Volatility Scenario");
    
    let mut harness = TestHarness::new();
    let config = ScenarioConfig::crypto_volatility();
    let result = harness.execute_scenario(config);
    
    // Assert scenario success
    assert!(result.success, "Crypto volatility scenario failed: {:?}", 
            result.performance_violations.iter()
                .chain(result.resource_violations.iter())
                .collect::<Vec<_>>());
    
    // Validate NFS behavior under volatility
    let nfs_values: Vec<_> = result.snapshots.iter()
        .filter_map(|s| s.nfs.as_ref())
        .collect();
    assert!(!nfs_values.is_empty(), "No NFS values computed during scenario");
    
    // NFS should show some reactivity to market volatility
    let spread_variance = calculate_variance(&nfs_values.iter().map(|n| n.spread_speed).collect::<Vec<_>>());
    assert!(spread_variance > 0.001, "NFS spread_speed shows insufficient reactivity (variance: {:.6})", spread_variance);
    
    // Strategy actors should produce diverse signals
    let all_signals: Vec<_> = result.snapshots.iter()
        .flat_map(|s| &s.signals)
        .collect();
    assert!(!all_signals.is_empty(), "No trade signals generated during scenario");
    
    let unique_actor_ids: std::collections::HashSet<_> = all_signals.iter()
        .map(|s| &s.actor_id)
        .collect();
    assert!(unique_actor_ids.len() >= 3, "Insufficient actor diversity: only {} unique actors", unique_actor_ids.len());
    
    // Performance assertions
    assert!(result.metrics.processing_latency_p95_micros < 20000, 
            "P95 latency {} µs exceeds 20ms threshold", result.metrics.processing_latency_p95_micros);
    assert!(result.metrics.events_per_second > 30.0,
            "Throughput {:.1} eps below 30 eps threshold", result.metrics.events_per_second);
    
    println!("✅ Crypto Volatility Scenario: {} events, {:.1} eps, {} µs P95, {:.1} MB growth",
             result.metrics.events_processed,
             result.metrics.events_per_second, 
             result.metrics.processing_latency_p95_micros,
             result.metrics.memory_growth_mb);
}

/// Test engine determinism across identical runs
#[test]
fn test_engine_determinism() {
    init_tracing();
    
    println!("🚀 Testing Engine Determinism");
    
    let seed = 12345;
    let symbol = "TESTBTC";
    
    // Run identical scenarios twice
    let mut harness1 = TestHarness::new();
    let mut harness2 = TestHarness::new();
    
    let config = ScenarioConfig {
        name: "determinism_test".to_string(),
        symbol: symbol.to_string(),
        initial_price: 50000.0,
        tick_rate_hz: 10.0,
        narrative_rate_hz: 1.0,
        duration_seconds: 5,
        seed_offset: seed,
        performance_thresholds: common::metrics::PerformanceThresholds::default(),
        resource_limits: common::sys::ResourceLimits::default(),
    };
    
    let result1 = harness1.execute_scenario(config.clone());
    let result2 = harness2.execute_scenario(config);
    
    // Compare final snapshots - key fields should be identical
    assert_eq!(result1.final_snapshot.generation, result2.final_snapshot.generation,
               "Generation mismatch between runs");
    
    if let (Some(nfs1), Some(nfs2)) = (&result1.final_snapshot.nfs, &result2.final_snapshot.nfs) {
        assert!((nfs1.spread_speed - nfs2.spread_speed).abs() < 1e-10,
                "NFS spread_speed differs: {:.12} vs {:.12}", nfs1.spread_speed, nfs2.spread_speed);
        assert!((nfs1.consensus_elasticity - nfs2.consensus_elasticity).abs() < 1e-10,
                "NFS consensus_elasticity differs: {:.12} vs {:.12}", nfs1.consensus_elasticity, nfs2.consensus_elasticity);
    }
    
    // Signal counts and strengths should match
    assert_eq!(result1.final_snapshot.signals.len(), result2.final_snapshot.signals.len(),
               "Signal count mismatch: {} vs {}", result1.final_snapshot.signals.len(), result2.final_snapshot.signals.len());
    
    for (sig1, sig2) in result1.final_snapshot.signals.iter().zip(&result2.final_snapshot.signals) {
        assert_eq!(sig1.actor_id, sig2.actor_id, "Signal actor ID mismatch");
        assert!((sig1.strength - sig2.strength).abs() < 1e-10,
                "Signal strength differs: {:.12} vs {:.12}", sig1.strength, sig2.strength);
    }
    
    println!("✅ Engine Determinism: Identical results across {} generations", result1.final_snapshot.generation);
}

/// Test memory and resource usage bounds
#[test]
fn test_resource_bounds() {
    init_tracing();
    
    println!("🚀 Testing Resource Bounds");
    
    let mut harness = TestHarness::new();
    
    // High-intensity scenario to stress memory usage
    let config = ScenarioConfig {
        name: "resource_stress".to_string(),
        symbol: "STRESSTEST".to_string(),
        initial_price: 100.0,
        tick_rate_hz: 200.0, // High frequency
        narrative_rate_hz: 10.0, // High narrative rate
        duration_seconds: 15,
        seed_offset: 7777,
        performance_thresholds: common::metrics::PerformanceThresholds {
            max_latency_p95_micros: 25000, // More lenient for high load
            min_events_per_second: 150.0,
            max_memory_growth_mb: 150.0, // Allow more memory for high load
            max_cpu_usage_percent: 95.0,
            max_error_rate: 0.02, // 2%
        },
        resource_limits: common::sys::ResourceLimits {
            max_memory_mb: 32768.0,
            max_memory_growth_mb: 500.0,
            max_cpu_percent: 95.0,
        },
    };
    
    let result = harness.execute_scenario(config);
    
    // Memory growth should be bounded
    assert!(result.metrics.memory_growth_mb < 200.0,
            "Memory growth {:.1} MB exceeds bound", result.metrics.memory_growth_mb);
    
    // Should handle high event rate without errors
    assert!(result.metrics.errors == 0,
            "Errors detected under high load: {}", result.metrics.errors);
    
    // Telemetry should not grow unbounded  
    assert!(result.final_snapshot.telemetry_tick_count < 100000,
            "Tick count {} suggests unbounded growth", result.final_snapshot.telemetry_tick_count);
    assert!(result.final_snapshot.telemetry_context_count < 10000,
            "Context count {} suggests unbounded growth", result.final_snapshot.telemetry_context_count);
    
    println!("✅ Resource Bounds: {:.1} MB growth, {} errors, {} ticks, {} contexts",
             result.metrics.memory_growth_mb, result.metrics.errors,
             result.final_snapshot.telemetry_tick_count, result.final_snapshot.telemetry_context_count);
}

/// Helper function to calculate variance
fn calculate_variance(data: &[f64]) -> f64 {
    if data.len() < 2 { return 0.0; }
    let mean = data.iter().sum::<f64>() / data.len() as f64;
    data.iter().map(|x| (x - mean).powi(2)).sum::<f64>() / (data.len() - 1) as f64
}