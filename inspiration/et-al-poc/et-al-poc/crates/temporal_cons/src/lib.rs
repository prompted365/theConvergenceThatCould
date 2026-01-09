use etlon_core::EtlonNetwork;
use ndarray::{Array1, Array2};
use stdp_lib::Stdp;
use typed_arena::Arena;
use ubiquity_harpoon::HarpoonProwler;

pub struct TemporalConsciousness<'a> {
    pub etlon: &'a mut EtlonNetwork,
    pub layers: Vec<Arena<Array1<f32>>>,
}

impl<'a> TemporalConsciousness<'a> {
    pub fn new(etlon: &'a mut EtlonNetwork, depth: usize) -> Self {
        let mut layers = Vec::with_capacity(depth);
        for _ in 0..depth {
            layers.push(Arena::<Array1<f32>>::new());
        }
        Self { etlon, layers }
    }

    pub fn process_temporal_stream(&mut self, input: &Array1<f32>) -> Array1<f32> {
        // Record across layers (isolation by arena)
        for layer in &mut self.layers {
            let _ = layer.alloc(input.clone());
        }
        self.etlon.forward(input)
    }

    pub fn harpoon_bind_and_pulse(
        &mut self,
        prowler: &mut HarpoonProwler,
        stdp: &Stdp,
        dim: usize
    ) -> usize {
        // Pull a few anchors, convert to activity, and apply STDP on top layer weights
        let anchors = prowler.winch_anchors(3);
        let mut updates = 0usize;
        for a in anchors {
            let activity = Array1::from(vec![1.0; dim]); // POC: uniform pulse
            if let Some(last) = self.etlon.layers.last_mut() {
                let n = last.nrows();
                let m = last.ncols();
                let pre = activity.slice(ndarray::s![..n]).to_owned();
                let post = activity.slice(ndarray::s![..m]).to_owned();
                let mut view = Array2::<f32>::zeros((n, m));
                stdp.update_weights(&pre, &post, &mut view);
                *last += &view;
                updates += 1;
            }
        }
        updates
    }
}
