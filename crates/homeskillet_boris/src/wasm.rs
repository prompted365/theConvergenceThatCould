//! WASM bindings for HomeSkilletBoris
//!
//! This module provides WebAssembly bindings for using HomeSkilletBoris
//! in browser and Node.js environments through wasm-bindgen.

use wasm_bindgen::prelude::*;
use serde_wasm_bindgen::{to_value, from_value};
use crate::{HomeSkilletBoris, BorisConfig, BorisMode, Mission, MissionResult};

/// Initialize console_error_panic_hook for better error messages
#[wasm_bindgen(start)]
pub fn init() {
    // Set up console.error panic hook for better debugging
    #[cfg(feature = "console_error_panic_hook")]
    console_error_panic_hook::set_once();

    // Initialize tracing to console
    #[cfg(feature = "wasm-logger")]
    wasm_logger::init(wasm_logger::Config::default());
}

/// WASM wrapper for HomeSkilletBoris
#[wasm_bindgen]
pub struct BorisWASM {
    inner: HomeSkilletBoris,
}

#[wasm_bindgen]
impl BorisWASM {
    /// Create a new Boris instance with the given configuration
    #[wasm_bindgen(constructor)]
    pub fn new(config: JsValue) -> Result<BorisWASM, JsValue> {
        let config: BorisConfig = from_value(config)
            .map_err(|e| JsValue::from_str(&format!("Failed to parse config: {}", e)))?;

        Ok(BorisWASM {
            inner: HomeSkilletBoris::new(config),
        })
    }

    /// Create with default configuration
    #[wasm_bindgen]
    pub fn default() -> BorisWASM {
        BorisWASM {
            inner: HomeSkilletBoris::new(BorisConfig::default()),
        }
    }

    /// Execute a mission asynchronously
    #[wasm_bindgen]
    pub async fn execute_mission(&self, mission: JsValue) -> Result<JsValue, JsValue> {
        let mission: Mission = from_value(mission)
            .map_err(|e| JsValue::from_str(&format!("Failed to parse mission: {}", e)))?;

        let result = self.inner.execute_mission(mission).await
            .map_err(|e| JsValue::from_str(&format!("Execution failed: {}", e)))?;

        to_value(&result)
            .map_err(|e| JsValue::from_str(&format!("Failed to serialize result: {}", e)))
    }

    /// Get the current mode
    #[wasm_bindgen]
    pub fn get_mode(&self) -> String {
        format!("{:?}", self.inner.get_mode())
    }

    /// Get the Boris instance ID
    #[wasm_bindgen]
    pub fn get_id(&self) -> String {
        self.inner.id().to_string()
    }

    /// Get current state as JSON
    #[wasm_bindgen]
    pub fn get_state(&self) -> Result<JsValue, JsValue> {
        let state = self.inner.get_state();
        to_value(&state)
            .map_err(|e| JsValue::from_str(&format!("Failed to serialize state: {}", e)))
    }

    /// Get state metrics
    #[wasm_bindgen]
    pub fn get_metrics(&self) -> Result<JsValue, JsValue> {
        let state = self.inner.get_state();
        to_value(&state.metrics)
            .map_err(|e| JsValue::from_str(&format!("Failed to serialize metrics: {}", e)))
    }

    /// Get success rate percentage
    #[wasm_bindgen]
    pub fn get_success_rate(&self) -> f64 {
        self.inner.get_state().success_rate()
    }
}

/// Factory functions for creating configurations
#[wasm_bindgen]
pub struct ConfigFactory;

#[wasm_bindgen]
impl ConfigFactory {
    /// Create a Governor mode configuration
    #[wasm_bindgen]
    pub fn governor(cadence_enabled: bool, tempo_bpm: u32) -> Result<JsValue, JsValue> {
        let config = BorisConfig {
            mode: BorisMode::Governor,
            boundaries: crate::boundary::BorisBoundary::default(),
            cadence_enabled,
            tempo_bpm,
        };

        to_value(&config)
            .map_err(|e| JsValue::from_str(&format!("Failed to create config: {}", e)))
    }

    /// Create a Constructor mode configuration
    #[wasm_bindgen]
    pub fn constructor(cadence_enabled: bool, tempo_bpm: u32) -> Result<JsValue, JsValue> {
        let config = BorisConfig {
            mode: BorisMode::Constructor,
            boundaries: crate::boundary::BorisBoundary::default(),
            cadence_enabled,
            tempo_bpm,
        };

        to_value(&config)
            .map_err(|e| JsValue::from_str(&format!("Failed to create config: {}", e)))
    }

