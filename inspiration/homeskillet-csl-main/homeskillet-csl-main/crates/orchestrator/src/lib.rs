use anyhow::Result;
use serde::{Deserialize, Serialize};
use std::time::Instant;
use tracing::info;
use uuid::Uuid;

#[cfg(feature = "pymlx")]
use engine_pymlx::{PythonMlxEngine as DefaultEngine, GenOptions};

#[cfg(not(feature = "pymlx"))]
pub struct DefaultEngine;

#[cfg(not(feature = "pymlx"))]
#[derive(Clone, Copy, Debug)]
pub struct GenOptions {
    pub max_tokens: usize,
    pub temperature: f32,
    pub top_p: f32,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct ModelConfig {
    pub repo: String,
    pub context_limit: usize,
    pub temperature: f32,
    pub top_p: f32,
    pub max_new_tokens: usize,
    #[serde(default)]
    pub enable_thinking: bool,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct ObsidianConfig {
    pub enabled: bool,
    pub vault_path: String,
    pub categories: Vec<String>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct SafetyConfig {
    pub redact_emails: bool,
    pub redact_phones: bool,
    pub strip_api_keys: bool,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Config {
    pub models: Models,
    pub obsidian: Option<ObsidianConfig>,
    pub safety: Option<SafetyConfig>,
    pub hosted_ai: Option<HostedAiConfig>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Models {
    pub gemma: ModelConfig,
    pub qwen: ModelConfig,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct HostedAiConfig {
    pub base_url: String,
    pub api_key: String,
    pub pool: String, // pool id/name
    #[serde(default)]
    pub overcommit: bool,
}

/// Trait for an inference engine.
pub trait InferenceEngine: Send + Sync + 'static {
    fn generate(&self, prompt: &str, opts: GenOptions) -> Result<String>;
}

#[cfg(feature = "pymlx")]
impl InferenceEngine for DefaultEngine {
    fn generate(&self, prompt: &str, opts: GenOptions) -> Result<String> {
        DefaultEngine::generate(self, prompt, opts)
    }
}

#[cfg(not(feature = "pymlx"))]
impl InferenceEngine for DefaultEngine {
    fn generate(&self, _prompt: &str, _opts: GenOptions) -> Result<String> {
        anyhow::bail!("No inference engine linked (feature `pymlx` disabled).")
    }
}

#[cfg(not(feature = "pymlx"))]
impl DefaultEngine {
    pub fn new(_repo: &str) -> Result<Self> {
        Ok(DefaultEngine)
    }
}

/// Router categories/complexity
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Classification {
    pub category: String,   // code, reasoning, creative, extraction, summary, classification
    pub complexity: String, // simple, moderate, complex
    pub latency_ms: u128,
}

/// Core orchestrator
pub struct Homeskillet {
    cfg: Config,
    // Engines
    gemma: DefaultEngine,
    qwen: DefaultEngine,
}

impl Homeskillet {
    pub fn new(cfg: Config) -> Result<Self> {
        let gemma = DefaultEngine::new(&cfg.models.gemma.repo)?;
        let qwen = DefaultEngine::new(&cfg.models.qwen.repo)?;
        Ok(Self { cfg, gemma, qwen })
    }

    pub fn classify(&self, task: &str) -> Result<Classification> {
        // Simple prompt—intentionally short to reduce KV growth
        let prompt = format!(
            "Return compact JSON with keys {{category,complexity}}.\n\
             Categories=[code,reasoning,creative,extraction,summary,classification]\n\
             Complexity=[simple,moderate,complex]\n\
             Task: {}\n\
             JSON:",
            &task.chars().take(800).collect::<String>()
        );

        let start = Instant::now();
        let out = self.gemma.generate(
            &prompt,
            GenOptions {
                max_tokens: self.cfg.models.gemma.max_new_tokens.min(128),
                temperature: self.cfg.models.gemma.temperature.max(0.1),
                top_p: self.cfg.models.gemma.top_p,
            },
        )?;
        let latency = start.elapsed().as_millis();

        // Best-effort JSON parse
        let mut category = "classification".to_string();
        let mut complexity = "simple".to_string();
        if let Some((i, j)) = out.find('{').zip(out.rfind('}')) {
            if let Ok(v) = serde_json::from_str::<serde_json::Value>(&out[i..=j]) {
                category = v.get("category").and_then(|x| x.as_str()).unwrap_or("classification").to_string();
                complexity = v.get("complexity").and_then(|x| x.as_str()).unwrap_or("simple").to_string();
            }
        }
        Ok(Classification { category, complexity, latency_ms: latency })
    }

    pub fn run(&self, task: &str) -> Result<String> {
        let cls = self.classify(task)?;
        match (cls.complexity.as_str(), cls.category.as_str()) {
            ("simple", _) | (_, "extraction") | (_, "summary") | (_, "classification") => {
                self.run_gemma(task)
            }
            _ => self.run_qwen(task, cls.complexity == "complex"),
        }
    }

    fn run_gemma(&self, task: &str) -> Result<String> {
        let prompt = format!("Task: {}\nProvide a clear, concise response:", task);
        self.gemma.generate(&prompt, GenOptions {
            max_tokens: self.cfg.models.gemma.max_new_tokens.min(256),
            temperature: self.cfg.models.gemma.temperature.max(0.1),
            top_p: self.cfg.models.gemma.top_p,
        })
    }

    fn run_qwen(&self, task: &str, enable_thinking: bool) -> Result<String> {
        let mut prompt = format!("Task: {}\nProvide a detailed, step-by-step response.", task);
        if enable_thinking || self.cfg.models.qwen.enable_thinking {
            prompt = format!("<think>\n{}\n</think>", prompt);
        }
        self.qwen.generate(&prompt, GenOptions {
            max_tokens: self.cfg.models.qwen.max_new_tokens,
            temperature: self.cfg.models.qwen.temperature,
            top_p: self.cfg.models.qwen.top_p,
        })
    }
}

/// HostedAI connector (stub): models the GPU pool + overcommit concepts.
/// You can extend this to integrate with HostedAI's REST once available.
#[derive(Clone)]
pub struct HostedAiConnector {
    client: reqwest::Client,
    cfg: HostedAiConfig,
}

impl HostedAiConnector {
    pub fn new(cfg: HostedAiConfig) -> Self {
        Self {
            client: reqwest::Client::new(),
            cfg,
        }
    }

    /// Request a vGPU allocation (TFLOPS/VRAM style). This mirrors the "GPU pools",
    /// adaptive scheduling, and overcommit ideas in the partner whitepaper.
    pub async fn request_vgpu(&self, flops_t: u64, vram_mb: u64) -> Result<String> {
        // Placeholder: call real endpoint when available.
        let id = Uuid::new_v4().to_string();
        info!("(stub) requested vGPU: {} TFLOPs, {} MiB VRAM -> id={}", flops_t, vram_mb, id);
        Ok(id)
    }

    pub async fn release(&self, alloc_id: &str) -> Result<()> {
        info!("(stub) released vGPU {}", alloc_id);
        Ok(())
    }
}
