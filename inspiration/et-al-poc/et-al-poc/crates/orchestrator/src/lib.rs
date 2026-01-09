use anyhow::Result;
use chrono::Utc;
use etlon_core::EtlonNetwork;
use hygiene_engine::{HygieneConfig};
use ndarray::Array1;
use serde::Deserialize;
use std::{fs, path::Path};
use stdp_lib::Stdp;
use temporal_cons::TemporalConsciousness;
use tracing::{info, warn};
use tracing_subscriber::fmt::Subscriber;
use ubiquity_harpoon::HarpoonProwler;

#[derive(Debug, Deserialize, Clone)]
pub struct Phases {
    pub phase1_active: bool,
    pub phase2_active: bool,
    pub phase3_active: bool,
    pub phase4_active: bool,
}

#[derive(Debug, Deserialize, Clone)]
pub struct RootConfig {
    pub phases: Phases,
    pub hygiene: HygieneConfig,
    pub harpoon: HarpoonCfg,
}

#[derive(Debug, Deserialize, Clone)]
pub struct HarpoonCfg {
    pub max_neurons: usize,
    pub buffer_capacity: usize,
}

#[derive(Debug, Deserialize, Clone)]
pub struct HostedAi {
    pub primary_gpu: serde_yaml::Value,
    pub budget_gpu: serde_yaml::Value,
    pub production_test: serde_yaml::Value,
    pub storage: String,
    pub virtualization_features: serde_yaml::Value,
}

pub struct ResourceOrchestrator {
    pub cfg: RootConfig,
    pub hosted: HostedAi,
}

impl ResourceOrchestrator {
    pub fn new(config_path: &Path, hosted_path: &Path) -> Result<Self> {
        let cfg_raw = fs::read_to_string(config_path)?;
        let cfg: RootConfig = toml::from_str(&cfg_raw)?;

        let hosted_raw = fs::read_to_string(hosted_path)?;
        let hosted: HostedAi = serde_yaml::from_str(&hosted_raw)?;

        // init logging
        let _ = Subscriber::builder().with_target(false).try_init();

        Ok(Self { cfg, hosted })
    }

    pub fn run(&mut self, harpoon_dump: Option<&str>) -> Result<()> {
        info!("orchestrator start @ {}", Utc::now());

        if self.cfg.phases.phase1_active {
            self.phase1_infra_probe()?;
        }
        if self.cfg.phases.phase2_active {
            self.phase2_etlon_core()?;
        }
        if self.cfg.phases.phase3_active {
            self.phase3_stress()?;
        }
        if self.cfg.phases.phase4_active {
            self.phase4_advanced(harpoon_dump.unwrap_or(""))?;
        }

        info!("orchestrator done @ {}", Utc::now());
        Ok(())
    }

    fn phase1_infra_probe(&self) -> Result<()> {
        info!("Phase1: Infra setup simulation (hosted.ai cfg loaded)");
        // Here you'd validate GPU inventory, spawn fragments, etc. POC log only.
        Ok(())
    }

    fn phase2_etlon_core(&self) -> Result<()> {
        info!("Phase2: Etlon core (hebbian + stdp)");
        let mut net = EtlonNetwork::new(64, &[32], 16);
        let pre = Array1::from(vec![1.0; 64]);
        let post = Array1::from(vec![1.0; 16]);
        net.hebbian_update(&pre, &post, 0.01);

        let stdp = Stdp::new(0.02, 0.02, 0.01, 0.012);
        // apply STDP onto last layer copy (POC)
        if let Some(last) = net.layers.last_mut() {
            let mut scratch = last.clone();
            stdp.update_weights(&pre, &post, &mut scratch);
            *last += &scratch;
        }
        Ok(())
    }

    fn phase3_stress(&self) -> Result<()> {
        info!("Phase3: Stress tests (correlation growth)");
        let mut prowler = HarpoonProwler::new(
            self.cfg.harpoon.max_neurons,
            self.cfg.harpoon.buffer_capacity,
            self.cfg.hygiene.clone(),
        );
        // simulate N fragments
        let fake = "code fragment
".repeat(4096);
        prowler.ingest_dump(fake.as_str())?;
        let absorbed = prowler.envelope_loop(128, 100)?;
        info!("absorbed={} remaining={}", absorbed, prowler.queue.len());
        Ok(())
    }

    fn phase4_advanced(&self, dump: &str) -> Result<()> {
        info!("Phase4: Advanced (TemporalConsciousness + Harpoon)");
        let mut net = EtlonNetwork::new(128, &[64, 32], 16);
        let mut tc = TemporalConsciousness::new(&mut net, 3);
        let mut prowler = HarpoonProwler::new(
            self.cfg.harpoon.max_neurons,
            self.cfg.harpoon.buffer_capacity,
            self.cfg.hygiene.clone(),
        );
        prowler.ingest_dump(dump)?;
        let stdp = Stdp::new(0.02, 0.02, 0.01, 0.012);
        let updates = tc.harpoon_bind_and_pulse(&mut prowler, &stdp, 128);
        info!("temporal updates applied = {}", updates);
        Ok(())
    }
}
