use anyhow::{Result, anyhow};
use axum::{extract::{Path, State}, response::Html, http::{HeaderMap, StatusCode}, Json};
use serde_json::{json, Value};
use sqlx::{Sqlite, Pool};
use chrono::Utc;
use std::sync::Arc;
use parking_lot::RwLock;

use crate::models::*;
use crate::{config_loader, auth, triggers};

#[derive(Clone)]
pub struct AppState {
    pub pool: Pool<Sqlite>,
    pub config: Arc<RwLock<Config>>,
}

impl AppState {
    pub async fn new(pool: Pool<Sqlite>) -> Result<Self> {
        Ok(Self{ pool, config: Arc::new(RwLock::new(config_loader::load_config()?)) })
    }
}

pub async fn ui_index() -> Html<String> {
    Html(std::fs::read_to_string("templates/index.html").unwrap_or_else(|_| "<h1>Ubiquitous GTM Engine</h1>".to_string()))
}

fn require(headers: &HeaderMap, role: &str) -> Result<()> {
    let authz = headers.get("authorization").ok_or_else(|| anyhow!("missing auth"))?;
    let token = authz.to_str().map_err(|_| anyhow!("bad header"))?.strip_prefix("Bearer ").ok_or_else(|| anyhow!("bad scheme"))?;
    let claims = auth::validate_jwt(token).map_err(|_| anyhow!("unauthorized"))?;
    if !auth::role_allows(&claims, role) { return Err(anyhow!("forbidden")); }
    Ok(())
}

pub async fn health() -> Json<Value> { Json(json!({"ok":true,"ts": Utc::now()})) }

pub async fn get_kpis(State(app): State<AppState>, headers: HeaderMap) -> Result<Json<Value>, StatusCode> {
    require(&headers, "viewer").map_err(|_| StatusCode::UNAUTHORIZED)?;
    let rows = sqlx::query!("select key, value, updated_at from kpis where tenant_id = 'default'").fetch_all(&app.pool).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let mut map = serde_json::Map::new();
    for r in rows { map.insert(r.key, json!({"value": r.value, "updated_at": r.updated_at})); }
    Ok(Json(Value::Object(map)))
}

pub async fn set_kpi(State(app): State<AppState>, headers: HeaderMap, Json(k): Json<KPI>) -> Result<Json<Value>, StatusCode> {
    require(&headers, "ops").map_err(|_| StatusCode::UNAUTHORIZED)?;
    let now = Utc::now().to_rfc3339();
    sqlx::query!("insert into kpis(tenant_id,key,value,updated_at) values ('default',?,?,?) on conflict(tenant_id,key) do update set value=excluded.value, updated_at=excluded.updated_at",
        k.key, k.value, now).execute(&app.pool).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(json!({"ok": true})))
}

pub async fn post_event(State(app): State<AppState>, headers: HeaderMap, Json(mut e): Json<EventIn>) -> Result<Json<Value>, StatusCode> {
    require(&headers, "ops").map_err(|_| StatusCode::UNAUTHORIZED)?;
    let now = Utc::now().to_rfc3339();
    let eid = e.event_id.take().unwrap_or_else(|| crate::models::new_event_id());
    let occurred = e.occurred_at.map(|t| t.to_rfc3339()).unwrap_or_else(|| now.clone());
    let tags = serde_json::to_string(&e.tags).unwrap_or("[]".into());
    let props = e.props.to_string();
    let dedupe = format!("{}::{}", "manual", eid);
    let _ = sqlx::query!("insert into events(event_id,tenant_id,source,external_id,kind,tags,props,occurred_at,ingested_at,dedupe_hash) values (?,?,?,?,?,?,?,?,?,?)",
        eid, "default", "manual", eid, e.kind, tags, props, occurred, now, dedupe).execute(&app.pool).await;
    Ok(Json(json!({"ok":true})))
}

