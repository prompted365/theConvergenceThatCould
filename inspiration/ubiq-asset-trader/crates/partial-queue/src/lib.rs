use serde::{Serialize, Deserialize};

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
pub struct Key { pub dist: f64, pub hops: u32, pub node: u32 }
impl Eq for Key {}
impl Ord for Key {
    fn cmp(&self, other: &Self) -> std::cmp::Ordering {
        let a = self.dist.partial_cmp(&other.dist).unwrap_or(std::cmp::Ordering::Equal);
        if a != std::cmp::Ordering::Equal { return a; }
        let b = self.hops.cmp(&other.hops);
        if b != std::cmp::Ordering::Equal { return b; }
        self.node.cmp(&other.node)
    }
}
impl PartialOrd for Key { fn partial_cmp(&self, other: &Self) -> Option<std::cmp::Ordering> { Some(self.cmp(other)) } }

#[derive(Debug, Clone, Serialize, Deserialize)]
struct Block { upper_bound: f64, items: Vec<Key> }

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct PartialQueue { blocks: Vec<Block> }

impl PartialQueue {
    pub fn new() -> Self { Self { blocks: Vec::new() } }
    pub fn is_empty(&self) -> bool { self.blocks.iter().all(|b| b.items.is_empty()) }

    pub fn insert(&mut self, key: Key) {
        // place into first block whose upper_bound >= key.dist
        if self.blocks.is_empty() { self.blocks.push(Block { upper_bound: key.dist, items: vec![key] }); return; }
        for b in self.blocks.iter_mut() {
            if key.dist <= b.upper_bound { b.items.push(key); return; }
        }
        self.blocks.push(Block { upper_bound: key.dist, items: vec![key] });
    }

    pub fn pull(&mut self, m: usize) -> Vec<Key> {
        // pull from first non-empty block
        let mut i = 0usize; while i < self.blocks.len() && self.blocks[i].items.is_empty() { i += 1; }
        if i == self.blocks.len() { return Vec::new(); }
        let b = &mut self.blocks[i];
        b.items.sort();
        let take = m.min(b.items.len());
        let out: Vec<Key> = b.items.drain(0..take).collect();
        // drop empty leading blocks
        while let Some(front) = self.blocks.first() {
            if front.items.is_empty() { self.blocks.remove(0); } else { break; }
        }
        out
    }

    pub fn batch_prepend_band(&mut self, mut keys: Vec<Key>, cap_b: f64, band_fraction: f64) {
        if keys.is_empty() { return; }
        let band = (cap_b * band_fraction.max(0.0)).min(cap_b);
        keys.retain(|k| k.dist >= cap_b - band && k.dist <= cap_b);
        if keys.is_empty() { return; }
        keys.sort();
        let ub = keys.last().map(|k| k.dist).unwrap_or(cap_b);
        self.blocks.insert(0, Block { upper_bound: ub, items: keys });
    }

    pub fn blocks_len(&self) -> usize { self.blocks.len() }
}
