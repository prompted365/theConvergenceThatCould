use anyhow::Result;
use serde_json::json;

pub async fn notify(text: &str) -> Result<()> {
    let Some(url) = std::env::var("SLACK_WEBHOOK_URL").ok().filter(|s| !s.is_empty()) else { return Ok(()); };
    let client = reqwest::Client::new();
    let _ = client.post(url).json(&json!({"text": text})).send().await?;
    Ok(())
}
