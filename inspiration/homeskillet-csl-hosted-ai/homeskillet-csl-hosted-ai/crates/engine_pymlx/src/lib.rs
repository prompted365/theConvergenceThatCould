use anyhow::Result;
use pyo3::prelude::*;
use std::sync::Arc;
use std::sync::OnceLock;

#[derive(Clone, Copy, Debug)]
pub struct GenOptions {
    pub max_tokens: usize,
    pub temperature: f32,
    pub top_p: f32,
}

/// A thin wrapper that embeds Python and calls `mlx_lm` to load+generate.
/// Assumes Python environment has `mlx` and `mlx-lm` installed.
pub struct PythonMlxEngine {
    repo: String,
    py_model: Arc<OnceLock<Py<PyAny>>>,
    py_tokenizer: Arc<OnceLock<Py<PyAny>>>,
}

impl PythonMlxEngine {
    pub fn new(repo: &str) -> Result<Self> {
        Ok(Self {
            repo: repo.to_string(),
            py_model: Arc::new(OnceLock::new()),
            py_tokenizer: Arc::new(OnceLock::new()),
        })
    }

    fn ensure_loaded(&self, py: Python<'_>) -> Result<(Py<PyAny>, Py<PyAny>)> {
        // Check if models are loaded. If not, load them.
        if self.py_model.get().is_none() || self.py_tokenizer.get().is_none() {
            let mlx_lm = py.import_bound("mlx_lm")?;
            let tuple = mlx_lm.getattr("load")?.call1((self.repo.as_str(),))?;
            let model = tuple.get_item(0)?;
            let tok = tuple.get_item(1)?;

            // Attempt to set the OnceLock. If it's already set by another thread, `set` returns an error,
            // which we can safely ignore as the value is already there.
            self.py_model.set(model.into_py(py)).ok();
            self.py_tokenizer.set(tok.into_py(py)).ok();
        }

        // Retrieve the models. They should be initialized at this point.
        let m = self.py_model.get().expect("Py model should be initialized").clone_ref(py);
        let t = self.py_tokenizer.get().expect("Py tokenizer should be initialized").clone_ref(py);

        Ok((m, t))
    }

    pub fn generate(&self, prompt: &str, opts: GenOptions) -> Result<String> {
        Python::with_gil(|py| -> Result<String> {
            let (model, tokenizer) = self.ensure_loaded(py)?;
            let mlx_lm = py.import_bound("mlx_lm")?;
            
            // Create kwargs with proper lifetime
            let kwargs = pyo3::types::PyDict::new_bound(py);
            kwargs.set_item("max_tokens", opts.max_tokens.into_py(py))?;
            kwargs.set_item("temp", opts.temperature.into_py(py))?;
            kwargs.set_item("top_p", opts.top_p.into_py(py))?;
            kwargs.set_item("tokenizer", tokenizer.into_py(py))?;
            
            let out = mlx_lm.getattr("generate")?.call(
                (model, prompt),
                Some(&kwargs)
            )?;
            let s: String = out.extract()?;
            Ok(s)
        })
    }
}
