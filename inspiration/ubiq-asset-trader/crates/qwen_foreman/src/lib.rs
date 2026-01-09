use serde::{Serialize,Deserialize}; use ucoin::{MintInputs,compute};
    #[derive(Debug,Clone,Serialize,Deserialize)] pub struct RateDecision{pub usd_per_uc:f64}
    pub fn rate_decision(trust:f64,vol:f64)->RateDecision{let base=1.0+(trust*0.05); RateDecision{usd_per_uc:(base*vol).clamp(0.7,1.3)}}
    pub fn mint_from_patterns(opp:f64,conf:f64,trust:f64)->f64{let out=compute(MintInputs{opp_sum:opp,confidence:conf,trust,k:0.10,tau:0.70,reserves_share:0.20}); (out.mint_amount*100.0).round()/100.0}
