use anyhow::Result;
use crate::models::Config;
use std::fs;

pub fn load_config() -> Result<Config> {
    let path = std::env::var("UG_CONFIG").unwrap_or_else(|_| "config/ubiquitous.yaml".to_string());
    let s = fs::read_to_string(path)?;
    Ok(serde_yaml::from_str(&s)?)
}

pub fn load_event_map() -> Result<serde_json::Value> {
    let path = std::env::var("UG_EVENT_MAP").unwrap_or_else(|_| "config/event_map.yaml".to_string());
    let s = fs::read_to_string(path)?;
    Ok(serde_yaml::from_str(&s)?)
}
