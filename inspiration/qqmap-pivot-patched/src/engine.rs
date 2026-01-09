use serde::{Serialize, Deserialize};
use rand::{SeedableRng, RngCore};
use rand::rngs::StdRng;
use rayon::prelude::*;

use crate::perception::*;
use crate::nfs::*;
use crate::telemetry::*;
use crate::actors::*;
use crate::ucoin::*;
use crate::coherence::Coherence;
use crate::dna::{DnaCassetteLayer,RegistryOp};
use crate::time::{Clock, ClockRef, system_clock};
use crate::rng::RngFactory;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EngineCfg {
    pub mutation_rate: f64,
    pub seed: u64,
    pub symbol: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct EngineState {
    pub generation: u64,
    pub last_nfs: Option<NFS>,
    pub last_signals: Vec<TradeSignal>,
    pub last_mint: Option<MintEvent>,
}

pub struct Engine {
    pub cfg: EngineCfg,
    pub registry: PerceptionMotifRegistry,
    pub telemetry: Telemetry,
    pub actors: Vec<StrategyActor>,
    pub ucoin_buf: UCoinBuffer,
    pub ucoin_pol: UCoinPolicy,
    pub clock: ClockRef,
    pub rng_factory: RngFactory,
    pub state: EngineState,
    pub coherence: Coherence,
    pub dna: DnaCassetteLayer,
}

impl Engine {
    pub fn new(cfg: EngineCfg) -> Self {
        Self::with_clock(cfg, system_clock())
    }
    
    pub fn with_clock(cfg: EngineCfg, clock: ClockRef) -> Self {
        let mut rng_factory = RngFactory::from_seed(cfg.seed);
        let mut init_rng = rng_factory.stream_for(0, 0); // Use tick 0 for initialization
        let mut registry = PerceptionMotifRegistry::v0_default();
        registry.mutate(0.01, &mut init_rng);

        let actors = vec![
            StrategyActor { id: "amplifier_hunter_0".into(), kind: ActorKind::AmplifierHunter, risk: 0.3, momentum: 0.7, size: 1.0 },
            StrategyActor { id: "consensus_breaker_0".into(), kind: ActorKind::ConsensusBreaker, risk: 0.5, momentum: 0.6, size: 0.8 },
            StrategyActor { id: "tolerance_escalator_0".into(), kind: ActorKind::ToleranceEscalator, risk: 0.2, momentum: 0.5, size: 0.9 },
            StrategyActor { id: "cadence_mimic_0".into(), kind: ActorKind::CadenceMimic, risk: 0.25, momentum: 0.65, size: 1.1 },
        ];

        Self {
            cfg,
            registry,
            telemetry: Telemetry::with_clock(clock.clone()),
            actors,
            ucoin_buf: UCoinBuffer::new(),
            ucoin_pol: UCoinPolicy::new(),
            clock,
            rng_factory,
            state: EngineState::default(),
            coherence: Coherence::new(),
            dna: DnaCassetteLayer::from_registry(&registry),
        }
    }

    /// Compute NFS from motifs × latest lexical context features
    pub fn compute_nfs(&self) -> Option<NFS> {
        use MotifRole::*;
        let ctx = self.telemetry.contexts.last()?;

        // role-specific contributions
        let mut spread = 0.0;
        let mut elasticity = 0.0;
        let mut half_life = 0.0;

        for m in &self.registry.motifs {
            match m.role {
                PolarizationSensitivity => {
                    let c = *m.weights.get("controversy").unwrap_or(&0.7) * ctx.controversy_score
                        + *m.weights.get("soapy_valence_split").unwrap_or(&0.9) * ctx.audience_split;
                    spread += 0.3 * c;
                    elasticity += 0.1 * (1.0 - ctx.audience_split);
                }
                AversionAdoption => {
                    let b = *m.weights.get("bitter_threshold").unwrap_or(&0.8) * ctx.bitterness_score;
                    spread += 0.15 * (0.3 + b);
                    elasticity += 0.2 * (0.5 + (1.0 - b));
                    half_life += 600.0 * (0.5 + (1.0 - b)); // seconds
                }
                ValenceBifurcation => {
                    let split = *m.weights.get("audience_split").unwrap_or(&0.9) * ctx.audience_split;
                    spread += 0.2 * (0.4 + split);
                    elasticity += 0.1 * (1.0 - split);
                }
                ToleranceThreshold => {
                    let heat = *m.weights.get("heat_level").unwrap_or(&0.8) * ctx.heat_score;
                    spread += 0.2 * (0.4 + heat);
                    half_life += 800.0 * (0.3 + heat);
                }
                CadenceMimicry => {
                    // cadence lock: normalize cadence_bpm [60..180] to 0..1
                    let cadence_norm = ((ctx.cadence_bpm - 60.0) / 120.0).clamp(0.0, 1.0);
                    let prosody = ctx.pitch_var.clamp(0.0, 1.0);
                    let lock = 0.5 * cadence_norm + 0.5 * prosody;
                    spread += 0.15 * lock;
                    elasticity += 0.3 * lock;
                    half_life += 900.0 * lock;
                }
            }
        }

        // normalize
        let spread = spread.clamp(0.0, 1.0);
        let elasticity = elasticity.clamp(0.0, 1.0);
        let half_life = (half_life / (self.registry.motifs.len() as f64)).clamp(60.0, 24.0 * 3600.0);

        Some(NFS { spread_speed: spread, consensus_elasticity: elasticity, stability_half_life: half_life })
    }

    /// Generate trade signals from current NFS
    pub fn react(&mut self, nfs: &NFS) -> Vec<TradeSignal> {
        // Create deterministic RNGs for each actor using current generation as tick
        let tick = self.state.generation;
        self.actors.par_iter()
            .enumerate()
            .map(|(i, a)| {
                let mut actor_rng = self.rng_factory.stream_for(i as u64, tick);
                a.react(nfs, &mut actor_rng)
            })
            .collect()
    }

    /// Compute realized gap proxy using last price deltas vs predicted spread/elasticity
    pub fn realized_gap(&self, symbol: &str, nfs: &NFS) -> f64 {
        // crude: take last 10 ticks volatility normalized vs spread/elasticity
        let window: Vec<_> = self.telemetry.ticks.iter().rev().filter(|t| t.symbol == symbol).take(10).collect();
        if window.len() < 2 { return 0.0; }
        let mut vol = 0.0;
        for w in window.windows(2) {
            let d = (w[0].price - w[1].price).abs() / w[1].price.max(1e-9);
            vol += d;
        }
        vol /= (window.len() - 1) as f64;
        let model = (nfs.spread_speed * (1.0 - nfs.consensus_elasticity)).max(1e-6);
        (vol - model).abs()
    }

    pub fn cycle(&mut self) {
        self.state.generation += 1;

        let ctx = self.telemetry.contexts.last();
        if let Some(c)=ctx {
            let mut ctx_feats=std::collections::HashMap::new();
            ctx_feats.insert("rhythm_lock".to_string(), ((c.cadence_bpm-60.0)/120.0).clamp(0.0,1.0));
            ctx_feats.insert("prosody_fit".to_string(), c.pitch_var.clamp(0.0,1.0));
            let _closs=self.coherence.step_map_update(&mut self.registry.motifs,&ctx_feats);
        }
        if let Some(nfs) = self.compute_nfs() {
            let signals = self.react(&nfs);
            // realized gap and policy
            let gap = self.realized_gap(&self.cfg.symbol, &nfs);
            let _new_rate = self.ucoin_pol.decide_rate(&mut self.ucoin_buf, nfs.consensus_elasticity, gap);

            // simple mint rule: if average signal strength positive and gap small
            let avg_strength = if signals.is_empty() { 0.0 } else { signals.iter().map(|s| s.strength).sum::<f64>() / signals.len() as f64 };
            let confidence = ((nfs.spread_speed + nfs.consensus_elasticity) / 2.0 * (1.0 - gap)).clamp(0.0, 1.0);
            let fidelity = 0.7 + (0.3 * confidence); // pretend backtest→live fidelity tracks confidence
            let mint = if avg_strength > 0.05 && gap < 0.2 {
                self.ucoin_pol.mint(&mut self.ucoin_buf, "NFS_PATTERN", confidence, fidelity)
            } else { None };

            self.state.last_nfs = Some(nfs);
            self.state.last_signals = signals;
            self.state.last_mint = mint;
        }
    }
}
