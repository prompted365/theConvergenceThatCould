use std::time::{Duration, Instant};
use chrono::{DateTime, Utc};
use std::sync::{Arc, Mutex};

/// Abstraction for time to enable deterministic testing
pub trait Clock: Send + Sync {
    /// Get current instant (for timing measurements)
    fn now_instant(&self) -> Instant;
    
    /// Get current UTC datetime (for timestamps)
    fn now_utc(&self) -> DateTime<Utc>;
    
    /// Advance time by duration (only works for MockClock)
    fn advance(&self, duration: Duration);
}

/// System clock that uses real time
#[derive(Default, Clone)]
pub struct SystemClock;

impl Clock for SystemClock {
    fn now_instant(&self) -> Instant {
        Instant::now()
    }
    
    fn now_utc(&self) -> DateTime<Utc> {
        Utc::now()
    }
    
    fn advance(&self, _duration: Duration) {
        // No-op for system clock
    }
}

/// Mock clock for deterministic testing
#[derive(Clone)]
pub struct MockClock {
    inner: Arc<Mutex<MockClockInner>>,
}

struct MockClockInner {
    base_instant: Instant,
    current_offset: Duration,
    base_utc: DateTime<Utc>,
}

impl MockClock {
    /// Create a new mock clock starting at the given UTC time
    pub fn new(start_time: DateTime<Utc>) -> Self {
        Self {
            inner: Arc::new(Mutex::new(MockClockInner {
                base_instant: Instant::now(),
                current_offset: Duration::ZERO,
                base_utc: start_time,
            })),
        }
    }
    
    /// Create a mock clock starting at a fixed epoch for deterministic tests
    pub fn deterministic() -> Self {
        use chrono::TimeZone;
        Self::new(Utc.with_ymd_and_hms(2024, 1, 1, 0, 0, 0).unwrap())
    }
    
    /// Set absolute time offset from start
    pub fn set_time_offset(&self, offset: Duration) {
        let mut inner = self.inner.lock().unwrap();
        inner.current_offset = offset;
    }
    
    /// Get current time offset from start
    pub fn current_offset(&self) -> Duration {
        self.inner.lock().unwrap().current_offset
    }
}

impl Clock for MockClock {
    fn now_instant(&self) -> Instant {
        let inner = self.inner.lock().unwrap();
        inner.base_instant + inner.current_offset
    }
    
    fn now_utc(&self) -> DateTime<Utc> {
        let inner = self.inner.lock().unwrap();
        inner.base_utc + chrono::Duration::from_std(inner.current_offset).unwrap_or_default()
    }
    
    fn advance(&self, duration: Duration) {
        let mut inner = self.inner.lock().unwrap();
        inner.current_offset += duration;
    }
}

/// Deterministic simulation clock for reproducible testing
/// This is the original tick-based clock, now enhanced with Clock trait
#[derive(Clone, Copy, Default)]
pub struct SimClock {
    tick: u64,
    dt: Duration,
}

impl SimClock {
    /// Create a new simulation clock with fixed time step
    pub fn new(dt: Duration) -> Self {
        Self { tick: 0, dt }
    }
    
    /// Advance the clock by one tick
    pub fn advance(&mut self) {
        self.tick += 1;
    }
    
    /// Get current simulation time
    pub fn now(&self) -> Duration {
        self.dt.saturating_mul(self.tick as u32)
    }
    
    /// Get current tick count
    pub fn tick(&self) -> u64 {
        self.tick
    }
}

/// Convenience type for clock reference
pub type ClockRef = Arc<dyn Clock>;

/// Create a system clock
pub fn system_clock() -> ClockRef {
    Arc::new(SystemClock)
}

/// Create a deterministic mock clock
pub fn mock_clock() -> (ClockRef, MockClock) {
    let mock = MockClock::deterministic();
    let clock_ref: ClockRef = Arc::new(mock.clone());
    (clock_ref, mock)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Duration;
    
    #[test]
    fn test_system_clock() {
        let clock = SystemClock;
        let instant1 = clock.now_instant();
        let utc1 = clock.now_utc();
        
        std::thread::sleep(Duration::from_millis(10));
        
        let instant2 = clock.now_instant();
        let utc2 = clock.now_utc();
        
        assert!(instant2 > instant1);
        assert!(utc2 > utc1);
    }
    
    #[test]
    fn test_mock_clock_deterministic() {
        let clock = MockClock::deterministic();
        
        let instant1 = clock.now_instant();
        let utc1 = clock.now_utc();
        
        // Time shouldn't advance without explicit advance
        let instant2 = clock.now_instant();
        let utc2 = clock.now_utc();
        
        assert_eq!(instant1, instant2);
        assert_eq!(utc1, utc2);
        
        // Advance time
        clock.advance(Duration::from_secs(60));
        
        let instant3 = clock.now_instant();
        let utc3 = clock.now_utc();
        
        assert_eq!(instant3.duration_since(instant1), Duration::from_secs(60));
        assert_eq!((utc3 - utc1).num_seconds(), 60);
    }
    
    #[test]
    fn test_mock_clock_multiple_instances() {
        let clock1 = MockClock::deterministic();
        let clock2 = MockClock::deterministic();
        
        // Both should start at the same time
        assert_eq!(clock1.now_utc(), clock2.now_utc());
        
        // Advance only clock1
        clock1.advance(Duration::from_secs(30));
        
        // clock1 should be ahead, clock2 should be unchanged
        assert!(clock1.now_utc() > clock2.now_utc());
        assert_eq!((clock1.now_utc() - clock2.now_utc()).num_seconds(), 30);
    }
    
    #[test]
    fn test_sim_clock_deterministic() {
        let mut clock = SimClock::new(Duration::from_millis(10));
        assert_eq!(clock.tick(), 0);
        assert_eq!(clock.now(), Duration::ZERO);
        
        clock.advance();
        assert_eq!(clock.tick(), 1);
        assert_eq!(clock.now(), Duration::from_millis(10));
        
        clock.advance();
        assert_eq!(clock.tick(), 2);
        assert_eq!(clock.now(), Duration::from_millis(20));
    }
    
    #[test]
    fn test_clock_factories() {
        let sys_clock = system_clock();
        assert!(sys_clock.now_utc() > chrono::Utc.with_ymd_and_hms(2024, 1, 1, 0, 0, 0).unwrap());
        
        let (mock_clock_ref, mock_handle) = mock_clock();
        let t1 = mock_clock_ref.now_utc();
        mock_handle.advance(Duration::from_secs(100));
        let t2 = mock_clock_ref.now_utc();
        
        assert_eq!((t2 - t1).num_seconds(), 100);
    }
}
