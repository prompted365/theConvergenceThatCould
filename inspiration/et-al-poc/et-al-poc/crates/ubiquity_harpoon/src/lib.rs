use anyhow::Result;
use corr_tracker::CorrelationTracker;
use hygiene_engine::{HygieneConfig, HygieneCycle, MeanHygiene};
use ndarray::Array1;
use regex::Regex;
use stdp_lib::Stdp;

/// HarpoonProwler: prowls dumps, extracts fragments, loops ingestion with hygiene.
pub struct HarpoonProwler {
    pub tracker: CorrelationTracker,
    pub stdp: Stdp,
    pub queue: Vec<String>,
    pub hygiene: MeanHygiene,
    pub cfg: HygieneConfig,
}

impl HarpoonProwler {
    pub fn new(max_neurons: usize, buffer_capacity: usize, cfg: HygieneConfig) -> Self {
        Self {
            tracker: CorrelationTracker::new(max_neurons, buffer_capacity),
            stdp: Stdp::new(20e-3, 20e-3, 0.01, 0.012),
            queue: Vec::new(),
            hygiene: MeanHygiene,
            cfg,
        }
    }

    pub fn ingest_dump(&mut self, dump_content: &str) -> Result<usize> {
        // Match ```lang
 ... 
``` blocks or @@CHUNK_START blocks
        let re_backticks = Regex::new(r"(?s)```(?:[a-zA-Z0-9_+-]*)\n(.*?)```")?;
        let re_chunk = Regex::new(r"(?s)@@CHUNK_START.*?```(.*?)```")?;

        let mut count = 0;
        for cap in re_backticks.captures_iter(dump_content) {
            if let Some(m) = cap.get(1) {
                self.queue.push(m.as_str().to_string());
                count += 1;
            }
        }
        for cap in re_chunk.captures_iter(dump_content) {
            if let Some(m) = cap.get(1) {
                self.queue.push(m.as_str().to_string());
                count += 1;
            }
        }
        Ok(count)
    }

    fn vectorize(&self, fragment: &str, dim: usize) -> Array1<f32> {
        // Simple character-frequency sketch as activity proxy (POC)
        let mut v = vec![0f32; dim];
        for (i, b) in fragment.bytes().enumerate() {
            v[i % dim] += (b as u32 & 0xF) as f32;
        }
        Array1::from(v)
    }

    pub fn envelope_loop(&mut self, dim: usize, iterations: usize) -> Result<usize> {
        let mut absorbed = 0usize;
        for _ in 0..iterations {
            if self.queue.is_empty() { break; }
            let frag = self.queue.remove(0);
            let activity = self.vectorize(&frag, dim);
            let score = self.hygiene.score(&activity);
            if self.hygiene.accept(score, &self.cfg) {
                self.tracker.update_correlations(&activity)?;
                absorbed += 1;
            } else {
                // push back to queue for another pass
                self.queue.push(frag);
            }
        }
        Ok(absorbed)
    }

    pub fn winch_anchors(&self, k: usize) -> Vec<String> {
        // POC: return k dummy anchors
        (0..k).map(|i| format!("anchor-{}", i)).collect()
    }
}
