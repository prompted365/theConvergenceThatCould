use once_cell::sync::Lazy;
use prometheus::{Encoder, TextEncoder, IntCounter, Histogram, HistogramOpts};

pub static MINT_EVENTS: Lazy<IntCounter> = Lazy::new(|| {
    prometheus::register_int_counter!("qq_pattern_mint_events_total", "Total pattern mint events").unwrap()
});
pub static AGENT_LATENCY: Lazy<Histogram> = Lazy::new(|| {
    let opts = HistogramOpts::new("qq_agent_latency_ms", "Agent latency in ms").buckets(vec![1.0,3.0,5.0,8.0,12.0,20.0,30.0]);
    prometheus::register_histogram!(opts).unwrap()
});

pub fn render() -> String {
    let encoder = TextEncoder::new();
    let metric_families = prometheus::gather();
    let mut buffer = Vec::new();
    encoder.encode(&metric_families, &mut buffer).ok();
    String::from_utf8(buffer).unwrap_or_default()
}