    /// Create an Infrastructure mode configuration
    #[wasm_bindgen]
    pub fn infrastructure(cadence_enabled: bool, tempo_bpm: u32) -> Result<JsValue, JsValue> {
        let config = BorisConfig {
            mode: BorisMode::Infrastructure,
            boundaries: crate::boundary::BorisBoundary::default(),
            cadence_enabled,
            tempo_bpm,
        };

        to_value(&config)
            .map_err(|e| JsValue::from_str(&format!("Failed to create config: {}", e)))
    }

    /// Create a Hybrid mode configuration
    #[wasm_bindgen]
    pub fn hybrid(cadence_enabled: bool, tempo_bpm: u32) -> Result<JsValue, JsValue> {
        let config = BorisConfig {
            mode: BorisMode::Hybrid,
            boundaries: crate::boundary::BorisBoundary::default(),
            cadence_enabled,
            tempo_bpm,
        };

        to_value(&config)
            .map_err(|e| JsValue::from_str(&format!("Failed to create config: {}", e)))
    }
}

/// Factory functions for creating missions
#[wasm_bindgen]
pub struct MissionFactory;

#[wasm_bindgen]
impl MissionFactory {
    /// Create a simple mission
    #[wasm_bindgen]
    pub fn simple(
        title: String,
        description: String,
        requires_building: bool,
        requires_processing: bool,
        requires_governance: bool,
    ) -> Result<JsValue, JsValue> {
        let mission = Mission {
            id: uuid::Uuid::new_v4(),
            title,
            description,
            requires_building,
            requires_processing,
            requires_governance,
            is_complex: false,
        };

        to_value(&mission)
            .map_err(|e| JsValue::from_str(&format!("Failed to create mission: {}", e)))
    }

    /// Create a complex mission
    #[wasm_bindgen]
    pub fn complex(
        title: String,
        description: String,
        requires_building: bool,
        requires_processing: bool,
        requires_governance: bool,
    ) -> Result<JsValue, JsValue> {
        let mission = Mission {
            id: uuid::Uuid::new_v4(),
            title,
            description,
            requires_building,
            requires_processing,
            requires_governance,
            is_complex: true,
        };

        to_value(&mission)
            .map_err(|e| JsValue::from_str(&format!("Failed to create mission: {}", e)))
    }

    /// Create a building mission
    #[wasm_bindgen]
    pub fn building(title: String, description: String) -> Result<JsValue, JsValue> {
        Self::simple(title, description, true, false, false)
    }

    /// Create a processing mission
    #[wasm_bindgen]
    pub fn processing(title: String, description: String) -> Result<JsValue, JsValue> {
        Self::simple(title, description, false, true, false)
    }

    /// Create a governance mission
    #[wasm_bindgen]
    pub fn governance(title: String, description: String) -> Result<JsValue, JsValue> {
        Self::simple(title, description, false, false, true)
    }
}

/// Utility functions
#[wasm_bindgen]
pub struct Utils;

#[wasm_bindgen]
impl Utils {
    /// Generate a new UUID v4
    #[wasm_bindgen]
    pub fn new_uuid() -> String {
        uuid::Uuid::new_v4().to_string()
    }

    /// Get current timestamp in milliseconds
    #[wasm_bindgen]
    pub fn timestamp_ms() -> f64 {
        chrono::Utc::now().timestamp_millis() as f64
    }

    /// Parse a mission result
    #[wasm_bindgen]
    pub fn parse_result(result: JsValue) -> Result<String, JsValue> {
        let result: MissionResult = from_value(result)
            .map_err(|e| JsValue::from_str(&format!("Failed to parse result: {}", e)))?;

        Ok(format!(
            "Mission {} completed in {}ms. Success: {}, Mode: {:?}, Children spawned: {}",
            result.mission_id,
            result.execution_time_ms,
            result.success,
            result.mode,
            result.children_spawned
        ))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use wasm_bindgen_test::*;

    #[wasm_bindgen_test]
    fn test_boris_wasm_creation() {
        let boris = BorisWASM::default();
        assert!(!boris.get_id().is_empty());
    }

    #[wasm_bindgen_test]
    fn test_config_factory() {
        let config = ConfigFactory::governor(true, 120);
        assert!(config.is_ok());
    }

    #[wasm_bindgen_test]
    fn test_mission_factory() {
        let mission = MissionFactory::building(
            "Test".to_string(),
            "Test mission".to_string()
        );
        assert!(mission.is_ok());
    }

    #[wasm_bindgen_test]
    fn test_utils() {
        let uuid = Utils::new_uuid();
        assert!(!uuid.is_empty());
        assert_eq!(uuid.len(), 36); // UUID v4 string length
    }
}