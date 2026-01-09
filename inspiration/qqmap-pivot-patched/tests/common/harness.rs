use std::time::Duration;
use crate::common::{
    adapter::{EngineAdapter, EngineSnapshot},
    generators::{EventScheduler, SimulationEvent},
    metrics::{MetricsCollector, TestMetrics, PerformanceThresholds},
    sys::{SystemMonitor, ResourceLimits},
    assertions::*,
    TEST_CONFIG,
};

/// Configuration for a test scenario
#[derive(Debug, Clone)]
pub struct ScenarioConfig {
    pub name: String,
    pub symbol: String,
    pub initial_price: f64,
    pub tick_rate_hz: f64,
    pub narrative_rate_hz: f64,
    pub duration_seconds: u64,
    pub seed_offset: u64,
    pub performance_thresholds: PerformanceThresholds,
    pub resource_limits: ResourceLimits,
}

impl ScenarioConfig {
    /// Create crypto volatility scenario config
    pub fn crypto_volatility() -> Self {
        Self {
            name: "crypto_volatility".to_string(),
            symbol: "BTCUSD".to_string(),
            initial_price: 50000.0,
            tick_rate_hz: 50.0,
            narrative_rate_hz: 2.0,
            duration_seconds: 30,
            seed_offset: 0,
            performance_thresholds: PerformanceThresholds {
                max_latency_p95_micros: 20000, // 20ms for crypto volatility
                min_events_per_second: 4000.0, // Expect high throughput
                max_memory_growth_mb: 300.0,
                max_cpu_usage_percent: 90.0,
                max_error_rate: 0.005, // 0.5%
            },
            resource_limits: ResourceLimits::default(),
        }
    }
    
    /// Create stocks earnings scenario config
    pub fn stocks_earnings() -> Self {
        Self {
            name: "stocks_earnings".to_string(),
            symbol: "AAPL".to_string(),
            initial_price: 150.0,
            tick_rate_hz: 20.0,
            narrative_rate_hz: 1.0,
            duration_seconds: 45,
            seed_offset: 1000,
            performance_thresholds: PerformanceThresholds::default(),
            resource_limits: ResourceLimits::default(),
        }
    }
    
    /// Create forex geopolitics scenario config  
    pub fn forex_geopolitics() -> Self {
        Self {
            name: "forex_geopolitics".to_string(),
            symbol: "EURUSD".to_string(),
            initial_price: 1.08,
            tick_rate_hz: 30.0,
            narrative_rate_hz: 1.5,
            duration_seconds: 60,
            seed_offset: 2000,
            performance_thresholds: PerformanceThresholds::default(),
            resource_limits: ResourceLimits::default(),
        }
    }
    
    /// Create meme viral scenario config
    pub fn meme_viral() -> Self {
        Self {
            name: "meme_viral".to_string(),
            symbol: "GME".to_string(),
            initial_price: 25.0,
            tick_rate_hz: 100.0,
            narrative_rate_hz: 5.0,
            duration_seconds: 20,
            seed_offset: 3000,
            performance_thresholds: PerformanceThresholds {
                max_latency_p95_micros: 25000, // 25ms for high frequency
                min_events_per_second: 4000.0, // Expect high throughput
                max_memory_growth_mb: 400.0,
                max_cpu_usage_percent: 95.0,
                max_error_rate: 0.01, // 1%
            },
            resource_limits: ResourceLimits::default(),
        }
    }
}

/// Results from a scenario execution
#[derive(Debug)]
pub struct ScenarioResult {
    pub config: ScenarioConfig,
    pub metrics: TestMetrics,
    pub final_snapshot: EngineSnapshot,
    pub snapshots: Vec<EngineSnapshot>,
    pub performance_violations: Vec<String>,
    pub resource_violations: Vec<String>,
    pub success: bool,
}

/// Test harness for executing scenarios
pub struct TestHarness {
    system_monitor: SystemMonitor,
}

impl TestHarness {
    pub fn new() -> Self {
        Self {
            system_monitor: crate::common::sys::create_test_monitor(),
        }
    }
    
