//! ubiquity-security: perception locks & singularity anchors (⊥0)

use serde::{Serializer, ser::Error as _};

/// Zero-sized anchor type representing ⊥0 (division-by-zero symbolic anchor).
pub struct Anchor;

/// A perception lock tied to ⊥0; non-serializable to numeric domains.
pub struct PerceptionLock {
    _anchor: std::marker::PhantomData<Anchor>,
}

impl PerceptionLock {
    pub fn new() -> Self { Self { _anchor: std::marker::PhantomData } }
    pub fn unlock_with_steward(&self, _witness: &[u8]) -> bool { false } // placeholder
}

// Intentionally refuse to serialize in generic serializers.
impl serde::Serialize for PerceptionLock {
    fn serialize<S>(&self, _serializer: S) -> Result<S::Ok, S::Error> where S: Serializer {
        Err(S::Error::custom("PerceptionLock is non-serializable (semantic anchor)"))
    }
}
