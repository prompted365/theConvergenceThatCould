//! ubiquity-omega: physics-coupled triggers (Ω) — interface only

use serde::{Serialize, Deserialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SensorSnapshot {
    pub rf: Option<Vec<f32>>,
    pub imu: Option<Vec<f32>>,
    pub light: Option<Vec<f32>>,
    pub chem: Option<Vec<f32>>,
}

pub trait Trigger {
    fn evaluate(&self, snap: &SensorSnapshot) -> bool;
}

pub struct CoWitnessedEntropy;
impl Trigger for CoWitnessedEntropy {
    fn evaluate(&self, _snap: &SensorSnapshot) -> bool {
        // placeholder: real design should include sealed entropy & multi-sensor challenge-response
        false
    }
}
