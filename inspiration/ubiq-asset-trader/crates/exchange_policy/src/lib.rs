use serde::{Serialize,Deserialize};
    #[derive(Debug,Clone,Serialize,Deserialize)] pub struct FeeRouter{pub bps:u32,pub cap_units:u64} impl FeeRouter{pub fn fee_units(&self,units:u64)->u64{let fee=((units as f64)*(self.bps as f64)/10_000.0).round() as u64; fee.min(self.cap_units)}}
