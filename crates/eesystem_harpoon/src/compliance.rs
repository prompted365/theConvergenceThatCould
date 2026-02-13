//! EpitaphGuard — Compiled compliance firewall using Aho-Corasick automaton.
//!
//! Two-tier scanning:
//! - Critical terms: Hard block (pipeline halts)
//! - Warning terms: Soft flag (pipeline continues, logged for audit)

use aho_corasick::AhoCorasick;
use anyhow::{bail, Result};
use serde::{Deserialize, Serialize};
use std::path::Path;

/// Default critical terms — pipeline HALTS on match.
const CRITICAL_TERMS: &[&str] = &[
    "cancer",
    "lupus",
    "leukemia",
    "tumor",
    "chemotherapy",
    "cures",
    "cure disease",
    "reversal",
    "treats disease",
    "medical miracle",
    "heals cancer",
    "fda approved",
    "clinically proven",
    "chemotherapy alternative",
    "diagnosis",
    "prescription",
    "pharmaceutical",
];

/// Default warning terms — flagged for audit, pipeline continues.
const WARNING_TERMS: &[&str] = &[
    "healing",
    "detox",
    "cleanse",
    "anti-aging",
    "immune boost",
    "pain relief",
    "inflammation",
    "wellness miracle",
    "energy healing",
    "frequency healing",
];

/// Severity of a compliance violation.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum Severity {
    Critical,
    Warning,
}

/// A single compliance violation found during scanning.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ComplianceViolation {
    pub term: String,
    pub position: usize,
    pub context: String,
    pub severity: Severity,
}

/// Loadable compliance configuration for extending terms without recompiling.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ComplianceConfig {
    #[serde(default)]
    pub critical_terms: Vec<String>,
    #[serde(default)]
    pub warning_terms: Vec<String>,
}

/// Two-tier Aho-Corasick compliance scanner.
pub struct EpitaphGuard {
    critical: AhoCorasick,
    warning: AhoCorasick,
    critical_patterns: Vec<String>,
    warning_patterns: Vec<String>,
}

impl EpitaphGuard {
    /// Create a new guard with default term lists.
    pub fn new() -> Self {
        let critical_patterns: Vec<String> =
            CRITICAL_TERMS.iter().map(|s| s.to_string()).collect();
        let warning_patterns: Vec<String> =
            WARNING_TERMS.iter().map(|s| s.to_string()).collect();

        Self {
            critical: AhoCorasick::new(&critical_patterns)
                .expect("valid critical patterns"),
            warning: AhoCorasick::new(&warning_patterns)
                .expect("valid warning patterns"),
            critical_patterns,
            warning_patterns,
        }
    }

    /// Load additional terms from a JSON config file.
    /// Merges with (does not replace) the default term lists.
    pub fn from_config(path: &Path) -> Result<Self> {
        let content = std::fs::read_to_string(path)?;
        let config: ComplianceConfig = serde_json::from_str(&content)?;

        let mut critical_patterns: Vec<String> =
            CRITICAL_TERMS.iter().map(|s| s.to_string()).collect();
        critical_patterns.extend(config.critical_terms);

        let mut warning_patterns: Vec<String> =
            WARNING_TERMS.iter().map(|s| s.to_string()).collect();
        warning_patterns.extend(config.warning_terms);

        Ok(Self {
            critical: AhoCorasick::new(&critical_patterns)?,
            warning: AhoCorasick::new(&warning_patterns)?,
            critical_patterns,
            warning_patterns,
        })
    }

    /// Scan text for compliance violations.
    ///
    /// Returns `Ok(warnings)` if no critical terms found,
    /// or `Err` on the first critical violation.
    pub fn verify(&self, text: &str) -> Result<Vec<ComplianceViolation>> {
        let lower = text.to_lowercase();
        let mut violations = Vec::new();

        // Check critical terms first — any match is a hard block.
        for mat in self.critical.find_iter(&lower) {
            let term = &self.critical_patterns[mat.pattern().as_usize()];
            let context = extract_context(&lower, mat.start(), mat.end());
            bail!(
                "CRITICAL compliance violation: '{}' at position {} — context: \"{}\"",
                term,
                mat.start(),
                context
            );
        }

        // Check warning terms — collected but non-blocking.
        for mat in self.warning.find_iter(&lower) {
            let term = &self.warning_patterns[mat.pattern().as_usize()];
            let context = extract_context(&lower, mat.start(), mat.end());
            violations.push(ComplianceViolation {
                term: term.clone(),
                position: mat.start(),
                context,
                severity: Severity::Warning,
            });
        }

        Ok(violations)
    }

