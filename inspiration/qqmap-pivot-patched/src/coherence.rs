
use serde::{Serialize, Deserialize};
use hashbrown::HashMap;

/// Canonical coherence layer: priors + simple cross-motif constraints + context anchoring.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Priors {
    /// (motif_id, feature) -> mean
    pub mu: HashMap<(String, String), f64>,
    /// (motif_id, feature) -> stddev
    pub sigma: HashMap<(String, String), f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Coherence {
    pub eta: f64,
    pub lambda_prior: f64,
    pub lambda_rules: f64,
    pub priors: Priors,
}

impl Default for Coherence {
    fn default() -> Self {
        Self::new()
    }
}

impl Coherence {
    pub fn new() -> Self {
        Self {
            eta: 0.02,
            lambda_prior: 0.5,
            lambda_rules: 0.3,
            priors: Priors { mu: HashMap::new(), sigma: HashMap::new() },
        }
    }

    /// Minimal prior seed: sets μ=0.5, σ=0.15 if unspecified.
    fn prior_pair(&self, motif_id: &str, feature: &str) -> (f64, f64) {
        let key = (motif_id.to_string(), feature.to_string());
        let mu = *self.priors.mu.get(&key).unwrap_or(&0.5);
        let sigma = *self.priors.sigma.get(&key).unwrap_or(&0.15);
        (mu, sigma.max(1e-6))
    }

    /// Apply one online MAP step; returns total coherence loss for monitoring.
    /// `ctx_feats` can carry anchors for FOXP2-like features: "rhythm_lock", "prosody_fit", "pitch_window".
    pub fn step_map_update(
        &self,
        motifs: &mut Vec<crate::perception::PerceptionMotif>,
        ctx_feats: &HashMap<String, f64>,
    ) -> f64 {
        use crate::perception::MotifRole::*;
        let mut loss = 0.0;

        for m in motifs.iter_mut() {
            for (k, w) in m.weights.iter_mut() {
                let (mu, sigma) = self.prior_pair(&m.id, k);
                let mut grad = self.lambda_prior * ((*w - mu) / (sigma * sigma));

                match m.role {
                    // OR7D4_like: sweet + sweaty ≈ 1
                    ValenceBifurcation => {
                        if k == "sweet_valence" {
                            if let Some(&other) = m.weights.get("sweaty_valence") {
                                let c = (*w + other) - 1.0;
                                grad += self.lambda_rules * c.signum();
                                loss += self.lambda_rules * c.abs();
                            }
                        }
                        if k == "sweaty_valence" {
                            if let Some(&other) = m.weights.get("sweet_valence") {
                                let c = (*w + other) - 1.0;
                                grad += self.lambda_rules * c.signum();
                                loss += self.lambda_rules * c.abs();
                            }
                        }
                    }
                    // TAS2R38_like: bitter_threshold + acquired_taste_curve ≈ 1
                    AversionAdoption => {
                        if k == "bitter_threshold" {
                            if let Some(&atc) = m.weights.get("acquired_taste_curve") {
                                let c = (*w + atc) - 1.0;
                                grad += self.lambda_rules * c.signum();
                                loss += self.lambda_rules * c.abs();
                            }
                        }
                        if k == "acquired_taste_curve" {
                            if let Some(&bt) = m.weights.get("bitter_threshold") {
                                let c = (bt + *w) - 1.0;
                                grad += self.lambda_rules * c.signum();
                                loss += self.lambda_rules * c.abs();
                            }
                        }
                    }
                    // FOXP2_like: pull to observed cadence/prosody anchors if present
                    CadenceMimicry => {
                        if let Some(target) = ctx_feats.get(k) {
                            let c = *w - *target;
                            grad += self.lambda_rules * c;
                            loss += 0.5 * self.lambda_rules * c * c;
                        }
                    }
                    _ => {}
                }

                *w = (*w - self.eta * grad).clamp(0.0, 1.0);
            }
        }
        loss
    }
}
