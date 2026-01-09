
use qq_graph::{Layer, Edge, FrontierKey};
use qq_kernel::{TickParams, TickState, bmssp_tick};
use rand::prelude::*;

fn layer(n: u32, m: usize) -> Layer {
    let mut rng = StdRng::seed_from_u64(7);
    let nodes: Vec<u32> = (0..n).collect();
    let mut edges = Vec::with_capacity(m);
    for _ in 0..m {
        let u = rng.gen_range(0..n);
        let mut v = rng.gen_range(0..n);
        if v == u { v = (v + 1) % n; }
        let w = rng.gen_range(1.0..5.0);
        edges.push(Edge { u, v, w });
    }
    let mut L = Layer { id: "synthetic".into(), nodes, edges, adj: None };
    L.build_adj();
    L
}

fn main() {
    let L = layer(50_000, 200_000);
    let state = TickState { frontier: vec![FrontierKey{dist:0.0,hops:0,node:0}], ..Default::default() };
    let params = TickParams { layer_id: L.id.clone(), cap_b: 25.0, k_depth: 3, pull_m: 500, band_fraction: 0.1, max_explored: 2_000_000 };
    let t0 = std::time::Instant::now();
    let res = bmssp_tick(&L, params, state);
    println!("tick_ms={:.3} pulled={} enqueued={} completed={} frontier={} blocks={} explored={}", 
        t0.elapsed().as_secs_f64()*1000.0, res.stats.pulled, res.stats.enqueued, res.stats.completed, res.state.frontier.len(), res.stats.pq_blocks, res.stats.explored);
}