pub async fn ingest_partner(Path(partner): Path<String>, State(app): State<AppState>, headers: HeaderMap, Json(body): Json<Value>) -> Result<Json<Value>, StatusCode> {
    require(&headers, "ops").map_err(|_| StatusCode::UNAUTHORIZED)?;
    let map = config_loader::load_event_map().map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let emits = map_partner(&partner, &map, &body).unwrap_or_default();
    for ev in emits {
        let _ = post_event(State(app.clone()), headers.clone(), Json(ev)).await?;
    }
    Ok(Json(json!({"ok":true,"emitted": emits.len()})))
}

fn map_partner(partner: &str, map: &Value, body: &Value) -> Option<Vec<EventIn>> {
    let partners = map.get("partners")?;
    let p = partners.get(partner)?;
    let transforms = p.get("transforms")?.as_array()?;
    let mut out = Vec::new();
    for t in transforms {
        let m = t.get("match")?;
        let path = m.get("path")?.as_str()?;
        let eq = m.get("eq")?;
        let val = jsonpath_lite::select_value(body, path).ok()?;
        if &val == eq {
            let emit = t.get("emit")?;
            let kind = emit.get("kind")?.as_str()?.to_string();
            let tags = emit.get("tags").and_then(|x| x.as_array()).map(|a| a.iter().filter_map(|v| v.as_str().map(|s| s.to_string())).collect()).unwrap_or_else(|| vec![]);
            let mut props = serde_json::Map::new();
            if let Some(obj) = emit.get("props").and_then(|x| x.as_object()) {
                for (k, v) in obj {
                    if let Some(s) = v.as_str() {
                        if s.starts_with("$.") {
                            if let Ok(sel) = jsonpath_lite::select_value(body, s) {
                                props.insert(k.clone(), sel.clone()); continue;
                            }
                        }
                    }
                    props.insert(k.clone(), v.clone());
                }
            }
            out.push(EventIn{ event_id: None, kind, tags, props: Value::Object(props), occurred_at: None });
        }
    }
    Some(out)
}

pub async fn get_milestones(State(app): State<AppState>, headers: HeaderMap) -> Result<Json<Value>, StatusCode> {
    require(&headers, "viewer").map_err(|_| StatusCode::UNAUTHORIZED)?;
    let cfg = app.config.read().clone();
    let rows = sqlx::query!("select milestone_key, status, details, evaluated_at from milestone_evals where tenant_id='default'")
        .fetch_all(&app.pool).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let list: Vec<Value> = rows.into_iter().map(|r| json!({
        "key": r.milestone_key,
        "status": r.status,
        "details": serde_json::from_str::<Value>(&r.details).unwrap_or(json!({})),
        "evaluated_at": r.evaluated_at,
    })).collect();
    Ok(Json(json!({"milestones": list, "defined": cfg.milestones})))
}

pub async fn evaluate_milestones(State(app): State<AppState>, headers: HeaderMap) -> Result<Json<Value>, StatusCode> {
    require(&headers, "ops").map_err(|_| StatusCode::UNAUTHORIZED)?;
    let cfg = app.config.read().clone();
    let evals = triggers::evaluate_all(&app.pool, "default", &cfg.milestones).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let now = Utc::now().to_rfc3339();
    for e in &evals {
        let details = e.details.to_string();
        sqlx::query!("insert into milestone_evals(tenant_id,milestone_key,status,details,evaluated_at) values('default',?,?,?,?) on conflict(tenant_id,milestone_key) do update set status=excluded.status, details=excluded.details, evaluated_at=excluded.evaluated_at",
            e.milestone_key, e.status, details, now).execute(&app.pool).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    }
    Ok(Json(json!({"ok": true, "count": evals.len()})))
}

// Minimal jsonpath
mod jsonpath_lite {
    use serde_json::Value;
    pub fn select_value<'a>(v: &'a Value, path: &str) -> Result<Value, ()> {
        if !path.starts_with("$.") { return Err(()); }
        let mut cur = v;
        for part in path.trim_start_matches("$.").split('.') {
            if part.is_empty() { continue; }
            match cur {
                Value::Object(map) => { cur = map.get(part).ok_or(())?; },
                _ => return Err(())
            }
        }
        Ok(cur.clone())
    }
}
