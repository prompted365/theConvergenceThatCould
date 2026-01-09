use serde::{Serialize, Deserialize};
use hashbrown::HashMap;
use rand::prelude::*;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PerceptionMotif {
    pub id: String,
    pub role: MotifRole,
    /// Feature weights in [0,1], meaning depends on role
    pub weights: HashMap<String, f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum MotifRole {
    PolarizationSensitivity, // OR6A2-like
    AversionAdoption,        // TAS2R38-like
    ValenceBifurcation,      // OR7D4-like
    ToleranceThreshold,      // TRPV1-like
    CadenceMimicry,          // FOXP2-like
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PerceptionMotifRegistry {
    pub motifs: Vec<PerceptionMotif>,
}

impl PerceptionMotifRegistry {
    pub fn v0_default() -> Self {
        use MotifRole::*;
        let mut motifs = Vec::new();

        motifs.push(PerceptionMotif {
            id: "OR6A2_like".into(),
            role: PolarizationSensitivity,
            weights: HashMap::from([
                ("aldehyde_like".into(), 0.8),
                ("soapy_valence_split".into(), 0.9),
                ("controversy".into(), 0.7),
            ]),
        });

        motifs.push(PerceptionMotif {
            id: "TAS2R38_like".into(),
            role: AversionAdoption,
            weights: HashMap::from([
                ("bitter_threshold".into(), 0.85),
                ("acquired_taste_curve".into(), 0.75),
                ("time_to_adoption".into(), 0.6),
            ]),
        });

        motifs.push(PerceptionMotif {
            id: "OR7D4_like".into(),
            role: ValenceBifurcation,
            weights: HashMap::from([
                ("sweet_valence".into(), 0.55),
                ("sweaty_valence".into(), 0.85),
                ("audience_split".into(), 0.9),
            ]),
        });

        motifs.push(PerceptionMotif {
            id: "TRPV1_like".into(),
            role: ToleranceThreshold,
            weights: HashMap::from([
                ("heat_level".into(), 0.8),
                ("desensitization_rate".into(), 0.7),
                ("novelty_seek".into(), 0.6),
            ]),
        });

        motifs.push(PerceptionMotif {
            id: "FOXP2_like".into(),
            role: CadenceMimicry,
            weights: HashMap::from([
                ("rhythm_lock".into(), 0.8),
                ("prosody_fit".into(), 0.85),
                ("pitch_window".into(), 0.75),
            ]),
        });

        Self { motifs }
    }

    /// quick mutate for evolutionary pressure in tests/sims
    pub fn mutate(&mut self, rate: f64, rng: &mut StdRng) {
        for m in &mut self.motifs {
            for v in m.weights.values_mut() {
                if rng.gen::<f64>() < rate {
                    let delta: f64 = rng.gen_range(-0.05..0.05);
                    *v = (*v + delta).clamp(0.0, 1.0);
                }
            }
        }
    }
}
