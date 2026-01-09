use std::time::{Duration, Instant};
use std::collections::HashMap;
use serde::{Serialize, Deserialize};
use hdrhistogram::Histogram;

/// Performance metrics collected during testing
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TestMetrics {
    pub test_name: String,
    pub start_time: String,
    pub duration_seconds: f64,
    
    // Latency metrics
    pub processing_latency_p50_micros: u64,
    pub processing_latency_p90_micros: u64,
    pub processing_latency_p95_micros: u64,
    pub processing_latency_p99_micros: u64,
    pub processing_latency_max_micros: u64,
    
    // Throughput metrics
    pub events_processed: u64,
    pub events_per_second: f64,
    
    // Memory metrics
    pub memory_rss_start_mb: f64,
    pub memory_rss_peak_mb: f64,
    pub memory_rss_end_mb: f64,
    pub memory_growth_mb: f64,
    
    // System metrics
    pub cpu_usage_percent: f64,
    pub thread_count: usize,
    
    // Engine-specific metrics
    pub cycles_completed: u64,
    pub nfs_computations: u64,
    pub trade_signals_generated: u64,
    pub mint_events: u64,
    pub policy_rate_changes: u64,
    
    // Error metrics
    pub errors: u64,
    pub warnings: u64,
}

/// Real-time metrics collector
pub struct MetricsCollector {
    start_time: Instant,
    test_name: String,
    
    // Latency histogram
    latency_histogram: Histogram<u64>,
    
    // Counters
    pub events_processed: u64,
    pub cycles_completed: u64,
    pub nfs_computations: u64,
    pub trade_signals_generated: u64,
    pub mint_events: u64,
    pub policy_rate_changes: u64,
    pub errors: u64,
    pub warnings: u64,
    
    // Memory tracking
    memory_samples: Vec<f64>,
    initial_memory: f64,
    peak_memory: f64,
    
    // System monitoring
    system: sysinfo::System,
}

impl MetricsCollector {
    pub fn new(test_name: &str) -> Self {
        let mut system = sysinfo::System::new_all();
        system.refresh_all();
        
        let initial_memory = system.used_memory() as f64 / (1024.0 * 1024.0); // MB
        
        Self {
            start_time: Instant::now(),
            test_name: test_name.to_string(),
            latency_histogram: Histogram::new(5).expect("Failed to create histogram"),
            events_processed: 0,
            cycles_completed: 0,
            nfs_computations: 0,
            trade_signals_generated: 0,
            mint_events: 0,
            policy_rate_changes: 0,
            errors: 0,
            warnings: 0,
            memory_samples: Vec::new(),
            initial_memory,
            peak_memory: initial_memory,
            system,
        }
    }
    
    /// Record processing latency measurement
    pub fn record_latency(&mut self, duration: Duration) {
        let micros = duration.as_micros() as u64;
        self.latency_histogram.record(micros).ok();
    }
    
    /// Increment event counter
    pub fn increment_events(&mut self, count: u64) {
        self.events_processed += count;
    }
    
    /// Increment cycle counter
    pub fn increment_cycles(&mut self, count: u64) {
        self.cycles_completed += count;
    }
    
    /// Record NFS computation
    pub fn record_nfs_computation(&mut self) {
        self.nfs_computations += 1;
    }
    
    /// Record trade signals
    pub fn record_trade_signals(&mut self, count: usize) {
        self.trade_signals_generated += count as u64;
    }
    
    /// Record mint event
    pub fn record_mint_event(&mut self) {
        self.mint_events += 1;
    }
    
    /// Record policy rate change
    pub fn record_policy_change(&mut self) {
        self.policy_rate_changes += 1;
    }
    
    /// Record error
    pub fn record_error(&mut self) {
        self.errors += 1;
    }
    
    /// Record warning
    pub fn record_warning(&mut self) {
        self.warnings += 1;
    }
    
    /// Sample current system metrics
    pub fn sample_system_metrics(&mut self) {
        self.system.refresh_memory();
        let current_memory = self.system.used_memory() as f64 / (1024.0 * 1024.0);
        
        self.memory_samples.push(current_memory);
        if current_memory > self.peak_memory {
            self.peak_memory = current_memory;
        }
    }
    
