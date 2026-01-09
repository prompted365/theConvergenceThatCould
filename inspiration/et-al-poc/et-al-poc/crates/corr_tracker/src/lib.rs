use anyhow::Result;
use ndarray::{Array1, Array2, Axis};
use ringbuf::HeapRb;

/// Tracks correlations with a temporal buffer; POC adds outer(activity, activity)
pub struct CorrelationTracker {
    pub corr: Array2<f32>,
    pub buffer: HeapRb<Array1<f32>>,
}

impl CorrelationTracker {
    pub fn new(max_neurons: usize, buf_cap: usize) -> Self {
        Self {
            corr: Array2::<f32>::zeros((max_neurons, max_neurons)),
            buffer: HeapRb::<Array1<f32>>::new(buf_cap),
        }
    }

    pub fn update_correlations(&mut self, activity: &Array1<f32>) -> Result<()> {
        let n = self.corr.len_of(Axis(0));
        assert!(activity.len() <= n, "activity length exceeds tracker capacity");

        // Add to buffer (drop head if full)
        if self.buffer.is_full() {
            let _ = self.buffer.pop();
        }
        self.buffer.push(activity.clone());

        // Simple outer product accumulation on the active prefix
        let len = activity.len();
        for i in 0..len {
            for j in 0..len {
                self.corr[[i, j]] += activity[i] * activity[j];
            }
        }
        Ok(())
    }
}
