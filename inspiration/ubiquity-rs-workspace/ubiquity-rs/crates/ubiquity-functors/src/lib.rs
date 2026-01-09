//! ubiquity-functors: model transforms as functors

use ndarray::{Array2, Array1};
use ubiquity_quiver::{Quiver, Arrow, Activation};
use ubiquity_kernel::{NodeId, ArrowId};

/// A functor maps a quiver to another quiver, preserving structure.
pub trait Functor {
    fn map(&self, q: &Quiver) -> Quiver;
}

/// Widen functor: increases hidden dims by factor k (simple block-diagonal lift)
pub struct Widen { pub k: usize }
impl Functor for Widen {
    fn map(&self, q: &Quiver) -> Quiver {
        let mut out = q.clone();
        out.arrows = q.arrows.iter().map(|a| {
            let (m, n) = (a.w.shape()[0], a.w.shape()[1]);
            let mut w = Array2::<f32>::zeros((m*self.k, n*self.k));
            // block-diagonal replication
            for i in 0..self.k {
                let mut block = w.slice_mut(ndarray::s![i*m..(i+1)*m, i*n..(i+1)*n]);
                block.assign(&a.w);
            }
            let b = a.b.as_ref().map(|b| {
                let mut bb = Array1::<f32>::zeros(b.len()*self.k);
                for i in 0..self.k { bb.slice_mut(ndarray::s![i*b.len()..(i+1)*b.len()]).assign(b); }
                bb
            });
            Arrow { w, b, ..a.clone() }
        }).collect();
        out
    }
}

/// Factorize functor: approximate each arrow W ~ U * V^T with rank r (stub)
pub struct Factorize { pub r: usize }
impl Functor for Factorize {
    fn map(&self, q: &Quiver) -> Quiver {
        let mut out = q.clone();
        // Placeholder: in practice use SVD; here we keep same weights but tag activation for clarity
        out.arrows = q.arrows.iter().map(|a| {
            let mut a2 = a.clone();
            a2.act = Activation::Linear; // indicate factorized linear core (stub)
            a2
        }).collect();
        out
    }
}
