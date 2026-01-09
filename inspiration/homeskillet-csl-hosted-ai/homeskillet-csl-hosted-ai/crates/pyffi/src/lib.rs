use pyo3::prelude::*;
use serde::{Serialize, Deserialize};

#[derive(Serialize)]
struct TextIn { text: String }

#[derive(Deserialize)]
struct ClassOut { category: String, complexity: String, latency_ms: u128 }

#[derive(Deserialize)]
struct RunOut { output: String }

#[pyfunction]
pub fn init() -> PyResult<()> {
    // no-op; wheel no longer embeds Python MLX
    Ok(())
}

#[pyfunction]
pub fn classify(base_url: &str, text: &str) -> PyResult<(String, String, u128)> {
    let rt = tokio::runtime::Runtime::new()
        .map_err(|e| pyo3::exceptions::PyRuntimeError::new_err(e.to_string()))?;
    
    rt.block_on(async {
        let client = reqwest::Client::new();
        let url = format!("{}/classify", base_url.trim_end_matches('/'));
        let res = client.post(&url)
            .json(&TextIn { text: text.to_string() })
            .send()
            .await
            .map_err(|e| pyo3::exceptions::PyRuntimeError::new_err(e.to_string()))?;
        
        let out: ClassOut = res.json()
            .await
            .map_err(|e| pyo3::exceptions::PyRuntimeError::new_err(e.to_string()))?;
        
        Ok((out.category, out.complexity, out.latency_ms))
    })
}

#[pyfunction]
pub fn run(base_url: &str, text: &str) -> PyResult<String> {
    let rt = tokio::runtime::Runtime::new()
        .map_err(|e| pyo3::exceptions::PyRuntimeError::new_err(e.to_string()))?;
    
    rt.block_on(async {
        let client = reqwest::Client::new();
        let url = format!("{}/run", base_url.trim_end_matches('/'));
        let res = client.post(&url)
            .json(&TextIn { text: text.to_string() })
            .send()
            .await
            .map_err(|e| pyo3::exceptions::PyRuntimeError::new_err(e.to_string()))?;
        
        let out: RunOut = res.json()
            .await
            .map_err(|e| pyo3::exceptions::PyRuntimeError::new_err(e.to_string()))?;
        
        Ok(out.output)
    })
}

#[pymodule]
fn homeskillet_oa4_rs(m: &Bound<'_, PyModule>) -> PyResult<()> {
    m.add_function(wrap_pyfunction!(init, m)?)?;
    m.add_function(wrap_pyfunction!(classify, m)?)?;
    m.add_function(wrap_pyfunction!(run, m)?)?;
    Ok(())
}
