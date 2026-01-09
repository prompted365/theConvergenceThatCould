use anyhow::Result;
use chrono::{Utc, Duration};
use serde_json::json;
use sqlx::{Sqlite, Pool};
use crate::models::{Milestone, MilestoneEval};

pub async fn evaluate_all(pool: &Pool<Sqlite>, tenant_id: &str, milestones: &[Milestone]) -> Result<Vec<MilestoneEval>> {
    let mut out = Vec::new();
    for m in milestones {
        out.push(evaluate_one(pool, tenant_id, m).await?);
    }
    Ok(out)
}

async fn evaluate_one(pool: &Pool<Sqlite>, tenant_id: &str, m: &Milestone) -> Result<MilestoneEval> {
    // Check dependencies
    for dep in &m.depends_on {
        let dep_status: Option<(String,)> = sqlx::query_as("select status from milestone_evals where tenant_id=? and milestone_key=?")
            .bind(tenant_id).bind(dep).fetch_optional(pool).await?;
        if let Some((s,)) = dep_status {
            if s != "met" {
                return Ok(MilestoneEval{ milestone_key: m.key.clone(), status: "blocked".into(), details: json!({"reason":"dependency_unmet","dep":dep}) });
            }
        } else {
            return Ok(MilestoneEval{ milestone_key: m.key.clone(), status: "blocked".into(), details: json!({"reason":"dependency_unknown","dep":dep}) });
        }
    }

    match m.rule.r#type.as_str() {
        "MetricThreshold" => metric_threshold(pool, tenant_id, m).await,
        "EventCount" => event_count(pool, tenant_id, m).await,
        "All" => all_rules(pool, tenant_id, m).await,
        "OverlapPct" => event_count(pool, tenant_id, m).await,          // placeholder
        "ArtifactPresent" => event_count(pool, tenant_id, m).await,     // placeholder
        other => Ok(MilestoneEval{ milestone_key: m.key.clone(), status: "blocked".into(), details: json!({"reason":"unknown_rule","type":other}) }),
    }
}

async fn metric_threshold(pool: &Pool<Sqlite>, tenant_id: &str, m: &Milestone) -> Result<MilestoneEval> {
    let key = m.rule.key.clone().unwrap_or_default();
    let row: Option<(f64,)> = sqlx::query_as("select value from kpis where tenant_id=? and key=?")
        .bind(tenant_id).bind(&key).fetch_optional(pool).await?;
    let cur = row.map(|x| x.0).unwrap_or(0.0);
    let gte = m.rule.gte.unwrap_or(f64::INFINITY);
    let status = if cur >= gte { "met" } else { "ready" };
    Ok(MilestoneEval{ milestone_key: m.key.clone(), status: status.into(), details: json!({"metric":key,"current":cur,"gte":gte}) })
}

async fn event_count(pool: &Pool<Sqlite>, tenant_id: &str, m: &Milestone) -> Result<MilestoneEval> {
    let kind = m.rule.kind.clone().unwrap_or_default();
    let window_days = m.rule.window_days.unwrap_or(3650);
    let gte = m.rule.gte.unwrap_or(0.0);
    let now = Utc::now();
    let since = now - Duration::days(window_days);
    let row: (i64,) = sqlx::query_as("select count(*) from events where tenant_id=? and kind=? and occurred_at>=?")
        .bind(tenant_id).bind(&kind).bind(since.to_rfc3339()).fetch_one(pool).await?;
    let status = if (row.0 as f64) >= gte { "met" } else { "ready" };
    Ok(MilestoneEval{ milestone_key: m.key.clone(), status: status.into(), details: json!({"kind":kind,"count":row.0,"window_days":window_days,"gte":gte}) })
}

async fn all_rules(_pool: &Pool<Sqlite>, _tenant_id: &str, m: &Milestone) -> Result<MilestoneEval> {
    Ok(MilestoneEval{ milestone_key: m.key.clone(), status: "ready".into(), details: json!({"composite":"all_rules_placeholder"}) })
}