    /// Execute a scenario and collect comprehensive results
    pub fn execute_scenario(&mut self, config: ScenarioConfig) -> ScenarioResult {
        tracing::info!("Starting scenario: {}", config.name);
        
        // Initialize components
        let seed = TEST_CONFIG.seed + config.seed_offset;
        let mut adapter = EngineAdapter::new_deterministic(seed, &config.symbol);
        let mut scheduler = EventScheduler::new(
            seed,
            &config.symbol,
            config.initial_price,
            config.tick_rate_hz,
            config.narrative_rate_hz,
        );
        let mut metrics = MetricsCollector::new(&config.name);
        
        // Take initial system sample
        self.system_monitor.sample();
        
        // Collect snapshots periodically
        let mut snapshots = Vec::new();
        let snapshot_interval = Duration::from_secs(config.duration_seconds / 5).max(Duration::from_secs(1));
        let mut last_snapshot_time = std::time::Instant::now();
        
        // Run simulation
        let start_time = std::time::Instant::now();
        let end_time = start_time + Duration::from_secs(config.duration_seconds);
        
        while std::time::Instant::now() < end_time {
            // Generate and inject events
            if let Some(event) = scheduler.next_event() {
                match event {
                    SimulationEvent::MarketTick(tick) => {
                        assert_market_tick_valid(&tick);
                        let latency = adapter.inject_market_tick(tick);
                        metrics.record_latency(latency);
                        metrics.increment_events(1);
                    }
                    SimulationEvent::NarrativeContext(context) => {
                        assert_lexical_context_valid(&context);
                        let latency = adapter.inject_lexical_context(context);
                        metrics.record_latency(latency);
                        metrics.increment_events(1);
                    }
                    SimulationEvent::RegimeChange(_) => {
                        // Regime changes are implicit in the simulation
                    }
                }
            }
            
            // Run engine cycle
            let cycle_latency = adapter.cycle();
            metrics.record_latency(cycle_latency);
            metrics.increment_cycles(1);
            
            let snapshot = adapter.snapshot();
            
            // Record engine-specific metrics
            if snapshot.nfs.is_some() {
                metrics.record_nfs_computation();
            }
            metrics.record_trade_signals(snapshot.signals.len());
            if snapshot.mint_event.is_some() {
                metrics.record_mint_event();
            }
            
            // Validate engine state
            assert_engine_snapshot_valid(&snapshot);
            
            // Collect periodic snapshots
            if last_snapshot_time.elapsed() >= snapshot_interval {
                snapshots.push(snapshot.clone());
                last_snapshot_time = std::time::Instant::now();
            }
            
            // Sample system resources
            self.system_monitor.try_sample();
            
            // Small sleep to prevent busy loop
            std::thread::sleep(Duration::from_micros(100));
        }
        
        // Final samples and snapshot
        self.system_monitor.sample();
        let final_snapshot = adapter.snapshot();
        snapshots.push(final_snapshot.clone());
        
        // Finalize metrics
        let test_metrics = metrics.finalize();
        
        // Check performance thresholds
        let performance_violations = match test_metrics.meets_thresholds(&config.performance_thresholds) {
            Ok(()) => Vec::new(),
            Err(violations) => violations,
        };
        
        // Check resource limits
        let resource_violations = self.system_monitor.check_resource_limits(&config.resource_limits);
        
        let success = performance_violations.is_empty() && resource_violations.is_empty();
        
        if !success {
            tracing::warn!("Scenario {} failed with violations", config.name);
            for violation in &performance_violations {
                tracing::warn!("Performance: {}", violation);
            }
            for violation in &resource_violations {
                tracing::warn!("Resource: {}", violation);
            }
        } else {
            tracing::info!("Scenario {} completed successfully", config.name);
        }
        
        ScenarioResult {
            config,
            metrics: test_metrics,
            final_snapshot,
            snapshots,
            performance_violations,
            resource_violations,
            success,
        }
    }
    
    /// Execute multiple scenarios and aggregate results
    pub fn execute_scenarios(&mut self, configs: Vec<ScenarioConfig>) -> Vec<ScenarioResult> {
        configs.into_iter()
            .map(|config| self.execute_scenario(config))
            .collect()
    }
    
    /// Execute all standard scenarios
    pub fn execute_all_standard_scenarios(&mut self) -> Vec<ScenarioResult> {
        let configs = vec![
            ScenarioConfig::crypto_volatility(),
            ScenarioConfig::stocks_earnings(),
            ScenarioConfig::forex_geopolitics(),
            ScenarioConfig::meme_viral(),
        ];
        self.execute_scenarios(configs)
    }
}