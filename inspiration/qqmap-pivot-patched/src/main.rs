use qqmap;
use qqmap::*;
use chrono::Utc;

fn main() {
    // Configure engine
    let mut eng = Engine::new(EngineCfg {
        mutation_rate: 0.02,
        seed: 42,
        symbol: "BTCUSD".into(),
    });

    // Seed telemetry
    for i in 0..40 {
        eng.telemetry.push_tick(MarketTick {
            ts: Utc::now(),
            symbol: "BTCUSD".into(),
            price: 64000.0 + (i as f64 * 3.0) + ((i % 3) as f64 - 1.0) * 20.0,
            volume: 10_000.0 + (i as f64 * 50.0),
        });
    }

    eng.telemetry.push_context(LexicalContext {
        id: "ctx_1".into(),
        timestamp: Utc::now(),
        text: "Spicy narrative with polarizing takes; fast cadence; rising chorus.".into(),
        cadence_bpm: 112.0,
        pitch_var: 0.7,
        controversy_score: 0.68,
        bitterness_score: 0.3,
        heat_score: 0.55,
        audience_split: 0.42,
    });

    // Run several cycles
    for _ in 0..5 {
        eng.cycle();
        let s = &eng.state;
        println!("gen={} NFS={:?} signals={} uUSD={:.6} supply={:.0} reserves={:.0} mint={:?}",
            s.generation, s.last_nfs, s.last_signals.len(),
            eng.ucoin_buf.usd_rate, eng.ucoin_buf.current_supply, eng.ucoin_buf.reserves, s.last_mint.as_ref().map(|m| m.amount));
    }
}
