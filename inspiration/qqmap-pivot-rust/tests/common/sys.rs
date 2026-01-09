use sysinfo::System;
use std::collections::VecDeque;
use std::time::{Duration, Instant};

/// System resource monitor for tests
pub struct SystemMonitor {
    system: System,
    memory_samples: VecDeque<f64>,
    cpu_samples: VecDeque<f32>,
    start_time: Instant,
    sample_interval: Duration,
    last_sample_time: Instant,
    max_samples: usize,
    initial_memory: f64,
    peak_memory: f64,
}

impl SystemMonitor {
    pub fn new(sample_interval: Duration, max_samples: usize) -> Self {
        let mut system = System::new_all();
        system.refresh_all();
        
        // Get initial process memory instead of system memory
        let initial_memory = if let Ok(pid) = sysinfo::get_current_pid() {
            system.refresh_process(pid);
            system.process(pid)
                .map(|p| p.memory() as f64 / 1024.0) // Convert KB to MB
                .unwrap_or(0.0)
        } else {
            system.used_memory() as f64 / (1024.0 * 1024.0)
        };
        
        Self {
            system,
            memory_samples: VecDeque::new(),
            cpu_samples: VecDeque::new(),
            start_time: Instant::now(),
            sample_interval,
            last_sample_time: Instant::now(),
            max_samples,
            initial_memory,
            peak_memory: initial_memory,
        }
    }
    
    /// Sample current system metrics if enough time has passed
    pub fn try_sample(&mut self) {
        if self.last_sample_time.elapsed() >= self.sample_interval {
            self.sample();
        }
    }
    
    /// Sample current system metrics
    pub fn sample(&mut self) {
        self.system.refresh_memory();
        self.system.refresh_cpu();
        
        // Use process memory instead of system memory
        let memory_mb = if let Ok(pid) = sysinfo::get_current_pid() {
            self.system.refresh_process(pid);
            self.system.process(pid)
                .map(|p| p.memory() as f64 / 1024.0) // Convert KB to MB
                .unwrap_or(0.0)
        } else {
            // Fallback to system memory if process info unavailable
            self.system.used_memory() as f64 / (1024.0 * 1024.0)
        };
        
        let cpu_percent = self.system.cpus().iter()
            .map(|cpu| cpu.cpu_usage())
            .sum::<f32>() / self.system.cpus().len() as f32;
        
        self.memory_samples.push_back(memory_mb);
        self.cpu_samples.push_back(cpu_percent);
        
        // Keep only the most recent samples
        if self.memory_samples.len() > self.max_samples {
            self.memory_samples.pop_front();
        }
        if self.cpu_samples.len() > self.max_samples {
            self.cpu_samples.pop_front();
        }
        
        self.last_sample_time = Instant::now();
    }
    
    /// Get current memory usage in MB
    pub fn current_memory_mb(&self) -> f64 {
        self.memory_samples.back().copied().unwrap_or(0.0)
    }
    
    /// Get peak memory usage in MB
    pub fn peak_memory_mb(&self) -> f64 {
        self.memory_samples.iter().copied().fold(0.0, f64::max)
    }
    
    /// Get initial memory usage in MB
    pub fn initial_memory_mb(&self) -> f64 {
        self.memory_samples.front().copied().unwrap_or(0.0)
    }
    
    /// Get memory growth since start in MB
    pub fn memory_growth_mb(&self) -> f64 {
        self.current_memory_mb() - self.initial_memory_mb()
    }
    
    /// Get average CPU usage percent
    pub fn average_cpu_percent(&self) -> f32 {
        if self.cpu_samples.is_empty() {
            0.0
        } else {
            self.cpu_samples.iter().sum::<f32>() / self.cpu_samples.len() as f32
        }
    }
    
    /// Get current CPU usage percent
    pub fn current_cpu_percent(&self) -> f32 {
        self.cpu_samples.back().copied().unwrap_or(0.0)
    }
    
    /// Get uptime duration
    pub fn uptime(&self) -> Duration {
        self.start_time.elapsed()
    }
    
    /// Get number of CPU cores
    pub fn cpu_count(&self) -> usize {
        self.system.cpus().len()
    }
    
    /// Get current process info
    pub fn current_process_info(&mut self) -> Option<ProcessInfo> {
        let pid = sysinfo::get_current_pid().ok()?;
        self.system.refresh_process(pid);
        let process = self.system.process(pid)?;
        
        Some(ProcessInfo {
            pid: pid.as_u32(),
            memory_kb: process.memory(),
            cpu_usage: process.cpu_usage(),
            thread_count: 1, // Simplified for compatibility
        })
    }
    
    /// Check if system resources are within acceptable bounds
    pub fn check_resource_limits(&self, limits: &ResourceLimits) -> Vec<String> {
        let mut violations = Vec::new();
        
        let current_memory = self.current_memory_mb();
        if current_memory > limits.max_memory_mb {
            violations.push(format!(
                "Memory usage {:.1} MB exceeds limit {:.1} MB",
                current_memory, limits.max_memory_mb
            ));
        }
        
        let memory_growth = self.memory_growth_mb();
        if memory_growth > limits.max_memory_growth_mb {
            violations.push(format!(
                "Memory growth {:.1} MB exceeds limit {:.1} MB",
                memory_growth, limits.max_memory_growth_mb
            ));
        }
        
        let cpu_usage = self.average_cpu_percent();
        if cpu_usage > limits.max_cpu_percent {
            violations.push(format!(
                "CPU usage {:.1}% exceeds limit {:.1}%",
                cpu_usage, limits.max_cpu_percent
            ));
        }
        
        violations
    }
}

/// Process information snapshot
#[derive(Debug, Clone)]
pub struct ProcessInfo {
    pub pid: u32,
    pub memory_kb: u64,
    pub cpu_usage: f32,
    pub thread_count: usize,
}

/// Resource limits for monitoring
#[derive(Debug, Clone)]
pub struct ResourceLimits {
    pub max_memory_mb: f64,
    pub max_memory_growth_mb: f64,
    pub max_cpu_percent: f32,
}

impl Default for ResourceLimits {
    fn default() -> Self {
        Self {
            max_memory_mb: 2048.0,  // 2 GB process memory limit
            max_memory_growth_mb: 512.0,  // 512 MB growth allowance
            max_cpu_percent: 95.0,  // 95% CPU
        }
    }
}

/// Create a system monitor with test-appropriate defaults
pub fn create_test_monitor() -> SystemMonitor {
    SystemMonitor::new(
        Duration::from_millis(100), // Sample every 100ms
        1000  // Keep last 1000 samples (100 seconds at 100ms intervals)
    )
}