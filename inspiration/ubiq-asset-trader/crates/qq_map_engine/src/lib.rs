
use serde::{Serialize,Deserialize};
use qq_graph::{Layer, FrontierKey};
use qq_kernel::{TickParams, TickState, bmssp_tick};

#[derive(Debug,Clone,Serialize,Deserialize)]
pub struct TickInput { pub layer: Layer, pub cap_b: f64, pub k_depth: u32, pub pull_m: usize, pub band_fraction: f64, pub max_explored: usize, pub seeds: Vec<FrontierKey> }
#[derive(Debug,Clone,Serialize,Deserialize)]
pub struct TickOutput { pub completed: Vec<u32>, pub frontier_size: usize, pub pulled: usize, pub enqueued: usize, pub blocks: usize, pub explored: usize }

pub fn run_tick(input: TickInput) -> TickOutput {
    let mut layer = input.layer.clone(); layer.build_adj();
    let state = TickState { frontier: input.seeds, ..Default::default() };
    let params = TickParams { layer_id: layer.id.clone(), cap_b: input.cap_b, k_depth: input.k_depth, pull_m: input.pull_m, band_fraction: input.band_fraction, max_explored: input.max_explored };
    let res = bmssp_tick(&layer, params, state);
    TickOutput { completed: res.completed.nodes, frontier_size: res.state.frontier.len(), pulled: res.stats.pulled, enqueued: res.stats.enqueued, blocks: res.stats.pq_blocks, explored: res.stats.explored }
}
