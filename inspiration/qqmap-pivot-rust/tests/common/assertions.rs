use qqmap::*;
use assert_approx_eq::assert_approx_eq;

/// Assert NFS values are within valid bounds
pub fn assert_nfs_valid(nfs: &NFS) {
    assert!(
        nfs.spread_speed >= 0.0 && nfs.spread_speed <= 1.0,
        "NFS spread_speed {:.6} out of bounds [0.0, 1.0]",
        nfs.spread_speed
    );
    
    assert!(
        nfs.consensus_elasticity >= 0.0 && nfs.consensus_elasticity <= 1.0,
        "NFS consensus_elasticity {:.6} out of bounds [0.0, 1.0]",
        nfs.consensus_elasticity
    );
    
    assert!(
        nfs.stability_half_life >= 0.0,
        "NFS stability_half_life {:.6} must be non-negative",
        nfs.stability_half_life
    );
    
    // Reasonable upper bound for stability half life (24 hours in seconds)
    assert!(
        nfs.stability_half_life <= 86400.0,
        "NFS stability_half_life {:.6} exceeds reasonable bound (24 hours)",
        nfs.stability_half_life
    );
}

/// Assert trade signal is within valid bounds
pub fn assert_trade_signal_valid(signal: &TradeSignal) {
    assert!(
        signal.strength >= -1.0 && signal.strength <= 1.0,
        "Trade signal strength {:.6} out of bounds [-1.0, 1.0]",
        signal.strength
    );
    
    assert!(
        signal.expected_horizon_s >= 0.0,
        "Trade signal expected_horizon_s {:.6} must be non-negative",
        signal.expected_horizon_s
    );
    
    assert!(
        !signal.actor_id.is_empty(),
        "Trade signal actor_id cannot be empty"
    );
}

/// Assert UCoin buffer state is valid
pub fn assert_ucoin_buffer_valid(buffer: &UCoinBuffer) {
    assert!(
        buffer.current_supply >= 0.0,
        "UCoin current_supply {:.6} must be non-negative",
        buffer.current_supply
    );
    
    assert!(
        buffer.reserves >= 0.0,
        "UCoin reserves {:.6} must be non-negative",
        buffer.reserves
    );
    
    assert!(
        buffer.usd_rate > 0.0,
        "UCoin usd_rate {:.6} must be positive",
        buffer.usd_rate
    );
    
    assert!(
        buffer.stability_dampening >= 0.0 && buffer.stability_dampening <= 1.0,
        "UCoin stability_dampening {:.6} out of bounds [0.0, 1.0]",
        buffer.stability_dampening
    );
}

/// Assert mint event is valid
pub fn assert_mint_event_valid(mint: &MintEvent) {
    assert!(
        mint.amount > 0.0,
        "Mint event amount {:.6} must be positive",
        mint.amount
    );
    
    assert!(
        mint.confidence >= 0.0 && mint.confidence <= 1.0,
        "Mint event confidence {:.6} out of bounds [0.0, 1.0]",
        mint.confidence
    );
    
    assert!(
        !mint.pattern_id.is_empty(),
        "Mint event pattern_id cannot be empty"
    );
}

/// Assert engine snapshot is in valid state
pub fn assert_engine_snapshot_valid(snapshot: &crate::common::adapter::EngineSnapshot) {
    if let Some(ref nfs) = snapshot.nfs {
        assert_nfs_valid(nfs);
    }
    
    for signal in &snapshot.signals {
        assert_trade_signal_valid(signal);
    }
    
    if let Some(ref mint) = snapshot.mint_event {
        assert_mint_event_valid(mint);
    }
    
    assert!(
        snapshot.ucoin_supply >= 0.0,
        "Engine snapshot UCoin supply {:.6} must be non-negative",
        snapshot.ucoin_supply
    );
    
    assert!(
        snapshot.ucoin_reserves >= 0.0,
        "Engine snapshot UCoin reserves {:.6} must be non-negative",
        snapshot.ucoin_reserves
    );
    
    assert!(
        snapshot.ucoin_rate > 0.0,
        "Engine snapshot UCoin rate {:.6} must be positive",
        snapshot.ucoin_rate
    );
}

