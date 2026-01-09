use serde::{Deserialize, Serialize};
use time::OffsetDateTime;

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct SuperMe {
    pub user_id: String,
    pub kyc_ref: Option<String>,
    pub alpha: f64, // scientific weight 0..1
    pub risk_band: (f64, f64),
    pub drawdown_tolerance: f64,
    pub scientific: bool,
    pub emotional: bool,
    pub t_sci: f64,
    pub t_emo: f64,
    pub t: f64,
    pub last_updated: String,
}

impl SuperMe {
    pub fn new(user_id: impl Into<String>) -> Self {
        Self {
            user_id: user_id.into(),
            alpha: 0.7,
            risk_band: (0.03, 0.12),
            drawdown_tolerance: 0.15,
            scientific: true,
            emotional: true,
            last_updated: OffsetDateTime::now_utc().format(&time::format_description::well_known::Rfc3339).unwrap_or_default(),
            ..Default::default()
        }
    }
    pub fn update_trust(&mut self, t_sci: f64, t_emo: f64, t: f64) {
        self.t_sci = t_sci;
        self.t_emo = t_emo;
        self.t = t;
        self.last_updated = OffsetDateTime::now_utc().format(&time::format_description::well_known::Rfc3339).unwrap_or_default();
    }
}
