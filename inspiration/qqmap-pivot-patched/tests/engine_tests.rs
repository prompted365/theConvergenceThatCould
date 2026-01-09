use qqmap;
use qqmap::*;
use chrono::Utc;

#[test]
fn nfs_computes() {
    let mut eng = Engine::new(EngineCfg { mutation_rate: 0.01, seed: 7, symbol: "BTCUSD".into() });
    eng.telemetry.push_tick(MarketTick{ ts: Utc::now(), symbol:"BTCUSD".into(), price:64000.0, volume:1000.0 });
    eng.telemetry.push_context(LexicalContext{
        id:"t".into(), timestamp: Utc::now(), text:"test".into(),
        cadence_bpm: 100.0, pitch_var: 0.5, controversy_score: 0.5,
        bitterness_score: 0.3, heat_score: 0.4, audience_split: 0.3,
    });
    let nfs = eng.compute_nfs().unwrap();
    assert!(nfs.spread_speed >= 0.0 && nfs.spread_speed <= 1.0);
    assert!(nfs.consensus_elasticity >= 0.0 && nfs.consensus_elasticity <= 1.0);
    assert!(nfs.stability_half_life >= 60.0);
}

#[test]
fn policy_moves_rate() {
    let mut buf = UCoinBuffer::new();
    let mut pol = UCoinPolicy::new();
    let r0 = buf.usd_rate;
    let r1 = pol.decide_rate(&mut buf, 0.3, 0.25);
    assert_ne!(r0, r1);
}

#[test]
fn mint_gate() {
    let mut buf = UCoinBuffer::new();
    let pol = UCoinPolicy::new();
    assert!(pol.mint(&mut buf, "x", 0.8, 0.8).is_some());
    assert!(pol.mint(&mut buf, "y", 0.8, 0.6).is_none());
}
