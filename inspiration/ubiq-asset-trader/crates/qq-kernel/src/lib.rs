use serde::{Serialize, Deserialize};
use qq_graph::{Layer, NodeId, FrontierKey, Completed};
use partial_queue::{PartialQueue, Key};
use std::collections::{HashMap, HashSet};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TickParams {
    pub layer_id: String,
    pub cap_b: f64,
    pub k_depth: u32,
    pub pull_m: usize,
    pub band_fraction: f64,   // 0..1 fraction band near cap_b for batch-prepend
    pub max_explored: usize,  // safety cap on relax calls
}

impl Default for TickParams {
    fn default() -> Self {
        Self { layer_id: "layer".into(), cap_b: 25.0, k_depth: 3, pull_m: 500, band_fraction: 0.1, max_explored: 1_000_000 }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct TickState {
    pub distances: HashMap<NodeId, f64>,
    pub hops: HashMap<NodeId, u32>,
    pub pq: PartialQueue,
    pub frontier: Vec<FrontierKey>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct TickStats {
    pub pulled: usize,
    pub enqueued: usize,
    pub completed: usize,
    pub frontier_after: usize,
    pub pq_blocks: usize,
    pub explored: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TickResult { pub completed: Completed, pub state: TickState, pub stats: TickStats }

fn relax(layer: &Layer, state: &mut TickState, from: NodeId, base_dist: f64, base_hops: u32, cap_b: f64, pq: &mut PartialQueue, stats: &mut TickStats) {
    for (v, w) in layer.neighbors(from) {
        let nd = base_dist + *w;
        if nd <= cap_b {
            let oh = state.hops.get(v).cloned().unwrap_or(u32::MAX);
            let od = state.distances.get(v).cloned().unwrap_or(f64::INFINITY);
            if nd < od || (nd == od && base_hops + 1 < oh) {
                state.distances.insert(*v, nd);
                state.hops.insert(*v, base_hops + 1);
                pq.insert(Key { dist: nd, hops: base_hops + 1, node: *v });
                stats.enqueued += 1;
            }
        }
    }
}

pub fn find_pivots(layer: &Layer, frontier: &[FrontierKey], k_depth: u32, cap_b: f64) -> (Vec<NodeId>, Completed) {
    let mut completed = Completed { nodes: Vec::new() };
    let mut pivots: Vec<NodeId> = Vec::new();
    for key in frontier {
        let mut depth = 0u32;
        let mut curr = vec![key.node];
        let mut seen: HashSet<NodeId> = HashSet::new();
        seen.insert(key.node);
        while depth < k_depth && !curr.is_empty() {
            let mut next: Vec<NodeId> = Vec::new();
            for u in curr {
                for (v, w) in layer.neighbors(u) {
                    if key.dist + *w <= cap_b && !seen.contains(v) {
                        seen.insert(*v);
                        next.push(*v);
                    }
                }
            }
            depth += 1;
            curr = next;
        }
        if seen.len() as u32 >= k_depth.saturating_add(1) {
            pivots.push(key.node);
            completed.nodes.extend(seen.into_iter().skip(1));
        }
    }
    completed.nodes.sort(); completed.nodes.dedup();
    pivots.sort(); pivots.dedup();
    (pivots, completed)
}

pub fn bmssp_tick(layer: &Layer, params: TickParams, mut state: TickState) -> TickResult {
    let mut stats = TickStats::default();

    // Step 1: pivots
    let (pivots, completed) = find_pivots(layer, &state.frontier, params.k_depth, params.cap_b);

    // seed queue
    let mut pq = state.pq.clone();
    for p in pivots.iter().copied() {
        let d0 = state.distances.get(&p).cloned().unwrap_or(0.0);
        let h0 = state.hops.get(&p).cloned().unwrap_or(0);
        pq.insert(Key { dist: d0, hops: h0, node: p });
        stats.enqueued += 1;
    }

    // Step 2: bounded pulls + optional banded batch-prepend
    while stats.explored < params.max_explored {
        let batch = pq.pull(params.pull_m);
        if batch.is_empty() { break; }
        stats.pulled += batch.len();
        // track a near-cap band
        let mut near_cap: Vec<Key> = Vec::new();
        for k in batch {
            stats.explored += 1;
            relax(layer, &mut state, k.node, k.dist, k.hops, params.cap_b, &mut pq, &mut stats);
            if params.band_fraction > 0.0 && k.dist >= params.cap_b - params.cap_b * params.band_fraction {
                near_cap.push(k);
            }
            if stats.explored >= params.max_explored { break; }
        }
        if !near_cap.is_empty() {
            pq.batch_prepend_band(near_cap, params.cap_b, params.band_fraction);
        }
    }

    // Next frontier
    let mut next_frontier: Vec<FrontierKey> = Vec::new();
    for (n, d) in state.distances.iter() {
        if *d < params.cap_b {
            let h = state.hops.get(n).cloned().unwrap_or(0);
            next_frontier.push(FrontierKey { dist: *d, hops: h, node: *n });
        }
    }
    stats.frontier_after = next_frontier.len();
    stats.completed = completed.nodes.len();
    stats.pq_blocks = state.pq.blocks_len();

    state.frontier = next_frontier;
    state.pq = pq;
    TickResult { completed, state, stats }
}
