use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CoordinateReq {
    pub pattern_id: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RateResp {
    pub rate_usd: f64,
    pub ubiqlabel: serde_json::Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MintResp {
    pub minted: f64,
    pub confidence: f64,
    pub reserves_add: f64,
    pub ubiqlabel: serde_json::Value,
}