/// Assert lexical context has reasonable values
pub fn assert_lexical_context_valid(ctx: &LexicalContext) {
    assert!(
        ctx.cadence_bpm >= 60.0 && ctx.cadence_bpm <= 180.0,
        "Lexical context cadence_bpm {:.1} out of bounds [60.0, 180.0]",
        ctx.cadence_bpm
    );
    
    assert!(
        ctx.pitch_var >= 0.0 && ctx.pitch_var <= 1.0,
        "Lexical context pitch_var {:.6} out of bounds [0.0, 1.0]",
        ctx.pitch_var
    );
    
    assert!(
        ctx.controversy_score >= 0.0 && ctx.controversy_score <= 1.0,
        "Lexical context controversy_score {:.6} out of bounds [0.0, 1.0]",
        ctx.controversy_score
    );
    
    assert!(
        ctx.bitterness_score >= 0.0 && ctx.bitterness_score <= 1.0,
        "Lexical context bitterness_score {:.6} out of bounds [0.0, 1.0]",
        ctx.bitterness_score
    );
    
    assert!(
        ctx.heat_score >= 0.0 && ctx.heat_score <= 1.0,
        "Lexical context heat_score {:.6} out of bounds [0.0, 1.0]",
        ctx.heat_score
    );
    
    assert!(
        ctx.audience_split >= 0.0 && ctx.audience_split <= 1.0,
        "Lexical context audience_split {:.6} out of bounds [0.0, 1.0]",
        ctx.audience_split
    );
    
    assert!(
        !ctx.id.is_empty(),
        "Lexical context id cannot be empty"
    );
    
    assert!(
        !ctx.text.is_empty(),
        "Lexical context text cannot be empty"
    );
}

/// Assert market tick has reasonable values
pub fn assert_market_tick_valid(tick: &MarketTick) {
    assert!(
        tick.price > 0.0,
        "Market tick price {:.6} must be positive",
        tick.price
    );
    
    assert!(
        tick.volume >= 0.0,
        "Market tick volume {:.6} must be non-negative",
        tick.volume
    );
    
    assert!(
        !tick.symbol.is_empty(),
        "Market tick symbol cannot be empty"
    );
}

/// Assert that strategy actors produce diverse signals
pub fn assert_actor_diversity(signals: &[TradeSignal], min_diversity_threshold: f64) {
    if signals.len() < 2 {
        return; // Can't measure diversity with < 2 signals
    }
    
    // Calculate variance in signal strengths as a proxy for diversity
    let mean_strength: f64 = signals.iter().map(|s| s.strength).sum::<f64>() / signals.len() as f64;
    let variance: f64 = signals.iter()
        .map(|s| (s.strength - mean_strength).powi(2))
        .sum::<f64>() / signals.len() as f64;
    
    assert!(
        variance >= min_diversity_threshold,
        "Strategy actor diversity too low: variance {:.6} < threshold {:.6}",
        variance, min_diversity_threshold
    );
}

/// Assert NFS responds appropriately to input changes
pub fn assert_nfs_reactivity(
    baseline_nfs: &NFS,
    stimulated_nfs: &NFS,
    input_change_magnitude: f64,
    min_response_ratio: f64,
) {
    let spread_change = (stimulated_nfs.spread_speed - baseline_nfs.spread_speed).abs();
    let elasticity_change = (stimulated_nfs.consensus_elasticity - baseline_nfs.consensus_elasticity).abs();
    
    let max_change = spread_change.max(elasticity_change);
    let expected_min_change = input_change_magnitude * min_response_ratio;
    
    assert!(
        max_change >= expected_min_change,
        "NFS insufficient reactivity: max change {:.6} < expected {:.6} (input magnitude {:.6} × ratio {:.6})",
        max_change, expected_min_change, input_change_magnitude, min_response_ratio
    );
}

/// Assert deterministic behavior across identical runs
pub fn assert_deterministic_behavior<T: PartialEq + std::fmt::Debug>(
    run1_result: &T,
    run2_result: &T,
    context: &str,
) {
    assert_eq!(
        run1_result,
        run2_result,
        "Deterministic behavior violated in {}: results differ between identical runs",
        context
    );
}

/// Assert memory usage is bounded
pub fn assert_memory_bounded(
    initial_mb: f64,
    current_mb: f64,
    max_growth_mb: f64,
) {
    let growth = current_mb - initial_mb;
    assert!(
        growth <= max_growth_mb,
        "Memory growth {:.1} MB exceeds bound {:.1} MB (initial: {:.1} MB, current: {:.1} MB)",
        growth, max_growth_mb, initial_mb, current_mb
    );
}

/// Assert processing latency is reasonable
pub fn assert_latency_reasonable(
    latency_micros: u64,
    max_latency_micros: u64,
    operation: &str,
) {
    assert!(
        latency_micros <= max_latency_micros,
        "Operation '{}' latency {} µs exceeds threshold {} µs",
        operation, latency_micros, max_latency_micros
    );
}