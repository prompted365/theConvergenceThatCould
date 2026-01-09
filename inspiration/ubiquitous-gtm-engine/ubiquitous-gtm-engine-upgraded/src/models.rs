use serde::{Serialize, Deserialize};
use chrono::{DateTime, Utc};
use ulid::Ulid;
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EventIn {
    pub event_id: Option<String>,
    pub kind: String,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub props: serde_json::Value,
    #[serde(default)]
    pub occurred_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct KPI { pub key: String, pub value: f64 }

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MilestoneRule {
    pub r#type: String,
    #[serde(default)] pub kind: Option<String>,
    #[serde(default)] pub key: Option<String>,
    #[serde(default)] pub gte: Option<f64>,
    #[serde(default)] pub gte_pct: Option<f64>,
    #[serde(default)] pub tags_any: Option<Vec<String>>,
    #[serde(default)] pub window_days: Option<i64>,
    #[serde(default)] pub filter: Option<serde_json::Value>,
    #[serde(default)] pub rules: Option<Vec<MilestoneRule>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Milestone {
    pub key: String,
    pub name: String,
    #[serde(default)] pub depends_on: Vec<String>,
    pub rule: MilestoneRule,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GraphNode { pub key: String, pub label: String }
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GraphEdge { pub from: String, pub to: String, pub activation_label: String }

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Graph { pub nodes: Vec<GraphNode>, pub edges: Vec<GraphEdge> }

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Config {
    pub actors: serde_json::Value,
    pub kpis: HashMap<String, f64>,
    pub graph: Graph,
    pub milestones: Vec<Milestone>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MilestoneEval {
    pub milestone_key: String,
    pub status: String,
    pub details: serde_json::Value,
}

pub fn new_event_id() -> String { Ulid::new().to_string() }