    /// Scan a file on disk.
    pub fn verify_file(&self, path: &Path) -> Result<Vec<ComplianceViolation>> {
        let content = std::fs::read_to_string(path)?;
        self.verify(&content)
    }

    /// Scan all .md, .txt, and .json files in a directory tree.
    pub fn verify_directory(&self, dir: &Path) -> Result<Vec<ComplianceViolation>> {
        let mut all_warnings = Vec::new();

        if !dir.is_dir() {
            bail!("Not a directory: {}", dir.display());
        }

        for entry in walkdir(dir)? {
            if let Some(ext) = entry.extension() {
                let ext = ext.to_string_lossy().to_lowercase();
                if ext == "md" || ext == "txt" || ext == "json" {
                    let warnings = self.verify_file(&entry)?;
                    all_warnings.extend(warnings);
                }
            }
        }

        Ok(all_warnings)
    }
}

impl Default for EpitaphGuard {
    fn default() -> Self {
        Self::new()
    }
}

/// Extract +/-50 chars of context around a match.
fn extract_context(text: &str, start: usize, end: usize) -> String {
    let ctx_start = start.saturating_sub(50);
    let ctx_end = (end + 50).min(text.len());
    text[ctx_start..ctx_end].to_string()
}

/// Simple recursive directory walker (avoids adding walkdir dependency).
fn walkdir(dir: &Path) -> Result<Vec<std::path::PathBuf>> {
    let mut files = Vec::new();
    for entry in std::fs::read_dir(dir)? {
        let entry = entry?;
        let path = entry.path();
        if path.is_dir() {
            files.extend(walkdir(&path)?);
        } else {
            files.push(path);
        }
    }
    Ok(files)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_critical_cancer_reversals() {
        let guard = EpitaphGuard::new();
        let result = guard.verify("Our guests experienced cancer reversals after sessions");
        assert!(result.is_err(), "Should hard-block on 'cancer'");
        let err = result.unwrap_err().to_string();
        assert!(err.contains("cancer"), "Error should mention the term");
    }

    #[test]
    fn test_clean_pass_wellness() {
        let guard = EpitaphGuard::new();
        let result = guard.verify("wellness experiences in our center");
        assert!(result.is_ok(), "Should pass clean text");
        let warnings = result.unwrap();
        assert!(warnings.is_empty(), "No warnings for clean text");
    }

    #[test]
    fn test_warning_energy_healing_detox() {
        let guard = EpitaphGuard::new();
        let result = guard.verify("Try our energy healing detox program");
        assert!(result.is_ok(), "Warnings should not block");
        let warnings = result.unwrap();
        // "energy healing" matches both "healing" and "energy healing"
        assert!(warnings.len() >= 2, "Should flag at least 'energy healing' and 'detox'");
        assert!(warnings.iter().all(|w| w.severity == Severity::Warning));
    }

    #[test]
    fn test_critical_fda_approved_cure() {
        let guard = EpitaphGuard::new();
        let result = guard.verify("This is FDA approved and cures everything");
        assert!(result.is_err(), "Should hard-block on critical terms");
    }

    #[test]
    fn test_empty_string() {
        let guard = EpitaphGuard::new();
        let result = guard.verify("");
        assert!(result.is_ok());
        assert!(result.unwrap().is_empty());
    }

    #[test]
    fn test_case_insensitive() {
        let guard = EpitaphGuard::new();
        let result = guard.verify("CANCER TREATMENT");
        assert!(result.is_err(), "Should be case-insensitive");
    }

    #[test]
    fn test_context_extraction() {
        let ctx = extract_context("hello world cancer treatment here", 12, 18);
        assert!(ctx.contains("cancer"));
        assert!(ctx.contains("hello"));
    }

    #[test]
    fn test_from_config() {
        use std::io::Write;
        let dir = std::env::temp_dir().join("harpoon_test_config");
        std::fs::create_dir_all(&dir).unwrap();
        let config_path = dir.join("compliance.json");
        let mut f = std::fs::File::create(&config_path).unwrap();
        write!(
            f,
            r#"{{"critical_terms": ["snake oil"], "warning_terms": ["vibration"]}}"#
        )
        .unwrap();

        let guard = EpitaphGuard::from_config(&config_path).unwrap();

        // Custom critical term
        let result = guard.verify("buy our snake oil");
        assert!(result.is_err());

        // Custom warning term
        let result = guard.verify("high vibration lifestyle");
        assert!(result.is_ok());
        assert!(!result.unwrap().is_empty());

        // Default terms still work
        let result = guard.verify("cancer treatment");
        assert!(result.is_err());

        std::fs::remove_dir_all(&dir).ok();
    }
}