    /// Finalize metrics and produce summary
    pub fn finalize(mut self) -> TestMetrics {
        let duration = self.start_time.elapsed();
        self.sample_system_metrics(); // Final sample
        
        let final_memory = self.memory_samples.last().copied().unwrap_or(self.initial_memory);
        let memory_growth = final_memory - self.initial_memory;
        
        // Compute CPU usage (simplified)
        self.system.refresh_cpu();
        let cpu_usage = self.system.cpus().iter()
            .map(|cpu| cpu.cpu_usage())
            .sum::<f32>() / self.system.cpus().len() as f32;
        
        let events_per_second = if duration.as_secs_f64() > 0.0 {
            self.events_processed as f64 / duration.as_secs_f64()
        } else {
            0.0
        };
        
        TestMetrics {
            test_name: self.test_name,
            start_time: chrono::Utc::now().format("%Y-%m-%d %H:%M:%S UTC").to_string(),
            duration_seconds: duration.as_secs_f64(),
            processing_latency_p50_micros: self.latency_histogram.value_at_quantile(0.5),
            processing_latency_p90_micros: self.latency_histogram.value_at_quantile(0.9),
            processing_latency_p95_micros: self.latency_histogram.value_at_quantile(0.95),
            processing_latency_p99_micros: self.latency_histogram.value_at_quantile(0.99),
            processing_latency_max_micros: self.latency_histogram.max(),
            events_processed: self.events_processed,
            events_per_second,
            memory_rss_start_mb: self.initial_memory,
            memory_rss_peak_mb: self.peak_memory,
            memory_rss_end_mb: final_memory,
            memory_growth_mb: memory_growth,
            cpu_usage_percent: cpu_usage as f64,
            thread_count: std::thread::available_parallelism().map(|p| p.get()).unwrap_or(1),
            cycles_completed: self.cycles_completed,
            nfs_computations: self.nfs_computations,
            trade_signals_generated: self.trade_signals_generated,
            mint_events: self.mint_events,
            policy_rate_changes: self.policy_rate_changes,
            errors: self.errors,
            warnings: self.warnings,
        }
    }
}

/// Performance thresholds for regression testing
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PerformanceThresholds {
    pub max_latency_p95_micros: u64,
    pub min_events_per_second: f64,
    pub max_memory_growth_mb: f64,
    pub max_cpu_usage_percent: f64,
    pub max_error_rate: f64,
}

impl Default for PerformanceThresholds {
    fn default() -> Self {
        Self {
            max_latency_p95_micros: 50000, // 50ms - more realistic
            min_events_per_second: 1000.0,
            max_memory_growth_mb: 500.0, // Allow more growth
            max_cpu_usage_percent: 90.0,
            max_error_rate: 0.01, // 1%
        }
    }
}

impl TestMetrics {
    /// Check if metrics meet performance thresholds
    pub fn meets_thresholds(&self, thresholds: &PerformanceThresholds) -> Result<(), Vec<String>> {
        let mut violations = Vec::new();
        
        if self.processing_latency_p95_micros > thresholds.max_latency_p95_micros {
            violations.push(format!(
                "P95 latency {} μs exceeds threshold {} μs",
                self.processing_latency_p95_micros, thresholds.max_latency_p95_micros
            ));
        }
        
        if self.events_per_second < thresholds.min_events_per_second {
            violations.push(format!(
                "Throughput {:.1} events/sec below threshold {:.1}",
                self.events_per_second, thresholds.min_events_per_second
            ));
        }
        
        if self.memory_growth_mb > thresholds.max_memory_growth_mb {
            violations.push(format!(
                "Memory growth {:.1} MB exceeds threshold {:.1} MB",
                self.memory_growth_mb, thresholds.max_memory_growth_mb
            ));
        }
        
        if self.cpu_usage_percent > thresholds.max_cpu_usage_percent {
            violations.push(format!(
                "CPU usage {:.1}% exceeds threshold {:.1}%",
                self.cpu_usage_percent, thresholds.max_cpu_usage_percent
            ));
        }
        
        let error_rate = if self.events_processed > 0 {
            self.errors as f64 / self.events_processed as f64
        } else {
            0.0
        };
        
        if error_rate > thresholds.max_error_rate {
            violations.push(format!(
                "Error rate {:.3} exceeds threshold {:.3}",
                error_rate, thresholds.max_error_rate
            ));
        }
        
        if violations.is_empty() {
            Ok(())
        } else {
            Err(violations)
        }
    }
}
